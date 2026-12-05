import { randomUUID } from 'node:crypto';
import { Prisma, PrismaClient } from '@prisma/client';

/*
 * Données de démonstration des statistiques avancées (développement uniquement, comme le reste du
 * seed) : exercices rattachés au référentiel de compétences, 12 semaines de réponses avec des
 * profils d'élèves variés (en progrès, en baisse, irréguliers, décrochés), deux devoirs notés par
 * matière, tentatives dans les jeux, temps par matière et historique d'activité sur 12 semaines.
 * Déterministe (générateur à graine) et idempotent : rien n'est refait si l'étiquette
 * `demo-stats` existe déjà. Les élèves qui ont déjà de vraies réponses (comptes utilisés pour
 * tester, comme eleve01) ne sont jamais modifiés.
 */

const ETIQUETTE = 'demo-stats';
const JOUR = 86_400_000;
const HEURE = 3_600_000;

/** Générateur pseudo-aléatoire reproductible (mulberry32) à partir d'une chaîne. */
function alea(graine: string) {
  let a = [...graine].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619), 2166136261);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Profil {
  base: number;
  pente: number;
  assiduite: number;
  decroche: boolean;
}

function profil(eleveId: string): Profil {
  const r = alea(`profil:${eleveId}`);
  const type = r();
  return {
    // niveau de départ et progression par semaine (certains montent, d'autres baissent)
    base: 0.35 + r() * 0.5,
    pente: type < 0.3 ? 0.02 + r() * 0.03 : type < 0.5 ? -(0.015 + r() * 0.03) : (r() - 0.5) * 0.02,
    assiduite: 0.3 + r() * 0.65,
    decroche: r() < 0.15,
  };
}

/** Heure d'une séance (UTC) : surtout en fin d'après-midi, parfois à midi ou le matin. */
function heureSeance(r: () => number): number {
  const x = r();
  return x < 0.65
    ? 16 + Math.floor(r() * 4)
    : x < 0.85
      ? 12 + Math.floor(r() * 2)
      : 8 + Math.floor(r() * 2);
}

