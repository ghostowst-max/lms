import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ACTIVITE_MAX_TENTATIVES, CreerJeu, ReponseActiviteDto, Tentative } from '@lms/shared';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/auth-user';
import { PrismaService } from '../prisma/prisma.service';
import { StockageService } from '../stockage/stockage.service';
import { UnitesARevoirService } from './unites-a-revoir.service';
import { TenantClient } from '../prisma/tenant';
import { CoursService } from './cours.service';
import { classesDeEleve, lienPourEleve } from './visibilite';
import { estCorrecte, questionsDuLivre } from './zones-livre';

/**
 * « Let's play » : jeux HTML autonomes rattachés à un cours.
 * Droits = ceux du cours (lire : liste et contenu ; écrire : ajout et suppression) ;
 * un élève les voit dès que le cours est publié pour l'une de ses classes.
 * Le HTML n'est renvoyé que dans du JSON : l'API ne le sert jamais comme page.
 */
@Injectable()
export class JeuxService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cours: CoursService,
    private readonly audit: AuditService,
    private readonly stockage: StockageService,
    private readonly unites: UnitesARevoirService,
  ) {}

  private db(user: AuthUser): TenantClient {
    return this.prisma.tenant(user.etablissementId);
  }

  /** Lecture autorisée : cours visible par l'élève, ou droit de lecture du personnel (sinon 404). */
  private async peutLire(user: AuthUser, coursId: string): Promise<void> {
    if (user.role !== 'ELEVE') {
      await this.cours.acces(user, coursId, 'lire');
      return;
    }
    const visible = await this.db(user).cours.findFirst({
      where: {
        id: coursId,
        statut: 'PUBLIE',
        publieLe: { lte: new Date() },
        classes: classesDeEleve(user.id),
      },
      select: { id: true },
    });
    if (!visible) throw new NotFoundException('Cours introuvable');
  }

  /** Comme `peutLire`, plus l'élève à qui l'activité a été donnée par un lien. */
  private async peutOuvrir(user: AuthUser, jeu: { id: string; coursId: string }): Promise<void> {
    if (user.role === 'ELEVE') {
      const donne = await this.db(user).jeu.findFirst({
        where: { id: jeu.id, liens: lienPourEleve(user.id) },
        select: { id: true },
      });
      if (donne) return;
    }
    await this.peutLire(user, jeu.coursId);
  }

  async lister(user: AuthUser, coursId: string) {
    await this.peutLire(user, coursId);
    return this.db(user).jeu.findMany({
      where: { coursId, integre: false },
      orderBy: { ordre: 'asc' },
      select: { id: true, titre: true, description: true },
    });
  }

  async lire(user: AuthUser, id: string) {
    const jeu = await this.db(user).jeu.findFirst({ where: { id } });
    if (!jeu) throw new NotFoundException('Jeu introuvable');
    try {
      await this.peutOuvrir(user, jeu);
    } catch {
      throw new NotFoundException('Jeu introuvable'); // ne pas révéler l'existence du jeu
    }
    return {
      id: jeu.id,
      coursId: jeu.coursId,
      titre: jeu.titre,
      description: jeu.description,
      // pages et audios des livres : adresses signées de courte durée (fichiers non publics)
      html: this.stockage.signerRessources(jeu.html),
    };
  }

  async creer(user: AuthUser, coursId: string, dto: CreerJeu, integre = false) {
    await this.cours.acces(user, coursId, 'ajouter');
    const db = this.db(user);
    const dernier = await db.jeu.findFirst({
      where: { coursId },
      orderBy: { ordre: 'desc' },
      select: { ordre: true },
    });
    const jeu = await db.jeu.create({
      data: {
        etablissementId: user.etablissementId,
        coursId,
        auteurId: user.id,
        titre: dto.titre,
        description: dto.description || null,
        html: dto.html,
        integre,
        ordre: (dernier?.ordre ?? -1) + 1,
      },
    });
    await this.log(user, 'JEU_CREATE', jeu.id, coursId);
    return { id: jeu.id, titre: jeu.titre, description: jeu.description };
  }

  async supprimer(user: AuthUser, id: string): Promise<void> {
    const db = this.db(user);
    const jeu = await db.jeu.findFirst({ where: { id }, select: { coursId: true } });
    if (!jeu) throw new NotFoundException('Jeu introuvable');
    await this.cours.acces(user, jeu.coursId, 'ecrire');
    await db.jeu.update({
      where: { id },
      data: { deletedAt: new Date(), version: { increment: 1 } },
    });
    await this.log(user, 'JEU_DELETE', id, jeu.coursId);
  }

  // -------------------------------------------------------------------------
  // Réponses des élèves (zones des livres, questions des pages d'exercices)
  // -------------------------------------------------------------------------

  /** Activité lisible par l'appelant (mêmes règles que `lire`), sinon 404. Aussi pour l'IA. */
  async activite(user: AuthUser, jeuId: string) {
    const jeu = await this.db(user).jeu.findFirst({
      where: { id: jeuId },
      select: { id: true, coursId: true, titre: true, html: true },
    });
    if (!jeu) throw new NotFoundException('Jeu introuvable');
    try {
      await this.peutOuvrir(user, jeu);
    } catch {
      throw new NotFoundException('Jeu introuvable');
    }
    return jeu;
  }

  /** Réponses de l'élève connecté (pour restaurer l'activité). */
  async maReponse(user: AuthUser, jeuId: string) {
    await this.activite(user, jeuId);
    const r = await this.db(user).reponseActivite.findFirst({
      where: { jeuId, eleveId: user.id },
      select: { etat: true, updatedAt: true },
    });
    return { etat: (r?.etat ?? {}) as Record<string, string>, updatedAt: r?.updatedAt ?? null };
  }

  /**
   * Enregistre les réponses de l'élève : `etat` remplace l'état des zones, `tentatives` est
   * ajouté au journal en une seule requête SQL (pas de perte sous envois concurrents) et le
   * journal est borné aux ACTIVITE_MAX_TENTATIVES plus récentes.
   */
  async enregistrerReponse(user: AuthUser, jeuId: string, dto: ReponseActiviteDto) {
    await this.activite(user, jeuId);
    const db = this.db(user);
    const cle = { jeuId_eleveId: { jeuId, eleveId: user.id } };
    const ligne = async () =>
      db.reponseActivite.upsert({
        where: cle,
        create: {
          etablissementId: user.etablissementId,
          jeuId,
          eleveId: user.id,
          etat: dto.etat ?? {},
        },
        update: dto.etat ? { etat: dto.etat, version: { increment: 1 } } : {},
        select: { id: true },
      });
    let r: { id: string };
    try {
      r = await ligne();
    } catch (e) {
      // Deux premiers envois simultanés : le second voit la contrainte unique, on rejoue.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
        r = await ligne();
      else throw e;
    }
    if (dto.tentatives?.length) {
      const t = new Date().toISOString();
      const ajout = JSON.stringify(dto.tentatives.map((x) => ({ ...x, t })));
      // Requête brute : établissement filtré explicitement (le client cloisonné ne s'applique pas).
      await this.prisma.$executeRaw`
        UPDATE "ReponseActivite" SET
          "tentatives" = (
            SELECT COALESCE(jsonb_agg(e ORDER BY n), '[]'::jsonb) FROM (
              SELECT e, n FROM jsonb_array_elements("tentatives" || ${ajout}::jsonb)
                WITH ORDINALITY AS x(e, n)
              ORDER BY n DESC LIMIT ${ACTIVITE_MAX_TENTATIVES}
            ) s
          ),
          "version" = "version" + 1,
          "updatedAt" = now()
        WHERE "id" = ${r.id}::uuid AND "etablissementId" = ${user.etablissementId}::uuid`;
      // Score final d'une activité (« Résultat : … (NN %) ») sous le seuil : unité à revoir.
      for (const x of dto.tentatives) {
        const m = x.q.startsWith('Résultat :') ? /\((\d{1,3}) %\)\s*$/.exec(x.r) : null;
        if (m) await this.unites.signalerResultat(user, jeuId, Math.min(100, Number(m[1])));
      }
    }
  }

  /**
   * Vue enseignant : élèves des classes ciblées par le cours (et tout élève ayant déjà répondu),
   * leurs réponses et, pour un livre, la correction zone par zone.
   */
  async reponses(user: AuthUser, jeuId: string) {
    const db = this.db(user);
    const jeu = await db.jeu.findFirst({
      where: { id: jeuId },
      select: { id: true, coursId: true, titre: true, html: true },
    });
    if (!jeu) throw new NotFoundException('Jeu introuvable');
    try {
      await this.cours.acces(user, jeu.coursId, 'lire');
    } catch {
      throw new NotFoundException('Jeu introuvable');
    }
    const [inscriptions, lignes] = await Promise.all([
      db.inscription.findMany({
        where: {
          active: true,
          classe: {
            deletedAt: null,
            OR: [
              { coursClasses: { some: { coursId: jeu.coursId } } },
              { liensActivites: { some: { jeuId, deletedAt: null } } },
            ],
          },
          eleve: { deletedAt: null },
        },
        select: {
          eleve: { select: { id: true, prenom: true, nom: true } },
          classe: { select: { nom: true } },
        },
      }),
      db.reponseActivite.findMany({
        where: { jeuId },
        select: {
          eleveId: true,
          etat: true,
          tentatives: true,
          updatedAt: true,
          eleve: { select: { id: true, prenom: true, nom: true } },
        },
      }),
    ]);
    const questions = questionsDuLivre(jeu.html);
    const parEleve = new Map(lignes.map((l) => [l.eleveId, l]));
    const eleves = new Map<string, { prenom: string; nom: string; classe: string | null }>();
    for (const i of inscriptions)
      eleves.set(i.eleve.id, { prenom: i.eleve.prenom, nom: i.eleve.nom, classe: i.classe.nom });
    for (const l of lignes)
      if (!eleves.has(l.eleveId))
        eleves.set(l.eleveId, { prenom: l.eleve.prenom, nom: l.eleve.nom, classe: null });

    const resultat = [...eleves.entries()].map(([id, e]) => {
      const l = parEleve.get(id);
      const etat = (l?.etat ?? {}) as Record<string, string>;
      const tentatives = (Array.isArray(l?.tentatives) ? l.tentatives : []) as Tentative[];
      let score: { bonnes: number; corrigees: number; repondues: number } | null = null;
      if (questions) {
        score = { bonnes: 0, corrigees: 0, repondues: 0 };
        for (const q of questions) {
          if (etat[q.cle]) score.repondues++;
          const ok = estCorrecte(q, etat[q.cle]);
          if (ok !== null) score.corrigees++;
          if (ok) score.bonnes++;
        }
      } else if (tentatives.length) {
        const notees = tentatives.filter((x) => x.ok !== null);
        score = {
          bonnes: notees.filter((x) => x.ok).length,
          corrigees: notees.length,
          repondues: tentatives.length,
        };
      }
      return { id, ...e, majLe: l?.updatedAt ?? null, etat, tentatives, score };
    });
    resultat.sort((x, y) => `${x.nom} ${x.prenom}`.localeCompare(`${y.nom} ${y.prenom}`, 'fr'));
    return {
      jeu: { id: jeu.id, coursId: jeu.coursId, titre: jeu.titre },
      questions,
      eleves: resultat,
    };
  }

  private log(user: AuthUser, action: string, id: string, coursId: string) {
    return this.audit.log({
      etablissementId: user.etablissementId,
      acteurId: user.id,
      action,
      cibleType: 'Jeu',
      cibleId: id,
      details: { coursId },
    });
  }
}
