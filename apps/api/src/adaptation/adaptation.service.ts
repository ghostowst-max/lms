import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  contenuExerciceSchema,
  type MaitriseNotion,
  type OralIa,
  type oralSchema,
  type RecommandationsNotion,
  type RemarquesIa,
  type RemediationIa,
  type Tentative,
} from '@lms/shared';
import type { z } from 'zod';
import { AuthUser } from '../common/auth-user';
import { JeuxService } from '../cours/jeux.service';
import { questionsDuLivre } from '../cours/zones-livre';
import { FonctionIA, IaService, UsageIA } from '../ia/ia.service';
import { bonneReponse, reponseEleve } from '../ia/reponses-texte';
import { PrismaService } from '../prisma/prisma.service';
import { StatistiquesService } from '../statistiques/statistiques.service';
import { pointsActivite, QuestionActivite, questionsActivite } from './activites';
import { calculerMaitrise, notionDe, PREFIXE_NOTION, ReponseNotee } from './maitrise';
import { CandidatActivite, CandidatExercice, CandidatLecon, recommander } from './recommandations';
import { classesDeEleve } from '../cours/visibilite';

/** Quotas quotidiens des appels IA déclenchés par un élève (protègent le budget). */
export const QUOTAS_ELEVE = { REMEDIATION: 10, EXPLICATION: 20, ORAL: 40 } as const;
/** Nombre maximal de réponses lues pour le calcul (les plus récentes). */
const MAX_TRACES = 400;

/** Réponse d'un élève prête pour la maîtrise et pour l'IA (textes lisibles, sans identité). */
interface ReponseLisible extends ReponseNotee {
  enonce: string;
  bonne: string | null;
  rep: string | null;
}

export interface Explication {
  explication: string;
  astuce: string;
  encouragement: string;
}

const debutDuJour = () => {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
};

/**
 * Moteur d'adaptation et IA « côté élève » : maîtrise de chaque notion à partir de TOUTES ses
 * réponses (exercices des devoirs, de l'entraînement et des leçons ; activités, livres et jeux),
 * remédiation sur une notion, explication d'une réponse, bilan d'une activité ; remarques de l'IA
 * sur une activité pour le personnel. Les données envoyées au modèle ne contiennent ni nom ni
 * identifiant d'élève.
 */
