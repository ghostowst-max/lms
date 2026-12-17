/**
 * Jeu de donnees de demonstration (developpement uniquement).
 * Refuse de s executer en production. Les comptes de demo partagent un mot de passe et, pour
 * le personnel (2FA obligatoire), un secret TOTP connus, documentes dans CLAUDE.md.
 */
import {
  construireCahierAngles,
  ETIQUETTE_EXERCICES_CAHIER,
  EXERCICES_CAHIER_ANGLES,
  JEUX_CAHIER_ANGLES,
  TITRE_CAHIER_ANGLES,
  TITRE_LECON_CAHIER_ANGLES,
} from './contenus/maths-6e-cahier-angles';
import { SOMMAIRE_FRANCAIS } from './contenus/francais-sommaire';
import { preparerLivreInformatique } from './contenus/livre-informatique';
import { GLISSER_MATHS_6E_U3 } from './contenus/maths-6e-u3-glisser';
import { JEUX_MATHS_6E_U3 } from './contenus/maths-6e-u3-jeux';
import { ensureUnitesMathsDemo } from './contenus/maths-unites-demo';
import { injecterDonnees } from '../src/ia/ia-cours.service';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Prisma, PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';
import { authenticator } from 'otplib';
import { validerContenu } from '@lms/shared';
import { encryptSecret } from '../src/auth/crypto';
import { SECTIONS_INVENTIONS, UNITE_INVENTIONS } from './contenus/francais-6e-u3';
import { ACTIVITES_PAR_LECON, ACTIVITES_U3 } from './contenus/francais-6e-u3-activites';
import { construireActivite } from './activites-modeles';
import { ensureRessourcesStockage } from './ressources-stockage';
import { ensureStatistiquesDemo } from './stats-demo';

const DEMO_PASSWORD = 'Demo-Passw0rd-2025';
const DEMO_TOTP_SECRET = 'JBSWY3DPEHPK3PXP';
const DOMAIN = 'demo.lms.test';
const ANNEE = '2025-2026';

const prisma = new PrismaClient();

// Noms marocains (plateforme destinee aux ecoles du Maroc). Eleve i : PRENOMS[i % 20] + NOMS[i % 17]
// (40 combinaisons distinctes). Les comptes sont reperes par e-mail : voir ensureNomsDemo.
const PRENOMS = [
  'Lina',
  'Yassine',
  'Salma',
  'Adam',
  'Imane',
  'Rayan',
  'Aya',
  'Hamza',
  'Nour',
  'Ilyas',
  'Malak',
  'Anas',
  'Hiba',
  'Omar',
  'Douae',
  'Zakaria',
  'Meryem',
  'Ayoub',
  'Kenza',
  'Mehdi',
];
const NOMS = [
  'El Amrani',
  'Benali',
  'Alaoui',
  'Bennani',
  'Tazi',
  'El Idrissi',
  'Chraibi',
  'Berrada',
  'El Fassi',
  'Lahlou',
  'Ouazzani',
  'Kettani',
  'Sqalli',
  'Benjelloun',
  'Zniber',
  'Naciri',
  'Bouzidi',
];
const ENSEIGNANTS: [string, string][] = [
  ['Khadija', 'Mansouri'],
  ['Mustapha', 'Haddad'],
  ['Samira', 'Saidi'],
  ['Abdelkader', 'Rami'],
  ['Latifa', 'Jabri'],
  ['Hassan', 'Cherkaoui'],
];
const nomEleve = (i: number): [string, string] => [
  PRENOMS[i % PRENOMS.length] ?? 'Eleve',
  NOMS[i % NOMS.length] ?? 'Eleve',
];
/** Comptes de demonstration nommes (hors eleves et enseignants). */
const AUTRES_COMPTES: Record<string, [string, string]> = {
  admin: ['Nadia', 'Bensouda'],
  pedagogie: ['Youssef', 'Belkadi'],
  parent1: ['Rachid', 'El Amrani'], // parent de eleve01 (meme nom de famille)
  superadmin: ['Karim', 'Lamrani'],
};

const COMPETENCES: Record<string, { domaine: string; items: string[] }[]> = {
  MATH: [
    {
      domaine: 'Nombres et calculs',
      items: ['Operations sur les entiers', 'Fractions', 'Nombres decimaux'],
    },
    { domaine: 'Geometrie', items: ['Perimetres et aires', 'Angles', 'Symetrie'] },
    { domaine: 'Grandeurs et mesures', items: ['Longueurs et masses', 'Durees'] },
  ],
  FR: [
    {
      domaine: 'Lecture et comprehension',
      items: ['Comprendre un texte narratif', 'Identifier les idees principales'],
    },
    { domaine: 'Grammaire', items: ['Nature des mots', 'Fonctions dans la phrase', 'Accords'] },
    { domaine: 'Conjugaison et orthographe', items: ['Temps simples', 'Homophones grammaticaux'] },
  ],
};

/**
 * Modeles « Let's play » : jeux HTML autonomes (prisma/jeux/*.html) ranges dans un cours par
 * matiere, niveau 6eme, publie pour les classes de 6eme ou la matiere est enseignee.
 */
const LETS_PLAY: {
  matiere: string;
  titre: string;
  description: string;
  jeux: { fichier: string; titre: string; description: string }[];
}[] = [
  {
    matiere: 'FR',
    titre: "Let's play — Français",
    description: 'Des jeux pour apprendre en s’amusant : alphabet, lettres, syllabes et mots.',
    jeux: [
      {
        fichier: 'chenille-gourmande',
        titre: 'La Chenille Gourmande',
        description: "L'alphabet, l'ordre des lettres et l'épellation.",
      },
      {
        fichier: 'moustache-le-pecheur',
        titre: 'Moustache, le chat pêcheur de mots',
        description: 'Pêcher les bonnes lettres, syllabes et mots.',
      },
    ],
  },
  {
    matiere: 'MATH',
    titre: "Let's play — Mathématiques",
    description: 'Des jeux pour s’entraîner : nombres, calcul mental, heure et mémoire.',
    jeux: [
      {
        fichier: 'rainette-la-grenouille',
        titre: 'Rainette et la Mare aux Nombres',
        description:
          'Ranger les nombres, compter de 1 en 1, de 2 en 2, de 5 en 5, de 10 en 10 et à l’envers.',
      },
      {
        fichier: 'zap-la-fusee',
        titre: 'Zap et la Fusée des Calculs',
        description: 'Calcul mental : additions, soustractions, compléments à 10 et doubles.',
      },
      {
        fichier: 'marmottes-et-horloges',
        titre: 'Coucou les Marmottes !',
        description: "Lire l'heure : heures pile, et demie, et quart, moins le quart.",
      },
      {
        fichier: 'hibou-magicien',
        titre: 'Les Cartes du Hibou Magicien',
        description:
          'Mémoire : associer nombres et quantités, majuscules et minuscules, images et mots, calculs et résultats.',
      },
    ],
  },
];

/** Idempotent : cree les cours « Let's play » et leurs jeux s'ils manquent. */
async function ensureLetsPlay(): Promise<void> {
  const etab = await prisma.etablissement.findUnique({ where: { slug: 'college-demo' } });
  if (!etab) return;
  const eid = etab.id;
  const niveau = await prisma.niveau.findFirst({
    where: { etablissementId: eid, nom: '6eme', deletedAt: null },
  });
  if (!niveau) return;
  let ajoutes = 0;
  for (const bloc of LETS_PLAY) {
    const matiere = await prisma.matiere.findFirst({
      where: { etablissementId: eid, code: bloc.matiere, deletedAt: null },
    });
    if (!matiere) continue;
    // Auteur et classes cibles : les affectations de 6eme dans cette matiere (regle de publication).
    const affectations = await prisma.affectation.findMany({
      where: {
        etablissementId: eid,
        matiereId: matiere.id,
        deletedAt: null,
        classe: { niveauId: niveau.id, deletedAt: null },
      },
      orderBy: { createdAt: 'asc' },
    });
    const auteur = affectations[0];
    if (!auteur) continue;
    const cours =
      (await prisma.cours.findFirst({
        where: { etablissementId: eid, titre: bloc.titre, deletedAt: null },
      })) ??
      (await prisma.cours.create({
        data: {
          etablissementId: eid,
          auteurId: auteur.enseignantId,
          matiereId: matiere.id,
          niveauId: niveau.id,
          titre: bloc.titre,
          description: bloc.description,
          statut: 'PUBLIE',
          publieLe: new Date(),
          classes: {
            create: [...new Set(affectations.map((a) => a.classeId))].map((classeId) => ({
              classeId,
            })),
          },
        },
      }));
    for (const [ordre, j] of bloc.jeux.entries()) {
      const existe = await prisma.jeu.findFirst({
        where: { coursId: cours.id, titre: j.titre, deletedAt: null },
      });
      if (existe) continue;
      await prisma.jeu.create({
        data: {
          etablissementId: eid,
          coursId: cours.id,
          auteurId: cours.auteurId,
          titre: j.titre,
          description: j.description,
          html: readFileSync(join(__dirname, 'jeux', `${j.fichier}.html`), 'utf8'),
          ordre,
        },
      });
      ajoutes++;
    }
  }
  if (ajoutes > 0) process.stdout.write(`Let's play : ${ajoutes} jeu(x) ajoute(s).\n`);
}

/**
 * « La magie des mots », unite 3 : livres interactifs HTML (prisma/livres/la-magie-des-mots-u3/
 * <code>-section<n>.html) dont les pages et audios sont servis par le web
 * (apps/web/public/ressources/la-magie-des-mots/u3/<code>/). Un cours de francais par niveau,
 * module « Unite 3 », un chapitre par section, une lecon publiee qui integre le livre (bloc
 * `activite` -> `Jeu` integre).
 */
