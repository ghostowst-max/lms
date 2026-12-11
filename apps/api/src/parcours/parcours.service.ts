import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AlerteLacune, ReglagesParcoursInput } from '@lms/shared';
import { AuthUser } from '../common/auth-user';
import { AuditService } from '../audit/audit.service';
import { classesDeEleve } from '../cours/visibilite';
import { LiensAutoService } from './liens-auto.service';
import { PrismaService } from '../prisma/prisma.service';
import type { TenantClient } from '../prisma/tenant';
import { maitriseCompetences } from '../statistiques/analyses';
import {
  CompetenceGraphe,
  Raison,
  Reglages,
  StatutCours,
  competencesLiees,
  construireParcours,
  dateRevision,
  decisionCours,
  evaluerMaitriseCours,
  parcoursUtilisable,
  reglagesParDefaut,
  resultatEvaluation,
  revisionSuivante,
} from './moteur';

export interface Maitrise {
  taux: number;
  reponses: number;
}

export interface EtatCours {
  coursId: string;
  titre: string;
  statut: StatutCours;
  raisons: Raison[];
  /** Le cours lui-même est maîtrisé (score + compétences indispensables). */
  maitrise: boolean;
  raisonsMaitrise: Raison[];
  /** Moyenne 0-1 des exercices du cours (null si le cours n'en a pas). */
  score: number | null;
  deblocageManuel: boolean;
  aDesPrerequis: boolean;
}

/**
 * Parcours adaptatif : lit les résultats réels (traces corrigées par le SERVEUR), calcule la
 * maîtrise par compétence, verrouille/déverrouille les cours selon des prérequis déclarés,
 * construit les parcours de remédiation et planifie les révisions. Aucune IA, aucun service externe.
 */
