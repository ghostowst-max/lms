import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  CorrectionQuiz,
  EtatUniteARevoir,
  NoeudDoc,
  QUIZ_RATTRAPAGE_QUESTIONS,
  QuestionQuizEleve,
  RELECTURE_MIN_SEC,
  ReponsesQuiz,
} from '@lms/shared';
import { randomInt } from 'node:crypto';
import { AuthUser } from '../common/auth-user';
import { ParcoursService } from '../parcours/parcours.service';
import { PrismaService } from '../prisma/prisma.service';
import { TenantClient } from '../prisma/tenant';
import { contenuDuModele, estOral, QuestionBanque, questionsDuHtml } from './questions-activite';
import { leconPublieePourEleve } from './visibilite';

/** Question stockée avec sa correction (jamais renvoyée telle quelle à l'élève). */
interface QuestionStockee extends QuestionBanque {
  id: string;
}

const MIN_QUESTIONS = 3;

/** Identifiants des activités (blocs `activite`) d'un document de leçon. */
export function jeuxDuContenu(doc: unknown): string[] {
  const ids: string[] = [];
  const rec = (n: NoeudDoc) => {
    if (n.type === 'activite' && typeof n.attrs?.['jeuId'] === 'string') ids.push(n.attrs['jeuId']);
    n.content?.forEach(rec);
  };
  if (doc && typeof doc === 'object') rec(doc as NoeudDoc);
  return ids;
}

function melanger<T>(a: T[]): T[] {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [r[i], r[j]] = [r[j]!, r[i]!];
  }
  return r;
}

/** Une question du quiz : choix remélangés (la bonne position change à chaque tirage). */
function preparer(q: QuestionBanque, id: string): QuestionStockee {
  if (q.choix.length === 2 && q.choix[0] === 'Vrai') return { ...q, id };
  const ordre = melanger(q.choix.map((_, i) => i));
  return {
    ...q,
    id,
    choix: ordre.map((i) => q.choix[i]!),
    bonnes: q.bonnes.map((b) => ordre.indexOf(b)).sort((a, b) => a - b),
  };
}

const publique = (q: QuestionStockee): QuestionQuizEleve => ({
  id: q.id,
  enonce: q.enonce,
  choix: q.choix,
  multiple: q.multiple,
});

/**
 * « Unité à revoir » : quand un élève rate une activité d'une leçon (score sous le seuil du parcours
 * adaptatif), les unités suivantes du cours se ferment. Pour les rouvrir : relire la leçon puis
 * réussir un quiz tiré des questions de ses activités. Le serveur décide (403 `UNITE_VERROUILLEE`).
 * Limite : le score de l'activité vient du navigateur (iframe isolé) ; le quiz, lui, est corrigé ici.
 */
