import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuthUser } from '../common/auth-user';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { semaines, lundi, maitriseCompetences } from '../statistiques/analyses';
import { StatistiquesService } from '../statistiques/statistiques.service';
import { creeUnCycle } from './moteur';
import { ParcoursService } from './parcours.service';

const arrondi = (x: number) => Math.round(x * 100) / 100;

/** Côté personnel : tableau de bord, référentiel de compétences, prérequis, déblocages, rapports. */
@Injectable()
export class ParcoursStaffService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly parcours: ParcoursService,
    private readonly stats: StatistiquesService,
  ) {}

  private db(user: AuthUser) {
    return this.prisma.tenant(user.etablissementId);
  }

  private async trace(
    user: AuthUser,
    action: string,
    cibleType: string,
    cibleId: string,
    details: Prisma.InputJsonValue,
  ) {
    await this.audit.log({
      etablissementId: user.etablissementId,
      acteurId: user.id,
      action,
      cibleType,
      cibleId,
      details,
    });
  }

  /** Matières que l'utilisateur peut piloter : null = toutes (administrateur, responsable). */
  async matieresGerees(user: AuthUser): Promise<string[] | null> {
    if (user.role !== 'ENSEIGNANT') return null;
    const aff = await this.db(user).affectation.findMany({
      where: { enseignantId: user.id },
      select: { matiereId: true },
    });
    return [...new Set(aff.map((a) => a.matiereId))];
  }

  private async exigerMatiere(user: AuthUser, matiereId: string): Promise<void> {
    const m = await this.matieresGerees(user);
    if (m && !m.includes(matiereId)) throw new ForbiddenException('Matière non affectée');
  }

  // ---------------------------------------------------------------- tableau de bord de classe

  async classe(user: AuthUser, classeId: string) {
    const { classe, matieres } = await this.stats.perimetre(user, classeId);
    const db = this.db(user);
    const [r, g] = await Promise.all([
      this.parcours.reglages(user.etablissementId),
      this.parcours.graphe(user.etablissementId),
    ]);
    const inscrits = await db.inscription.findMany({
      where: { classeId, active: true },
      include: { eleve: { select: { id: true, prenom: true, nom: true, genre: true } } },
    });
    inscrits.sort((a, b) => a.eleve.nom.localeCompare(b.eleve.nom, 'fr'));
    const ids = inscrits.map((i) => i.eleve.id);
    const dansPerimetre = (competenceId: string) =>
      !matieres || matieres.includes(g.parId.get(competenceId)?.matiereId ?? '');

    const traces = ids.length
      ? await db.traceApprentissage.findMany({
          where: { eleveId: { in: ids }, resultat: { not: 'EN_ATTENTE' } },
          select: {
            eleveId: true,
            exerciceId: true,
            resultat: true,
            score: true,
            repondueLe: true,
            exercice: {
              select: {
                titre: true,
                matiereId: true,
                competences: { select: { competenceId: true } },
              },
            },
          },
        })
      : [];
    const dansMatiere = (t: (typeof traces)[number]) =>
      !matieres || matieres.includes(t.exercice.matiereId);

    // Maîtrise par élève et par compétence.
    const parEleve = new Map<string, Map<string, { taux: number; reponses: number }>>();
    for (const id of ids) {
      const reps = traces
        .filter((t) => t.eleveId === id)
        .flatMap((t) =>
          t.exercice.competences.map((c) => ({
            competenceId: c.competenceId,
            score: t.score,
            date: t.repondueLe,
          })),
        );
      parEleve.set(
        id,
        new Map(
          [...maitriseCompetences(reps)].map(([c, v]) => [
            c,
            { taux: v.maitrise, reponses: v.reponses },
          ]),
        ),
      );
    }

    const [parcoursDb, revisions] = await Promise.all([
      ids.length
        ? db.parcoursRemediation.findMany({
            where: { eleveId: { in: ids } },
            select: { eleveId: true, competenceId: true, statut: true },
          })
        : [],
      ids.length
        ? db.revisionEspacee.findMany({
            where: { eleveId: { in: ids }, statut: 'A_FAIRE', dueLe: { lt: new Date() } },
            select: { eleveId: true },
          })
        : [],
    ]);

    // Cours à prérequis visibles de la classe : combien d'élèves sont bloqués ?
    const coursPrerequis = await db.cours.findMany({
      where: {
        statut: 'PUBLIE',
        classes: { some: { classeId } },
        prerequis: { some: {} },
        ...(matieres ? { matiereId: { in: matieres } } : {}),
      },
      select: { id: true, titre: true },
    });
    const verrous = new Map<string, number>();
    const bloquesParCours = new Map<string, number>();
    if (coursPrerequis.length)
      for (const id of ids) {
        const etats = await this.parcours.etatsCours(
          user.etablissementId,
          id,
          coursPrerequis.map((c) => c.id),
          r,
          new Map(parEleve.get(id) ?? []),
        );
        for (const e of etats.values())
          if (e.statut === 'VERROUILLE') {
            verrous.set(id, (verrous.get(id) ?? 0) + 1);
            bloquesParCours.set(e.coursId, (bloquesParCours.get(e.coursId) ?? 0) + 1);
          }
      }

    const eleves = inscrits.map((i) => {
      const m = [...(parEleve.get(i.eleve.id) ?? [])].filter(([c]) => dansPerimetre(c));
      const evaluees = m.filter(([, v]) => v.reponses >= r.reponsesMin);
      const lacunes = evaluees.filter(([, v]) => v.taux < r.seuil);
      const moyenne = evaluees.length
        ? arrondi(evaluees.reduce((s, [, v]) => s + v.taux, 0) / evaluees.length)
        : null;
      return {
        ...i.eleve,
        competencesEvaluees: evaluees.length,
        lacunes: lacunes.length,
        maitriseMoyenne: moyenne,
        remediationsActives: parcoursDb.filter(
          (p) => p.eleveId === i.eleve.id && p.statut === 'EN_COURS',
        ).length,
        revisionsEnRetard: revisions.filter((x) => x.eleveId === i.eleve.id).length,
        coursVerrouilles: verrous.get(i.eleve.id) ?? 0,
        enDifficulte: lacunes.length > 0,
      };
    });

    // Compétences les moins maîtrisées de la classe.
    const parCompetence = new Map<string, number[]>();
    for (const m of parEleve.values())
      for (const [c, v] of m)
        if (v.reponses >= r.reponsesMin && dansPerimetre(c))
          parCompetence.set(c, [...(parCompetence.get(c) ?? []), v.taux]);
    const competencesFaibles = [...parCompetence]
      .flatMap(([c, taux]) => {
        const info = g.parId.get(c);
        if (!info) return [];
        return [
          {
            competenceId: c,
            libelle: info.libelle,
            matiere: g.matieres.get(c) ?? '',
            niveau: info.niveauNom,
            tauxMoyen: arrondi(taux.reduce((a, b) => a + b, 0) / taux.length),
            elevesEvalues: taux.length,
            elevesEnDifficulte: taux.filter((t) => t < r.seuil).length,
          },
        ];
      })
      .sort((a, b) => a.tauxMoyen - b.tauxMoyen)
      .slice(0, 10);

    // Erreurs fréquentes : exercices les plus ratés.
    const parExercice = new Map<
      string,
      { titre: string; total: number; echecs: number; eleves: Set<string> }
    >();
    for (const t of traces.filter(dansMatiere)) {
      const e = parExercice.get(t.exerciceId) ?? {
        titre: t.exercice.titre,
        total: 0,
        echecs: 0,
        eleves: new Set(),
      };
      e.total++;
      if (t.score < r.seuil) {
        e.echecs++;
        e.eleves.add(t.eleveId);
      }
      parExercice.set(t.exerciceId, e);
    }
    const erreursFrequentes = [...parExercice]
      .filter(([, e]) => e.total >= 3 && e.echecs > 0)
      .map(([exerciceId, e]) => ({
        exerciceId,
        titre: e.titre,
        tauxEchec: arrondi(e.echecs / e.total),
        reponses: e.total,
        eleves: e.eleves.size,
      }))
      .sort((a, b) => b.tauxEchec - a.tauxEchec)
      .slice(0, 8);

    // Cours qui posent le plus de difficultés (taux d'échec sur leurs exercices incrustés).
    const lecons = await db.leconExercice.findMany({
      where: {
        lecon: {
          cours: {
            statut: 'PUBLIE',
            classes: { some: { classeId } },
            ...(matieres ? { matiereId: { in: matieres } } : {}),
          },
        },
      },
      select: {
        exerciceId: true,
        lecon: { select: { cours: { select: { id: true, titre: true } } } },
      },
    });
    const coursDe = new Map<string, { id: string; titre: string }>();
    for (const l of lecons) coursDe.set(l.exerciceId, l.lecon.cours);
    const parCours = new Map<string, { titre: string; total: number; echecs: number }>();
    for (const t of traces) {
      const c = coursDe.get(t.exerciceId);
      if (!c) continue;
      const x = parCours.get(c.id) ?? { titre: c.titre, total: 0, echecs: 0 };
      x.total++;
      if (t.score < r.seuil) x.echecs++;
      parCours.set(c.id, x);
    }
    const coursDifficiles = [...parCours]
      .filter(([, x]) => x.total >= 5)
      .map(([coursId, x]) => ({
        coursId,
        titre: x.titre,
        tauxEchec: arrondi(x.echecs / x.total),
        reponses: x.total,
        eleveBloques: bloquesParCours.get(coursId) ?? 0,
      }))
      .sort((a, b) => b.tauxEchec - a.tauxEchec)
      .slice(0, 6);

    // Évolution : réussite moyenne par semaine (8 semaines).
    const sem = semaines(new Date(), 8);
    const evolution = sem.map((s) => {
      const du = traces.filter((t) => dansMatiere(t) && lundi(t.repondueLe) === s);
      return {
        semaine: s,
        reponses: du.length,
        reussite: du.length ? arrondi(du.reduce((a, t) => a + t.score, 0) / du.length) : null,
      };
    });

    return {
      classe: { id: classe.id, nom: classe.nom, niveau: classe.niveau.nom },
      seuil: r.seuil,
      effectif: ids.length,
      eleves,
      competencesFaibles,
      erreursFrequentes,
      coursDifficiles,
      evolution,
      remediations: {
        enCours: parcoursDb.filter((p) => p.statut === 'EN_COURS').length,
        reussies: parcoursDb.filter((p) => p.statut === 'REUSSIE').length,
        echouees: parcoursDb.filter((p) => p.statut === 'ECHOUEE').length,
      },
    };
  }

  // ---------------------------------------------------------------- fiche élève et rapport

  private async verifierEleve(user: AuthUser, classeId: string, eleveId: string) {
    const { matieres } = await this.stats.perimetre(user, classeId);
    const eleve = await this.db(user).inscription.findFirst({
      where: { classeId, eleveId, active: true },
      include: { eleve: { select: { id: true, prenom: true, nom: true, genre: true } } },
    });
    if (!eleve) throw new NotFoundException('Élève introuvable');
    return { matieres, eleve: eleve.eleve };
  }

  async eleve(user: AuthUser, classeId: string, eleveId: string) {
    const { matieres, eleve } = await this.verifierEleve(user, classeId, eleveId);
    const vue = await this.parcours.vueEleve(user.etablissementId, eleveId, matieres);
    const deblocages = await this.db(user).deblocageCours.findMany({
      where: { eleveId, ...(matieres ? { cours: { matiereId: { in: matieres } } } : {}) },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 60,
      include: {
        cours: { select: { titre: true } },
        auteur: { select: { prenom: true, nom: true } },
      },
    });
    return {
      eleve,
      ...vue,
      deblocages: deblocages.map((d) => ({
        id: d.id,
        cours: d.cours.titre,
        coursId: d.coursId,
        type: d.type,
        justification: d.justification,
        auteur: d.auteur ? `${d.auteur.prenom} ${d.auteur.nom}` : null,
        raisons: d.raisons,
        date: d.createdAt.toISOString(),
      })),
    };
  }

  /** Rapport pédagogique individuel (consultable et imprimable depuis le web). */
  async rapport(user: AuthUser, classeId: string, eleveId: string) {
    const fiche = await this.eleve(user, classeId, eleveId);
    const { matieres } = await this.stats.perimetre(user, classeId);
    const db = this.db(user);
    const r = await this.parcours.reglages(user.etablissementId);
    const g = await this.parcours.graphe(user.etablissementId);

    const echecs = await db.traceApprentissage.findMany({
      where: {
        eleveId,
        resultat: { in: ['INCORRECT', 'PARTIEL'] },
        ...(matieres ? { exercice: { matiereId: { in: matieres } } } : {}),
      },
      select: { exerciceId: true, exercice: { select: { titre: true } } },
    });
    const repetes = new Map<string, { titre: string; echecs: number }>();
    for (const e of echecs) {
      const x = repetes.get(e.exerciceId) ?? { titre: e.exercice.titre, echecs: 0 };
      x.echecs++;
      repetes.set(e.exerciceId, x);
    }
    const erreursRepetitives = [...repetes]
      .filter(([, x]) => x.echecs >= 2)
      .map(([exerciceId, x]) => ({ exerciceId, ...x }))
      .sort((a, b) => b.echecs - a.echecs)
      .slice(0, 10);

    const [nbReponses, leconsTerminees] = await Promise.all([
      db.traceApprentissage.count({ where: { eleveId } }),
      db.progressionLecture.count({ where: { eleveId, termine: true } }),
    ]);

    const toutes = [...fiche.remediations, ...fiche.historique];
    const progres = toutes
      .filter((p) => p.statut === 'REUSSIE' && p.tauxFin !== null)
      .map((p) => ({
        competence: p.competence,
        avant: p.tauxDebut,
        apres: p.tauxFin,
        date: p.termineLe,
      }));
    const evaluations = toutes.flatMap((p) => {
      const ev = p.etapes.filter((e) => e.type === 'EVALUATION' && e.fait);
      return ev.length
        ? [
            {
              competence: p.competence,
              tentative: p.tentative,
              statut: p.statut,
              score: arrondi(ev.reduce((s, e) => s + (e.score ?? 0), 0) / ev.length),
              date: p.termineLe ?? p.creeLe,
            },
          ]
        : [];
    });

    // Prochaines compétences : lacunes, puis prérequis de ces lacunes pas encore maîtrisés.
    const maitrisees = new Set(
      fiche.competences.filter((c) => c.statut === 'MAITRISEE').map((c) => c.id),
    );
    const prochaines: { competenceId: string; libelle: string; raison: string }[] = [];
    for (const l of fiche.lacunes)
      prochaines.push({
        competenceId: l.competenceId,
        libelle: l.competence,
        raison: 'À renforcer',
      });
    for (const l of fiche.lacunes)
      for (const p of g.prerequis.get(l.competenceId) ?? [])
        if (!maitrisees.has(p) && !prochaines.some((x) => x.competenceId === p) && g.parId.has(p))
          prochaines.push({
            competenceId: p,
            libelle: g.parId.get(p)!.libelle,
            raison: `Prérequis de « ${l.competence} »`,
          });
    for (const c of fiche.competences.filter((x) => x.statut === 'EN_COURS'))
      if (!prochaines.some((x) => x.competenceId === c.id))
        prochaines.push({
          competenceId: c.id,
          libelle: c.libelle,
          raison: 'Pas encore assez de réponses pour conclure',
        });

    return {
      genereLe: new Date().toISOString(),
      seuil: r.seuil,
      eleve: fiche.eleve,
      progression: fiche.progression,
      competencesMaitrisees: fiche.competences.filter((c) => c.statut === 'MAITRISEE'),
      competencesNonMaitrisees: fiche.competences.filter((c) => c.statut === 'A_RENFORCER'),
      competencesEnCours: fiche.competences.filter((c) => c.statut === 'EN_COURS'),
      evaluations,
      erreursRepetitives,
      anciensCoursRecommandes: fiche.anciennesLecons,
      activites: {
        reponses: nbReponses,
        leconsTerminees,
        remediationsActives: fiche.remediations.length,
      },
      progres,
      prochaines,
      cours: fiche.cours,
      revisions: fiche.revisions,
      deblocages: fiche.deblocages,
    };
  }

  // ---------------------------------------------------------------- référentiel et prérequis

  async referentiel(user: AuthUser, matiereId?: string) {
    const db = this.db(user);
    const gerees = await this.matieresGerees(user);
    if (matiereId && gerees && !gerees.includes(matiereId))
      throw new ForbiddenException('Matière non affectée');
    const where: Prisma.CompetenceWhereInput = matiereId
      ? { matiereId }
      : gerees
        ? { matiereId: { in: gerees } }
        : {};
    const competences = await db.competence.findMany({
      where,
      orderBy: [{ niveau: { ordre: 'asc' } }, { code: 'asc' }],
      select: {
        id: true,
        code: true,
        libelle: true,
        matiereId: true,
        matiere: { select: { nom: true } },
        niveau: { select: { id: true, nom: true } },
        prerequis: { select: { prerequisId: true } },
        _count: { select: { lecons: true, exercices: true, coursLies: true } },
      },
    });
    return competences.map((c) => ({
      id: c.id,
      code: c.code,
      libelle: c.libelle,
      matiereId: c.matiereId,
      matiere: c.matiere.nom,
      niveauId: c.niveau.id,
      niveau: c.niveau.nom,
      prerequisIds: c.prerequis.map((p) => p.prerequisId),
      nbLecons: c._count.lecons,
      nbExercices: c._count.exercices,
      nbCours: c._count.coursLies,
    }));
  }

  async creerCompetence(
    user: AuthUser,
    dto: { matiereId: string; niveauId: string; code: string; libelle: string },
  ) {
    await this.exigerMatiere(user, dto.matiereId);
    const db = this.db(user);
    const [m, n] = await Promise.all([
      db.matiere.findFirst({ where: { id: dto.matiereId } }),
      db.niveau.findFirst({ where: { id: dto.niveauId } }),
    ]);
    if (!m || !n) throw new NotFoundException('Matière ou niveau introuvable');
    const existe = await db.competence.findFirst({
      where: { matiereId: dto.matiereId, niveauId: dto.niveauId, code: dto.code },
    });
    if (existe) throw new ConflictException('Ce code de compétence existe déjà pour ce niveau');
    const c = await db.competence.create({
      data: dto as Prisma.CompetenceUncheckedCreateInput,
    });
    await this.trace(user, 'COMPETENCE_CREE', 'Competence', c.id, {
      code: dto.code,
      libelle: dto.libelle,
    });
    return { id: c.id };
  }

  async definirPrerequisCompetence(user: AuthUser, competenceId: string, prerequisIds: string[]) {
    const db = this.db(user);
    const c = await db.competence.findFirst({ where: { id: competenceId } });
    if (!c) throw new NotFoundException('Compétence introuvable');
    await this.exigerMatiere(user, c.matiereId);
    const ids = [...new Set(prerequisIds)];
    if (ids.includes(competenceId))
      throw new ConflictException('Une compétence ne peut pas être son propre prérequis');
    const trouvees = await db.competence.count({ where: { id: { in: ids } } });
    if (trouvees !== ids.length) throw new NotFoundException('Compétence prérequise introuvable');
    const g = await this.parcours.graphe(user.etablissementId);
    const graphe = new Map(g.prerequis);
    graphe.delete(competenceId);
    if (creeUnCycle(competenceId, ids, graphe))
      throw new ConflictException('Ces prérequis créeraient une boucle');
    const avant = g.prerequis.get(competenceId) ?? [];
    await db.$transaction([
      db.competencePrerequis.deleteMany({ where: { competenceId } }),
      db.competencePrerequis.createMany({
        data: ids.map((prerequisId) => ({
          competenceId,
          prerequisId,
        })) as Prisma.CompetencePrerequisCreateManyInput[],
      }),
    ]);
    await this.trace(user, 'COMPETENCE_PREREQUIS', 'Competence', competenceId, {
      avant,
      apres: ids,
    });
  }

  /** Ressources publiées de la matière, pour les associer aux compétences. */
  async ressources(user: AuthUser, matiereId: string, competenceId?: string) {
    await this.exigerMatiere(user, matiereId);
    const db = this.db(user);
    const [lecons, exercices, liens] = await Promise.all([
      db.lecon.findMany({
        where: {
          versionPublieeId: { not: null },
          cours: { matiereId, statut: 'PUBLIE', deletedAt: null },
        },
        select: {
          id: true,
          titre: true,
          cours: { select: { titre: true, niveau: { select: { nom: true, ordre: true } } } },
        },
        orderBy: [{ cours: { niveau: { ordre: 'asc' } } }, { ordre: 'asc' }],
        take: 500,
      }),
      db.exercice.findMany({
        where: { matiereId, statut: 'PUBLIE', genere: false, type: { not: 'OUVERTE' } },
        select: { id: true, titre: true, difficulte: true, niveau: { select: { nom: true } } },
        orderBy: { titre: 'asc' },
        take: 500,
      }),
      competenceId
        ? Promise.all([
            db.leconCompetence.findMany({ where: { competenceId }, select: { leconId: true } }),
            db.exerciceCompetence.findMany({
              where: { competenceId },
              select: { exerciceId: true },
            }),
          ])
        : null,
    ]);
    return {
      lecons: lecons.map((l) => ({
        id: l.id,
        titre: l.titre,
        cours: l.cours.titre,
        niveau: l.cours.niveau.nom,
      })),
      exercices: exercices.map((e) => ({
        id: e.id,
        titre: e.titre,
        difficulte: e.difficulte,
        niveau: e.niveau.nom,
      })),
      liees: liens
        ? {
            leconIds: liens[0].map((x) => x.leconId),
            exerciceIds: liens[1].map((x) => x.exerciceId),
          }
        : null,
    };
  }

  async definirRessources(
    user: AuthUser,
    competenceId: string,
    dto: { leconIds: string[]; exerciceIds: string[] },
  ) {
    const db = this.db(user);
    const c = await db.competence.findFirst({ where: { id: competenceId } });
    if (!c) throw new NotFoundException('Compétence introuvable');
    await this.exigerMatiere(user, c.matiereId);
    const [lecons, exercices] = await Promise.all([
      db.lecon.findMany({
        where: { id: { in: dto.leconIds } },
        select: { id: true, cours: { select: { matiereId: true } } },
      }),
      db.exercice.findMany({
        where: { id: { in: dto.exerciceIds } },
        select: { id: true, matiereId: true },
      }),
    ]);
    if (
      lecons.length !== new Set(dto.leconIds).size ||
      exercices.length !== new Set(dto.exerciceIds).size
    )
      throw new NotFoundException('Ressource introuvable');
    // Une ressource d'une autre matière est refusée si l'enseignant n'y est pas affecté.
    const gerees = await this.matieresGerees(user);
    if (
      gerees &&
      [...lecons.map((l) => l.cours.matiereId), ...exercices.map((e) => e.matiereId)].some(
        (m) => !gerees.includes(m),
      )
    )
      throw new ForbiddenException('Matière non affectée');
    await db.$transaction([
      db.leconCompetence.deleteMany({ where: { competenceId } }),
      db.leconCompetence.createMany({ data: lecons.map((l) => ({ leconId: l.id, competenceId })) }),
      db.exerciceCompetence.deleteMany({ where: { competenceId } }),
      db.exerciceCompetence.createMany({
        data: exercices.map((e) => ({ exerciceId: e.id, competenceId })),
      }),
    ]);
    await this.trace(user, 'COMPETENCE_RESSOURCES', 'Competence', competenceId, {
      lecons: lecons.length,
      exercices: exercices.length,
    });
  }

  // ---------------------------------------------------------------- cours : prérequis et compétences

  private async coursGere(user: AuthUser, coursId: string) {
    const c = await this.db(user).cours.findFirst({
      where: { id: coursId },
      select: { id: true, titre: true, matiereId: true, auteurId: true },
    });
    if (!c) throw new NotFoundException('Cours introuvable');
    await this.exigerMatiere(user, c.matiereId);
    return c;
  }

  async configCours(user: AuthUser, coursId: string) {
    const c = await this.coursGere(user, coursId);
    const db = this.db(user);
    const [prerequis, competences, tous] = await Promise.all([
      db.coursPrerequis.findMany({ where: { coursId }, select: { prerequisId: true } }),
      db.coursCompetence.findMany({
        where: { coursId },
        select: { competenceId: true, indispensable: true },
      }),
      db.cours.findMany({
        where: { matiereId: c.matiereId, statut: { not: 'ARCHIVE' }, id: { not: coursId } },
        select: { id: true, titre: true, niveau: { select: { nom: true } } },
        orderBy: { titre: 'asc' },
      }),
    ]);
    return {
      cours: { id: c.id, titre: c.titre },
      prerequisIds: prerequis.map((p) => p.prerequisId),
      competences,
      coursPossibles: tous.map((x) => ({ id: x.id, titre: x.titre, niveau: x.niveau.nom })),
    };
  }

  async definirPrerequisCours(user: AuthUser, coursId: string, prerequisIds: string[]) {
    await this.coursGere(user, coursId);
    const db = this.db(user);
    const ids = [...new Set(prerequisIds)];
    if (ids.includes(coursId))
      throw new ConflictException('Un cours ne peut pas être son propre prérequis');
    if ((await db.cours.count({ where: { id: { in: ids } } })) !== ids.length)
      throw new NotFoundException('Cours prérequis introuvable');
    const liens = await db.coursPrerequis.findMany({
      select: { coursId: true, prerequisId: true },
    });
    const graphe = new Map<string, string[]>();
    for (const l of liens)
      if (l.coursId !== coursId)
        graphe.set(l.coursId, [...(graphe.get(l.coursId) ?? []), l.prerequisId]);
    if (creeUnCycle(coursId, ids, graphe))
      throw new ConflictException('Ces prérequis créeraient une boucle');
    const avant = liens.filter((l) => l.coursId === coursId).map((l) => l.prerequisId);
    await db.$transaction([
      db.coursPrerequis.deleteMany({ where: { coursId } }),
      db.coursPrerequis.createMany({
        data: ids.map((prerequisId) => ({
          coursId,
          prerequisId,
        })) as Prisma.CoursPrerequisCreateManyInput[],
      }),
    ]);
    await this.trace(user, 'COURS_PREREQUIS', 'Cours', coursId, { avant, apres: ids });
  }

  async definirCompetencesCours(
    user: AuthUser,
    coursId: string,
    competences: { competenceId: string; indispensable: boolean }[],
  ) {
    await this.coursGere(user, coursId);
    const db = this.db(user);
    const ids = [...new Set(competences.map((c) => c.competenceId))];
    if ((await db.competence.count({ where: { id: { in: ids } } })) !== ids.length)
      throw new NotFoundException('Compétence introuvable');
    await db.$transaction([
      db.coursCompetence.deleteMany({ where: { coursId } }),
      db.coursCompetence.createMany({
        data: competences.map((c) => ({
          coursId,
          ...c,
        })) as Prisma.CoursCompetenceCreateManyInput[],
      }),
    ]);
    await this.trace(user, 'COURS_COMPETENCES', 'Cours', coursId, {
      competences: competences.length,
    });
  }

  // ---------------------------------------------------------------- déblocage manuel

  private async verifierDeblocage(user: AuthUser, coursId: string, eleveId: string) {
    const cours = await this.coursGere(user, coursId);
    const inscrit = await this.db(user).inscription.count({
      where: {
        eleveId,
        active: true,
        classe: { coursClasses: { some: { coursId } } },
      },
    });
    if (!inscrit) throw new NotFoundException('Élève introuvable pour ce cours');
    return cours;
  }

  /** Déblocage manuel : justification obligatoire, conservée dans l'historique (ajout seul). */
  async debloquer(user: AuthUser, coursId: string, eleveId: string, justification: string) {
    await this.verifierDeblocage(user, coursId, eleveId);
    const db = this.db(user);
    const [r, m] = await Promise.all([
      this.parcours.reglages(user.etablissementId),
      this.parcours.maitrise(user.etablissementId, eleveId),
    ]);
    const etat = (
      await this.parcours.etatsCours(user.etablissementId, eleveId, [coursId], r, m)
    ).get(coursId);
    if (etat && etat.statut !== 'VERROUILLE' && !etat.aDesPrerequis)
      throw new ConflictException('Ce cours n’est pas verrouillé');
    await db.deblocageCours.create({
      data: {
        eleveId,
        coursId,
        type: 'DEBLOCAGE_MANUEL',
        justification,
        auteurId: user.id,
        raisons: (etat?.raisons ?? []) as unknown as Prisma.InputJsonValue,
      } as Prisma.DeblocageCoursUncheckedCreateInput,
    });
    await this.trace(user, 'COURS_DEBLOCAGE_MANUEL', 'Cours', coursId, { eleveId, justification });
  }

  async reverrouiller(user: AuthUser, coursId: string, eleveId: string, justification: string) {
    await this.verifierDeblocage(user, coursId, eleveId);
    await this.db(user).deblocageCours.create({
      data: {
        eleveId,
        coursId,
        type: 'REVOCATION_MANUELLE',
        justification,
        auteurId: user.id,
        raisons: [] as Prisma.InputJsonValue,
      } as Prisma.DeblocageCoursUncheckedCreateInput,
    });
    await this.trace(user, 'COURS_REVOCATION_DEBLOCAGE', 'Cours', coursId, {
      eleveId,
      justification,
    });
  }
}