const MAGIE_DES_MOTS: {
  code: string;
  niveau: string;
  ordre: number;
  sections: [string, string];
}[] = [
  {
    code: 'cp',
    niveau: 'CP',
    ordre: -5,
    sections: ['Je prends soin de mon corps', 'Conseils et bonne santé'],
  },
  {
    code: 'ce1',
    niveau: 'CE1',
    ordre: -4,
    sections: ['Des conseils pour bien manger', 'Recettes, fruits et légumes'],
  },
  {
    code: 'ce2',
    niveau: 'CE2',
    ordre: -3,
    sections: ['Les dangers qui nous menacent', 'Faisons attention à notre alimentation !'],
  },
  {
    code: 'cm1',
    niveau: 'CM1',
    ordre: -2,
    sections: ['Loisirs actifs et conséquences', 'Nos loisirs et leurs bienfaits'],
  },
  {
    code: 'cm2',
    niveau: 'CM2',
    ordre: -1,
    sections: ['Les TIC : comprendre et expliquer', 'Les TIC : règles et avenir'],
  },
  {
    code: '6e',
    niveau: '6eme',
    ordre: 0,
    sections: ['Renseigner sur les inventions', 'Expliquer un phénomène'],
  },
];
const MAGIE_TITRE = 'Français — La magie des mots';
const livreHtml = (code: string, section: number): string =>
  readFileSync(
    join(__dirname, 'livres', 'la-magie-des-mots-u3', `${code}-section${section + 1}.html`),
    'utf8',
  );

/** Une lecon qui integre une activite HTML (`Jeu` integre, bloc `activite`). */
interface LeconActivite {
  titre: string;
  intro: string;
  jeuTitre: string;
  jeuDescription: string;
  html: string;
}
interface CoursActivites {
  matiere: string;
  niveau: string;
  ordreNiveau: number;
  titre: string;
  description: string;
  module: string;
  chapitres: { titre: string; lecons: LeconActivite[] }[];
}

/**
 * Idempotent : niveau (cree si absent, avec une classe `<niveau>A`), affectation de l'auteur
 * (premier enseignant de la matiere) aux classes du niveau, puis cours publie pour ces classes :
 * module > un chapitre par entree > une lecon publiee par activite. Si le cours existe deja, le
 * HTML des activites (reperees par leur ordre dans le cours) est resynchronise avec les fichiers.
 */
async function ensureCoursActivites(
  eid: string,
  def: CoursActivites & { classesAffecteesSeulement?: boolean },
): Promise<{ cree: boolean; majs: number }> {
  const matiere = await prisma.matiere.findFirst({
    where: { etablissementId: eid, code: def.matiere, deletedAt: null },
  });
  if (!matiere) return { cree: false, majs: 0 };
  const prof = await prisma.affectation.findFirst({
    where: { etablissementId: eid, matiereId: matiere.id, deletedAt: null },
    orderBy: { createdAt: 'asc' },
  });
  if (!prof) return { cree: false, majs: 0 };
  const niveau =
    (await prisma.niveau.findFirst({
      where: { etablissementId: eid, nom: def.niveau, deletedAt: null },
    })) ??
    (await prisma.niveau.create({
      data: { etablissementId: eid, nom: def.niveau, ordre: def.ordreNiveau },
    }));
  let classes = await prisma.classe.findMany({
    where: {
      etablissementId: eid,
      niveauId: niveau.id,
      deletedAt: null,
      archivee: false,
      ...(def.classesAffecteesSeulement && {
        affectations: {
          some: { enseignantId: prof.enseignantId, matiereId: matiere.id, deletedAt: null },
        },
      }),
    },
    orderBy: { nom: 'asc' },
  });
  if (classes.length === 0) {
    if (def.classesAffecteesSeulement) return { cree: false, majs: 0 };
    classes = [
      await prisma.classe.create({
        data: {
          etablissementId: eid,
          niveauId: niveau.id,
          nom: `${def.niveau}A`,
          anneeScolaire: ANNEE,
        },
      }),
    ];
  }
  // Regle de publication : l'auteur doit enseigner la matiere dans les classes ciblees.
  for (const classe of classes) {
    await prisma.affectation.upsert({
      where: {
        enseignantId_classeId_matiereId: {
          enseignantId: prof.enseignantId,
          classeId: classe.id,
          matiereId: matiere.id,
        },
      },
      update: {},
      create: {
        etablissementId: eid,
        enseignantId: prof.enseignantId,
        classeId: classe.id,
        matiereId: matiere.id,
      },
    });
  }

  const lecons = def.chapitres.flatMap((c) => c.lecons);
  const existe = await prisma.cours.findFirst({
    where: { etablissementId: eid, niveauId: niveau.id, titre: def.titre, deletedAt: null },
  });
  if (existe) {
    let majs = 0;
    for (const [ordre, l] of lecons.entries()) {
      const maj = await prisma.jeu.updateMany({
        where: { coursId: existe.id, integre: true, ordre, deletedAt: null, NOT: { html: l.html } },
        data: { html: l.html, version: { increment: 1 } },
      });
      majs += maj.count;
    }
    return { cree: false, majs };
  }

  await prisma.$transaction(
    async (tx) => {
      const cours = await tx.cours.create({
        data: {
          etablissementId: eid,
          auteurId: prof.enseignantId,
          matiereId: matiere.id,
          niveauId: niveau.id,
          titre: def.titre,
          description: def.description,
          statut: 'PUBLIE',
          publieLe: new Date(),
          classes: { create: classes.map((c) => ({ classeId: c.id })) },
        },
      });
      const module = await tx.module.create({
        data: { etablissementId: eid, coursId: cours.id, titre: def.module, ordre: 0 },
      });
      let ordreJeu = 0;
      for (const [i, ch] of def.chapitres.entries()) {
        const chapitre = await tx.chapitre.create({
          data: {
            etablissementId: eid,
            coursId: cours.id,
            moduleId: module.id,
            titre: ch.titre,
            ordre: i,
          },
        });
        for (const [j, l] of ch.lecons.entries()) {
          const jeu = await tx.jeu.create({
            data: {
              etablissementId: eid,
              coursId: cours.id,
              auteurId: prof.enseignantId,
              titre: l.jeuTitre,
              description: l.jeuDescription,
              html: l.html,
              ordre: ordreJeu++,
              integre: true,
            },
          });
          const contenu = {
            type: 'doc',
            content: [
              { type: 'paragraph', content: [{ type: 'text', text: l.intro }] },
              { type: 'activite', attrs: { jeuId: jeu.id, titre: jeu.titre } },
            ],
          };
          const lecon = await tx.lecon.create({
            data: {
              etablissementId: eid,
              coursId: cours.id,
              chapitreId: chapitre.id,
              titre: l.titre,
              ordre: j,
              brouillon: contenu,
              dernierSnapshotLe: new Date(),
            },
          });
          const version = await tx.leconVersion.create({
            data: {
              etablissementId: eid,
              leconId: lecon.id,
              numero: 1,
              contenu,
              libelle: 'Publication',
              auteurId: prof.enseignantId,
            },
          });
          await tx.lecon.update({
            where: { id: lecon.id },
            data: { versionPublieeId: version.id },
          });
        }
      }
    },
    { timeout: 60_000 },
  );
  return { cree: true, majs: 0 };
}

async function ensureLivreInformatique() {
  const eid = await etablissementDemo();
  if (!eid) throw new Error('Le collège de démonstration est introuvable.');
  const source = readFileSync(join(__dirname, '..', '..', '..', 'livreinfos.html'), 'utf8');
  const titre = 'Excel, mon assistant calcul';
  const description =
    'Manuel Atlas de 6AP sur les formules, les fonctions et les graphiques dans Excel.';
  const resultat = await ensureCoursActivites(eid, {
    matiere: 'INFO',
    niveau: '6eme',
    ordreNiveau: 0,
    classesAffecteesSeulement: true,
    titre: 'Informatique — Unité 2 : Excel, mon assistant calcul',
    description,
    module: 'Unité 2 — Excel',
    chapitres: [
      {
        titre: 'Manuel interactif Atlas',
        lecons: [
          {
            titre,
            intro: 'Feuillette le manuel et réalise les activités directement dans les pages.',
            jeuTitre: titre,
            jeuDescription: description,
            html: preparerLivreInformatique(source),
          },
        ],
      },
    ],
  });
  process.stdout.write(`Manuel d’informatique : ${resultat.cree ? 'cours créé' : `${resultat.majs} livre(s) mis à jour`}.\n`);
}

/** JSON a cles triees : PostgreSQL (jsonb) ne conserve pas l'ordre des cles. */
const stable = (v: unknown): string =>
  JSON.stringify(v, (_k, x: unknown) =>
    x && typeof x === 'object' && !Array.isArray(x)
      ? Object.fromEntries(
          Object.entries(x as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)),
        )
      : x,
  );

/**
 * Cours complet « Francais 6e — Unite 3 : Inventions et decouvertes » (prisma/contenus/
 * francais-6e-u3.ts) pour les classes de 6eme : 15 lecons, les deux livres interactifs, l'activite
 * « L'atelier des inventeurs » (integree) et le jeu « Le labo des inventions » (visible aussi dans
 * « Let's play »). Idempotent : si le cours existe, les pages HTML et les lecons modifiees sont
 * resynchronisees (nouvelle version publiee).
 */
const activitesDeLecon = (titre: string): string[] =>
  Object.entries(ACTIVITES_PAR_LECON).find(([debut]) => titre.startsWith(debut))?.[1] ?? [];