export async function ensureStatistiquesDemo(prisma: PrismaClient, eid: string): Promise<void> {
  if (
    await prisma.exercice.findFirst({ where: { etablissementId: eid, tags: { has: ETIQUETTE } } })
  )
    return;
  const maintenant = new Date();
  const aujourdHui = new Date(maintenant.toISOString().slice(0, 10));
  const reels = new Set(
    (
      await prisma.traceApprentissage.findMany({
        where: { etablissementId: eid },
        select: { eleveId: true },
        distinct: ['eleveId'],
      })
    ).map((t) => t.eleveId),
  );
  const classes = await prisma.classe.findMany({
    where: { etablissementId: eid, archivee: false, deletedAt: null },
    select: {
      id: true,
      nom: true,
      niveauId: true,
      inscriptions: { where: { active: true, deletedAt: null }, select: { eleveId: true } },
      affectations: {
        where: { deletedAt: null },
        select: { enseignantId: true, matiere: { select: { id: true, nom: true } } },
      },
    },
  });

  const traces: Prisma.TraceApprentissageCreateManyInput[] = [];
  const tentatives = new Map<string, number>();
  const tentative = (eleveId: string, exerciceId: string) => {
    const k = `${eleveId}:${exerciceId}`;
    const n = (tentatives.get(k) ?? 0) + 1;
    tentatives.set(k, n);
    return n;
  };
  const repondre = (
    eleveId: string,
    ex: { id: string; versionId: string },
    p: number,
    le: Date,
    devoirId: string | null,
    r: () => number,
  ) => {
    const x = r();
    const resultat = x < p ? 'CORRECT' : x < p + 0.08 ? 'PARTIEL' : 'INCORRECT';
    traces.push({
      id: randomUUID(),
      etablissementId: eid,
      eleveId,
      exerciceId: ex.id,
      exerciceVersionId: ex.versionId,
      devoirId,
      reponse: { type: 'QCM_UNIQUE', choix: resultat === 'CORRECT' ? 'a' : 'b' },
      resultat,
      score: resultat === 'CORRECT' ? 1 : resultat === 'PARTIEL' ? 0.5 : 0,
      dureeMs: Math.round(15_000 + r() * 75_000),
      tentative: tentative(eleveId, ex.id),
      repondueLe: le,
    });
  };

  for (const c of classes) {
    const eleves = c.inscriptions.map((i) => i.eleveId).filter((id) => !reels.has(id));
    if (!eleves.length) continue;
    const vus = new Set<string>();
    for (const aff of c.affectations) {
      if (vus.has(aff.matiere.id)) continue;
      vus.add(aff.matiere.id);
      const competences = await prisma.competence.findMany({
        where: {
          etablissementId: eid,
          matiereId: aff.matiere.id,
          niveauId: c.niveauId,
          parentId: { not: null },
          deletedAt: null,
        },
        orderBy: { code: 'asc' },
        take: 5,
        select: { id: true, libelle: true },
      });
      if (!competences.length) continue;
      // Un exercice par compétence, publié, rattaché au référentiel.
      const exercices: { id: string; versionId: string; competence: number }[] = [];
      for (const [i, comp] of competences.entries()) {
        const ex = await prisma.exercice.create({
          data: {
            etablissementId: eid,
            auteurId: aff.enseignantId,
            matiereId: aff.matiere.id,
            niveauId: c.niveauId,
            titre: `${comp.libelle.slice(0, 80)} — entraînement`,
            type: 'QCM_UNIQUE',
            tags: [ETIQUETTE],
            statut: 'PUBLIE',
            competences: { create: { competenceId: comp.id } },
            versions: {
              create: {
                etablissementId: eid,
                numero: 1,
                enonce: `Question d'entraînement (${aff.matiere.nom}) : ${comp.libelle}`,
                contenu: {
                  type: 'QCM_UNIQUE',
                  options: [
                    { id: 'a', texte: 'Réponse juste' },
                    { id: 'b', texte: 'Réponse fausse' },
                    { id: 'c', texte: 'Autre réponse fausse' },
                  ],
                  bonne: 'a',
                },
              },
            },
          },
          include: { versions: { select: { id: true } } },
        });
        exercices.push({ id: ex.id, versionId: ex.versions[0]!.id, competence: i });
      }
      // Deux devoirs clos (il y a 3 semaines et la semaine dernière) : 4 questions sur 5 points.
      const devoirs = [];
      for (const [n, semainesAvant] of [
        [1, 3],
        [2, 1],
      ] as const) {
        const fermeLe = new Date(aujourdHui.getTime() - semainesAvant * 7 * JOUR + 18 * HEURE);
        const items = exercices.slice(0, 4);
        const d = await prisma.devoir.create({
          data: {
            etablissementId: eid,
            auteurId: aff.enseignantId,
            classeId: c.id,
            matiereId: aff.matiere.id,
            titre: `Évaluation ${aff.matiere.nom} n° ${n}`,
            consigne: 'Évaluation de démonstration (statistiques).',
            ouvreLe: new Date(fermeLe.getTime() - 6 * JOUR),
            fermeLe,
            items: {
              create: items.map((e, ordre) => ({
                exerciceId: e.id,
                exerciceVersionId: e.versionId,
                ordre,
                points: 5,
              })),
            },
          },
        });
        devoirs.push({ d, items, semainesAvant });
      }

      for (const eleveId of eleves) {
        const p = profil(eleveId);
        const r = alea(`${eleveId}:${aff.matiere.id}`);
        // Chaque compétence a sa difficulté : la carte de chaleur n'est pas uniforme.
        const difficulte = exercices.map(() => (r() - 0.5) * 0.3);
        const reussite = (semaine: number, comp: number) =>
          Math.min(
            0.97,
            Math.max(0.05, p.base + p.pente * (semaine - 6) + (difficulte[comp] ?? 0)),
          );
        // 12 semaines d'entraînement (semaine 0 = il y a 11 semaines, 11 = cette semaine).
        for (let s = 0; s < 12; s++) {
          const seances = Math.floor(r() * 3 * p.assiduite + (r() < p.assiduite ? 1 : 0));
          for (let k = 0; k < seances; k++) {
            const joursAvant = (11 - s) * 7 + Math.floor(r() * 7);
            if (p.decroche && joursAvant < 14) continue;
            const le = new Date(
              aujourdHui.getTime() -
                joursAvant * JOUR +
                heureSeance(r) * HEURE +
                Math.floor(r() * 50) * 60_000,
            );
            if (le > maintenant) continue;
            const nb = 2 + Math.floor(r() * 3);
            for (let q = 0; q < nb; q++) {
              const ex = exercices[Math.floor(r() * exercices.length)]!;
              repondre(
                eleveId,
                ex,
                reussite(s, ex.competence),
                new Date(le.getTime() + q * 90_000),
                null,
                r,
              );
            }
          }
        }
        // Devoirs : rendus selon l'assiduité (le décrocheur ne rend pas le dernier).
        for (const { d, items, semainesAvant } of devoirs) {
          if (r() > p.assiduite + 0.25 || (p.decroche && semainesAvant === 1)) continue;
          const le = new Date(d.fermeLe.getTime() - (1 + Math.floor(r() * 3)) * JOUR - 2 * HEURE);
          for (const [q, ex] of items.entries())
            repondre(
              eleveId,
              ex,
              reussite(11 - semainesAvant, ex.competence),
              new Date(le.getTime() + q * 120_000),
              d.id,
              r,
            );
        }
      }
    }

    // Jeux « Let's play » des cours de la classe : tentatives notées (réussite par activité).
    const jeux = await prisma.jeu.findMany({
      where: {
        etablissementId: eid,
        deletedAt: null,
        integre: false,
        cours: { statut: 'PUBLIE', deletedAt: null, classes: { some: { classeId: c.id } } },
      },
      select: { id: true },
    });
    for (const jeu of jeux)
      for (const eleveId of eleves) {
        const p = profil(eleveId);
        const r = alea(`${eleveId}:${jeu.id}`);
        if (r() > p.assiduite) continue;
        if (await prisma.reponseActivite.findFirst({ where: { jeuId: jeu.id, eleveId } })) continue;
        const n = 4 + Math.floor(r() * 10);
        const liste = Array.from({ length: n }, (_, i) => {
          const t = new Date(
            aujourdHui.getTime() -
              Math.floor(r() * 25) * JOUR +
              heureSeance(r) * HEURE +
              i * 40_000,
          );
          return { q: `Question ${i + 1}`, r: '—', ok: r() < p.base + 0.1, t: t.toISOString() };
        }).sort((a, b) => a.t.localeCompare(b.t));
        await prisma.reponseActivite.create({
          data: {
            etablissementId: eid,
            jeuId: jeu.id,
            eleveId,
            tentatives: liste,
            updatedAt: new Date(liste[liste.length - 1]!.t),
          },
        });
      }
  }
  for (let i = 0; i < traces.length; i += 1000)
    await prisma.traceApprentissage.createMany({ data: traces.slice(i, i + 1000) });

  await completerActivite(prisma, eid, reels, aujourdHui);
  process.stdout.write(
    `Statistiques de démonstration : ${traces.length} réponse(s) d'exercices créée(s)\n`,
  );
}

