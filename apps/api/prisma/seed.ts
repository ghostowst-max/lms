/**
 * Jeu de donnees de demonstration (developpement uniquement).
 * Refuse de s executer en production. Les comptes de demo partagent un mot de passe et, pour
 * le personnel (2FA obligatoire), un secret TOTP connus, documentes dans CLAUDE.md.
 */
import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';
import { authenticator } from 'otplib';
import { encryptSecret } from '../src/auth/crypto';

const DEMO_PASSWORD = 'Demo-Passw0rd-2025';
const DEMO_TOTP_SECRET = 'JBSWY3DPEHPK3PXP';
const DOMAIN = 'demo.lms.test';
const ANNEE = '2025-2026';

const prisma = new PrismaClient();

const PRENOMS = ['Lina', 'Yanis', 'Sara', 'Adam', 'Ines', 'Noah', 'Maya', 'Hugo', 'Nour', 'Leo'];
const NOMS = ['Martin', 'Bernard', 'Dubois', 'Thomas', 'Robert', 'Richard', 'Petit', 'Durand'];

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

async function main(): Promise<void> {
  if (process.env['NODE_ENV'] === 'production') throw new Error('Seed interdit en production');
  if (await prisma.etablissement.findUnique({ where: { slug: 'college-demo' } })) {
    process.stdout.write('Seed deja applique (college-demo existe).\n');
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

  await staff('admin', 'Alice', 'Admin', 'ADMINISTRATEUR');
  await staff('pedagogie', 'Paul', 'Pedagogue', 'RESPONSABLE_PEDAGOGIQUE');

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
    const prof = await staff(`prof${i + 1}`, PRENOMS[i] ?? 'Prof', NOMS[i] ?? 'Prof', 'ENSEIGNANT');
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
        prenom: PRENOMS[i % PRENOMS.length] ?? 'Eleve',
        nom: NOMS[i % NOMS.length] ?? 'Eleve',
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
      prenom: 'Pierre',
      nom: 'Parent',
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