const LIVRES_INVENTIONS = [
  'Livre — Section 1 : Renseigner sur les inventions',
  'Livre — Section 2 : Expliquer un phénomène',
] as const;

const indexLivre = (page: number) => (page <= 20 ? 0 : 1);

function blocLivre(pageLivre: number, jeuId: string): Prisma.InputJsonObject {
  return { type: 'activite', attrs: { jeuId, titre: LIVRES_INVENTIONS[indexLivre(pageLivre)], pageLivre } };
}

/** Mise à jour ciblée d'une unité 3 déjà installée, en conservant ses textes et brouillons. */
async function actualiserPagesLivreInventions(): Promise<void> {
  const etablissementId = await etablissementDemo();
  if (!etablissementId) throw new Error('Le collège de démonstration est introuvable.');
  const cours = await prisma.cours.findFirstOrThrow({
    where: { etablissementId, titre: UNITE_INVENTIONS.titre, deletedAt: null },
    select: { id: true },
  });
  const unites = SECTIONS_INVENTIONS.flatMap((section) =>
    section.sousSections.flatMap((sousSection) => sousSection.unites),
  ).filter((lecon) => lecon.pageLivre !== undefined);
  const total = await prisma.$transaction(async (tx) => {
    const livres: string[] = [];
    for (const [index, titre] of LIVRES_INVENTIONS.entries()) {
      const livre = await tx.jeu.findFirstOrThrow({
        where: { coursId: cours.id, titre, deletedAt: null },
        select: { id: true, html: true },
      });
      const html = livreHtml('6e', index);
      if (livre.html !== html)
        await tx.jeu.update({ where: { id: livre.id }, data: { html, version: { increment: 1 } } });
      livres.push(livre.id);
    }
    let misesAJour = 0;
    for (const { titre, pageLivre } of unites) {
      const lecon = await tx.lecon.findFirstOrThrow({
        where: { coursId: cours.id, titre, deletedAt: null },
        include: { versionPubliee: true },
      });
      const page = pageLivre!;
      const jeuId = livres[indexLivre(page)]!;
      const ajouterLivre = (doc: Prisma.JsonValue | undefined): Prisma.InputJsonObject => {
        if (!doc || typeof doc !== 'object' || Array.isArray(doc) || !Array.isArray(doc.content))
          throw new Error(`Document de la leçon « ${titre} » introuvable.`);
        const autres = doc.content.filter((n) => {
          if (!n || typeof n !== 'object' || Array.isArray(n) || n.type !== 'activite') return true;
          const attrs = n.attrs;
          return !attrs || typeof attrs !== 'object' || Array.isArray(attrs) || attrs.jeuId !== jeuId;
        });
        return { ...doc, content: [blocLivre(page, jeuId), ...autres] };
      };
      const ancienPublie = lecon.versionPubliee;
      const contenu = ajouterLivre(ancienPublie?.contenu);
      const brouillon = ajouterLivre(lecon.brouillon);
      const publier = stable(ancienPublie?.contenu) !== stable(contenu);
      if (!publier && stable(lecon.brouillon) === stable(brouillon)) continue;
      let versionPublieeId = lecon.versionPublieeId;
      if (publier) {
        const dernier = await tx.leconVersion.findFirst({
          where: { leconId: lecon.id },
          orderBy: { numero: 'desc' },
          select: { numero: true },
        });
        const version = await tx.leconVersion.create({
          data: {
            etablissementId,
            leconId: lecon.id,
            numero: (dernier?.numero ?? 0) + 1,
            contenu,
            libelle: 'Ouverture à la page du manuel',
            auteurId: ancienPublie!.auteurId,
          },
        });
        versionPublieeId = version.id;
      }
      await tx.lecon.update({
        where: { id: lecon.id, version: lecon.version },
        data: { brouillon, versionPublieeId, version: { increment: 1 } },
      });
      misesAJour++;
    }
    return misesAJour;
  });
  process.stdout.write(`Unité 3 de français : ${total} leçon(s) reliée(s) au manuel.\n`);
}

async function ensureUniteInventions(): Promise<void> {
  const eid = await etablissementDemo();
  if (!eid) return;
  const matiere = await prisma.matiere.findFirst({
    where: { etablissementId: eid, code: 'FR', deletedAt: null },
  });
  const niveau = await prisma.niveau.findFirst({
    where: { etablissementId: eid, nom: '6eme', deletedAt: null },
  });
  if (!matiere || !niveau) return;
  const classes = await prisma.classe.findMany({
    where: { etablissementId: eid, niveauId: niveau.id, deletedAt: null, archivee: false },
  });
  const aff = await prisma.affectation.findFirst({
    where: {
      etablissementId: eid,
      matiereId: matiere.id,
      classeId: { in: classes.map((k) => k.id) },
    },
    orderBy: { createdAt: 'asc' },
  });
  if (!aff || classes.length === 0) return;
  const auteurId = aff.enseignantId;
  for (const classe of classes)
    await prisma.affectation.upsert({
      where: {
        enseignantId_classeId_matiereId: {
          enseignantId: auteurId,
          classeId: classe.id,
          matiereId: matiere.id,
        },
      },
      update: {},
      create: {
        etablissementId: eid,
        enseignantId: auteurId,
        classeId: classe.id,
        matiereId: matiere.id,
      },
    });

  const dossier = join(__dirname, 'activites', 'francais-6e-u3');
  const PAGES: Record<
    string,
    { titre: string; description: string; html: string; integre: boolean }
  > = {
    livre1: {
      titre: LIVRES_INVENTIONS[0],
      description: 'La magie des mots 6e, unité 3 : livre interactif.',
      html: livreHtml('6e', 0),
      integre: true,
    },
    livre2: {
      titre: LIVRES_INVENTIONS[1],
      description: 'La magie des mots 6e, unité 3 : livre interactif.',
      html: livreHtml('6e', 1),
      integre: true,
    },
    atelier: {
      titre: 'L’atelier des inventeurs',
      description: 'Six ateliers d’entraînement sur l’unité 3, avec étoiles et diplôme.',
      html: readFileSync(join(dossier, 'atelier-inventeurs.html'), 'utf8'),
      integre: true,
    },
    jeu: {
      titre: 'Le labo des inventions',
      description:
        'Construis ta fusée en répondant juste : antonymes, inventeurs et frise du temps.',
      html: readFileSync(join(dossier, 'jeu-labo-inventions.html'), 'utf8'),
      integre: false,
    },
  };
  // Activités construites sur les modèles de `prisma/modeles-activites/` (contenu de l'unité 3).
  for (const [cle, a] of Object.entries(ACTIVITES_U3))
    PAGES[cle] = {
      titre: a.titre,
      description: a.description,
      html: construireActivite(a.modele, a.contenu),
      integre: a.integre,
    };

  let cours = await prisma.cours.findFirst({
    where: {
      etablissementId: eid,
      niveauId: niveau.id,
      titre: UNITE_INVENTIONS.titre,
      deletedAt: null,
    },
  });
  const cree = !cours;
  if (!cours)
    cours = await prisma.cours.create({
      data: {
        etablissementId: eid,
        auteurId,
        matiereId: matiere.id,
        niveauId: niveau.id,
        titre: UNITE_INVENTIONS.titre,
        description: UNITE_INVENTIONS.description,
        statut: 'PUBLIE',
        publieLe: new Date(),
        classes: { create: classes.map((k) => ({ classeId: k.id })) },
      },
    });
  const coursId = cours.id;

  // Pages HTML (repérées par leur titre dans le cours).
  const jeux: Record<string, string> = {};
  let ordreJeu = 0;
  for (const [cle, pg] of Object.entries(PAGES)) {
    const existant = await prisma.jeu.findFirst({
      where: { coursId, titre: pg.titre, deletedAt: null },
    });
    if (existant) {
      if (existant.html !== pg.html || existant.integre !== pg.integre)
        await prisma.jeu.update({
          where: { id: existant.id },
          data: {
            html: pg.html,
            integre: pg.integre,
            description: pg.description,
            version: { increment: 1 },
          },
        });
      jeux[cle] = existant.id;
    } else {
      const j = await prisma.jeu.create({
        data: {
          etablissementId: eid,
          coursId,
          auteurId,
          titre: pg.titre,
          description: pg.description,
          html: pg.html,
          ordre: ordreJeu,
          integre: pg.integre,
        },
      });
      jeux[cle] = j.id;
    }
    ordreJeu++;
  }

  // Architecture Section (module) > Sous-section (chapitre) > Unité (leçon). Les éléments existants
  // sont retrouvés par leur titre et déplacés : la progression des élèves est conservée.
  let majs = 0;
  const modulesGardes: string[] = [];
  const chapitresGardes: string[] = [];
  for (const [i, sec] of SECTIONS_INVENTIONS.entries()) {
    const mod =
      (await prisma.module.findFirst({ where: { coursId, titre: sec.titre, deletedAt: null } })) ??
      (await prisma.module.create({
        data: { etablissementId: eid, coursId, titre: sec.titre, ordre: i },
      }));
    if (mod.ordre !== i) await prisma.module.update({ where: { id: mod.id }, data: { ordre: i } });
    modulesGardes.push(mod.id);
    for (const [k, ss] of sec.sousSections.entries()) {
      let chapitre = await prisma.chapitre.findFirst({
        where: { coursId, titre: ss.titre, deletedAt: null },
      });
      if (!chapitre)
        chapitre = await prisma.chapitre.create({
          data: { etablissementId: eid, coursId, moduleId: mod.id, titre: ss.titre, ordre: k },
        });
      else if (chapitre.moduleId !== mod.id || chapitre.ordre !== k)
        await prisma.chapitre.update({
          where: { id: chapitre.id },
          data: { moduleId: mod.id, ordre: k },
        });
      chapitresGardes.push(chapitre.id);
      for (const [j, l] of ss.unites.entries()) {
        const contenu: Prisma.InputJsonObject = {
          type: 'doc',
          content: [
            ...(l.pageLivre === undefined
              ? []
              : [blocLivre(l.pageLivre, jeux[indexLivre(l.pageLivre) === 0 ? 'livre1' : 'livre2']!)]),
            ...(l.blocs as unknown as Prisma.InputJsonObject[]),
            ...(l.activite
              ? [
                  {
                    type: 'activite',
                    attrs: { jeuId: jeux[l.activite], titre: PAGES[l.activite]!.titre },
                  },
                ]
              : []),
            ...activitesDeLecon(l.titre).flatMap((cle, n) => [
              ...(n === 0
                ? [
                    {
                      type: 'heading',
                      attrs: { level: 2 },
                      content: [{ type: 'text', text: 'Je m’entraîne' }],
                    },
                  ]
                : []),
              { type: 'activite', attrs: { jeuId: jeux[cle], titre: PAGES[cle]!.titre } },
            ]),
          ],
        };
        const erreurs = validerContenu(contenu);
        if (erreurs.length)
          throw new Error(`Leçon « ${l.titre} » invalide : ${erreurs.join(', ')}`);
        const lecon = await prisma.lecon.findFirst({
          where: { coursId, titre: l.titre, deletedAt: null },
          include: { versionPubliee: true },
        });
        if (lecon && (lecon.chapitreId !== chapitre.id || lecon.ordre !== j))
          await prisma.lecon.update({
            where: { id: lecon.id },
            data: { chapitreId: chapitre.id, ordre: j },
          });
        if (lecon && stable(lecon.versionPubliee?.contenu) === stable(contenu)) continue;
        const l2 =
          lecon ??
          (await prisma.lecon.create({
            data: {
              etablissementId: eid,
              coursId,
              chapitreId: chapitre.id,
              titre: l.titre,
              ordre: j,
              brouillon: contenu,
            },
          }));
        const dernier = await prisma.leconVersion.findFirst({
          where: { leconId: l2.id },
          orderBy: { numero: 'desc' },
        });
        const version = await prisma.leconVersion.create({
          data: {
            etablissementId: eid,
            leconId: l2.id,
            numero: (dernier?.numero ?? 0) + 1,
            contenu,
            libelle: 'Publication',
            auteurId,
          },
        });
        await prisma.lecon.update({
          where: { id: l2.id },
          data: { brouillon: contenu, versionPublieeId: version.id, dernierSnapshotLe: new Date() },
        });
        majs++;
      }
    }
  }
  // Anciens modules / chapitres devenus vides (ancienne structure) : suppression douce.
  const maintenant = new Date();
  const ch = await prisma.chapitre.updateMany({
    where: { coursId, deletedAt: null, id: { notIn: chapitresGardes } },
    data: { deletedAt: maintenant },
  });
  const mo = await prisma.module.updateMany({
    where: { coursId, deletedAt: null, id: { notIn: modulesGardes } },
    data: { deletedAt: maintenant },
  });
  if (ch.count + mo.count > 0) majs++;
  if (cree) process.stdout.write('Unite 3 de francais (6e) ajoutee.\n');
  else if (majs > 0)
    process.stdout.write(`Unite 3 de francais (6e) : ${majs} lecon(s) mise(s) a jour.\n`);
}

