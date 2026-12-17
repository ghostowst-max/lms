import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { NoeudDoc, Tentative, videosDuContenu } from '@lms/shared';
import { pointsActivite } from '../adaptation/activites';
import { AuthUser } from '../common/auth-user';
import { env } from '../config/env';
import { questionsDuLivre } from '../cours/zones-livre';
import { DevoirsService } from '../exercices/devoirs.service';
import { PrismaService } from '../prisma/prisma.service';
import { TenantClient } from '../prisma/tenant';
import {
  comparer,
  evolution,
  maitriseCompetences,
  mediane,
  regularite,
  REGLES_ANALYSES,
  repartitionNotes,
  retention,
  risqueDecrochage,
  semaines,
  tendance,
} from './analyses';
import { calculerEngagement, NiveauEngagement } from './engagement';
import { calculerRecompenses, seriesDeJours } from './recompenses';

const JOUR_MS = 86_400_000;
/** Sans activité depuis ce nombre de jours : l'élève est signalé « inactif ». */
const SEUIL_INACTIF_JOURS = 7;
const jourIso = (d: Date) => d.toISOString().slice(0, 10);
const moyenne = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const plusRecente = (...ds: (Date | null | undefined)[]) =>
  ds.reduce<Date | null>((m, d) => (d && (!m || d > m) ? d : m), null);

type Alerte = 'INACTIF' | 'DIFFICULTE' | 'DEVOIRS';

/**
 * Statistiques des élèves pour le personnel : par classe (aperçu, élèves, cours, vidéos, devoirs,
 * exercices) et par élève. Enseignant : seulement ses classes (affectations) et ses matières dans
 * ces classes ; administrateur et responsable pédagogique : toutes les classes. Une classe hors
 * de ce périmètre est introuvable (404).
 *
 * Sources : `ActiviteJour` (temps par jour, toutes matières), `ProgressionLecture` (temps et
 * achèvement par leçon), `VisionnageVideo` (temps réellement regardé), `TraceApprentissage`
 * (exercices de la période), notes des devoirs (même calcul que la page des résultats).
 */