@Injectable()
export class UnitesARevoirService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly parcours: ParcoursService,
  ) {}

  private db(user: AuthUser): TenantClient {
    return this.prisma.tenant(user.etablissementId);
  }

  private async seuilPct(etablissementId: string): Promise<number> {
    return Math.round((await this.parcours.reglages(etablissementId)).seuil * 100);
  }

  /** Questions disponibles pour une leçon (activités de sa version publiée, hors oral). */
  private async banque(user: AuthUser, leconId: string): Promise<QuestionBanque[]> {
    const db = this.db(user);
    const lecon = await db.lecon.findFirst({
      where: { id: leconId },
      select: { coursId: true, versionPubliee: { select: { contenu: true } } },
    });
    const ids = [...new Set(jeuxDuContenu(lecon?.versionPubliee?.contenu))];
    if (!ids.length || !lecon) return [];
    const jeux = await db.jeu.findMany({
      where: { id: { in: ids }, coursId: lecon.coursId },
      select: { html: true },
    });
    return jeux.flatMap((j) => questionsDuHtml(j.html));
  }

  /**
   * Appelé quand une activité envoie son score final. Sous le seuil : chaque leçon qui contient
   * cette activité passe « à revoir » (sauf si l'élève a déjà réussi le quiz ou s'il n'y a pas
   * assez de questions pour en faire un).
   */
  async signalerResultat(user: AuthUser, jeuId: string, pourcentage: number): Promise<void> {
    if (user.role !== 'ELEVE') return;
    const db = this.db(user);
    const jeu = await db.jeu.findFirst({
      where: { id: jeuId, integre: true },
      select: { coursId: true, html: true },
    });
    if (!jeu || estOral(jeu.html)) return;
    const seuil = await this.seuilPct(user.etablissementId);
    if (pourcentage >= seuil) {
      await this.leverSiActivitesReussies(user, jeu.coursId, jeuId, seuil);
      return;
    }
    const lecons = await db.lecon.findMany({
      where: { coursId: jeu.coursId, versionPublieeId: { not: null } },
      select: { id: true, versionPubliee: { select: { contenu: true } } },
    });
    for (const l of lecons) {
      if (!jeuxDuContenu(l.versionPubliee?.contenu).includes(jeuId)) continue;
      const existante = await db.uniteARevoir.findFirst({
        where: { eleveId: user.id, leconId: l.id },
      });
      if (existante?.statut === 'REUSSIE') continue;
      if (existante) {
        await db.uniteARevoir.update({
          where: { id: existante.id },
          data: { scoreActivite: pourcentage, version: { increment: 1 } },
        });
        continue;
      }
      await this.creerLigne(user, jeu.coursId, l.id, pourcentage);
    }
  }

  /**
   * Un bon score peut lever le blocage sans quiz : si l'unité était « à revoir » (activité ratée
   * ou quittée) et que TOUTES ses activités notées ont maintenant un score final au-dessus du
   * seuil, l'élève a prouvé qu'il maîtrise l'unité. Une activité jamais terminée garde le blocage.
   */
  private async leverSiActivitesReussies(
    user: AuthUser,
    coursId: string,
    jeuId: string,
    seuil: number,
  ): Promise<void> {
    const db = this.db(user);
    const lecons = await db.lecon.findMany({
      where: { coursId, versionPublieeId: { not: null } },
      select: { id: true, versionPubliee: { select: { contenu: true } } },
    });
    for (const l of lecons) {
      const jeux = jeuxDuContenu(l.versionPubliee?.contenu);
      if (!jeux.includes(jeuId)) continue;
      const ligne = await db.uniteARevoir.findFirst({
        where: { eleveId: user.id, leconId: l.id, statut: 'EN_COURS' },
      });
      if (!ligne) continue;
      const [defs, reps] = await Promise.all([
        db.jeu.findMany({ where: { id: { in: jeux } }, select: { id: true, html: true } }),
        db.reponseActivite.findMany({
          where: { eleveId: user.id, jeuId: { in: jeux } },
          select: { jeuId: true, tentatives: true },
        }),
      ]);
      const dernier = new Map<string, number>();
      for (const r of reps) {
        const t = (Array.isArray(r.tentatives) ? r.tentatives : []) as { q?: string; r?: string }[];
        for (const x of t) {
          const m = String(x.q ?? '').startsWith('Résultat :')
            ? /\((\d+) ?%\)\s*$/.exec(String(x.r ?? ''))
            : null;
          if (m) dernier.set(r.jeuId, Number(m[1]));
        }
      }
      const notees = defs.filter((j) => contenuDuModele(j.html) && !estOral(j.html));
      if (notees.every((j) => (dernier.get(j.id) ?? -1) >= seuil)) {
        await db.uniteARevoir.update({
          where: { id: ligne.id },
          data: { statut: 'REUSSIE', reussieLe: new Date(), version: { increment: 1 } },
        });
      }
    }
  }

  /** Crée la ligne « à revoir » (sauf s'il y a trop peu de questions pour faire un quiz). */
  private async creerLigne(
    user: AuthUser,
    coursId: string,
    leconId: string,
    score: number,
  ): Promise<void> {
    if ((await this.banque(user, leconId)).length < MIN_QUESTIONS) return;
    try {
      await this.db(user).uniteARevoir.create({
        data: {
          etablissementId: user.etablissementId,
          eleveId: user.id,
          coursId,
          leconId,
          scoreActivite: score,
        },
      });
    } catch (e) {
      // Deux envois simultanés : la ligne existe déjà, c'est tout ce qu'il fallait.
      if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')) throw e;
    }
  }

  /**
   * Activités abandonnées : à l'ouverture d'une unité, chaque unité PRÉCÉDENTE dont une activité
   * notée a reçu des réponses mais jamais de score final passe « à revoir » (l'élève est parti
   * sans finir). Une activité jamais ouverte ne compte pas ; l'unité en cours de lecture n'est
   * jamais touchée (seules les unités situées avant celle qu'on ouvre le sont).
   */
  private async signalerAbandons(
    user: AuthUser,
    coursId: string,
    ordre: string[],
    leconId: string,
  ): Promise<void> {
    const db = this.db(user);
    const avant = ordre.slice(0, Math.max(0, ordre.indexOf(leconId)));
    if (avant.length === 0) return;
    const [lecons, deja, reponses] = await Promise.all([
      db.lecon.findMany({
        where: { id: { in: avant } },
        select: { id: true, versionPubliee: { select: { contenu: true } } },
      }),
      db.uniteARevoir.findMany({
        where: { eleveId: user.id, leconId: { in: avant } },
        select: { leconId: true },
      }),
      db.reponseActivite.findMany({
        where: { eleveId: user.id, jeu: { coursId, integre: true } },
        select: { jeuId: true, tentatives: true, jeu: { select: { html: true } } },
      }),
    ]);
    const connues = new Set(deja.map((d) => d.leconId));
    // Activités notées (modèle avec score final, hors oral) abandonnées, avec leur % de réussite.
    const abandonnees = new Map<string, number>();
    for (const r of reponses) {
      if (!contenuDuModele(r.jeu.html) || estOral(r.jeu.html)) continue;
      const t = (Array.isArray(r.tentatives) ? r.tentatives : []) as {
        q?: string;
        ok?: boolean | null;
      }[];
      if (t.length === 0 || t.some((x) => String(x.q ?? '').startsWith('Résultat :'))) continue;
      // Dernière réponse de chaque question : part de justes.
      const derniere = new Map<string, boolean>();
      for (const x of t) if (typeof x.ok === 'boolean') derniere.set(String(x.q), x.ok);
      const bonnes = [...derniere.values()].filter(Boolean).length;
      abandonnees.set(r.jeuId, derniere.size ? Math.round((bonnes / derniere.size) * 100) : 0);
    }
    if (abandonnees.size === 0) return;
    for (const l of lecons) {
      if (connues.has(l.id)) continue;
      const scores = jeuxDuContenu(l.versionPubliee?.contenu)
        .filter((j) => abandonnees.has(j))
        .map((j) => abandonnees.get(j)!);
      if (scores.length) await this.creerLigne(user, coursId, l.id, Math.min(...scores));
    }
  }

  /** Unité EN_COURS la plus précoce du cours pour cet élève (avec sa position dans l'ordre du cours). */
  async bloquantes(user: AuthUser, coursId: string, ordre: string[]) {
    const lignes = await this.db(user).uniteARevoir.findMany({
      where: { eleveId: user.id, coursId, statut: 'EN_COURS' },
      select: { leconId: true, lecon: { select: { titre: true } } },
    });
    return lignes
      .map((l) => ({ leconId: l.leconId, titre: l.lecon.titre, rang: ordre.indexOf(l.leconId) }))
      .filter((l) => l.rang >= 0)
      .sort((a, b) => a.rang - b.rang);
  }

  /** Ordre de lecture du cours (sections, sous-sections, unités). */
  async ordreCours(user: AuthUser, coursId: string): Promise<string[]> {
    const db = this.db(user);
    const [modules, chapitres, lecons] = await Promise.all([
      db.module.findMany({ where: { coursId }, orderBy: { ordre: 'asc' }, select: { id: true } }),
      db.chapitre.findMany({
        where: { coursId },
        orderBy: { ordre: 'asc' },
        select: { id: true, moduleId: true },
      }),
      db.lecon.findMany({
        where: { coursId, versionPublieeId: { not: null } },
        orderBy: { ordre: 'asc' },
        select: { id: true, chapitreId: true },
      }),
    ]);
    return modules.flatMap((m) =>
      chapitres
        .filter((c) => c.moduleId === m.id)
        .flatMap((c) => lecons.filter((l) => l.chapitreId === c.id).map((l) => l.id)),
    );
  }

  /** Garde : refuse (403) une unité située après une unité encore à revoir. */
  async verifierUnite(
    user: AuthUser,
    coursId: string,
    leconId: string,
    detecterAbandons = false,
  ): Promise<void> {
    if (user.role !== 'ELEVE') return;
    if (detecterAbandons)
      await this.signalerAbandons(user, coursId, await this.ordreCours(user, coursId), leconId);
    const enCours = await this.db(user).uniteARevoir.count({
      where: { eleveId: user.id, coursId, statut: 'EN_COURS', leconId: { not: leconId } },
    });
    if (enCours === 0) return;
    const ordre = await this.ordreCours(user, coursId);
    const rang = ordre.indexOf(leconId);
    const b = (await this.bloquantes(user, coursId, ordre)).find((x) => x.rang < rang);
    if (b)
      throw new ForbiddenException({
        code: 'UNITE_VERROUILLEE',
        message: `Reprends d’abord l’unité « ${b.titre} » : relis-la puis réussis le quiz.`,
        leconId: b.leconId,
        titre: b.titre,
      });
  }

  // ---------------------------------------------------------------------------
  // Parcours de rattrapage de l'élève
  // ---------------------------------------------------------------------------

  private async ligne(user: AuthUser, leconId: string) {
    const l = await leconPublieePourEleve(this.db(user), user.id, leconId);
    if (!l) throw new NotFoundException('Leçon introuvable');
    const u = await this.db(user).uniteARevoir.findFirst({
      where: { eleveId: user.id, leconId },
      include: { lecon: { select: { titre: true } } },
    });
    if (!u) throw new NotFoundException('Aucune révision demandée pour cette unité');
    return u;
  }

  private etat(
    u: Awaited<ReturnType<UnitesARevoirService['ligne']>>,
    seuil: number,
  ): EtatUniteARevoir {
    const ecoule = u.ouvertLe ? (Date.now() - u.ouvertLe.getTime()) / 1000 : 0;
    return {
      leconId: u.leconId,
      coursId: u.coursId,
      titre: u.lecon.titre,
      statut: u.statut,
      seuil,
      scoreActivite: u.scoreActivite,
      relue: u.relueLe !== null,
      attenteSec: u.relueLe ? 0 : Math.max(0, Math.ceil(RELECTURE_MIN_SEC - ecoule)),
      tentativesQuiz: u.tentativesQuiz,
      meilleurScore: u.meilleurScore,
      quiz: Array.isArray(u.quiz) ? (u.quiz as unknown as QuestionStockee[]).map(publique) : null,
    };
  }

  /** État de la révision d'une unité ; le chronomètre de relecture démarre à la première lecture. */
  async etatEleve(user: AuthUser, leconId: string): Promise<EtatUniteARevoir> {
    let u = await this.ligne(user, leconId);
    if (u.statut === 'EN_COURS' && !u.ouvertLe && !u.relueLe)
      u = {
        ...u,
        ...(await this.db(user).uniteARevoir.update({
          where: { id: u.id },
          data: { ouvertLe: new Date(), version: { increment: 1 } },
        })),
      };
    return this.etat(u, await this.seuilPct(user.etablissementId));
  }

  /** Confirmation de relecture : refusée tant que le délai minimal n'est pas écoulé. */
  async confirmerRelecture(user: AuthUser, leconId: string): Promise<EtatUniteARevoir> {
    const u = await this.ligne(user, leconId);
    if (u.statut !== 'EN_COURS') throw new ForbiddenException('Cette unité est déjà réussie.');
    const depuis = u.ouvertLe ? (Date.now() - u.ouvertLe.getTime()) / 1000 : 0;
    if (depuis < RELECTURE_MIN_SEC)
      throw new ForbiddenException({
        code: 'RELECTURE_TROP_COURTE',
        message: 'Prends le temps de relire la leçon avant de continuer.',
      });
    const maj = await this.db(user).uniteARevoir.update({
      where: { id: u.id },
      data: { relueLe: new Date(), version: { increment: 1 } },
    });
    return this.etat({ ...u, ...maj }, await this.seuilPct(user.etablissementId));
  }

  /** Tire (ou reprend) le quiz : questions des activités de la leçon, choix remélangés. */
  async demarrerQuiz(user: AuthUser, leconId: string): Promise<QuestionQuizEleve[]> {
    const u = await this.ligne(user, leconId);
    if (u.statut !== 'EN_COURS') throw new ForbiddenException('Cette unité est déjà réussie.');
    if (!u.relueLe)
      throw new ForbiddenException({
        code: 'RELECTURE_REQUISE',
        message: 'Relis d’abord la leçon avant le quiz.',
      });
    if (Array.isArray(u.quiz)) return (u.quiz as unknown as QuestionStockee[]).map(publique);
    const banque = await this.banque(user, leconId);
    if (banque.length < MIN_QUESTIONS) throw new ForbiddenException('Quiz indisponible.');
    const quiz = melanger(banque)
      .slice(0, QUIZ_RATTRAPAGE_QUESTIONS)
      .map((q, i) => preparer(q, `q${i + 1}`));
    await this.db(user).uniteARevoir.update({
      where: { id: u.id },
      data: { quiz: quiz as unknown as Prisma.InputJsonValue, version: { increment: 1 } },
    });
    return quiz.map(publique);
  }

  /** Correction côté serveur. Réussite : l'unité est rouverte. Échec : il faut relire puis recommencer. */
  async corrigerQuiz(user: AuthUser, leconId: string, dto: ReponsesQuiz): Promise<CorrectionQuiz> {
    const u = await this.ligne(user, leconId);
    if (u.statut !== 'EN_COURS' || !Array.isArray(u.quiz))
      throw new ForbiddenException('Aucun quiz en cours.');
    const quiz = u.quiz as unknown as QuestionStockee[];
    const rep = new Map(dto.reponses.map((r) => [r.id, new Set(r.choix)]));
    const erreurs: CorrectionQuiz['erreurs'] = [];
    let bonnes = 0;
    for (const q of quiz) {
      const choisi = rep.get(q.id) ?? new Set<number>();
      const juste = choisi.size === q.bonnes.length && q.bonnes.every((b) => choisi.has(b));
      if (juste) bonnes++;
      else erreurs.push({ id: q.id, enonce: q.enonce, explication: q.explication });
    }
    const score = Math.round((bonnes / quiz.length) * 100);
    const seuil = await this.seuilPct(user.etablissementId);
    const reussi = score >= seuil;
    await this.db(user).uniteARevoir.update({
      where: { id: u.id },
      data: {
        tentativesQuiz: { increment: 1 },
        meilleurScore: Math.max(u.meilleurScore ?? 0, score),
        quiz: Prisma.DbNull,
        ...(reussi
          ? { statut: 'REUSSIE', reussieLe: new Date() }
          : { relueLe: null, ouvertLe: new Date() }),
        version: { increment: 1 },
      },
    });
    return { score, seuil, reussi, erreurs };
  }
}