@Injectable()
export class ParcoursService {
  private readonly log = new Logger('Parcours');

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly liensAuto: LiensAutoService,
  ) {}

  db(etablissementId: string): TenantClient {
    return this.prisma.tenant(etablissementId);
  }

  // ---------------------------------------------------------------- réglages

  async reglages(etablissementId: string): Promise<Reglages> {
    const r = await this.db(etablissementId).parcoursReglages.findFirst();
    const d = reglagesParDefaut();
    return r
      ? { seuil: r.seuilMaitrise, delais: r.delaisRevisionJours, reponsesMin: r.reponsesMin }
      : d;
  }

  async modifierReglages(user: AuthUser, dto: ReglagesParcoursInput): Promise<Reglages> {
    const db = this.db(user.etablissementId);
    const avant = await this.reglages(user.etablissementId);
    const existant = await db.parcoursReglages.findFirst();
    const data = {
      seuilMaitrise: dto.seuilMaitrise,
      delaisRevisionJours: dto.delaisRevisionJours,
      reponsesMin: dto.reponsesMin,
    };
    if (existant)
      await db.parcoursReglages.update({
        where: { id: existant.id },
        data: { ...data, version: { increment: 1 } },
      });
    else
      await db.parcoursReglages.create({
        data: { ...data } as Prisma.ParcoursReglagesUncheckedCreateInput,
      });
    await this.audit.log({
      etablissementId: user.etablissementId,
      acteurId: user.id,
      action: 'PARCOURS_REGLAGES',
      cibleType: 'ParcoursReglages',
      cibleId: existant?.id ?? user.etablissementId,
      details: { avant: { ...avant }, apres: { ...dto } },
    });
    return this.reglages(user.etablissementId);
  }

  // ---------------------------------------------------------------- maîtrise par compétence

  /** Maîtrise (0-1) de chaque compétence, d'après les réponses corrigées aux exercices liés. */
  async maitrise(etablissementId: string, eleveId: string): Promise<Map<string, Maitrise>> {
    const traces = await this.db(etablissementId).traceApprentissage.findMany({
      where: {
        eleveId,
        resultat: { not: 'EN_ATTENTE' },
        exercice: { competences: { some: {} } },
      },
      select: {
        score: true,
        repondueLe: true,
        exercice: { select: { competences: { select: { competenceId: true } } } },
      },
    });
    const reponses = traces.flatMap((t) =>
      t.exercice.competences.map((c) => ({
        competenceId: c.competenceId,
        score: t.score,
        date: t.repondueLe,
      })),
    );
    const m = maitriseCompetences(reponses);
    return new Map([...m].map(([id, v]) => [id, { taux: v.maitrise, reponses: v.reponses }]));
  }

  /** Graphe des compétences de l'établissement (avec niveau et matière) et de leurs prérequis. */
  async graphe(etablissementId: string) {
    const db = this.db(etablissementId);
    const [competences, liens] = await Promise.all([
      db.competence.findMany({
        select: {
          id: true,
          code: true,
          libelle: true,
          matiereId: true,
          matiere: { select: { nom: true } },
          niveau: { select: { nom: true, ordre: true } },
        },
      }),
      db.competencePrerequis.findMany({ select: { competenceId: true, prerequisId: true } }),
    ]);
    const parId = new Map<string, CompetenceGraphe>();
    const matieres = new Map<string, string>();
    for (const c of competences) {
      parId.set(c.id, {
        id: c.id,
        code: c.code,
        libelle: c.libelle,
        matiereId: c.matiereId,
        niveauOrdre: c.niveau.ordre,
        niveauNom: c.niveau.nom,
      });
      matieres.set(c.id, c.matiere.nom);
    }
    const prerequis = new Map<string, string[]>();
    for (const l of liens)
      prerequis.set(l.competenceId, [...(prerequis.get(l.competenceId) ?? []), l.prerequisId]);
    return { parId, prerequis, matieres };
  }

  // ---------------------------------------------------------------- état des cours (verrouillage)

  /** Statut de chaque cours pour l'élève, calculé côté serveur à partir de ses résultats réels. */
  async etatsCours(
    etablissementId: string,
    eleveId: string,
    coursIds: string[],
    reglages: Reglages,
    maitrise: Map<string, Maitrise>,
  ): Promise<Map<string, EtatCours>> {
    const resultat = new Map<string, EtatCours>();
    if (coursIds.length === 0) return resultat;
    const db = this.db(etablissementId);
    const liens = await db.coursPrerequis.findMany({ where: { coursId: { in: coursIds } } });
    const tous = [...new Set([...coursIds, ...liens.map((l) => l.prerequisId)])];
    const [cours, manuels] = await Promise.all([
      db.cours.findMany({
        where: { id: { in: tous } },
        select: {
          id: true,
          titre: true,
          lecons: {
            where: { deletedAt: null, versionPublieeId: { not: null } },
            select: { id: true, exercices: { select: { exerciceId: true } } },
          },
          competencesRequises: {
            where: { indispensable: true },
            select: { competenceId: true, competence: { select: { libelle: true } } },
          },
        },
      }),
      db.deblocageCours.findMany({
        where: {
          eleveId,
          coursId: { in: coursIds },
          type: { in: ['DEBLOCAGE_MANUEL', 'REVOCATION_MANUELLE'] },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: { coursId: true, type: true },
      }),
    ]);
    const exerciceIds = [
      ...new Set(
        cours.flatMap((c) => c.lecons.flatMap((l) => l.exercices.map((e) => e.exerciceId))),
      ),
    ];
    const [notes, termines, exercicesNotes] = await Promise.all([
      exerciceIds.length
        ? db.traceApprentissage.findMany({
            where: { eleveId, exerciceId: { in: exerciceIds }, resultat: { not: 'EN_ATTENTE' } },
            orderBy: [{ repondueLe: 'desc' }, { id: 'desc' }],
            select: { exerciceId: true, score: true },
          })
        : [],
      db.progressionLecture.findMany({
        where: { eleveId, coursId: { in: tous }, termine: true },
        select: { leconId: true },
      }),
      // Les réponses ouvertes attendent une correction humaine : elles ne bloquent jamais le score.
      exerciceIds.length
        ? db.exercice.findMany({
            where: { id: { in: exerciceIds }, type: { not: 'OUVERTE' } },
            select: { id: true },
          })
        : [],
    ]);
    const dernier = new Map<string, number>();
    for (const n of notes) if (!dernier.has(n.exerciceId)) dernier.set(n.exerciceId, n.score);
    const notables = new Set(exercicesNotes.map((e) => e.id));
    const finies = new Set(termines.map((t) => t.leconId));
    const manuel = new Map<string, boolean>();
    for (const m of manuels)
      if (!manuel.has(m.coursId)) manuel.set(m.coursId, m.type === 'DEBLOCAGE_MANUEL');

    const maitriseDe = new Map<
      string,
      { titre: string; score: number | null; maitrise: boolean; raisons: Raison[] }
    >();
    for (const c of cours) {
      const ids = [
        ...new Set(c.lecons.flatMap((l) => l.exercices.map((e) => e.exerciceId))),
      ].filter((id) => notables.has(id));
      const score = ids.length
        ? ids.reduce((s, id) => s + (dernier.get(id) ?? 0), 0) / ids.length
        : null;
      const e = evaluerMaitriseCours({
        score: score === null ? null : Math.round(score * 100) / 100,
        lecons: {
          total: c.lecons.length,
          terminees: c.lecons.filter((l) => finies.has(l.id)).length,
        },
        competences: c.competencesRequises.map((r) => {
          const m = maitrise.get(r.competenceId);
          return {
            id: r.competenceId,
            libelle: r.competence.libelle,
            taux: m?.taux ?? null,
            reponses: m?.reponses ?? 0,
          };
        }),
        seuil: reglages.seuil,
        reponsesMin: reglages.reponsesMin,
      });
      maitriseDe.set(c.id, {
        titre: c.titre,
        score: score === null ? null : Math.round(score * 100) / 100,
        maitrise: e.maitrise,
        raisons: e.raisons,
      });
    }
    for (const id of coursIds) {
      const soi = maitriseDe.get(id);
      if (!soi) continue;
      const prerequis = liens
        .filter((l) => l.coursId === id)
        .flatMap((l) => {
          const p = maitriseDe.get(l.prerequisId);
          return p
            ? [{ coursId: l.prerequisId, titre: p.titre, maitrise: p.maitrise, raisons: p.raisons }]
            : [];
        });
      const d = decisionCours({
        prerequis,
        deblocageManuel: manuel.get(id) === true,
        maitrise: soi.maitrise,
      });
      resultat.set(id, {
        coursId: id,
        titre: soi.titre,
        statut: d.statut,
        raisons: d.raisons,
        maitrise: soi.maitrise,
        raisonsMaitrise: soi.raisons,
        score: soi.score,
        deblocageManuel: manuel.get(id) === true,
        aDesPrerequis: prerequis.length > 0,
      });
    }
    return resultat;
  }

  /**
   * Garde d'accès : un élève ne lit jamais un cours verrouillé, même avec l'adresse directe.
   * Réponse 403 avec les raisons (le web les affiche). Sans prérequis déclaré : aucun contrôle.
   */
  async verifierAcces(user: AuthUser, coursId: string): Promise<void> {
    if (user.role !== 'ELEVE') return;
    const db = this.db(user.etablissementId);
    if ((await db.coursPrerequis.count({ where: { coursId } })) === 0) return;
    const [r, m] = await Promise.all([
      this.reglages(user.etablissementId),
      this.maitrise(user.etablissementId, user.id),
    ]);
    const etat = (await this.etatsCours(user.etablissementId, user.id, [coursId], r, m)).get(
      coursId,
    );
    if (etat?.statut === 'VERROUILLE')
      throw new ForbiddenException({
        code: 'COURS_VERROUILLE',
        message: 'Ce cours est verrouillé : termine d’abord les prérequis.',
        raisons: etat.raisons,
      });
  }

  /** Journalise les changements d'état (verrouillé ↔ ouvert) observés pour l'élève. */
  async journaliser(
    etablissementId: string,
    eleveId: string,
    etats: Map<string, EtatCours>,
  ): Promise<void> {
    const db = this.db(etablissementId);
    const ids = [...etats.values()].filter((e) => e.aDesPrerequis).map((e) => e.coursId);
    if (ids.length === 0) return;
    const derniers = await db.deblocageCours.findMany({
      where: { eleveId, coursId: { in: ids } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { coursId: true, type: true },
    });
    const dernier = new Map<string, string>();
    for (const d of derniers) if (!dernier.has(d.coursId)) dernier.set(d.coursId, d.type);
    const ferme = (t: string | undefined) =>
      t === 'VERROUILLAGE_AUTO' || t === 'REVOCATION_MANUELLE';
    for (const e of etats.values()) {
      if (!e.aDesPrerequis) continue;
      const t = dernier.get(e.coursId);
      if (e.statut === 'VERROUILLE' && !ferme(t))
        await db.deblocageCours.create({
          data: {
            eleveId,
            coursId: e.coursId,
            type: 'VERROUILLAGE_AUTO',
            raisons: e.raisons as unknown as Prisma.InputJsonValue,
          } as Prisma.DeblocageCoursUncheckedCreateInput,
        });
      else if (e.statut !== 'VERROUILLE' && ferme(t) && !e.deblocageManuel)
        await db.deblocageCours.create({
          data: {
            eleveId,
            coursId: e.coursId,
            type: 'DEBLOCAGE_AUTO',
            raisons: [] as Prisma.InputJsonValue,
          } as Prisma.DeblocageCoursUncheckedCreateInput,
        });
    }
  }

  // ---------------------------------------------------------------- lacunes et remédiation

  /** Compétences sous le seuil, avec assez de réponses pour en juger. */
  lacunesDe(
    maitrise: Map<string, Maitrise>,
    r: Reglages,
  ): { competenceId: string; taux: number; reponses: number }[] {
    return [...maitrise]
      .filter(([, m]) => m.reponses >= r.reponsesMin && m.taux < r.seuil)
      .map(([competenceId, m]) => ({ competenceId, ...m }))
      .sort((a, b) => a.taux - b.taux);
  }

  /**
   * Construit et enregistre un parcours de remédiation (anciens cours liés à la compétence,
   * exercices par difficulté, évaluation finale). Renvoie null si aucune ressource pédagogique
   * n'est associée à la compétence : on ne recommande jamais « au hasard ».
   */
  async creerParcours(
    etablissementId: string,
    eleveId: string,
    competenceId: string,
    motif: 'LACUNE' | 'REVISION_ECHOUEE' | 'DEMANDE_ELEVE',
  ): Promise<string | null> {
    const db = this.db(etablissementId);
    const actif = await db.parcoursRemediation.findFirst({
      where: { eleveId, competenceId, statut: 'EN_COURS' },
    });
    if (actif) return actif.id;
    const [r, maitrise, g] = await Promise.all([
      this.reglages(etablissementId),
      this.maitrise(etablissementId, eleveId),
      this.graphe(etablissementId),
    ]);
    if (!g.parId.has(competenceId)) return null;
    const liees = competencesLiees(competenceId, g.parId, g.prerequis, maitrise, r);
    const ids = liees.map((l) => l.competenceId);
    const maintenant = new Date();

    const [precedents, tentees, leconsDb, exercicesDb] = await Promise.all([
      db.parcoursRemediation.findMany({
        where: { eleveId, competenceId },
        select: { id: true, etapes: { select: { exerciceId: true } } },
      }),
      db.traceApprentissage.findMany({
        where: { eleveId },
        distinct: ['exerciceId'],
        select: { exerciceId: true },
      }),
      db.lecon.findMany({
        where: {
          versionPublieeId: { not: null },
          competences: { some: { competenceId: { in: ids } } },
          cours: { statut: 'PUBLIE', deletedAt: null, publieLe: { lte: maintenant } },
        },
        select: {
          id: true,
          titre: true,
          cours: { select: { titre: true, niveau: { select: { ordre: true } } } },
          competences: { where: { competenceId: { in: ids } }, select: { competenceId: true } },
        },
      }),
      db.exercice.findMany({
        where: {
          statut: 'PUBLIE',
          genere: false,
          type: { not: 'OUVERTE' },
          competences: { some: { competenceId: { in: ids } } },
        },
        select: {
          id: true,
          titre: true,
          difficulte: true,
          versionCourante: true,
          competences: { where: { competenceId: { in: ids } }, select: { competenceId: true } },
        },
      }),
    ]);

    // Exercices dont le nombre d'essais est épuisé : inutilisables dans un parcours.
    const versions = exercicesDb.length
      ? await db.exerciceVersion.findMany({
          where: { exerciceId: { in: exercicesDb.map((e) => e.id) } },
          select: { id: true, exerciceId: true, numero: true, tentativesMax: true },
        })
      : [];
    const faits = versions.length
      ? await db.traceApprentissage.groupBy({
          by: ['exerciceVersionId'],
          where: { eleveId, exerciceId: { in: exercicesDb.map((e) => e.id) } },
          _count: { _all: true },
        })
      : [];
    const nbFaits = new Map(faits.map((f) => [f.exerciceVersionId, f._count._all]));
    const epuises = new Set(
      versions
        .filter((v) => {
          const ex = exercicesDb.find((e) => e.id === v.exerciceId);
          return (
            ex?.versionCourante === v.numero &&
            v.tentativesMax !== null &&
            (nbFaits.get(v.id) ?? 0) >= v.tentativesMax
          );
        })
        .map((v) => v.exerciceId),
    );

    const evites = new Set<string>([
      ...precedents.flatMap((p) => p.etapes.flatMap((e) => (e.exerciceId ? [e.exerciceId] : []))),
      ...tentees.map((t) => t.exerciceId),
    ]);
    const etapes = construireParcours({
      lacuneId: competenceId,
      competences: g.parId,
      liees,
      lecons: leconsDb.map((l) => ({
        id: l.id,
        titre: l.titre,
        coursTitre: l.cours.titre,
        niveauOrdre: l.cours.niveau.ordre,
        competenceIds: l.competences.map((c) => c.competenceId),
      })),
      exercices: exercicesDb
        .filter((e) => !epuises.has(e.id))
        .map((e) => ({
          id: e.id,
          titre: e.titre,
          difficulte: e.difficulte,
          competenceIds: e.competences.map((c) => c.competenceId),
        })),
      evites,
    });
    if (!parcoursUtilisable(etapes)) return null;

    const parcours = await db.parcoursRemediation.create({
      data: {
        eleveId,
        competenceId,
        tentative: precedents.length + 1,
        motif,
        tauxDebut: maitrise.get(competenceId)?.taux ?? 0,
        etapes: {
          create: etapes.map((e, i) => ({
            etablissementId,
            ordre: i,
            type: e.type,
            leconId: e.leconId ?? null,
            exerciceId: e.exerciceId ?? null,
            competenceId: e.competenceId,
            difficulte: e.difficulte ?? null,
            pertinence: e.pertinence,
            raison: e.raison,
          })),
        },
      } as Prisma.ParcoursRemediationUncheckedCreateInput,
    });
    return parcours.id;
  }

  /** Bouton « Commencer la remédiation » : le serveur vérifie lui-même que la lacune existe. */
  async demarrerRemediation(user: AuthUser, competenceId: string) {
    const [r, m] = await Promise.all([
      this.reglages(user.etablissementId),
      this.maitrise(user.etablissementId, user.id),
    ]);
    const lacune = this.lacunesDe(m, r).find((l) => l.competenceId === competenceId);
    const actif = await this.db(user.etablissementId).parcoursRemediation.findFirst({
      where: { eleveId: user.id, competenceId, statut: 'EN_COURS' },
    });
    if (!lacune && !actif)
      throw new ConflictException('Aucune lacune détectée pour cette compétence');
    const id = await this.creerParcours(
      user.etablissementId,
      user.id,
      competenceId,
      'DEMANDE_ELEVE',
    );
    if (!id)
      throw new ConflictException(
        'Aucune ressource de remédiation n’est encore associée à cette compétence : préviens ton enseignant.',
      );
    return this.parcoursDetail(user, id);
  }

  async parcoursDetail(user: AuthUser, id: string) {
    const db = this.db(user.etablissementId);
    const p = await db.parcoursRemediation.findFirst({
      where: { id, eleveId: user.id },
    });
    if (!p) throw new NotFoundException('Parcours introuvable');
    return (await this.hydrater(user.etablissementId, [p.id]))[0];
  }

  /** Parcours avec libellés lisibles (compétence, leçons, exercices) pour l'affichage. */
  async hydrater(etablissementId: string, ids: string[]) {
    const db = this.db(etablissementId);
    const liste = await db.parcoursRemediation.findMany({
      where: { id: { in: ids } },
      orderBy: { createdAt: 'desc' },
      include: {
        competence: { select: { libelle: true, matiere: { select: { nom: true } } } },
        etapes: {
          orderBy: { ordre: 'asc' },
          include: {
            competence: { select: { libelle: true } },
            exercice: { select: { titre: true, type: true } },
            lecon: {
              select: {
                titre: true,
                coursId: true,
                cours: { select: { titre: true, niveau: { select: { nom: true } } } },
              },
            },
          },
        },
      },
    });
    return liste.map((p) => ({
      id: p.id,
      competenceId: p.competenceId,
      competence: p.competence.libelle,
      matiere: p.competence.matiere.nom,
      tentative: p.tentative,
      statut: p.statut,
      motif: p.motif,
      tauxDebut: p.tauxDebut,
      tauxFin: p.tauxFin,
      creeLe: p.createdAt.toISOString(),
      termineLe: p.termineLe?.toISOString() ?? null,
      etapes: p.etapes.map((e) => ({
        id: e.id,
        type: e.type,
        fait: e.faitLe !== null,
        score: e.score,
        difficulte: e.difficulte,
        raison: e.raison,
        pertinence: e.pertinence,
        competence: e.competence.libelle,
        exerciceId: e.exerciceId,
        leconId: e.leconId,
        coursId: e.lecon?.coursId ?? null,
        titre: e.exercice?.titre ?? e.lecon?.titre ?? '',
        cours: e.lecon?.cours.titre ?? null,
        niveau: e.lecon?.cours.niveau.nom ?? null,
      })),
    }));
  }

  // ---------------------------------------------------------------- boucle automatique

  /**
   * Appelé par le serveur après l'enregistrement d'une trace (jamais par le client) : met à
   * jour les étapes de remédiation, conclut l'évaluation finale, replanifie les révisions,
   * détecte les nouvelles lacunes et journalise les changements d'état des cours.
   * Une erreur ici ne doit jamais faire échouer l'enregistrement de la réponse.
   */
  async apresTrace(
    etablissementId: string,
    eleveId: string,
    exerciceId: string,
    score: number,
    resultat: string,
  ): Promise<void> {
    if (resultat === 'EN_ATTENTE') return;
    try {
      await this.boucle(etablissementId, eleveId, exerciceId, score);
    } catch (e) {
      this.log.error(`apresTrace : ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  /**
   * Après une réponse non correcte : l'élève a-t-il une lacune sur une compétence de l'exercice ?
   * Renvoie la plus faible, avec l'ancien cours le plus proche (niveau le plus bas d'abord) et la
   * ressource de révision déjà générée. Lecture seule : ne crée rien.
   */
  async alerteLacune(
    etablissementId: string,
    eleveId: string,
    exerciceId: string,
  ): Promise<AlerteLacune | null> {
    try {
      const db = this.db(etablissementId);
      const liees = await db.exerciceCompetence.findMany({
        where: { exerciceId },
        select: { competenceId: true },
      });
      if (liees.length === 0) return null;
      const [r, maitrise, g] = await Promise.all([
        this.reglages(etablissementId),
        this.maitrise(etablissementId, eleveId),
        this.graphe(etablissementId),
      ]);
      const lacune = this.lacunesDe(maitrise, r).find((l) =>
        liees.some((x) => x.competenceId === l.competenceId),
      );
      const comp = lacune ? g.parId.get(lacune.competenceId) : undefined;
      if (!lacune || !comp) return null;

      const ids = competencesLiees(lacune.competenceId, g.parId, g.prerequis, maitrise, r).map(
        (l) => l.competenceId,
      );
      const maintenant = new Date();
      const [lecons, ressource] = await Promise.all([
        db.lecon.findMany({
          where: {
            versionPublieeId: { not: null },
            competences: { some: { competenceId: { in: ids } } },
            cours: {
              statut: 'PUBLIE',
              deletedAt: null,
              publieLe: { lte: maintenant },
              classes: classesDeEleve(eleveId),
            },
          },
          select: {
            cours: {
              select: { id: true, titre: true, niveau: { select: { nom: true, ordre: true } } },
            },
          },
          take: 30,
        }),
        db.ressourceGeneree.findFirst({
          where: { eleveId, competenceId: lacune.competenceId, statut: 'PERSONNELLE' },
          orderBy: { createdAt: 'desc' },
          select: { id: true },
        }),
      ]);
      // Ancien cours : on préfère un niveau antérieur ou égal à celui de la compétence, le plus bas.
      const cours = lecons
        .map((l) => l.cours)
        .sort(
          (a, b) =>
            Number(a.niveau.ordre > comp.niveauOrdre) - Number(b.niveau.ordre > comp.niveauOrdre) ||
            a.niveau.ordre - b.niveau.ordre,
        )[0];
      return {
        competenceId: lacune.competenceId,
        competence: comp.libelle,
        matiere: g.matieres.get(lacune.competenceId) ?? '',
        niveau: comp.niveauNom,
        taux: lacune.taux,
        ancienCours: cours
          ? { coursId: cours.id, titre: cours.titre, niveau: cours.niveau.nom }
          : null,
        ressourceId: ressource?.id ?? null,
      };
    } catch (e) {
      this.log.error(`alerteLacune : ${e instanceof Error ? e.message : String(e)}`);
      return null;
    }
  }

  private async boucle(
    etablissementId: string,
    eleveId: string,
    exerciceId: string,
    score: number,
  ) {
    const db = this.db(etablissementId);
    const r = await this.reglages(etablissementId);
    const maintenant = new Date();

    // 1) Étapes de remédiation contenant cet exercice (première réponse seulement).
    const etapes = await db.remediationEtape.findMany({
      where: {
        exerciceId,
        faitLe: null,
        parcours: { eleveId, statut: 'EN_COURS', deletedAt: null },
      },
      select: { id: true, parcoursId: true },
    });
    for (const e of etapes)
      await db.remediationEtape.update({
        where: { id: e.id },
        data: { faitLe: maintenant, score },
      });
    for (const parcoursId of new Set(etapes.map((e) => e.parcoursId)))
      await this.conclure(etablissementId, eleveId, parcoursId, r);

    // 2) Révisions espacées dues portant sur cet exercice.
    const revisions = await db.revisionEspacee.findMany({
      where: { eleveId, exerciceId, statut: 'A_FAIRE', dueLe: { lte: maintenant } },
    });
    for (const rev of revisions) {
      const reussie = score >= r.seuil;
      await db.revisionEspacee.update({
        where: { id: rev.id },
        data: {
          statut: reussie ? 'REUSSIE' : 'ECHOUEE',
          faitLe: maintenant,
          score,
          version: { increment: 1 },
        },
      });
      if (reussie) {
        const suiv = revisionSuivante(maintenant, rev.rang, r.delais);
        if (suiv)
          await this.planifierRevision(
            etablissementId,
            eleveId,
            rev.competenceId,
            suiv.rang,
            suiv.dueLe,
            suiv.delaiJours,
          );
      } else {
        await this.creerParcours(etablissementId, eleveId, rev.competenceId, 'REVISION_ECHOUEE');
      }
    }

    // 3) Liens déduits par le système (aucune saisie de l'enseignant) : exercice → compétences,
    // puis prérequis de la matière. Gratuit d'abord (lexical), IA seulement si rien n'est trouvé.
    const eleveAuth: AuthUser = { id: eleveId, etablissementId, role: 'ELEVE', scope: 'full' };
    await this.liensAuto.lierExercice(eleveAuth, exerciceId, true);
    const exo = await db.exercice.findFirst({
      where: { id: exerciceId },
      select: { matiereId: true },
    });
    if (exo) await this.liensAuto.deduirePrerequis(eleveAuth, exo.matiereId);

    // 4a) Nouvelles lacunes sur les compétences de l'exercice.
    const liees = await db.exerciceCompetence.findMany({
      where: { exerciceId },
      select: { competenceId: true },
    });
    if (liees.length) {
      const maitrise = await this.maitrise(etablissementId, eleveId);
      for (const l of this.lacunesDe(maitrise, r))
        if (liees.some((x) => x.competenceId === l.competenceId))
          await this.creerParcours(etablissementId, eleveId, l.competenceId, 'LACUNE');
    }

    // 4) Déblocages automatiques : états des cours visibles de l'élève.
    const cours = await db.cours.findMany({
      where: {
        statut: 'PUBLIE',
        publieLe: { lte: maintenant },
        classes: classesDeEleve(eleveId),
        prerequis: { some: {} },
      },
      select: { id: true },
    });
    if (cours.length) {
      const maitrise = await this.maitrise(etablissementId, eleveId);
      const etats = await this.etatsCours(
        etablissementId,
        eleveId,
        cours.map((c) => c.id),
        r,
        maitrise,
      );
      await this.journaliser(etablissementId, eleveId, etats);
    }
  }

  /** Quand toutes les étapes d'évaluation sont faites : conclut le parcours et relance si besoin. */
  private async conclure(
    etablissementId: string,
    eleveId: string,
    parcoursId: string,
    r: Reglages,
  ) {
    const db = this.db(etablissementId);
    const p = await db.parcoursRemediation.findFirst({
      where: { id: parcoursId, statut: 'EN_COURS' },
      include: { etapes: true },
    });
    if (!p) return;
    const evaluation = p.etapes.filter((e) => e.type === 'EVALUATION');
    if (evaluation.length === 0 || evaluation.some((e) => e.faitLe === null)) return;
    const res = resultatEvaluation(
      evaluation.map((e) => e.score ?? 0),
      r.seuil,
    );
    const maintenant = new Date();
    await db.parcoursRemediation.update({
      where: { id: p.id },
      data: {
        statut: res.reussie ? 'REUSSIE' : 'ECHOUEE',
        tauxFin: res.moyenne,
        termineLe: maintenant,
        version: { increment: 1 },
      },
    });
    if (res.reussie) {
      const d = dateRevision(maintenant, 0, r.delais);
      if (d)
        await this.planifierRevision(
          etablissementId,
          eleveId,
          p.competenceId,
          0,
          d,
          r.delais[0] ?? 0,
        );
    } else {
      // Boucle : nouveau parcours, avec d'autres exercices tant que la banque en contient.
      await this.creerParcours(etablissementId, eleveId, p.competenceId, 'LACUNE');
    }
  }

  /** Programme une révision : un exercice de la compétence, de préférence jamais vu récemment. */
  private async planifierRevision(
    etablissementId: string,
    eleveId: string,
    competenceId: string,
    rang: number,
    dueLe: Date,
    delaiJours: number,
  ) {
    const db = this.db(etablissementId);
    const [candidats, deja] = await Promise.all([
      db.exercice.findMany({
        where: {
          statut: 'PUBLIE',
          type: { not: 'OUVERTE' },
          competences: { some: { competenceId } },
        },
        select: { id: true, versionCourante: true },
        orderBy: { id: 'asc' },
      }),
      db.revisionEspacee.findMany({
        where: { eleveId, competenceId },
        select: { exerciceId: true },
      }),
    ]);
    if (candidats.length === 0) return;
    const vus = new Set(deja.map((d) => d.exerciceId));
    const choisi = candidats.find((c) => !vus.has(c.id)) ?? candidats[rang % candidats.length];
    if (!choisi) return;
    await db.revisionEspacee.create({
      data: {
        eleveId,
        competenceId,
        exerciceId: choisi.id,
        rang,
        delaiJours,
        dueLe,
      } as Prisma.RevisionEspaceeUncheckedCreateInput,
    });
  }

  /** Accès élève à un exercice via une étape de remédiation ou une révision due. */
  async exerciceAutorise(
    etablissementId: string,
    eleveId: string,
    exerciceId: string,
  ): Promise<boolean> {
    const db = this.db(etablissementId);
    const [etape, revision] = await Promise.all([
      db.remediationEtape.count({
        where: { exerciceId, parcours: { eleveId, statut: 'EN_COURS', deletedAt: null } },
      }),
      db.revisionEspacee.count({
        where: { eleveId, exerciceId, statut: 'A_FAIRE', dueLe: { lte: new Date() } },
      }),
    ]);
    return etape + revision > 0;
  }

  // ---------------------------------------------------------------- vue de l'élève

  /** Données du tableau « Mon parcours intelligent » (élève connecté ou élève consulté). */
  async vueEleve(etablissementId: string, eleveId: string, matieres: string[] | null = null) {
    const db = this.db(etablissementId);
    const maintenant = new Date();
    const [r, maitrise, g] = await Promise.all([
      this.reglages(etablissementId),
      this.maitrise(etablissementId, eleveId),
      this.graphe(etablissementId),
    ]);
    const dansPerimetre = (competenceId: string) =>
      !matieres || matieres.includes(g.parId.get(competenceId)?.matiereId ?? '');

    const competences = [...maitrise]
      .filter(([id]) => g.parId.has(id) && dansPerimetre(id))
      .map(([id, m]) => {
        const c = g.parId.get(id)!;
        const assez = m.reponses >= r.reponsesMin;
        return {
          id,
          code: c.code,
          libelle: c.libelle,
          matiere: g.matieres.get(id) ?? '',
          niveau: c.niveauNom,
          taux: m.taux,
          reponses: m.reponses,
          statut: !assez ? 'EN_COURS' : m.taux >= r.seuil ? 'MAITRISEE' : 'A_RENFORCER',
        } as const;
      })
      .sort((a, b) => a.taux - b.taux);

    const parcoursAll = await db.parcoursRemediation.findMany({
      where: { eleveId },
      select: { id: true, competenceId: true, statut: true },
    });
    const actifs = parcoursAll.filter((p) => p.statut === 'EN_COURS');
    const remediations = actifs.length
      ? await this.hydrater(
          etablissementId,
          actifs.map((p) => p.id),
        )
      : [];
    const recents = parcoursAll
      .filter((p) => p.statut !== 'EN_COURS')
      .slice(-10)
      .map((p) => p.id);
    const historique = recents.length ? await this.hydrater(etablissementId, recents) : [];

    const lacunes = this.lacunesDe(maitrise, r)
      .filter((l) => dansPerimetre(l.competenceId) && g.parId.has(l.competenceId))
      .map((l) => {
        const c = g.parId.get(l.competenceId)!;
        const parcours = actifs.find((p) => p.competenceId === l.competenceId);
        return {
          competenceId: l.competenceId,
          competence: c.libelle,
          matiere: g.matieres.get(l.competenceId) ?? '',
          niveau: c.niveauNom,
          taux: l.taux,
          reponses: l.reponses,
          parcoursId: parcours?.id ?? null,
        };
      });

    const visibles = await db.cours.findMany({
      where: {
        statut: 'PUBLIE',
        publieLe: { lte: maintenant },
        classes: classesDeEleve(eleveId),
        ...(matieres ? { matiereId: { in: matieres } } : {}),
      },
      select: {
        id: true,
        titre: true,
        matiere: { select: { nom: true, code: true } },
        niveau: { select: { nom: true } },
      },
      orderBy: { titre: 'asc' },
    });
    const etats = await this.etatsCours(
      etablissementId,
      eleveId,
      visibles.map((c) => c.id),
      r,
      maitrise,
    );
    const cours = visibles.map((c) => {
      const e = etats.get(c.id);
      return {
        id: c.id,
        titre: c.titre,
        matiere: c.matiere.nom,
        matiereCode: c.matiere.code,
        niveau: c.niveau.nom,
        statut: e?.statut ?? ('EN_COURS' as StatutCours),
        raisons: e?.raisons ?? [],
        score: e?.score ?? null,
        deblocageManuel: e?.deblocageManuel ?? false,
        aDesPrerequis: e?.aDesPrerequis ?? false,
      };
    });

    const revisionsDb = await db.revisionEspacee.findMany({
      where: { eleveId, statut: 'A_FAIRE' },
      orderBy: { dueLe: 'asc' },
      include: { exercice: { select: { titre: true } }, competence: { select: { libelle: true } } },
    });
    const revisions = revisionsDb
      .filter((x) => dansPerimetre(x.competenceId))
      .map((x) => ({
        id: x.id,
        exerciceId: x.exerciceId,
        titre: x.exercice.titre,
        competence: x.competence.libelle,
        rang: x.rang + 1,
        delaiJours: x.delaiJours,
        dueLe: x.dueLe.toISOString(),
        disponible: x.dueLe <= maintenant,
      }));

    const evaluees = competences.filter((c) => c.statut !== 'EN_COURS');
    const maitrisees = evaluees.filter((c) => c.statut === 'MAITRISEE').length;
    return {
      seuil: r.seuil,
      progression: {
        competencesEvaluees: evaluees.length,
        competencesMaitrisees: maitrisees,
        pourcentage: evaluees.length ? Math.round((maitrisees / evaluees.length) * 100) : 0,
        coursOuverts: cours.filter((c) => c.statut !== 'VERROUILLE').length,
        coursVerrouilles: cours.filter((c) => c.statut === 'VERROUILLE').length,
        coursMaitrises: cours.filter((c) => c.statut === 'MAITRISE').length,
      },
      competences,
      lacunes,
      remediations,
      historique,
      cours,
      revisions,
      anciennesLecons: remediations.flatMap((p) =>
        p.etapes
          .filter((e) => e.type === 'COURS')
          .map((e) => ({ ...e, parcoursId: p.id, competenceVisee: p.competence })),
      ),
    };
  }

  async moi(user: AuthUser) {
    const vue = await this.vueEleve(user.etablissementId, user.id);
    // Journalisation des changements d'état constatés à la consultation.
    try {
      const [r, m] = await Promise.all([
        this.reglages(user.etablissementId),
        this.maitrise(user.etablissementId, user.id),
      ]);
      const etats = await this.etatsCours(
        user.etablissementId,
        user.id,
        vue.cours.map((c) => c.id),
        r,
        m,
      );
      await this.journaliser(user.etablissementId, user.id, etats);
    } catch (e) {
      this.log.error(`journalisation : ${e instanceof Error ? e.message : String(e)}`);
    }
    return vue;
  }
}