@Injectable()
export class StatistiquesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly devoirs: DevoirsService,
  ) {}

  private db(user: AuthUser): TenantClient {
    return this.prisma.tenant(user.etablissementId);
  }

  private filtreClasses(user: AuthUser): Prisma.ClasseWhereInput {
    return user.role === 'ENSEIGNANT'
      ? { archivee: false, affectations: { some: { enseignantId: user.id, deletedAt: null } } }
      : { archivee: false };
  }

  async classes(user: AuthUser) {
    const cl = await this.db(user).classe.findMany({
      where: this.filtreClasses(user),
      include: {
        niveau: { select: { nom: true } },
        inscriptions: { where: { active: true, deletedAt: null }, select: { id: true } },
      },
      orderBy: { nom: 'asc' },
    });
    return cl.map((c) => ({
      id: c.id,
      nom: c.nom,
      niveau: c.niveau.nom,
      nbEleves: c.inscriptions.length,
    }));
  }

  /** Classe du périmètre + matières visibles (null = toutes). Aussi utilisé par l'adaptation. */
  async perimetre(user: AuthUser, classeId: string) {
    const db = this.db(user);
    const classe = await db.classe.findFirst({
      where: { id: classeId, ...this.filtreClasses(user) },
      include: { niveau: { select: { nom: true } } },
    });
    if (!classe) throw new NotFoundException('Classe introuvable');
    let matieres: string[] | null = null;
    if (user.role === 'ENSEIGNANT') {
      const aff = await db.affectation.findMany({
        where: { enseignantId: user.id, classeId },
        select: { matiereId: true },
      });
      matieres = [...new Set(aff.map((a) => a.matiereId))];
    }
    return { classe, matieres };
  }

  /** Chargement commun à l'aperçu de classe et à la fiche élève. */
  private async charger(
    user: AuthUser,
    classeId: string,
    eleveIds: string[],
    matieres: string[] | null,
    jours: number,
  ) {
    const db = this.db(user);
    const maintenant = new Date();
    const aujourdHui = new Date(jourIso(maintenant));
    const debut = new Date(aujourdHui.getTime() - (jours - 1) * JOUR_MS);
    const debutPrec = new Date(debut.getTime() - jours * JOUR_MS);
    const filtreMatiere = matieres ? { matiereId: { in: matieres } } : {};

    const cours = await db.cours.findMany({
      where: {
        statut: 'PUBLIE',
        deletedAt: null,
        // L'élève ne voit pas un cours dont la publication est encore à venir.
        ...(user.role === 'ELEVE' ? { publieLe: { lte: maintenant } } : {}),
        classes: { some: { classeId } },
        ...filtreMatiere,
      },
      select: {
        id: true,
        titre: true,
        matiere: { select: { nom: true, code: true } },
        lecons: {
          where: { deletedAt: null, versionPublieeId: { not: null } },
          select: {
            id: true,
            titre: true,
            ordre: true,
            chapitre: { select: { ordre: true, module: { select: { ordre: true } } } },
            versionPubliee: { select: { contenu: true } },
          },
        },
      },
      orderBy: { titre: 'asc' },
    });
    for (const c of cours)
      c.lecons.sort(
        (a, b) =>
          a.chapitre.module.ordre - b.chapitre.module.ordre ||
          a.chapitre.ordre - b.chapitre.ordre ||
          a.ordre - b.ordre,
      );
    const leconIds = cours.flatMap((c) => c.lecons.map((l) => l.id));

    const coursIds = cours.map((c) => c.id);
    const [progressions, visionnages, activites, traces, devoirs, connexions, reponsesJeux] =
      await Promise.all([
        db.progressionLecture.findMany({
          where: { eleveId: { in: eleveIds }, leconId: { in: leconIds } },
        }),
        db.visionnageVideo.findMany({
          where: { eleveId: { in: eleveIds }, leconId: { in: leconIds } },
        }),
        db.activiteJour.findMany({
          where: { eleveId: { in: eleveIds }, jour: { gte: debutPrec } },
        }),
        db.traceApprentissage.findMany({
          where: {
            eleveId: { in: eleveIds },
            repondueLe: { gte: debutPrec },
            ...(matieres ? { exercice: { matiereId: { in: matieres } } } : {}),
          },
          select: {
            eleveId: true,
            exerciceId: true,
            resultat: true,
            score: true,
            repondueLe: true,
            exercice: { select: { titre: true } },
          },
          orderBy: { repondueLe: 'asc' },
        }),
        db.devoir.findMany({
          where: { classeId, ouvreLe: { lte: maintenant }, ...filtreMatiere },
          include: { items: { select: { exerciceId: true, points: true } } },
          orderBy: { fermeLe: 'desc' },
          take: 12,
        }),
        // Connexions réussies (journal d'audit) : seulement la date et l'élève.
        db.journalAudit.findMany({
          where: {
            action: 'LOGIN_SUCCESS',
            acteurId: { in: eleveIds },
            createdAt: { gte: debutPrec },
          },
          select: { acteurId: true, createdAt: true },
        }),
        // Activités et jeux des cours de la classe : tentatives horodatées (`t`).
        db.reponseActivite.findMany({
          where: { eleveId: { in: eleveIds }, jeu: { coursId: { in: coursIds } } },
          select: { eleveId: true, tentatives: true },
        }),
      ]);
    const videosTotal = cours.reduce(
      (s, c) =>
        s +
        c.lecons.reduce(
          (t, l) =>
            t +
            videosDuContenu((l.versionPubliee?.contenu ?? { type: 'doc' }) as unknown as NoeudDoc)
              .length,
          0,
        ),
      0,
    );
    // Dates des tentatives d'activités par élève (le journal est borné à 500 entrées par activité).
    const tentativesJeux = new Map<string, Date[]>();
    for (const r of reponsesJeux) {
      const liste = tentativesJeux.get(r.eleveId) ?? [];
      if (Array.isArray(r.tentatives))
        for (const x of r.tentatives) {
          const t = x && typeof x === 'object' && 't' in x ? (x as { t: unknown }).t : null;
          if (typeof t === 'string') liste.push(new Date(t));
        }
      tentativesJeux.set(r.eleveId, liste);
    }
    const notes = await Promise.all(devoirs.map((d) => this.devoirs.calculer(user, d, eleveIds)));

    return {
      maintenant,
      debut,
      debutPrec,
      cours,
      leconIds,
      progressions,
      visionnages,
      activites,
      traces,
      devoirs: devoirs.map((d, i) => ({ d, notes: notes[i] ?? [] })),
      jours,
      connexions,
      tentativesJeux,
      videosTotal,
    };
  }

  /** Indicateurs d'un ensemble d'élèves (un seul pour la fiche élève). */
  private indicateurs(data: Awaited<ReturnType<StatistiquesService['charger']>>, eleveId: string) {
    const { debut, maintenant } = data;
    const act = data.activites.filter((a) => a.eleveId === eleveId && a.jour >= debut);
    const prog = data.progressions.filter((p) => p.eleveId === eleveId);
    const vis = data.visionnages.filter((v) => v.eleveId === eleveId);
    const tr = data.traces.filter((t) => t.eleveId === eleveId && t.repondueLe >= debut);
    const corrigees = tr.filter((t) => t.resultat !== 'EN_ATTENTE');
    const devoirs = data.devoirs.map(({ d, notes }) => {
      const n = notes.find((x) => x.eleveId === eleveId);
      const rendu = !!n?.details.some((l) => l.statut !== 'NON_RENDU');
      return {
        id: d.id,
        titre: d.titre,
        fermeLe: d.fermeLe,
        ferme: d.fermeLe <= maintenant,
        rendu,
        total: n?.total ?? 0,
        sur: n?.sur ?? 0,
        note20: rendu && n && n.sur > 0 ? Math.round((n.total / n.sur) * 200) / 10 : null,
        enAttente: n?.enAttente ?? false,
      };
    });
    const notes20 = devoirs.flatMap((d) => (d.note20 === null ? [] : [d.note20]));
    const derniere = plusRecente(
      ...prog.map((p) => p.updatedAt),
      ...vis.map((v) => v.updatedAt),
      ...data.traces.filter((t) => t.eleveId === eleveId).map((t) => t.repondueLe),
      ...data.activites.filter((a) => a.eleveId === eleveId).map((a) => a.updatedAt),
    );
    const reussite = moyenne(corrigees.map((t) => t.score));
    const fermes = devoirs.filter((d) => d.ferme);
    const alertes: Alerte[] = [];
    if (!derniere || maintenant.getTime() - derniere.getTime() > SEUIL_INACTIF_JOURS * JOUR_MS)
      alertes.push('INACTIF');
    if (reussite !== null && corrigees.length >= 3 && reussite < 0.5) alertes.push('DIFFICULTE');
    if (fermes.some((d) => !d.rendu)) alertes.push('DEVOIRS');
    // Engagement : présence, temps, leçons, vidéos, pratique, devoirs, connexions (pas la réussite).
    const dansPeriode = (d: Date) => d >= debut && d <= maintenant;
    const logins = data.connexions.filter(
      (c) => c.acteurId === eleveId && dansPeriode(c.createdAt),
    );
    const jeux = (data.tentativesJeux.get(eleveId) ?? []).filter(dansPeriode);
    const joursActifs = new Set([
      ...act.filter((a) => a.lectureSec + a.videoSec > 0).map((a) => jourIso(a.jour)),
      ...tr.map((t) => jourIso(t.repondueLe)),
      ...logins.map((c) => jourIso(c.createdAt)),
      ...jeux.map(jourIso),
    ]).size;
    const tempsPeriodeSec = act.reduce((s, a) => s + Math.max(a.lectureSec, a.videoSec), 0);
    const engagement = calculerEngagement({
      jours: data.jours,
      joursActifs,
      tempsSec: tempsPeriodeSec,
      leconsTotal: data.leconIds.length,
      leconsTerminees: prog.filter((p) => p.termine).length,
      leconsCommencees: prog.filter((p) => !p.termine && (p.position > 0 || p.tempsSec > 0)).length,
      videosTotal: data.videosTotal,
      videosTerminees: vis.filter((v) => v.termine).length,
      videosCommencees: vis.filter((v) => !v.termine && v.secondesVues > 0).length,
      pratique: tr.length + jeux.length,
      devoirsClos: fermes.length,
      devoirsRendus: fermes.filter((d) => d.rendu).length,
      connexions: logins.length,
    });
    const kpis = {
      engagement,
      joursActifs,
      connexions: logins.length,
      tentativesActivites: jeux.length,
      tempsPeriodeSec,
      videoPeriodeSec: act.reduce((s, a) => s + a.videoSec, 0),
      tempsLeconsSec: prog.reduce((s, p) => s + p.tempsSec, 0),
      videoSec: vis.reduce((s, v) => s + v.secondesVues, 0),
      videosTerminees: vis.filter((v) => v.termine).length,
      leconsTerminees: prog.filter((p) => p.termine).length,
      leconsTotal: data.leconIds.length,
      exercices: tr.length,
      reussite,
      moyenneDevoirs: moyenne(notes20),
      devoirsRendus: devoirs.filter((d) => d.rendu).length,
      devoirsTotal: devoirs.length,
      derniereActivite: derniere,
      alertes,
    };
    return { kpis, devoirs };
  }

  /** Série jour par jour (lecture hors vidéo, vidéo, élèves actifs). */
  private serie(data: Awaited<ReturnType<StatistiquesService['charger']>>, jours: number) {
    const parJour = new Map<string, { lectureSec: number; videoSec: number; actifs: number }>();
    for (let i = 0; i < jours; i++)
      parJour.set(jourIso(new Date(data.debut.getTime() + i * JOUR_MS)), {
        lectureSec: 0,
        videoSec: 0,
        actifs: 0,
      });
    for (const a of data.activites) {
      const j = parJour.get(jourIso(a.jour));
      if (!j) continue;
      j.lectureSec += Math.max(0, a.lectureSec - a.videoSec);
      j.videoSec += a.videoSec;
      if (a.lectureSec + a.videoSec > 0) j.actifs += 1;
    }
    return [...parJour.entries()].map(([jour, v]) => ({ jour, ...v }));
  }

  /** Vidéos des leçons avec l'agrégat de visionnage des élèves donnés. */
  private videos(data: Awaited<ReturnType<StatistiquesService['charger']>>, eleves: number) {
    return data.cours.flatMap((c) =>
      c.lecons.flatMap((l) =>
        videosDuContenu((l.versionPubliee?.contenu ?? { type: 'doc' }) as unknown as NoeudDoc).map(
          (n, index) => {
            const vs = data.visionnages.filter((v) => v.leconId === l.id && v.index === index);
            const duree = Math.max(0, ...vs.map((v) => v.dureeSec));
            const titre = typeof n.attrs?.['titre'] === 'string' ? n.attrs['titre'] : '';
            const vus = vs.filter((v) => v.secondesVues > 0);
            return {
              coursId: c.id,
              coursTitre: c.titre,
              leconId: l.id,
              leconTitre: l.titre,
              index,
              titre: titre || l.titre,
              dureeSec: duree,
              // Où les élèves s'arrêtent : position maximale atteinte par chaque spectateur.
              retention:
                duree > 0
                  ? retention(vus.map((v) => Math.min(1, v.positionMax / (v.dureeSec || duree))))
                  : [],
              spectateurs: vus.length,
              terminees: vs.filter((v) => v.termine).length,
              eleves,
              secondesTotal: vs.reduce((s, v) => s + v.secondesVues, 0),
              completionMoyenne:
                duree > 0 && vs.length
                  ? moyenne(vs.map((v) => Math.min(1, v.positionMax / duree)))
                  : null,
            };
          },
        ),
      ),
    );
  }

  /**
   * Historique sur 12 semaines et analyses par élève : compétences, évolution et tendance,
   * régularité (calendrier, séries, heures), réussite aux activités et livres, temps par matière,
   * risque de décrochage. Chargé en une fois pour toute la classe (comparaisons et médianes).
   */
  private async historique(
    user: AuthUser,
    eleveIds: string[],
    matieres: string[] | null,
    data: Awaited<ReturnType<StatistiquesService['charger']>>,
  ) {
    const db = this.db(user);
    const fuseau = env().FUSEAU_HORAIRE;
    const liste = semaines(data.maintenant);
    const nbJoursCal = REGLES_ANALYSES.semaines * 7;
    const debutCal = new Date(
      new Date(jourIso(data.maintenant)).getTime() - (nbJoursCal - 1) * JOUR_MS,
    );
    const debutHisto = new Date(
      Math.min(debutCal.getTime(), new Date(`${liste[0]}T00:00:00Z`).getTime()),
    );
    const coursIds = data.cours.map((c) => c.id);
    const [traces, temps, tempsMatiere, jeux, reponsesJeux] = await Promise.all([
      db.traceApprentissage.findMany({
        where: {
          eleveId: { in: eleveIds },
          repondueLe: { gte: debutHisto },
          ...(matieres ? { exercice: { matiereId: { in: matieres } } } : {}),
        },
        select: {
          eleveId: true,
          resultat: true,
          score: true,
          repondueLe: true,
          exercice: { select: { competences: { select: { competenceId: true } } } },
        },
      }),
      db.activiteJour.findMany({
        where: { eleveId: { in: eleveIds }, jour: { gte: debutCal } },
        select: { eleveId: true, jour: true, lectureSec: true, videoSec: true },
      }),
      db.activiteJourMatiere.findMany({
        where: {
          eleveId: { in: eleveIds },
          jour: { gte: data.debut },
          ...(matieres ? { matiereId: { in: matieres } } : {}),
        },
        select: {
          eleveId: true,
          lectureSec: true,
          videoSec: true,
          matiere: { select: { id: true, nom: true, code: true } },
        },
      }),
      db.jeu.findMany({
        where: { coursId: { in: coursIds } },
        select: { id: true, titre: true, html: true, integre: true, coursId: true },
      }),
      db.reponseActivite.findMany({
        where: { eleveId: { in: eleveIds }, jeu: { coursId: { in: coursIds } } },
        select: { eleveId: true, jeuId: true, etat: true, tentatives: true, updatedAt: true },
      }),
    ]);
    const idsCompetences = [
      ...new Set(traces.flatMap((t) => t.exercice.competences.map((c) => c.competenceId))),
    ];
    const competences = idsCompetences.length
      ? await db.competence.findMany({
          where: { id: { in: idsCompetences } },
          select: { id: true, code: true, libelle: true },
          orderBy: { code: 'asc' },
        })
      : [];

    // Questions corrigeables de chaque activité (zones des livres), lues une seule fois.
    const questions = new Map(jeux.map((j) => [j.id, questionsDuLivre(j.html)]));
    const coursTitre = new Map(data.cours.map((c) => [c.id, c.titre]));
    const notesDevoirs = (eleveId: string) =>
      data.devoirs.flatMap(({ d, notes }) => {
        const n = notes.find((x) => x.eleveId === eleveId);
        const rendu = !!n?.details.some((l) => l.statut !== 'NON_RENDU');
        return d.fermeLe <= data.maintenant && rendu && n && n.sur > 0
          ? [{ note20: (n.total / n.sur) * 20, date: d.fermeLe }]
          : [];
      });

    const parEleve = new Map(
      eleveIds.map((id) => {
        const tr = traces.filter((t) => t.eleveId === id);
        const corrigees = tr.filter((t) => t.resultat !== 'EN_ATTENTE');
        const rep = reponsesJeux.filter((r) => r.eleveId === id);
        const activites = rep.map((r) => {
          const tent = (Array.isArray(r.tentatives) ? r.tentatives : []) as Tentative[];
          const etat = (r.etat && typeof r.etat === 'object' ? r.etat : {}) as Record<
            string,
            string
          >;
          const pts = pointsActivite(questions.get(r.jeuId) ?? null, etat, tent, r.updatedAt);
          return {
            jeuId: r.jeuId,
            reussite: moyenne(pts.map((p) => p.score)),
            reponses: pts.length,
            dates: tent.flatMap((x) => (typeof x.t === 'string' ? [new Date(x.t)] : [])),
          };
        });
        const evol = evolution(
          corrigees.map((t) => ({ score: t.score, date: t.repondueLe })),
          notesDevoirs(id),
          liste,
        );
        const tm = new Map<string, { matiere: string; code: string; sec: number }>();
        for (const x of tempsMatiere.filter((a) => a.eleveId === id)) {
          const m = tm.get(x.matiere.id) ?? {
            matiere: x.matiere.nom,
            code: x.matiere.code,
            sec: 0,
          };
          m.sec += Math.max(x.lectureSec, x.videoSec);
          tm.set(x.matiere.id, m);
        }
        return [
          id,
          {
            competences: maitriseCompetences(
              corrigees.flatMap((t) =>
                t.exercice.competences.map((c) => ({
                  competenceId: c.competenceId,
                  score: t.score,
                  date: t.repondueLe,
                })),
              ),
            ),
            evolution: evol,
            tendance: tendance(evol.map((p) => p.reussite)),
            regularite: regularite(
              temps
                .filter((a) => a.eleveId === id)
                .map((a) => ({ jour: jourIso(a.jour), sec: Math.max(a.lectureSec, a.videoSec) })),
              [...tr.map((t) => t.repondueLe), ...activites.flatMap((a) => a.dates)],
              data.maintenant,
              nbJoursCal,
              fuseau,
            ),
            activites: activites.map(({ dates, ...a }) => ({ ...a, tentatives: dates.length })),
            tempsMatieres: [...tm.values()].sort((a, b) => b.sec - a.sec),
          },
        ] as const;
      }),
    );

    // Classe : évolution de toute la classe (pour la courbe en pointillés et l'aperçu).
    const evolutionClasse = evolution(
      traces
        .filter((t) => t.resultat !== 'EN_ATTENTE')
        .map((t) => ({ score: t.score, date: t.repondueLe })),
      eleveIds.flatMap(notesDevoirs),
      liste,
    );
    return {
      liste,
      competences,
      parEleve,
      evolutionClasse,
      jeux: jeux.map((j) => ({
        id: j.id,
        titre: j.titre,
        integre: j.integre,
        cours: coursTitre.get(j.coursId) ?? '',
      })),
    };
  }

  /** Risque de décrochage d'un élève à partir de ses indicateurs et de sa tendance. */
  private risque(
    kpis: ReturnType<StatistiquesService['indicateurs']>['kpis'],
    devoirs: ReturnType<StatistiquesService['indicateurs']>['devoirs'],
    pente: number | null,
    maintenant: Date,
  ) {
    const fermes = devoirs.filter((d) => d.ferme);
    return risqueDecrochage({
      joursInactif: kpis.derniereActivite
        ? Math.floor((maintenant.getTime() - kpis.derniereActivite.getTime()) / JOUR_MS)
        : null,
      reussite: kpis.reussite,
      pente,
      devoirsClos: fermes.length,
      devoirsNonRendus: fermes.filter((d) => !d.rendu).length,
    });
  }

  async classe(user: AuthUser, classeId: string, jours: number) {
    const { classe, matieres } = await this.perimetre(user, classeId);
    const inscrits = await this.db(user).inscription.findMany({
      where: { classeId, active: true },
      include: { eleve: { select: { id: true, prenom: true, nom: true, genre: true } } },
    });
    inscrits.sort((a, b) => a.eleve.nom.localeCompare(b.eleve.nom, 'fr'));
    const ids = inscrits.map((i) => i.eleve.id);
    const data = await this.charger(user, classeId, ids, matieres, jours);
    const h = await this.historique(user, ids, matieres, data);
    const lignes = inscrits.map((i) => {
      const ind = this.indicateurs(data, i.eleve.id);
      const a = h.parEleve.get(i.eleve.id)!;
      return {
        ...i.eleve,
        ...ind.kpis,
        tendance: a.tendance,
        risque: this.risque(ind.kpis, ind.devoirs, a.tendance.pente, data.maintenant),
        plusLongueSerie: a.regularite.plusLongueSerie,
      };
    });
    const n = ids.length;

    const actifs = (depuis: Date, jusqua: Date) =>
      new Set([
        ...data.activites
          .filter((a) => a.jour >= depuis && a.jour < jusqua && a.lectureSec + a.videoSec > 0)
          .map((a) => a.eleveId),
        ...data.traces
          .filter((t) => t.repondueLe >= depuis && t.repondueLe < jusqua)
          .map((t) => t.eleveId),
      ]).size;
    const tempsEntre = (depuis: Date, jusqua: Date) =>
      data.activites
        .filter((a) => a.jour >= depuis && a.jour < jusqua)
        .reduce((s, a) => s + Math.max(a.lectureSec, a.videoSec), 0);
    const demain = new Date(data.maintenant.getTime() + JOUR_MS);
    const tracesPeriode = data.traces.filter((t) => t.repondueLe >= data.debut);
    const corrigees = tracesPeriode.filter((t) => t.resultat !== 'EN_ATTENTE');

    // Exercices de la période, du plus difficile au plus réussi.
    const parExercice = new Map<string, { titre: string; scores: number[]; eleves: Set<string> }>();
    for (const t of corrigees) {
      const e = parExercice.get(t.exerciceId) ?? {
        titre: t.exercice.titre,
        scores: [],
        eleves: new Set<string>(),
      };
      e.scores.push(t.score);
      e.eleves.add(t.eleveId);
      parExercice.set(t.exerciceId, e);
    }

    return {
      classe: { id: classe.id, nom: classe.nom, niveau: classe.niveau.nom },
      periode: { jours, debut: jourIso(data.debut) },
      kpis: {
        eleves: n,
        actifs: actifs(data.debut, demain),
        actifsPrecedent: actifs(data.debutPrec, data.debut),
        tempsSec: tempsEntre(data.debut, demain),
        tempsPrecedentSec: tempsEntre(data.debutPrec, data.debut),
        videoSec: data.activites
          .filter((a) => a.jour >= data.debut)
          .reduce((s, a) => s + a.videoSec, 0),
        leconsTerminees: lignes.reduce((s, l) => s + l.leconsTerminees, 0),
        leconsTotal: data.leconIds.length,
        achevement:
          n && data.leconIds.length
            ? data.progressions.filter((p) => p.termine).length / (n * data.leconIds.length)
            : null,
        exercices: tracesPeriode.length,
        engagementMoyen: moyenne(lignes.map((l) => l.engagement.score)),
        engagementNiveaux: (
          ['TRES_ENGAGE', 'ENGAGE', 'PEU_ENGAGE', 'DECROCHE'] as NiveauEngagement[]
        ).map((niveau) => ({
          niveau,
          eleves: lignes.filter((l) => l.engagement.niveau === niveau).length,
        })),
        connexions: lignes.reduce((s, l) => s + l.connexions, 0),
        reussite: moyenne(corrigees.map((t) => t.score)),
        moyenneDevoirs: moyenne(
          lignes.flatMap((l) => (l.moyenneDevoirs === null ? [] : [l.moyenneDevoirs])),
        ),
        aCorriger: data.devoirs.reduce(
          (s, { notes }) =>
            s +
            notes.reduce(
              (t, x) => t + x.details.filter((l) => l.points === null && l.traceId).length,
              0,
            ),
          0,
        ),
      },
      jours: this.serie(data, jours),
      eleves: lignes,
      cours: data.cours.map((c) => {
        const ids = new Set(c.lecons.map((l) => l.id));
        const prog = data.progressions.filter((p) => ids.has(p.leconId));
        return {
          id: c.id,
          titre: c.titre,
          matiere: c.matiere.nom,
          matiereCode: c.matiere.code,
          nbLecons: c.lecons.length,
          achevement:
            n && c.lecons.length
              ? prog.filter((p) => p.termine).length / (n * c.lecons.length)
              : null,
          tempsSec: prog.reduce((s, p) => s + p.tempsSec, 0),
          lecons: c.lecons.map((l) => {
            const pl = prog.filter((p) => p.leconId === l.id);
            return {
              id: l.id,
              titre: l.titre,
              terminees: pl.filter((p) => p.termine).length,
              commencees: pl.length,
              tempsSec: pl.reduce((s, p) => s + p.tempsSec, 0),
            };
          }),
        };
      }),
      videos: this.videos(data, n),
      devoirs: data.devoirs.map(({ d, notes }) => {
        const rendus = notes.filter((x) => x.details.some((l) => l.statut !== 'NON_RENDU'));
        const notes20 = rendus.filter((x) => x.sur > 0).map((x) => (x.total / x.sur) * 20);
        return {
          id: d.id,
          titre: d.titre,
          fermeLe: d.fermeLe,
          rendus: rendus.length,
          eleves: n,
          moyenne20: moyenne(notes20),
          // Répartition des notes : une moyenne peut cacher deux groupes d'élèves.
          repartition: repartitionNotes(notes20),
        };
      }),
      exercices: [...parExercice.entries()]
        .map(([id, e]) => ({
          id,
          titre: e.titre,
          tentatives: e.scores.length,
          eleves: e.eleves.size,
          reussite: moyenne(e.scores),
        }))
        .sort((a, b) => (a.reussite ?? 0) - (b.reussite ?? 0)),
      ...this.analysesClasse(h, lignes),
    };
  }

  /**
   * Comparaison des classes du périmètre (toutes pour la direction, les siennes pour un
   * enseignant, ses matières seulement) : temps, réussite, rendu des devoirs, engagement, risque.
   */
  async etablissement(user: AuthUser, jours: number) {
    const liste = await this.classes(user);
    const classes = [];
    for (const c of liste) {
      const { matieres } = await this.perimetre(user, c.id);
      const inscrits = await this.db(user).inscription.findMany({
        where: { classeId: c.id, active: true },
        select: { eleveId: true },
      });
      const ids = inscrits.map((i) => i.eleveId);
      const data = await this.charger(user, c.id, ids, matieres, jours);
      const h = await this.historique(user, ids, matieres, data);
      const ind = ids.map((id) => this.indicateurs(data, id));
      const risques = ind.map((x, i) =>
        this.risque(x.kpis, x.devoirs, h.parEleve.get(ids[i]!)!.tendance.pente, data.maintenant),
      );
      const fermes = ind.flatMap((x) => x.devoirs.filter((d) => d.ferme));
      const corrigees = data.traces.filter(
        (t) => t.repondueLe >= data.debut && t.resultat !== 'EN_ATTENTE',
      );
      classes.push({
        ...c,
        actifs: ind.filter((x) => x.kpis.joursActifs > 0).length,
        tempsMoyenSec: ids.length
          ? ind.reduce((s, x) => s + x.kpis.tempsPeriodeSec, 0) / ids.length
          : 0,
        reussite: moyenne(corrigees.map((t) => t.score)),
        renduDevoirs: fermes.length ? fermes.filter((d) => d.rendu).length / fermes.length : null,
        moyenneDevoirs: moyenne(
          ind.flatMap((x) => (x.kpis.moyenneDevoirs === null ? [] : [x.kpis.moyenneDevoirs])),
        ),
        engagementMoyen: moyenne(ind.map((x) => x.kpis.engagement.score)),
        risqueEleve: risques.filter((r) => r.niveau === 'ELEVE').length,
        risqueMoyen: risques.filter((r) => r.niveau === 'MOYEN').length,
        tendance: tendance(h.evolutionClasse.map((p) => p.reussite)).sens,
      });
    }
    return { periode: { jours }, classes };
  }

  /** Blocs de classe : carte des compétences, évolution, régularité, activités, risque, matières. */
  private analysesClasse(
    h: Awaited<ReturnType<StatistiquesService['historique']>>,
    lignes: {
      id: string;
      prenom: string;
      nom: string;
      risque: ReturnType<StatistiquesService['risque']>;
      tendance: ReturnType<typeof tendance>;
    }[],
  ) {
    const eleves = [...h.parEleve.values()];
    // Calendrier de la classe : minutes et réponses cumulées, élèves actifs par jour.
    const premier = eleves[0]?.regularite.calendrier ?? [];
    const calendrier = premier.map((j, i) => {
      let minutes = 0;
      let reponses = 0;
      let actifs = 0;
      for (const e of eleves) {
        const x = e.regularite.calendrier[i]!;
        minutes += x.minutes;
        reponses += x.reponses;
        if (x.minutes > 0 || x.reponses > 0) actifs++;
      }
      return { jour: j.jour, minutes, reponses, actifs };
    });
    const somme = (k: 'heures' | 'joursSemaine', n: number) =>
      Array.from({ length: n }, (_, i) => eleves.reduce((s, e) => s + e.regularite[k][i]!, 0));
    // Activités et livres : réussite moyenne des élèves qui ont répondu.
    const activites = h.jeux
      .map((j) => {
        const r = eleves.flatMap((e) => e.activites.filter((a) => a.jeuId === j.id));
        const notes = r.flatMap((a) => (a.reussite === null ? [] : [a.reussite]));
        return {
          ...j,
          eleves: r.length,
          reponses: r.reduce((s, a) => s + a.reponses, 0),
          reussite: moyenne(notes),
        };
      })
      .filter((a) => a.eleves > 0)
      .sort((a, b) => (a.reussite ?? 1) - (b.reussite ?? 1));
    const matieres = new Map<string, { matiere: string; code: string; sec: number }>();
    for (const e of eleves)
      for (const m of e.tempsMatieres) {
        const x = matieres.get(m.code) ?? { ...m, sec: 0 };
        x.sec += m.sec;
        matieres.set(m.code, x);
      }
    return {
      competences: {
        liste: h.competences,
        eleves: lignes.map((l) => ({
          id: l.id,
          prenom: l.prenom,
          nom: l.nom,
          niveaux: Object.fromEntries(h.parEleve.get(l.id)!.competences),
        })),
      },
      evolution: h.evolutionClasse,
      tendance: tendance(h.evolutionClasse.map((p) => p.reussite)),
      regularite: {
        calendrier,
        heures: somme('heures', 24),
        joursSemaine: somme('joursSemaine', 7),
        joursActifsMoyen: moyenne(eleves.map((e) => e.regularite.joursActifs)),
        plusLongueSerieMediane: mediane(eleves.map((e) => e.regularite.plusLongueSerie)),
      },
      activites,
      risques: lignes
        .map((l) => ({
          id: l.id,
          prenom: l.prenom,
          nom: l.nom,
          ...l.risque,
          tendance: l.tendance.sens,
        }))
        .sort((a, b) => b.score - a.score),
      tempsMatieres: [...matieres.values()].sort((a, b) => b.sec - a.sec),
    };
  }

  async eleve(user: AuthUser, classeId: string, eleveId: string, jours: number) {
    const { classe, matieres } = await this.perimetre(user, classeId);
    const db = this.db(user);
    const ins = await db.inscription.findFirst({
      where: { classeId, eleveId, active: true },
      include: { eleve: { select: { id: true, prenom: true, nom: true, genre: true } } },
    });
    if (!ins) throw new NotFoundException('Élève introuvable');
    // Toute la classe est chargée : la fiche compare chaque indicateur à la médiane de la classe.
    const camarades = await db.inscription.findMany({
      where: { classeId, active: true },
      select: { eleveId: true },
    });
    const ids = camarades.map((c) => c.eleveId);
    const data = await this.charger(user, classeId, ids, matieres, jours);
    const h = await this.historique(user, ids, matieres, data);
    const ind = this.indicateurs(data, eleveId);
    const a = h.parEleve.get(eleveId)!;
    const classeKpis = ids.map((id) => this.indicateurs(data, id).kpis);
    // Données de l'élève seul (graphiques, cours, vidéos, exercices).
    const mine = {
      ...data,
      progressions: data.progressions.filter((p) => p.eleveId === eleveId),
      visionnages: data.visionnages.filter((v) => v.eleveId === eleveId),
      activites: data.activites.filter((x) => x.eleveId === eleveId),
      traces: data.traces.filter((t) => t.eleveId === eleveId),
    };
    const k = ind.kpis;
    const comparaisons = {
      tempsPeriodeSec: comparer(
        k.tempsPeriodeSec,
        classeKpis.map((x) => x.tempsPeriodeSec),
        600,
      ),
      joursActifs: comparer(
        k.joursActifs,
        classeKpis.map((x) => x.joursActifs),
        1,
      ),
      leconsTerminees: comparer(
        k.leconsTerminees,
        classeKpis.map((x) => x.leconsTerminees),
        1,
      ),
      exercices: comparer(
        k.exercices,
        classeKpis.map((x) => x.exercices),
        2,
      ),
      reussite: comparer(
        k.reussite,
        classeKpis.map((x) => x.reussite),
        0.05,
      ),
      moyenneDevoirs: comparer(
        k.moyenneDevoirs,
        classeKpis.map((x) => x.moyenneDevoirs),
        1,
      ),
      engagement: comparer(
        k.engagement.score,
        classeKpis.map((x) => x.engagement.score),
        5,
      ),
    };

    // Exercices (période + période précédente chargées) : regroupés par exercice.
    const parExercice = new Map<
      string,
      { titre: string; essais: { score: number; resultat: string; le: Date }[] }
    >();
    for (const t of mine.traces) {
      const e = parExercice.get(t.exerciceId) ?? { titre: t.exercice.titre, essais: [] };
      e.essais.push({ score: t.score, resultat: t.resultat, le: t.repondueLe });
      parExercice.set(t.exerciceId, e);
    }

    const jeux = await db.reponseActivite.findMany({
      where: { eleveId, jeu: { coursId: { in: data.cours.map((c) => c.id) } } },
      include: { jeu: { select: { titre: true, coursId: true } } },
      orderBy: { updatedAt: 'desc' },
    });

    return {
      eleve: ins.eleve,
      classe: { id: classe.id, nom: classe.nom, niveau: classe.niveau.nom },
      periode: { jours, debut: jourIso(data.debut) },
      kpis: ind.kpis,
      jours: this.serie(mine, jours),
      cours: data.cours.map((c) => ({
        id: c.id,
        titre: c.titre,
        matiere: c.matiere.nom,
        matiereCode: c.matiere.code,
        lecons: c.lecons.map((l) => {
          const p = mine.progressions.find((x) => x.leconId === l.id);
          return {
            id: l.id,
            titre: l.titre,
            termine: p?.termine ?? false,
            position: p?.position ?? 0,
            tempsSec: p?.tempsSec ?? 0,
            vueLe: p?.updatedAt ?? null,
          };
        }),
      })),
      videos: this.videos(mine, 1).map(({ retention: _r, ...v }) => {
        const vu = mine.visionnages.find((x) => x.leconId === v.leconId && x.index === v.index);
        return {
          coursTitre: v.coursTitre,
          leconId: v.leconId,
          leconTitre: v.leconTitre,
          index: v.index,
          titre: v.titre,
          dureeSec: vu?.dureeSec || v.dureeSec,
          secondesVues: vu?.secondesVues ?? 0,
          positionMax: vu?.positionMax ?? 0,
          termine: vu?.termine ?? false,
          vueLe: vu?.updatedAt ?? null,
        };
      }),
      exercices: [...parExercice.entries()]
        .map(([id, e]) => {
          const dernier = e.essais[e.essais.length - 1]!;
          return {
            id,
            titre: e.titre,
            tentatives: e.essais.length,
            meilleurScore: Math.max(...e.essais.map((x) => x.score)),
            dernierScore: dernier.score,
            dernierResultat: dernier.resultat,
            derniereFois: dernier.le,
          };
        })
        .sort((a, b) => b.derniereFois.getTime() - a.derniereFois.getTime()),
      devoirs: ind.devoirs,
      activites: jeux.map((r) => ({
        jeuId: r.jeuId,
        titre: r.jeu.titre,
        cours: data.cours.find((c) => c.id === r.jeu.coursId)?.titre ?? '',
        reponses: r.etat && typeof r.etat === 'object' ? Object.keys(r.etat).length : 0,
        tentatives: Array.isArray(r.tentatives) ? r.tentatives.length : 0,
        misAJourLe: r.updatedAt,
        // Réussite de l'élève (zones des livres corrigées, tentatives notées) et de la classe.
        reussite: a.activites.find((x) => x.jeuId === r.jeuId)?.reussite ?? null,
        reussiteClasse: moyenne(
          [...h.parEleve.values()].flatMap((e) =>
            e.activites.flatMap((x) =>
              x.jeuId === r.jeuId && x.reussite !== null ? [x.reussite] : [],
            ),
          ),
        ),
      })),
      comparaisons,
      competences: h.competences
        .flatMap((c) => {
          const m = a.competences.get(c.id);
          return m ? [{ ...c, ...m }] : [];
        })
        .sort((x, y) => x.maitrise - y.maitrise),
      evolution: a.evolution,
      evolutionClasse: h.evolutionClasse,
      tendance: a.tendance,
      regularite: a.regularite,
      risque: this.risque(ind.kpis, ind.devoirs, a.tendance.pente, data.maintenant),
      tempsMatieres: a.tempsMatieres,
    };
  }

  /**
   * Tableau de bord de l'élève connecté : uniquement ses propres données (aucune comparaison avec
   * les camarades). Médailles et niveau sur tout l'historique, le reste sur la période.
   */
  async moi(user: AuthUser, jours: number) {
    const db = this.db(user);
    const inscription = await db.inscription.findFirst({
      where: { eleveId: user.id, active: true },
      include: { classe: { include: { niveau: { select: { nom: true } } } } },
    });
    // Sans classe, l'identifiant nul ne correspond à aucun cours ni devoir.
    const classeId = inscription?.classeId ?? '00000000-0000-0000-0000-000000000000';
    const data = await this.charger(user, classeId, [user.id], null, jours);
    const ind = this.indicateurs(data, user.id);
    // Les signalements sont destinés au personnel : jamais envoyés à l’élève.
    const kpis = { ...ind.kpis, alertes: undefined };

    const [leconsFinies, videosFinies, traces, activitesJour, reponses] = await Promise.all([
      db.progressionLecture.count({ where: { eleveId: user.id, termine: true } }),
      db.visionnageVideo.count({ where: { eleveId: user.id, termine: true } }),
      db.traceApprentissage.findMany({
        where: { eleveId: user.id },
        select: {
          exerciceId: true,
          devoirId: true,
          resultat: true,
          score: true,
          repondueLe: true,
          exercice: { select: { titre: true } },
        },
        orderBy: { repondueLe: 'asc' },
      }),
      db.activiteJour.findMany({
        where: { eleveId: user.id },
        select: { jour: true, lectureSec: true, videoSec: true },
      }),
      db.reponseActivite.findMany({
        where: { eleveId: user.id },
        include: { jeu: { select: { titre: true } } },
        orderBy: { updatedAt: 'desc' },
      }),
    ]);

    const tentatives = (json: unknown) =>
      (Array.isArray(json) ? json : []) as { t?: unknown; ok?: unknown }[];
    const activites = reponses.map((r) => {
      const liste = tentatives(r.tentatives);
      return {
        jeuId: r.jeuId,
        titre: r.jeu.titre,
        tentatives: liste.filter((x) => typeof x.ok === 'boolean').length,
        justes: liste.filter((x) => x.ok === true).length,
        misAJourLe: r.updatedAt,
      };
    });
    const joursActifs = [
      ...activitesJour.filter((a) => a.lectureSec + a.videoSec > 0).map((a) => jourIso(a.jour)),
      ...traces.map((t) => jourIso(t.repondueLe)),
      ...reponses.flatMap((r) =>
        tentatives(r.tentatives).flatMap((x) =>
          typeof x.t === 'string' ? [x.t.slice(0, 10)] : [],
        ),
      ),
    ];
    const serie = seriesDeJours(joursActifs, jourIso(data.maintenant));
    const reussis = new Set(
      traces.filter((t) => t.resultat === 'CORRECT').map((t) => t.exerciceId),
    );

    const exercices = new Map<
      string,
      { id: string; titre: string; tentatives: number; meilleurScore: number; derniereFois: Date }
    >();
    for (const t of traces) {
      const e = exercices.get(t.exerciceId);
      exercices.set(t.exerciceId, {
        id: t.exerciceId,
        titre: t.exercice.titre,
        tentatives: (e?.tentatives ?? 0) + 1,
        meilleurScore: Math.max(e?.meilleurScore ?? 0, t.score),
        derniereFois: t.repondueLe,
      });
    }

    const videos = this.videos(data, 1)
      .flatMap(({ retention: _r, ...v }) => {
        const vu = data.visionnages.find((x) => x.leconId === v.leconId && x.index === v.index);
        if (!vu) return [];
        return [
          {
            coursId: vu.coursId,
            leconId: v.leconId,
            index: v.index,
            titre: v.titre || v.leconTitre,
            // Temps réellement regardé : avancer jusqu’à la fin ne compte pas.
            fraction: vu.termine
              ? 1
              : vu.dureeSec
                ? Math.min(0.89, vu.secondesVues / vu.dureeSec)
                : 0,
            secondesVues: vu.secondesVues,
            termine: vu.termine,
            vueLe: vu.updatedAt,
          },
        ];
      })
      .sort((x, y) => y.vueLe.getTime() - x.vueLe.getTime());

    return {
      classe: inscription
        ? { nom: inscription.classe.nom, niveau: inscription.classe.niveau.nom }
        : null,
      kpis,
      serie,
      recompenses: calculerRecompenses({
        lecons: leconsFinies,
        videos: videosFinies,
        exercices: reussis.size,
        activites: activites.reduce((s, a) => s + a.justes, 0),
        devoirs: new Set(traces.flatMap((t) => (t.devoirId ? [t.devoirId] : []))).size,
        serie: serie.record,
        temps: activitesJour.reduce((s, a) => s + Math.max(a.lectureSec, a.videoSec), 0) / 3600,
      }),
      jours: this.serie(data, jours),
      cours: data.cours.map((c) => {
        const ids = new Set(c.lecons.map((l) => l.id));
        const prog = data.progressions.filter((p) => ids.has(p.leconId));
        return {
          id: c.id,
          titre: c.titre,
          matiere: c.matiere.nom,
          matiereCode: c.matiere.code,
          lecons: c.lecons.length,
          terminees: prog.filter((p) => p.termine).length,
          tempsSec: prog.reduce((s, p) => s + p.tempsSec, 0),
        };
      }),
      exercices: [...exercices.values()]
        .sort((x, y) => y.derniereFois.getTime() - x.derniereFois.getTime())
        .slice(0, 8),
      videos: videos.slice(0, 8),
      activites: activites.slice(0, 8),
      devoirs: ind.devoirs,
    };
  }
}