async function etablissementDemo(): Promise<string | null> {
  const etab = await prisma.etablissement.findUnique({ where: { slug: 'college-demo' } });
  return etab?.id ?? null;
}

/** « La magie des mots », unite 3 : un livre interactif par section. */
async function ensureMagieDesMots(): Promise<void> {
  const eid = await etablissementDemo();
  if (!eid) return;
  let crees = 0;
  let majs = 0;
  for (const n of MAGIE_DES_MOTS) {
    const r = await ensureCoursActivites(eid, {
      matiere: 'FR',
      niveau: n.niveau,
      ordreNiveau: n.ordre,
      titre: MAGIE_TITRE,
      description: `Manuel de français ${n.niveau} — livres interactifs avec pages, audios et activités.`,
      module: 'Unité 3',
      chapitres: n.sections.map((theme, i) => {
        const titre = `Section ${i + 1} – ${theme}`;
        return {
          titre,
          lecons: [
            {
              titre: `Livre interactif — Section ${i + 1}`,
              intro:
                'Feuillette le livre, écoute les audios et réalise les activités interactives.',
              jeuTitre: `Unité 3 — ${titre}`,
              jeuDescription: `La magie des mots ${n.niveau} : livre interactif.`,
              html: livreHtml(n.code, i),
            },
          ],
        };
      }),
    });
    if (r.cree) crees++;
    majs += r.majs;
  }
  if (crees > 0) process.stdout.write(`La magie des mots : ${crees} cours ajoute(s).\n`);
  if (majs > 0) process.stdout.write(`La magie des mots : ${majs} livre(s) mis a jour.\n`);
}

/**
 * Mathematiques, unite 3 (prisma/activites/maths-u3/<code>/) : pour chaque notion, une page de
 * cours `<notion>.html` et une page d'exercices `<notion>_exercices.html` -> un chapitre avec
 * deux lecons. Titre de la notion = <title> de la page de cours (avant « — »).
 */
const MATHS_U3: { code: string; niveau: string; ordre: number }[] = [
  { code: 'ce1', niveau: 'CE1', ordre: -4 },
  { code: 'ce2', niveau: 'CE2', ordre: -3 },
  { code: 'cm1', niveau: 'CM1', ordre: -2 },
  { code: 'cm2', niveau: 'CM2', ordre: -1 },
  { code: '6ap', niveau: '6eme', ordre: 0 },
];

async function ensureMathsU3(): Promise<void> {
  const eid = await etablissementDemo();
  if (!eid) return;
  let crees = 0;
  let majs = 0;
  for (const n of MATHS_U3) {
    const dossier = join(__dirname, 'activites', 'maths-u3', n.code);
    const notions = readdirSync(dossier)
      .filter((f) => f.endsWith('.html') && !f.endsWith('_exercices.html'))
      .sort();
    const chapitres = notions.map((f) => {
      const cours = readFileSync(join(dossier, f), 'utf8');
      const exos = readFileSync(join(dossier, f.replace(/\.html$/, '_exercices.html')), 'utf8');
      const titre = (/<title>([^<]*?)\s+—/.exec(cours)?.[1] ?? f).trim();
      return {
        titre,
        lecons: [
          {
            titre: `Cours : ${titre}`,
            intro: 'Découvre la notion pas à pas, puis entraîne-toi avec les petites activités.',
            jeuTitre: `Cours — ${titre}`,
            jeuDescription: `Mathématiques ${n.niveau}, unité 3 : cours interactif.`,
            html: cours,
          },
          {
            titre: `Exercices : ${titre}`,
            intro:
              'Réponds aux questions : tes réponses sont enregistrées et ton enseignant peut les consulter.',
            jeuTitre: `Exercices — ${titre}`,
            jeuDescription: `Mathématiques ${n.niveau}, unité 3 : exercices interactifs.`,
            html: exos,
          },
        ],
      };
    });
    const r = await ensureCoursActivites(eid, {
      matiere: 'MATH',
      niveau: n.niveau,
      ordreNiveau: n.ordre,
      titre: 'Mathématiques — Unité 3',
      description: `Mathématiques ${n.niveau} — unité 3 : cours et exercices interactifs.`,
      module: 'Unité 3',
      chapitres,
    });
    if (r.cree) crees++;
    majs += r.majs;
  }
  if (crees > 0) process.stdout.write(`Mathematiques unite 3 : ${crees} cours ajoute(s).\n`);
  if (majs > 0)
    process.stdout.write(`Mathematiques unite 3 : ${majs} activite(s) mise(s) a jour.\n`);
}

/**
 * Publie un cours « Sommaire » pour les classes de son niveau : affectation de l'auteur, classes
 * ciblees, une version publiee (vide : titres seulement) par unite. Idempotent.
 */
async function publierSommaire(
  eid: string,
  coursId: string,
  niveauId: string,
  enseignantId: string,
  matiereId: string,
): Promise<void> {
  const classes = await prisma.classe.findMany({
    where: { etablissementId: eid, niveauId, deletedAt: null, archivee: false },
  });
  for (const classe of classes) {
    await prisma.affectation.upsert({
      where: { enseignantId_classeId_matiereId: { enseignantId, classeId: classe.id, matiereId } },
      update: {},
      create: { etablissementId: eid, enseignantId, classeId: classe.id, matiereId },
    });
    await prisma.coursClasse.upsert({
      where: { coursId_classeId: { coursId, classeId: classe.id } },
      update: {},
      create: { coursId, classeId: classe.id },
    });
  }
  const lecons = await prisma.lecon.findMany({
    where: { coursId, deletedAt: null, versionPublieeId: null },
  });
  for (const l of lecons) {
    const version = await prisma.leconVersion.create({
      data: {
        etablissementId: eid,
        leconId: l.id,
        numero: 1,
        contenu: l.brouillon as Prisma.InputJsonValue,
        libelle: 'Publication',
        auteurId: enseignantId,
      },
    });
    await prisma.lecon.update({
      where: { id: l.id },
      data: { versionPublieeId: version.id, dernierSnapshotLe: new Date() },
    });
  }
  await prisma.cours.updateMany({
    where: { id: coursId, statut: { not: 'PUBLIE' } },
    data: { statut: 'PUBLIE', publieLe: new Date() },
  });
}