/**
 * Historique de temps sur 12 semaines (l'activité de démonstration n'en couvrait que 4) et détail
 * par matière pour les élèves de démonstration.
 */
async function completerActivite(
  prisma: PrismaClient,
  eid: string,
  reels: Set<string>,
  aujourdHui: Date,
): Promise<void> {
  const lignes = await prisma.activiteJour.findMany({
    where: { etablissementId: eid },
    select: { eleveId: true, jour: true, lectureSec: true, videoSec: true },
  });
  const parEleve = new Map<string, typeof lignes>();
  for (const l of lignes) parEleve.set(l.eleveId, [...(parEleve.get(l.eleveId) ?? []), l]);
  const inscriptions = await prisma.inscription.findMany({
    where: { etablissementId: eid, active: true, deletedAt: null },
    select: {
      eleveId: true,
      classe: {
        select: { affectations: { where: { deletedAt: null }, select: { matiereId: true } } },
      },
    },
  });
  const nouveaux: Prisma.ActiviteJourCreateManyInput[] = [];
  const parMatiere: Prisma.ActiviteJourMatiereCreateManyInput[] = [];
  for (const ins of inscriptions) {
    if (reels.has(ins.eleveId)) continue;
    const existants = parEleve.get(ins.eleveId) ?? [];
    if (!existants.length) continue;
    const p = profil(ins.eleveId);
    const r = alea(`temps:${ins.eleveId}`);
    const plusAncien = Math.min(...existants.map((x) => x.jour.getTime()));
    const ajout: typeof existants = [];
    for (let d = 83; d >= 0; d--) {
      const jour = new Date(aujourdHui.getTime() - d * JOUR);
      if (jour.getTime() >= plusAncien) break;
      const weekend = [0, 6].includes(jour.getUTCDay());
      if (r() > p.assiduite * (weekend ? 0.45 : 1)) continue;
      const lectureSec = Math.round(300 + r() * 2100);
      const videoSec = r() < 0.45 ? Math.round(Math.min(lectureSec, 60 + r() * 640)) : 0;
      ajout.push({ eleveId: ins.eleveId, jour, lectureSec, videoSec });
      nouveaux.push({
        etablissementId: eid,
        eleveId: ins.eleveId,
        jour,
        lectureSec,
        videoSec,
        updatedAt: new Date(jour.getTime() + 17 * HEURE),
      });
    }
    const matieres = [...new Set(ins.classe.affectations.map((a) => a.matiereId))];
    if (!matieres.length) continue;
    for (const l of [...existants, ...ajout]) {
      // Répartition du temps du jour entre les matières de la classe.
      const parts = matieres.map(() => 0.2 + r());
      const total = parts.reduce((s, x) => s + x, 0);
      matieres.forEach((m, i) =>
        parMatiere.push({
          etablissementId: eid,
          eleveId: ins.eleveId,
          matiereId: m,
          jour: l.jour,
          lectureSec: Math.round((l.lectureSec * parts[i]!) / total),
          videoSec: Math.round((l.videoSec * parts[i]!) / total),
        }),
      );
    }
  }
  for (let i = 0; i < nouveaux.length; i += 1000)
    await prisma.activiteJour.createMany({
      data: nouveaux.slice(i, i + 1000),
      skipDuplicates: true,
    });
  for (let i = 0; i < parMatiere.length; i += 1000)
    await prisma.activiteJourMatiere.createMany({
      data: parMatiere.slice(i, i + 1000),
      skipDuplicates: true,
    });
}