@Injectable()
export class AdaptationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stats: StatistiquesService,
    private readonly ia: IaService,
    private readonly jeux: JeuxService,
  ) {}

  // ---------------------------------------------------------------- lecture des réponses

  /** Réponses notées d'un élève (dans les matières visibles), avec leur notion. */
  private async reponses(
    etablissementId: string,
    eleveId: string,
    matieres: string[] | null,
  ): Promise<ReponseLisible[]> {
    const db = this.prisma.tenant(etablissementId);
    const [traces, activites] = await Promise.all([
      db.traceApprentissage.findMany({
        where: { eleveId, ...(matieres ? { exercice: { matiereId: { in: matieres } } } : {}) },
        orderBy: { repondueLe: 'desc' },
        take: MAX_TRACES,
        select: {
          devoirId: true,
          exerciceId: true,
          resultat: true,
          score: true,
          repondueLe: true,
          reponse: true,
          exercice: { select: { titre: true, tags: true, matiere: { select: { nom: true } } } },
          exerciceVersion: { select: { enonce: true, contenu: true } },
          evaluations: { orderBy: { createdAt: 'desc' }, take: 1, select: { points: true } },
        },
      }),
      db.reponseActivite.findMany({
        where: {
          eleveId,
          jeu: { deletedAt: null, ...(matieres ? { cours: { matiereId: { in: matieres } } } : {}) },
        },
        select: {
          etat: true,
          tentatives: true,
          updatedAt: true,
          jeu: {
            select: {
              titre: true,
              html: true,
              cours: { select: { matiere: { select: { nom: true } } } },
            },
          },
        },
      }),
    ]);
    // Réponse ouverte corrigée par l'enseignant : points / barème de l'exercice dans le devoir.
    const evaluees = traces.filter((t) => t.evaluations.length && t.devoirId);
    const items = evaluees.length
      ? await db.devoirExercice.findMany({
          where: {
            OR: evaluees.map((t) => ({ devoirId: t.devoirId!, exerciceId: t.exerciceId })),
          },
          select: { devoirId: true, exerciceId: true, points: true },
        })
      : [];
    const depuisTraces = traces.flatMap((t): ReponseLisible[] => {
      let score: number | null = t.resultat === 'EN_ATTENTE' ? null : t.score;
      const ev = t.evaluations[0];
      if (ev && t.devoirId) {
        const it = items.find((i) => i.devoirId === t.devoirId && i.exerciceId === t.exerciceId);
        if (it && it.points > 0) score = Math.min(1, ev.points / it.points);
      }
      if (score === null) return []; // en attente de correction : ne compte pas encore
      return [
        {
          notion: notionDe(t.exercice),
          matiere: t.exercice.matiere.nom,
          score,
          date: t.repondueLe,
          enonce: t.exerciceVersion.enonce,
          bonne: bonneReponse(t.exerciceVersion.contenu),
          rep: reponseEleve(t.exerciceVersion.contenu, t.reponse),
        },
      ];
    });
    // Activités, livres, jeux : une notion par activité (son titre).
    const depuisActivites = activites.flatMap((a): ReponseLisible[] => {
      const etat = (a.etat ?? {}) as Record<string, string>;
      const tent = (Array.isArray(a.tentatives) ? a.tentatives : []) as Tentative[];
      const qs = questionsDuLivre(a.jeu.html);
      const erreurs = questionsActivite(qs, etat, tent).filter((q) => q.resultat === 'INCORRECT');
      return pointsActivite(qs, etat, tent, a.updatedAt).map((p, i) => ({
        notion: a.jeu.titre,
        matiere: a.jeu.cours.matiere.nom,
        score: p.score,
        date: p.date,
        // Les erreurs servent d'exemples à la remédiation (rattachées aux premiers points).
        enonce: erreurs[i]?.enonce ?? '',
        bonne: erreurs[i]?.bonne ?? null,
        rep: erreurs[i]?.rep ?? null,
      }));
    });
    return [...depuisTraces, ...depuisActivites];
  }

  private async maitrise(etablissementId: string, eleveId: string, matieres: string[] | null) {
    const r = await this.reponses(etablissementId, eleveId, matieres);
    return calculerMaitrise(
      r.map(({ notion, matiere, score, date }): ReponseNotee => ({ notion, matiere, score, date })),
    );
  }

  // ---------------------------------------------------------------- quotas et contexte

  private async utilisesAujourdhui(user: AuthUser, fonction: FonctionIA) {
    return this.prisma.tenant(user.etablissementId).appelIA.count({
      where: { utilisateurId: user.id, fonction, statut: 'OK', createdAt: { gte: debutDuJour() } },
    });
  }

  private async verifierQuota(user: AuthUser, fonction: keyof typeof QUOTAS_ELEVE) {
    if ((await this.utilisesAujourdhui(user, fonction)) >= QUOTAS_ELEVE[fonction])
      throw new HttpException(
        { code: 'QUOTA_JOUR', message: 'Quota d’aide de l’IA atteint pour aujourd’hui.' },
        HttpStatus.TOO_MANY_REQUESTS,
      );
  }

  // ---------------------------------------------------------------- recommandations

  /**
   * Leçons, exercices et activités DÉJÀ sur la plateforme à proposer pour les notions à revoir et
   * en cours : seulement ce que l'élève peut ouvrir (cours publiés pour sa classe, exercices en
   * entraînement libre de son niveau ou incrustés dans ces leçons), dans les matières visibles.
   * Sans IA : correspondance par étiquette `notion:` puis par titre (`recommandations.ts`).
   */
  private async recommandations(
    etablissementId: string,
    eleveId: string,
    notions: MaitriseNotion[],
    matieres: string[] | null,
  ): Promise<RecommandationsNotion[]> {
    const cibles = notions.filter((n) => n.niveau !== 'MAITRISE');
    if (!cibles.length) return [];
    const db = this.prisma.tenant(etablissementId);
    const coursVisible = {
      statut: 'PUBLIE' as const,
      deletedAt: null,
      publieLe: { lte: new Date() },
      classes: classesDeEleve(eleveId),
      ...(matieres ? { matiereId: { in: matieres } } : {}),
    };
    const niveaux = await db.inscription.findMany({
      where: { eleveId, active: true },
      select: { classe: { select: { niveauId: true } } },
    });
    const [lecons, libres, jeux] = await Promise.all([
      db.lecon.findMany({
        where: { versionPublieeId: { not: null }, cours: coursVisible },
        take: 3000,
        select: {
          id: true,
          titre: true,
          coursId: true,
          chapitre: { select: { titre: true } },
          cours: { select: { titre: true, matiere: { select: { nom: true } } } },
          progressions: { where: { eleveId }, select: { termine: true } },
          exercices: {
            where: { exercice: { statut: 'PUBLIE', deletedAt: null } },
            select: {
              exercice: {
                select: { id: true, titre: true, tags: true, matiere: { select: { nom: true } } },
              },
            },
          },
        },
      }),
      db.exercice.findMany({
        where: {
          statut: 'PUBLIE',
          entrainement: true,
          niveauId: { in: niveaux.map((n) => n.classe.niveauId) },
          ...(matieres ? { matiereId: { in: matieres } } : {}),
        },
        take: 3000,
        select: { id: true, titre: true, tags: true, matiere: { select: { nom: true } } },
      }),
      db.jeu.findMany({
        where: { integre: false, deletedAt: null, cours: coursVisible },
        take: 500,
        select: {
          id: true,
          titre: true,
          coursId: true,
          cours: { select: { titre: true, matiere: { select: { nom: true } } } },
        },
      }),
    ]);
    const candidatsLecons: CandidatLecon[] = lecons.map((l) => ({
      id: l.id,
      coursId: l.coursId,
      coursTitre: l.cours.titre,
      titre: l.titre,
      chapitre: l.chapitre.titre,
      matiere: l.cours.matiere.nom,
      notions: l.exercices.flatMap((x) =>
        x.exercice.tags
          .filter((t) => t.startsWith(PREFIXE_NOTION))
          .map((t) => t.slice(PREFIXE_NOTION.length)),
      ),
      terminee: l.progressions[0]?.termine ?? false,
    }));
    // Incrustés d'abord, puis entraînement libre : en double, la version libre l'emporte.
    const bruts = [
      ...lecons.flatMap((l) =>
        l.exercices.map((x) => ({
          ...x.exercice,
          leconId: l.id as string | null,
          coursTitre: l.cours.titre as string | null,
        })),
      ),
      ...libres.map((e) => ({ ...e, leconId: null, coursTitre: null })),
    ];
    const derniers = new Map<string, string>();
    if (bruts.length) {
      const traces = await db.traceApprentissage.findMany({
        where: { eleveId, exerciceId: { in: [...new Set(bruts.map((e) => e.id))] } },
        orderBy: { repondueLe: 'desc' },
        take: 2000,
        select: { exerciceId: true, resultat: true },
      });
      for (const t of traces)
        if (!derniers.has(t.exerciceId)) derniers.set(t.exerciceId, t.resultat);
    }
    const candidatsExercices: CandidatExercice[] = bruts.map((e) => ({
      id: e.id,
      titre: e.titre,
      tags: e.tags,
      matiere: e.matiere.nom,
      leconId: e.leconId,
      coursTitre: e.coursTitre,
      dernier: derniers.get(e.id) ?? null,
    }));
    const candidatsActivites: CandidatActivite[] = jeux.map((j) => ({
      id: j.id,
      coursId: j.coursId,
      coursTitre: j.cours.titre,
      titre: j.titre,
      matiere: j.cours.matiere.nom,
    }));
    return cibles.map((n) =>
      recommander(n, candidatsLecons, candidatsExercices, candidatsActivites),
    );
  }

  private async niveauEleve(etablissementId: string, eleveId: string) {
    const ins = await this.prisma.tenant(etablissementId).inscription.findFirst({
      where: { eleveId, active: true },
      select: { classe: { select: { niveau: { select: { nom: true } } } } },
    });
    return ins?.classe.niveau.nom.slice(0, 40);
  }

  // ---------------------------------------------------------------- maîtrise

  /** Élève : sa propre maîtrise, toutes matières, et ce qu'il lui reste d'aide IA aujourd'hui. */
  async moi(user: AuthUser): Promise<{
    notions: MaitriseNotion[];
    recommandations: RecommandationsNotion[];
    remediationsRestantes: number;
    explicationsRestantes: number;
  }> {
    const [notions, rem, exp] = await Promise.all([
      this.maitrise(user.etablissementId, user.id, null),
      this.utilisesAujourdhui(user, 'REMEDIATION'),
      this.utilisesAujourdhui(user, 'EXPLICATION'),
    ]);
    return {
      notions,
      recommandations: await this.recommandations(user.etablissementId, user.id, notions, null),
      remediationsRestantes: Math.max(0, QUOTAS_ELEVE.REMEDIATION - rem),
      explicationsRestantes: Math.max(0, QUOTAS_ELEVE.EXPLICATION - exp),
    };
  }

  /** Personnel : même périmètre que les statistiques (classe visible, matières affectées). */
  async eleve(user: AuthUser, classeId: string, eleveId: string) {
    const { matieres } = await this.stats.perimetre(user, classeId);
    const inscrit = await this.prisma.tenant(user.etablissementId).inscription.count({
      where: { classeId, eleveId, active: true },
    });
    if (!inscrit) throw new NotFoundException('Élève introuvable');
    const notions = await this.maitrise(user.etablissementId, eleveId, matieres);
    return {
      notions,
      recommandations: await this.recommandations(user.etablissementId, eleveId, notions, matieres),
    };
  }

  // ---------------------------------------------------------------- remédiation

  /** Élève : remédiation IA sur une de SES notions (erreurs récentes envoyées sans identité). */
  async remediation(user: AuthUser, notion: string) {
    await this.verifierQuota(user, 'REMEDIATION');
    const toutes = await this.reponses(user.etablissementId, user.id, null);
    const cle = notion.trim().toLowerCase();
    const siennes = toutes.filter((r) => r.notion.toLowerCase() === cle);
    if (!siennes.length) throw new NotFoundException('Notion introuvable');
    const erreurs = siennes
      .filter((r) => r.score < 1 && r.enonce)
      .slice(0, 6)
      .map((r) => ({
        enonce: r.enonce.slice(0, 2000),
        bonne_reponse: r.bonne?.slice(0, 1000) ?? null,
        reponse_eleve: r.rep?.slice(0, 2000) ?? null,
      }));
    const niveau = await this.niveauEleve(user.etablissementId, user.id);
    const res = await this.ia.appeler<{ resultat: RemediationIa; usage: UsageIA }>(
      user,
      'REMEDIATION',
      '/v1/remediation',
      {
        notion: siennes[0]!.notion.slice(0, 120),
        matiere: siennes[0]!.matiere.slice(0, 100),
        ...(niveau ? { niveau } : {}),
        erreurs,
      },
    );
    return { ...res.resultat, notion: siennes[0]!.notion };
  }

  // ---------------------------------------------------------------- entraînement oral

  /** Tours de parole restants aujourd'hui (élève) ; `null` = sans quota (personnel qui essaie). */
  async oralRestants(user: AuthUser) {
    if (user.role !== 'ELEVE') return { restants: null };
    return {
      restants: Math.max(0, QUOTAS_ELEVE.ORAL - (await this.utilisesAujourdhui(user, 'ORAL'))),
    };
  }

  /**
   * Un tour de parole : l'enregistrement est transmis au service IA (transcription, réponse du
   * tuteur, correction de lecture) puis oublié — ni l'audio ni la transcription ne sont stockés.
   */
  async oral(user: AuthUser, dto: z.output<typeof oralSchema>) {
    if (user.role === 'ELEVE') await this.verifierQuota(user, 'ORAL');
    const niveau =
      user.role === 'ELEVE' ? await this.niveauEleve(user.etablissementId, user.id) : undefined;
    const r = await this.ia.appeler<{ resultat: OralIa; usage: UsageIA }>(
      user,
      'ORAL',
      '/v1/oral',
      {
        mode: dto.mode,
        langue: dto.langue,
        audio_b64: dto.audio,
        mime: dto.mime,
        ...(dto.sujet ? { sujet: dto.sujet } : {}),
        ...(dto.mode === 'LECTURE' ? { texte_lecture: dto.texte } : {}),
        ...(niveau ? { niveau } : {}),
        historique: dto.historique.slice(-12),
      },
    );
    return { ...r.resultat, ...(await this.oralRestants(user)) };
  }

  // ---------------------------------------------------------------- explication d'une réponse

  /** Élève : l'IA explique SA réponse à un exercice (pourquoi, astuce) ; avis sans note si ouverte. */
  async expliquerTrace(user: AuthUser, traceId: string): Promise<Explication> {
    const db = this.prisma.tenant(user.etablissementId);
    const t = await db.traceApprentissage.findFirst({
      where: { id: traceId, eleveId: user.id },
      select: {
        resultat: true,
        reponse: true,
        exercice: { select: { type: true, matiere: { select: { nom: true } } } },
        exerciceVersion: { select: { enonce: true, contenu: true } },
      },
    });
    if (!t) throw new NotFoundException('Réponse introuvable');
    await this.verifierQuota(user, 'EXPLICATION');
    const c = contenuExerciceSchema.safeParse(t.exerciceVersion.contenu);
    const bonne =
      c.success && c.data.type === 'OUVERTE'
        ? c.data.criteres.join(' ; ') || null
        : bonneReponse(t.exerciceVersion.contenu);
    const niveau = await this.niveauEleve(user.etablissementId, user.id);
    const r = await this.ia.appeler<{ resultat: Explication; usage: UsageIA }>(
      user,
      'EXPLICATION',
      '/v1/expliquer',
      {
        enonce: t.exerciceVersion.enonce.slice(0, 4000) || '(énoncé absent)',
        type: t.exercice.type,
        ...(bonne ? { bonne_reponse: bonne.slice(0, 2000) } : {}),
        reponse_eleve: reponseEleve(t.exerciceVersion.contenu, t.reponse)?.slice(0, 4000) ?? '',
        resultat: t.resultat,
        matiere: t.exercice.matiere.nom.slice(0, 100),
        ...(niveau ? { niveau } : {}),
      },
    );
    return r.resultat;
  }

  // ---------------------------------------------------------------- activités, livres, jeux

  /** Remarques de l'IA à partir des réponses d'une activité (sans identité). */
  private async remarques(
    user: AuthUser,
    titre: string,
    liste: QuestionActivite[],
    niveau: string | undefined,
  ) {
    if (!liste.length)
      throw new BadRequestException({ code: 'RIEN_RENDU', message: 'Aucune réponse à analyser.' });
    const corrigees = liste.filter((q) => q.resultat !== 'EN_ATTENTE');
    const r = await this.ia.appeler<{ resultat: RemarquesIa; usage: UsageIA }>(
      user,
      user.role === 'ELEVE' ? 'EXPLICATION' : 'CORRECTION',
      '/v1/remarques',
      {
        titre: titre.slice(0, 200),
        ...(niveau ? { niveau } : {}),
        total: corrigees.filter((q) => q.resultat === 'CORRECT').length,
        sur: Math.max(1, corrigees.length),
        questions: liste.map((q, i) => ({
          numero: i + 1,
          enonce: q.enonce.slice(0, 2000),
          bonne_reponse: q.bonne?.slice(0, 1000) ?? null,
          reponse_eleve: q.rep?.slice(0, 2000) ?? null,
          resultat: q.resultat,
          points: q.resultat === 'CORRECT' ? 1 : q.resultat === 'INCORRECT' ? 0 : null,
          sur: 1,
        })),
      },
    );
    return {
      ...r,
      total: corrigees.filter((q) => q.resultat === 'CORRECT').length,
      sur: corrigees.length,
      questions: liste.map((q, i) => ({ numero: i + 1, enonce: q.enonce, resultat: q.resultat })),
    };
  }

  /** Élève : bilan de l'IA sur SES réponses à une activité, un livre ou un jeu. */
  async bilanActivite(user: AuthUser, jeuId: string) {
    const jeu = await this.jeux.activite(user, jeuId); // mêmes droits que l'ouverture (sinon 404)
    const r = await this.prisma.tenant(user.etablissementId).reponseActivite.findFirst({
      where: { jeuId, eleveId: user.id },
      select: { etat: true, tentatives: true },
    });
    const liste = questionsActivite(
      questionsDuLivre(jeu.html),
      (r?.etat ?? {}) as Record<string, string>,
      (Array.isArray(r?.tentatives) ? r.tentatives : []) as Tentative[],
    );
    if (liste.length) await this.verifierQuota(user, 'EXPLICATION');
    return this.remarques(
      user,
      jeu.titre,
      liste,
      await this.niveauEleve(user.etablissementId, user.id),
    );
  }

  /** Personnel : remarques de l'IA sur les réponses d'un élève à une activité (droits du cours). */
  async remarquesActivite(user: AuthUser, jeuId: string, eleveId: string) {
    const vue = await this.jeux.reponses(user, jeuId); // lecture du cours requise, sinon 404
    const e = vue.eleves.find((x) => x.id === eleveId);
    if (!e) throw new NotFoundException('Élève introuvable');
    const liste = questionsActivite(vue.questions, e.etat, e.tentatives);
    return {
      ...(await this.remarques(
        user,
        vue.jeu.titre,
        liste,
        await this.niveauEleve(user.etablissementId, eleveId),
      )),
      eleve: { prenom: e.prenom, nom: e.nom },
    };
  }
}