/**
 * Sommaire de francais du primaire (CE1 a 6e), TITRES SEULEMENT (contenus/francais-sommaire.ts) :
 * un cours « Francais — Sommaire » par niveau, en BROUILLON (rien n'est visible des eleves tant
 * qu'il n'est pas publie), theme = section, rubrique = sous-section, notion = unite vide.
 * Idempotent : un cours existant n'est pas modifie.
 */
async function ensureSommaireFrancais(): Promise<void> {
  const eid = await etablissementDemo();
  if (!eid) return;
  const matiere = await prisma.matiere.findFirst({
    where: { etablissementId: eid, code: 'FR', deletedAt: null },
  });
  if (!matiere) return;
  const prof = await prisma.affectation.findFirst({
    where: { etablissementId: eid, matiereId: matiere.id, deletedAt: null },
    orderBy: { createdAt: 'asc' },
  });
  if (!prof) return;
  let crees = 0;
  for (const n of SOMMAIRE_FRANCAIS) {
    const niveau = await prisma.niveau.findFirst({
      where: { etablissementId: eid, nom: n.niveau, deletedAt: null },
    });
    if (!niveau) continue;
    const titre = 'Français — Sommaire';
    const existe = await prisma.cours.findFirst({
      where: { etablissementId: eid, niveauId: niveau.id, titre, deletedAt: null },
    });
    if (existe) {
      await publierSommaire(eid, existe.id, niveau.id, prof.enseignantId, matiere.id);
      continue;
    }
    const cree = await prisma.$transaction(
      async (tx) => {
        const cours = await tx.cours.create({
          data: {
            etablissementId: eid,
            auteurId: prof.enseignantId,
            matiereId: matiere.id,
            niveauId: niveau.id,
            titre,
            description: `Sommaire de français ${n.niveau} : grammaire, conjugaison, orthographe, lexique et production de l'écrit.`,
            statut: 'BROUILLON',
          },
        });
        // Theme = « Unite N » (6 par niveau : semestres 1 et 2 du Programme) ; chaque rubrique est
        // coupee en deux « Section 1 / Section 2 » (premiere moitie des notions, puis le reste).
        for (const [i, theme] of n.themes.entries()) {
          const mod = await tx.module.create({
            data: {
              etablissementId: eid,
              coursId: cours.id,
              titre: `Unité ${i + 1} : ${theme.titre}`,
              ordre: i,
            },
          });
          let ordreChapitre = 0;
          for (const section of [1, 2]) {
            for (const rub of theme.rubriques) {
              const moitie = Math.ceil(rub.unites.length / 2);
              const unites = section === 1 ? rub.unites.slice(0, moitie) : rub.unites.slice(moitie);
              if (unites.length === 0) continue;
              const chapitre = await tx.chapitre.create({
                data: {
                  etablissementId: eid,
                  coursId: cours.id,
                  moduleId: mod.id,
                  titre: `Section ${section} – ${rub.titre}`,
                  ordre: ordreChapitre++,
                },
              });
              for (const [j, u] of unites.entries()) {
                await tx.lecon.create({
                  data: {
                    etablissementId: eid,
                    coursId: cours.id,
                    chapitreId: chapitre.id,
                    titre: u,
                    ordre: j,
                    brouillon: { type: 'doc', content: [{ type: 'paragraph' }] },
                  },
                });
              }
            }
          }
        }
        return cours.id;
      },
      { timeout: 120_000 },
    );
    await publierSommaire(eid, cree, niveau.id, prof.enseignantId, matiere.id);
    crees++;
  }
  if (crees > 0) process.stdout.write(`Sommaire de francais : ${crees} cours ajoute(s).\n`);
}

/**
 * Defis creatifs de « Mathematiques — Unite 3 » de 6eme (glisser-deposer, dessins, constructions) :
 * un moteur commun (activites/maths-u3-defis/moteur.html) et les donnees d'une notion (<notion>.js).
 * Ajoute une unite « Defis » a la fin de chaque sous-section. Idempotent (reperage par titre).
 */
async function ensureDefisMathsU3(): Promise<void> {
  const eid = await etablissementDemo();
  if (!eid) return;
  const cours = await prisma.cours.findFirst({
    where: {
      etablissementId: eid,
      titre: 'Mathématiques — Unité 3',
      niveau: { nom: '6eme' },
      deletedAt: null,
    },
  });
  if (!cours) return;
  const dossier = join(__dirname, 'activites', 'maths-u3-defis');
  const moteur = readFileSync(join(dossier, 'moteur.html'), 'utf8');
  const pagesCours = join(__dirname, 'activites', 'maths-u3', '6ap');
  const notions = readdirSync(dossier)
    .filter((f) => f.endsWith('.js'))
    .sort();
  let majs = 0;
  for (const [i, f] of notions.entries()) {
    const page = readFileSync(join(pagesCours, f.replace(/\.js$/, '.html')), 'utf8');
    const notion = (/<title>([^<]*?)\s+—/.exec(page)?.[1] ?? f).trim();
    const chapitre = await prisma.chapitre.findFirst({
      where: { coursId: cours.id, titre: notion, deletedAt: null },
    });
    if (!chapitre) continue;
    const html = moteur.replace('/*__MISSIONS__*/', () => readFileSync(join(dossier, f), 'utf8'));
    const titre = `Défis — ${notion}`;
    const existant = await prisma.jeu.findFirst({
      where: { coursId: cours.id, titre, deletedAt: null },
    });
    if (existant) {
      if (existant.html !== html) {
        await prisma.jeu.update({
          where: { id: existant.id },
          data: { html, version: { increment: 1 } },
        });
        majs++;
      }
      continue;
    }
    await prisma.$transaction(async (tx) => {
      const jeu = await tx.jeu.create({
        data: {
          etablissementId: eid,
          coursId: cours.id,
          auteurId: cours.auteurId,
          titre,
          description: 'Mathématiques 6eme, unité 3 : défis à manipuler.',
          html,
          // Ordre éloigné : les pages cours et exercices sont resynchronisées par leur rang.
          ordre: 100 + i,
          integre: true,
        },
      });
      const contenu = {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'Fais glisser, construis, verse, colorie : réussis les défis et gagne des étoiles !',
              },
            ],
          },
          { type: 'activite', attrs: { jeuId: jeu.id, titre } },
        ],
      };
      const lecon = await tx.lecon.create({
        data: {
          etablissementId: eid,
          coursId: cours.id,
          chapitreId: chapitre.id,
          titre: `Défis : ${notion}`,
          ordre: 2,
          brouillon: contenu,
          dernierSnapshotLe: new Date(),
        },
      });
      const version = await tx.leconVersion.create({
        data: {
          etablissementId: eid,
          leconId: lecon.id,
          numero: 1,
          contenu,
          libelle: 'Publication',
          auteurId: cours.auteurId,
        },
      });
      await tx.lecon.update({ where: { id: lecon.id }, data: { versionPublieeId: version.id } });
    });
    majs++;
  }
  if (majs > 0)
    process.stdout.write(`Mathematiques unite 3 : ${majs} defi(s) ajoute(s) ou mis a jour.
`);
}

/**
 * Jeux des exercices de « Mathematiques — Unite 3 » de 6eme : les gabarits de `jeux-ia` remplis
 * avec les donnees de `contenus/maths-6e-u3-jeux.ts`, places dans les unites « Exercices ».
 * Non integres : ils figurent aussi dans « Let's play ». Idempotent (jeux reperes par titre).
 */
