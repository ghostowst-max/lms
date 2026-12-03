import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { NoeudDoc, videosDuContenu } from '@lms/shared';
import { AuthUser } from '../common/auth-user';
import { DevoirsService } from '../exercices/devoirs.service';
import { PrismaService } from '../prisma/prisma.service';
import { TenantClient } from '../prisma/tenant';
import { calculerEngagement, NiveauEngagement } from './engagement';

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

  /** Classe du périmètre + matières visibles (null = toutes). */
  private async perimetre(user: AuthUser, classeId: string) {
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
            return {
              coursId: c.id,
              coursTitre: c.titre,
              leconId: l.id,
              leconTitre: l.titre,
              index,
              titre: titre || l.titre,
              dureeSec: duree,
              spectateurs: vs.filter((v) => v.secondesVues > 0).length,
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

  async classe(user: AuthUser, classeId: string, jours: number) {
    const { classe, matieres } = await this.perimetre(user, classeId);
    const inscrits = await this.db(user).inscription.findMany({
      where: { classeId, active: true },
      include: { eleve: { select: { id: true, prenom: true, nom: true, genre: true } } },
    });
    inscrits.sort((a, b) => a.eleve.nom.localeCompare(b.eleve.nom, 'fr'));
    const ids = inscrits.map((i) => i.eleve.id);
    const data = await this.charger(user, classeId, ids, matieres, jours);
    const lignes = inscrits.map((i) => ({
      ...i.eleve,
      ...this.indicateurs(data, i.eleve.id).kpis,
    }));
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
        return {
          id: d.id,
          titre: d.titre,
          fermeLe: d.fermeLe,
          rendus: rendus.length,
          eleves: n,
          moyenne20: moyenne(rendus.filter((x) => x.sur > 0).map((x) => (x.total / x.sur) * 20)),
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
    const data = await this.charger(user, classeId, [eleveId], matieres, jours);
    const ind = this.indicateurs(data, eleveId);

    // Exercices (période + période précédente chargées) : regroupés par exercice.
    const parExercice = new Map<
      string,
      { titre: string; essais: { score: number; resultat: string; le: Date }[] }
    >();
    for (const t of data.traces) {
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
      jours: this.serie(data, jours),
      cours: data.cours.map((c) => ({
        id: c.id,
        titre: c.titre,
        matiere: c.matiere.nom,
        matiereCode: c.matiere.code,
        lecons: c.lecons.map((l) => {
          const p = data.progressions.find((x) => x.leconId === l.id);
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
      videos: this.videos(data, 1).map((v) => {
        const mine = data.visionnages.find((x) => x.leconId === v.leconId && x.index === v.index);
        return {
          coursTitre: v.coursTitre,
          leconId: v.leconId,
          leconTitre: v.leconTitre,
          index: v.index,
          titre: v.titre,
          dureeSec: mine?.dureeSec || v.dureeSec,
          secondesVues: mine?.secondesVues ?? 0,
          positionMax: mine?.positionMax ?? 0,
          termine: mine?.termine ?? false,
          vueLe: mine?.updatedAt ?? null,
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
      })),
    };
  }
}