async function ensureJeuxMathsU3(): Promise<void> {
  const eid = await etablissementDemo();
  if (!eid) return;
  const cours = await prisma.cours.findFirst({
    where: {
      etablissementId: eid,
      titre: 'Mathématiques — Unité 3',
      niveau: { nom: '6eme' },
      deletedAt: null,
    },
  });
  if (!cours) return;
  let majs = 0;
  for (const [i, n] of JEUX_MATHS_6E_U3.entries()) {
    const page = readFileSync(
      join(__dirname, 'activites', 'maths-u3', '6ap', `${n.notion}.html`),
      'utf8',
    );
    const notion = (/<title>([^<]*?)\s+—/.exec(page)?.[1] ?? n.notion).trim();
    const lecon = await prisma.lecon.findFirst({
      where: { coursId: cours.id, titre: `Exercices : ${notion}`, deletedAt: null },
      include: { versionPubliee: true },
    });
    if (!lecon?.versionPubliee) continue;

    const blocs: Prisma.InputJsonObject[] = [];
    const jeux = [
      ...n.jeux.map((x) => ({ ...x, fichier: join('jeux-ia', `${x.gabarit}.html`) })),
      ...(GLISSER_MATHS_6E_U3[n.notion] ?? []).map((x) => ({
        ...x,
        fichier: join('jeux-glisser', 'moteur.html'),
      })),
    ];
    for (const [j, jeu] of jeux.entries()) {
      const gabarit = readFileSync(join(__dirname, jeu.fichier), 'utf8');
      const html = injecterDonnees(gabarit, jeu.donnees);
      let existant = await prisma.jeu.findFirst({
        where: { coursId: cours.id, titre: jeu.titre, deletedAt: null },
      });
      if (!existant)
        existant = await prisma.jeu.create({
          data: {
            etablissementId: eid,
            coursId: cours.id,
            auteurId: cours.auteurId,
            titre: jeu.titre,
            description: `${notion} : jeu d'entraînement.`,
            html,
            ordre: 200 + i * 10 + j,
          },
        });
      else if (existant.html !== html) {
        await prisma.jeu.update({
          where: { id: existant.id },
          data: { html, version: { increment: 1 } },
        });
        majs++;
      }
      blocs.push({ type: 'activite', attrs: { jeuId: existant.id, titre: jeu.titre } });
    }

    // Les jeux manquants sont ajoutes en tete de « Je joue » (cree apres l'introduction au premier
    // passage) ; le reste de la lecon est conserve.
    const ancien = lecon.versionPubliee.contenu as unknown as { content: Prisma.InputJsonObject[] };
    const presents = JSON.stringify(ancien);
    const manquants = blocs.filter((b) => !presents.includes((b.attrs as { jeuId: string }).jeuId));
    if (manquants.length === 0) continue;
    const titreJeJoue = ancien.content.findIndex(
      (b) => b.type === 'heading' && JSON.stringify(b).includes('"Je joue"'),
    );
    const [intro, ...suite] = ancien.content;
    const contenu: Prisma.InputJsonObject = {
      type: 'doc',
      content:
        titreJeJoue >= 0
          ? [
              ...ancien.content.slice(0, titreJeJoue + 1),
              ...manquants,
              ...ancien.content.slice(titreJeJoue + 1),
            ]
          : [
              ...(intro ? [intro] : []),
              {
                type: 'heading',
                attrs: { level: 2 },
                content: [{ type: 'text', text: 'Je joue' }],
              },
              ...manquants,
              {
                type: 'heading',
                attrs: { level: 2 },
                content: [{ type: 'text', text: 'Je m’entraîne' }],
              },
              ...suite,
            ],
    };
    const erreurs = validerContenu(contenu);
    if (erreurs.length)
      throw new Error(`Leçon « ${lecon.titre} » invalide : ${erreurs.join(', ')}`);
    const dernier = await prisma.leconVersion.findFirst({
      where: { leconId: lecon.id },
      orderBy: { numero: 'desc' },
    });
    const version = await prisma.leconVersion.create({
      data: {
        etablissementId: eid,
        leconId: lecon.id,
        numero: (dernier?.numero ?? 0) + 1,
        contenu,
        libelle: 'Publication',
        auteurId: cours.auteurId,
      },
    });
    await prisma.lecon.update({
      where: { id: lecon.id },
      data: { brouillon: contenu, versionPublieeId: version.id, dernierSnapshotLe: new Date() },
    });
    majs++;
  }
  if (majs > 0)
    process.stdout.write(`Mathematiques unite 3 : ${majs} jeu(x) / lecon(s) a jour.
`);
}

/**
 * Exemple de lecon video (bloc `video`, identifiant YouTube) dans « Mathematiques — Unite 3 » de
 * 6eme : film libre « Big Buck Bunny » (Blender Foundation). Idempotent (chapitre repere par titre).
 */
async function ensureLeconVideo(): Promise<void> {
  const eid = await etablissementDemo();
  if (!eid) return;
  const cours = await prisma.cours.findFirst({
    where: {
      etablissementId: eid,
      titre: 'Mathématiques — Unité 3',
      niveau: { nom: '6eme' },
      deletedAt: null,
    },
    include: { modules: { where: { deletedAt: null }, orderBy: { ordre: 'asc' }, take: 1 } },
  });
  const module = cours?.modules[0];
  if (!cours || !module) return;
  const titreChapitre = 'Vidéo — exemple';
  if (
    await prisma.chapitre.findFirst({
      where: { coursId: cours.id, titre: titreChapitre, deletedAt: null },
    })
  )
    return;
  const dernier = await prisma.chapitre.findFirst({
    where: { moduleId: module.id, deletedAt: null },
    orderBy: { ordre: 'desc' },
    select: { ordre: true },
  });
  const contenu = {
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: 'Regarde la vidéo : tu peux la mettre en pause, régler le son et avancer ou reculer avec la barre.',
          },
        ],
      },
      { type: 'video', attrs: { youtubeId: 'aqz-KE-bpKQ', titre: 'Big Buck Bunny (film libre)' } },
    ],
  };
  await prisma.$transaction(async (tx) => {
    const chapitre = await tx.chapitre.create({
      data: {
        etablissementId: eid,
        coursId: cours.id,
        moduleId: module.id,
        titre: titreChapitre,
        ordre: (dernier?.ordre ?? -1) + 1,
      },
    });
    const lecon = await tx.lecon.create({
      data: {
        etablissementId: eid,
        coursId: cours.id,
        chapitreId: chapitre.id,
        titre: 'Ma première vidéo',
        ordre: 0,
        brouillon: contenu,
        dernierSnapshotLe: new Date(),
      },
    });
    const version = await tx.leconVersion.create({
      data: {
        etablissementId: eid,
        leconId: lecon.id,
        numero: 1,
        contenu,
        libelle: 'Publication',
        auteurId: cours.auteurId,
      },
    });
    await tx.lecon.update({ where: { id: lecon.id }, data: { versionPublieeId: version.id } });
  });
  process.stdout.write('Lecon video d’exemple ajoutee.\n');
}

/**
 * Cours « Les angles » (6eme, mathematiques) en lecon « cahier » : les pages sont separees par des
 * sauts de page et se lisent en tournant les pages (lecteur `CahierLecon`). Publie pour toutes les
 * classes de 6eme. Idempotent : le texte est resynchronise (nouvelle version) s'il a change.
 */
async function ensureCoursCahier(): Promise<void> {
  const eid = await etablissementDemo();
  if (!eid) return;
  const niveau = await prisma.niveau.findFirst({
    where: { etablissementId: eid, nom: '6eme', deletedAt: null },
  });
  const matiere = await prisma.matiere.findFirst({
    where: { etablissementId: eid, code: 'MATH', deletedAt: null },
  });
  if (!niveau || !matiere) return;
  const affectation = await prisma.affectation.findFirst({
    where: {
      etablissementId: eid,
      matiereId: matiere.id,
      deletedAt: null,
      classe: { niveauId: niveau.id, deletedAt: null },
    },
    orderBy: { createdAt: 'asc' },
  });
  if (!affectation) return;
  const enseignantId = affectation.enseignantId;

  let cours = await prisma.cours.findFirst({
    where: {
      etablissementId: eid,
      titre: TITRE_CAHIER_ANGLES,
      niveauId: niveau.id,
      deletedAt: null,
    },
  });
  if (!cours) {
    cours = await prisma.cours.create({
      data: {
        etablissementId: eid,
        auteurId: enseignantId,
        matiereId: matiere.id,
        niveauId: niveau.id,
        titre: TITRE_CAHIER_ANGLES,
        description:
          'Un cahier à feuilleter : tourne les pages, fais les exercices et joue pour découvrir les angles.',
      },
    });
    const module = await prisma.module.create({
      data: { etablissementId: eid, coursId: cours.id, titre: 'Géométrie', ordre: 0 },
    });
    const chapitre = await prisma.chapitre.create({
      data: {
        etablissementId: eid,
        coursId: cours.id,
        moduleId: module.id,
        titre: 'Les angles',
        ordre: 0,
      },
    });
    await prisma.lecon.create({
      data: {
        etablissementId: eid,
        coursId: cours.id,
        chapitreId: chapitre.id,
        titre: TITRE_LECON_CAHIER_ANGLES,
        ordre: 0,
        brouillon: { type: 'doc', content: [{ type: 'paragraph' }] },
        dernierSnapshotLe: new Date(),
      },
    });
    process.stdout.write('Cours cahier « Les angles » ajoute.\n');
  }
  const coursId = cours.id;

  // Exercices de la banque (publies, jouables seulement depuis la lecon : pas d'entrainement libre).
  const exercices = {} as Record<
    (typeof EXERCICES_CAHIER_ANGLES)[number]['cle'],
    { id: string; titre: string }
  >;
  for (const def of EXERCICES_CAHIER_ANGLES) {
    const donnees = {
      enonce: def.enonce,
      contenu: def.contenu as Prisma.InputJsonValue,
      indices: def.indices as Prisma.InputJsonValue,
      explication: def.explication,
    };
    let ex = await prisma.exercice.findFirst({
      where: {
        etablissementId: eid,
        titre: def.titre,
        tags: { has: ETIQUETTE_EXERCICES_CAHIER },
        deletedAt: null,
      },
    });
    if (!ex)
      ex = await prisma.exercice.create({
        data: {
          etablissementId: eid,
          auteurId: enseignantId,
          matiereId: matiere.id,
          niveauId: niveau.id,
          titre: def.titre,
          type: def.type,
          tags: [ETIQUETTE_EXERCICES_CAHIER],
          statut: 'PUBLIE',
          versions: { create: { etablissementId: eid, numero: 1, ...donnees } },
        },
      });
    else
      await prisma.exerciceVersion.updateMany({
        where: { exerciceId: ex.id, numero: ex.versionCourante },
        data: donnees,
      });
    exercices[def.cle] = { id: ex.id, titre: def.titre };
  }

  // Jeux (integres a la lecon : absents de « Let's play », suivis comme les autres activites).
  const gabarit = readFileSync(join(__dirname, 'jeux-glisser', 'moteur.html'), 'utf8');
  const jeux = {} as Record<
    (typeof JEUX_CAHIER_ANGLES)[number]['cle'],
    { id: string; titre: string }
  >;
  for (const [i, def] of JEUX_CAHIER_ANGLES.entries()) {
    const html = injecterDonnees(gabarit, def.donnees);
    let jeu = await prisma.jeu.findFirst({
      where: { coursId, titre: def.titre, deletedAt: null },
    });
    if (!jeu)
      jeu = await prisma.jeu.create({
        data: {
          etablissementId: eid,
          coursId,
          auteurId: enseignantId,
          titre: def.titre,
          description: 'Les angles : jeu d’entraînement du cahier.',
          html,
          ordre: 300 + i,
          integre: true,
        },
      });
    else if (jeu.html !== html)
      await prisma.jeu.update({ where: { id: jeu.id }, data: { html, version: { increment: 1 } } });
    jeux[def.cle] = { id: jeu.id, titre: def.titre };
  }

  // Anciennes activités sur modèles (remplacées par de vrais exercices) : retirées.
  await prisma.jeu.updateMany({
    where: { coursId, titre: { in: ['Relie les angles', 'Glisse les angles'] }, deletedAt: null },
    data: { deletedAt: new Date() },
  });

  const document = construireCahierAngles(exercices, jeux);
  const erreurs = validerContenu(document);
  if (erreurs.length) throw new Error(`Cahier des angles invalide : ${erreurs.join(' ; ')}`);
  const contenu = document as unknown as Prisma.InputJsonValue;
  const brouillon = await prisma.lecon.findFirstOrThrow({
    where: { coursId, titre: TITRE_LECON_CAHIER_ANGLES, deletedAt: null },
    select: { id: true, versionPublieeId: true },
  });
  if (!brouillon.versionPublieeId)
    await prisma.lecon.update({ where: { id: brouillon.id }, data: { brouillon: contenu } });

  // Publication pour les classes de 6eme (affectation de l'auteur, classes ciblees, version).
  await publierSommaire(eid, coursId, niveau.id, enseignantId, matiere.id);
  // Texte modifie depuis la derniere publication : brouillon et nouvelle version publiee.
  const lecon = await prisma.lecon.findFirst({
    where: { coursId, titre: TITRE_LECON_CAHIER_ANGLES, deletedAt: null },
    include: { versionPubliee: true },
  });
  if (!lecon) return;
  if (stable(lecon.versionPubliee?.contenu) !== stable(contenu)) {
    const dernier = await prisma.leconVersion.findFirst({
      where: { leconId: lecon.id },
      orderBy: { numero: 'desc' },
      select: { numero: true },
    });
    const version = await prisma.leconVersion.create({
      data: {
        etablissementId: eid,
        leconId: lecon.id,
        numero: (dernier?.numero ?? 0) + 1,
        contenu,
        libelle: 'Publication',
        auteurId: enseignantId,
      },
    });
    await prisma.lecon.update({
      where: { id: lecon.id },
      data: { brouillon: contenu, versionPublieeId: version.id, dernierSnapshotLe: new Date() },
    });
  }
  // Exercices incrustes dans la version publiee (condition d'acces des eleves a ces exercices).
  await prisma.leconExercice.deleteMany({ where: { leconId: lecon.id } });
  await prisma.leconExercice.createMany({
    data: Object.values(exercices).map((e) => ({ leconId: lecon.id, exerciceId: e.id })),
  });
}

/**
 * Historique d'activite de demonstration (4 semaines) pour les statistiques enseignant : temps par
 * jour, progression dans les lecons et visionnage des videos, tire d'un generateur deterministe.
 * Seulement pour les eleves sans aucune activite reelle (un compte utilise pour tester, comme
 * eleve01, n'est jamais modifie). Idempotent : rien n'est fait si un historique existe deja.
 */
/** Statistiques avancées : compétences, 12 semaines de réponses, devoirs notés (stats-demo.ts). */
async function ensureStatsDemo(): Promise<void> {
  const eid = await etablissementDemo();
  if (eid) await ensureStatistiquesDemo(prisma, eid);
}

async function ensureActiviteDemo(): Promise<void> {
  const eid = await etablissementDemo();
  if (!eid) return;
  if (await prisma.activiteJour.findFirst({ where: { etablissementId: eid } })) return;
  const inscriptions = await prisma.inscription.findMany({
    where: { etablissementId: eid, active: true, deletedAt: null },
    select: { eleveId: true, classeId: true },
  });
  const actifs = new Set(
    (
      await prisma.progressionLecture.findMany({
        where: { etablissementId: eid },
        select: { eleveId: true },
        distinct: ['eleveId'],
      })
    ).map((p) => p.eleveId),
  );
  const cours = await prisma.cours.findMany({
    where: { etablissementId: eid, statut: 'PUBLIE', deletedAt: null },
    select: {
      id: true,
      classes: { select: { classeId: true } },
      lecons: {
        where: { deletedAt: null, versionPublieeId: { not: null } },
        orderBy: [{ chapitre: { ordre: 'asc' } }, { ordre: 'asc' }],
        select: { id: true, versionPubliee: { select: { contenu: true } } },
      },
    },
  });
  // Generateur pseudo-aleatoire reproductible (mulberry32) a partir de l'identifiant.
  const alea = (graine: string) => {
    let a = [...graine].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619), 2166136261);
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const nbVideos = (contenu: unknown): number => {
    let n = 0;
    const rec = (x: unknown) => {
      if (!x || typeof x !== 'object') return;
      const o = x as { type?: string; content?: unknown[] };
      if (o.type === 'video') n++;
      o.content?.forEach(rec);
    };
    rec(contenu);
    return n;
  };
  const DUREE_VIDEO = 634; // « Big Buck Bunny » : 10 min 34 s
  const aujourdHui = new Date(new Date().toISOString().slice(0, 10));
  let eleves = 0;
  for (const ins of inscriptions) {
    if (actifs.has(ins.eleveId)) continue;
    const r = alea(ins.eleveId);
    // Assiduite de l'eleve ; environ un sur six a decroche depuis une dizaine de jours.
    const assiduite = 0.25 + r() * 0.7;
    const decroche = r() < 0.17;
    const jours: Prisma.ActiviteJourCreateManyInput[] = [];
    let videoTotal = 0;
    for (let d = 27; d >= 0; d--) {
      if (decroche && d < 10) continue;
      const jour = new Date(aujourdHui.getTime() - d * 86_400_000);
      const weekend = [0, 6].includes(jour.getUTCDay());
      if (r() > assiduite * (weekend ? 0.45 : 1)) continue;
      const lectureSec = Math.round(300 + r() * 2100);
      const videoSec = r() < 0.45 ? Math.round(Math.min(lectureSec, 60 + r() * 640)) : 0;
      videoTotal += videoSec;
      jours.push({
        etablissementId: eid,
        eleveId: ins.eleveId,
        jour,
        lectureSec,
        videoSec,
        updatedAt: new Date(jour.getTime() + 17 * 3_600_000),
      });
    }
    if (jours.length === 0) continue;
    await prisma.activiteJour.createMany({ data: jours });
    // Dates des lecons et videos : un jour actif de l'eleve (la derniere activite reste coherente).
    const unJourActif = () =>
      jours[Math.min(jours.length - 1, Math.floor(r() * jours.length))]!.updatedAt as Date;
    for (const c of cours.filter((x) => x.classes.some((k) => k.classeId === ins.classeId))) {
      for (const l of c.lecons) {
        if (r() > assiduite) break; // l'eleve avance dans l'ordre et s'arrete a un moment
        const termine = r() < 0.8;
        await prisma.progressionLecture.create({
          data: {
            etablissementId: eid,
            eleveId: ins.eleveId,
            coursId: c.id,
            leconId: l.id,
            position: termine ? 1 : Math.round(r() * 80) / 100,
            termine,
            tempsSec: Math.round(120 + r() * 1300),
            createdAt: unJourActif(),
            updatedAt: unJourActif(),
          },
        });
        for (let index = 0; index < nbVideos(l.versionPubliee?.contenu); index++) {
          const vues = Math.round(
            Math.min(DUREE_VIDEO, Math.max(90, videoTotal * (0.3 + r() * 0.5))),
          );
          const positionMax = Math.min(DUREE_VIDEO, vues + Math.round(r() * 60));
          await prisma.visionnageVideo.create({
            data: {
              etablissementId: eid,
              eleveId: ins.eleveId,
              coursId: c.id,
              leconId: l.id,
              index,
              secondesVues: vues,
              positionMax,
              dureeSec: DUREE_VIDEO,
              termine: positionMax >= DUREE_VIDEO * 0.9,
              createdAt: unJourActif(),
              updatedAt: unJourActif(),
            },
          });
        }
      }
    }
    eleves++;
  }
  if (eleves > 0) process.stdout.write(`Activite de demonstration : ${eleves} eleve(s).\n`);
}

/**
 * Noms des comptes de demonstration (base deja semee avec d'anciens noms) : chaque compte est
 * repere par son e-mail et renomme si besoin. Idempotent ; les comptes reels ne sont pas touches.
 */
async function ensureNomsDemo(): Promise<void> {
  const voulus = new Map<string, [string, string]>();
  for (let i = 0; i < 40; i++)
    voulus.set(`eleve${String(i + 1).padStart(2, '0')}@${DOMAIN}`, nomEleve(i));
  ENSEIGNANTS.forEach((n, i) => voulus.set(`prof${i + 1}@${DOMAIN}`, n));
  for (const [cle, n] of Object.entries(AUTRES_COMPTES)) voulus.set(`${cle}@${DOMAIN}`, n);
  const comptes = await prisma.utilisateur.findMany({
    where: { email: { in: [...voulus.keys()] } },
    select: { id: true, email: true, prenom: true, nom: true },
  });
  let n = 0;
  for (const u of comptes) {
    const [prenom, nom] = voulus.get(u.email)!;
    if (u.prenom === prenom && u.nom === nom) continue;
    await prisma.utilisateur.update({ where: { id: u.id }, data: { prenom, nom } });
    n++;
  }
  if (n > 0) process.stdout.write(`Noms de demonstration mis a jour : ${n} compte(s).\n`);
}

/** Genre des prenoms de demonstration (donnee saisie ici, jamais deduite du prenom a l'execution). */
const GENRE_DEMO: Record<string, 'F' | 'M'> = {
  Lina: 'F',
  Yassine: 'M',
  Salma: 'F',
  Adam: 'M',
  Imane: 'F',
  Rayan: 'M',
  Aya: 'F',
  Hamza: 'M',
  Nour: 'F',
  Ilyas: 'M',
  Malak: 'F',
  Anas: 'M',
  Hiba: 'F',
  Omar: 'M',
  Douae: 'F',
  Zakaria: 'M',
  Meryem: 'F',
  Ayoub: 'M',
  Kenza: 'F',
  Mehdi: 'M',
  Khadija: 'F',
  Mustapha: 'M',
  Samira: 'F',
  Abdelkader: 'M',
  Latifa: 'F',
  Hassan: 'M',
  Nadia: 'F',
  Youssef: 'M',
  Rachid: 'M',
  Karim: 'M',
};

/** Renseigne le genre (personnage de l'avatar) des comptes de demonstration qui n'en ont pas. */
async function ensureGenresDemo(): Promise<void> {
  const comptes = await prisma.utilisateur.findMany({
    where: { email: { endsWith: `@${DOMAIN}` }, genre: null },
    select: { id: true, prenom: true },
  });
  let n = 0;
  for (const u of comptes) {
    const genre = GENRE_DEMO[u.prenom];
    if (!genre) continue;
    await prisma.utilisateur.update({ where: { id: u.id }, data: { genre } });
    n++;
  }
  if (n > 0) process.stdout.write(`Genres de demonstration renseignes : ${n} compte(s).\n`);
}

/** Compte plateforme (hors etablissement scolaire) : idempotent, cree meme si la demo existe deja. */
async function ensureSuperAdmin(): Promise<void> {
  const email = `superadmin@${DOMAIN}`;
  if (await prisma.utilisateur.findUnique({ where: { email } })) return;
  const plateforme =
    (await prisma.etablissement.findUnique({ where: { slug: 'plateforme-ikenas' } })) ??
    (await prisma.etablissement.create({
      data: { nom: 'Plateforme Ikenas', slug: 'plateforme-ikenas' },
    }));
  await prisma.utilisateur.create({
    data: {
      etablissementId: plateforme.id,
      email,
      prenom: AUTRES_COMPTES['superadmin']![0],
      nom: AUTRES_COMPTES['superadmin']![1],
      role: 'SUPER_ADMIN',
      passwordHash: await argon2.hash(DEMO_PASSWORD, { type: argon2.argon2id }),
      totpSecretEnc: encryptSecret(DEMO_TOTP_SECRET),
      totpActive: true,
    },
  });
  process.stdout.write(`Super admin cree : ${email}
`);
}

async function main(): Promise<void> {
  if (process.env['NODE_ENV'] === 'production') throw new Error('Seed interdit en production');
  if (process.argv.includes('--livre-informatique')) {
    await ensureLivreInformatique();
    return;
  }
  if (process.argv.includes('--francais-u3')) {
    await actualiserPagesLivreInventions();
    return;
  }
  if (process.argv.includes('--maths-unites')) {
    const count = await ensureUnitesMathsDemo(prisma);
    process.stdout.write(`Leçons du programme de mathématiques ajoutées : ${count}.\n`);
    return;
  }
  await ensureSuperAdmin();
  await ensureNomsDemo();
  if (await prisma.etablissement.findUnique({ where: { slug: 'college-demo' } })) {
    process.stdout.write('Seed deja applique (college-demo existe).\n');
    await ensureLetsPlay();
    await ensureMagieDesMots();
    await ensureRessourcesStockage();
    await ensureMathsU3();
    await ensureSommaireFrancais();
    await ensureUnitesMathsDemo(prisma);
    await ensureDefisMathsU3();
    await ensureJeuxMathsU3();
    await ensureLeconVideo();
    await ensureCoursCahier();
    await ensureUniteInventions();
    await ensureActiviteDemo();
    await ensureStatsDemo();
    await ensureGenresDemo();
    return;
  }
  const passwordHash = await argon2.hash(DEMO_PASSWORD, { type: argon2.argon2id });
  const totpSecretEnc = encryptSecret(DEMO_TOTP_SECRET);

  const etab = await prisma.etablissement.create({
    data: { nom: 'College de demonstration', slug: 'college-demo' },
  });
  const eid = etab.id;

  const staff = (
    email: string,
    prenom: string,
    nom: string,
    role: 'ADMINISTRATEUR' | 'ENSEIGNANT' | 'RESPONSABLE_PEDAGOGIQUE',
  ) =>
    prisma.utilisateur.create({
      data: {
        etablissementId: eid,
        email: `${email}@${DOMAIN}`,
        prenom,
        nom,
        role,
        passwordHash,
        totpSecretEnc,
        totpActive: true,
      },
    });

  await staff('admin', ...AUTRES_COMPTES['admin']!, 'ADMINISTRATEUR');
  await staff('pedagogie', ...AUTRES_COMPTES['pedagogie']!, 'RESPONSABLE_PEDAGOGIQUE');

  const niveaux = await Promise.all(
    ['6eme', '5eme', '4eme'].map((nom, ordre) =>
      prisma.niveau.create({ data: { etablissementId: eid, nom, ordre } }),
    ),
  );
  const matieres = await Promise.all([
    prisma.matiere.create({ data: { etablissementId: eid, nom: 'Mathematiques', code: 'MATH' } }),
    prisma.matiere.create({ data: { etablissementId: eid, nom: 'Francais', code: 'FR' } }),
  ]);

  const classes = [];
  for (const niveau of niveaux) {
    for (const suffixe of ['A', 'B']) {
      classes.push(
        await prisma.classe.create({
          data: {
            etablissementId: eid,
            niveauId: niveau.id,
            nom: `${niveau.nom}${suffixe}`,
            anneeScolaire: ANNEE,
          },
        }),
      );
    }
  }

  // 6 enseignants : un par classe, mathematiques ou francais en alternance.
  for (const [i, classe] of classes.entries()) {
    const [prenomProf, nomProf] = ENSEIGNANTS[i] ?? ['Prof', 'Prof'];
    const prof = await staff(`prof${i + 1}`, prenomProf, nomProf, 'ENSEIGNANT');
    const matiere = matieres[i % 2];
    if (!matiere) continue;
    await prisma.affectation.create({
      data: {
        etablissementId: eid,
        enseignantId: prof.id,
        classeId: classe.id,
        matiereId: matiere.id,
      },
    });
  }

  // 40 eleves repartis sur les 6 classes.
  const eleves = [];
  for (let i = 0; i < 40; i++) {
    const eleve = await prisma.utilisateur.create({
      data: {
        etablissementId: eid,
        email: `eleve${String(i + 1).padStart(2, '0')}@${DOMAIN}`,
        prenom: nomEleve(i)[0],
        nom: nomEleve(i)[1],
        role: 'ELEVE',
        passwordHash,
        mineur: true,
      },
    });
    const classe = classes[i % classes.length];
    if (classe)
      await prisma.inscription.create({
        data: { etablissementId: eid, eleveId: eleve.id, classeId: classe.id },
      });
    eleves.push(eleve);
  }

  // Un parent lie au premier eleve, avec consentement trace.
  const parent = await prisma.utilisateur.create({
    data: {
      etablissementId: eid,
      email: `parent1@${DOMAIN}`,
      prenom: AUTRES_COMPTES['parent1']![0],
      nom: AUTRES_COMPTES['parent1']![1],
      role: 'PARENT',
      passwordHash,
    },
  });
  const premier = eleves[0];
  if (premier) {
    await prisma.lienParentEleve.create({ data: { parentId: parent.id, eleveId: premier.id } });
    await prisma.consentementParental.create({
      data: {
        etablissementId: eid,
        eleveId: premier.id,
        parentId: parent.id,
        finalite: 'Utilisation de la plateforme et profil de competences',
        accorde: true,
      },
    });
  }

  // Referentiel hierarchique : domaine -> competences, pour chaque matiere et chaque niveau.
  for (const matiere of matieres) {
    for (const niveau of niveaux) {
      for (const [d, bloc] of (COMPETENCES[matiere.code] ?? []).entries()) {
        const domaine = await prisma.competence.create({
          data: {
            etablissementId: eid,
            matiereId: matiere.id,
            niveauId: niveau.id,
            code: `${matiere.code}-D${d + 1}`,
            libelle: bloc.domaine,
          },
        });
        for (const [c, libelle] of bloc.items.entries()) {
          await prisma.competence.create({
            data: {
              etablissementId: eid,
              matiereId: matiere.id,
              niveauId: niveau.id,
              parentId: domaine.id,
              code: `${matiere.code}-D${d + 1}.${c + 1}`,
              libelle,
            },
          });
        }
      }
    }
  }

  await ensureLetsPlay();
  await ensureMagieDesMots();
  await ensureRessourcesStockage();
  await ensureMathsU3();
  await ensureSommaireFrancais();
  await ensureUnitesMathsDemo(prisma);
  await ensureDefisMathsU3();
  await ensureJeuxMathsU3();
  await ensureLeconVideo();
  await ensureCoursCahier();
  await ensureUniteInventions();
  await ensureActiviteDemo();
  await ensureStatsDemo();
  await ensureGenresDemo();

  process.stdout.write(
    `Seed termine. Mot de passe : ${DEMO_PASSWORD} ; secret TOTP du personnel : ${DEMO_TOTP_SECRET} ` +
      `(code actuel : ${authenticator.generate(DEMO_TOTP_SECRET)}).\n`,
  );
}

main()
  .catch((e: unknown) => {
    process.stderr.write(`${e instanceof Error ? e.message : 'Erreur seed'}\n`);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
