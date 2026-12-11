import type { PrismaClient } from '@prisma/client';
import { validerContenu } from '@lms/shared';

type Lecon = {
  theme: string;
  regle: string;
  exemple: string;
  question: string;
  correction: string;
};

const lecon = (
  theme: string,
  regle: string,
  exemple: string,
  question: string,
  correction: string,
): Lecon => ({ theme, regle, exemple, question, correction });

const cp = [
  lecon(
    'Compter et comparer',
    'Pour compter une collection, montre chaque objet une fois et dis les nombres dans l’ordre.',
    'Sept jetons, c’est plus que cinq jetons : 7 > 5.',
    'Quel nombre est le plus grand : 6 ou 9 ?',
    '9, car on le dit après 6 quand on compte.',
  ),
  lecon(
    'Additionner',
    'Additionner, c’est réunir des collections. On écrit le total après le signe =.',
    '3 billes et 4 billes font 7 billes : 3 + 4 = 7.',
    'Lina a 5 crayons et en reçoit 2. Combien en a-t-elle ?',
    '5 + 2 = 7 crayons.',
  ),
  lecon(
    'Dizaines et unités',
    'Une dizaine correspond à un groupe de 10 unités.',
    '14, c’est 1 dizaine et 4 unités : 10 + 4.',
    'Combien d’unités restent après avoir fait une dizaine avec 17 jetons ?',
    'Il reste 7 jetons.',
  ),
  lecon(
    'Reconnaître les formes',
    'Un triangle a trois côtés. Un carré a quatre côtés de même longueur.',
    'Un panneau à trois côtés est un triangle, même si on le tourne.',
    'Quel est le nom d’une figure à quatre côtés égaux et quatre angles droits ?',
    'C’est un carré.',
  ),
  lecon(
    'Mesurer des longueurs',
    'Pose la règle le long de l’objet et place le zéro à son extrémité. Lis la graduation à l’autre extrémité.',
    'Si le trait commence sur 0 et finit sur 5, il mesure 5 cm.',
    'Un trait va de 0 à 8 sur une règle graduée en centimètres. Quelle est sa longueur ?',
    '8 cm.',
  ),
  lecon(
    'Résoudre un problème',
    'Repère ce que tu connais et ce que tu cherches. Un dessin peut t’aider à choisir une opération.',
    'Il y a 8 pommes et on en mange 3. On retire 3 : 8 − 3 = 5.',
    'Une boîte contient 10 jetons. On en enlève 4. Combien en reste-t-il ?',
    '10 − 4 = 6 jetons.',
  ),
];

const cycleDeux = [
  lecon(
    'Nombres et numération',
    'Dans un nombre, la position d’un chiffre indique sa valeur : centaines, dizaines, puis unités.',
    '347 = 300 + 40 + 7. Le chiffre 4 représente quatre dizaines.',
    'Décompose 582 en centaines, dizaines et unités.',
    '582 = 500 + 80 + 2.',
  ),
  lecon(
    'Addition et soustraction',
    'Dans un calcul posé, aligne les chiffres des unités, des dizaines et des centaines.',
    '48 + 17 : 8 + 7 = 15. On garde 5 unités et on reporte 1 dizaine. Le total est 65.',
    'Calcule 67 + 18.',
    '67 + 18 = 85.',
  ),
  lecon(
    'Multiplication',
    'Quand des groupes ont tous la même taille, une multiplication permet de trouver le total.',
    '4 sacs de 5 billes font 4 × 5 = 20 billes.',
    'Combien y a-t-il de crayons dans 3 boîtes de 6 ?',
    '3 × 6 = 18 crayons.',
  ),
  lecon(
    'Géométrie',
    'Un angle droit ressemble au coin d’une feuille. Un rectangle a quatre angles droits.',
    'Même si on tourne un rectangle, ses angles restent droits.',
    'Quel instrument permet de vérifier si un angle est droit ?',
    'L’équerre.',
  ),
  lecon(
    'Mesures et durées',
    'Pour calculer une durée, compte le temps écoulé entre l’heure de départ et celle d’arrivée.',
    'De 9 h 45 à 10 h 15, il s’écoule 15 min jusqu’à 10 h, puis encore 15 min, soit 30 min.',
    'Combien de temps s’écoule entre 8 h 30 et 9 h 15 ?',
    '45 minutes.',
  ),
  lecon(
    'Lire un tableau',
    'Repère le nom de la ligne et de la colonne avant de lire la valeur à leur intersection.',
    'Lundi, 6 livres ont été prêtés. Mardi, 9 ont été prêtés. Mardi, on en a prêté 3 de plus.',
    'Si on prête 4 livres lundi et 7 mardi, combien en a-t-on prêté au total ?',
    '4 + 7 = 11 livres.',
  ),
];

const cycleTrois = [
  lecon(
    'Nombres et numération',
    'Pour comparer deux nombres décimaux, compare d’abord les parties entières, puis les dixièmes, les centièmes, et ainsi de suite.',
    '4,5 = 4,50. On voit que 4,50 > 4,38 car 5 dixièmes dépassent 3 dixièmes.',
    'Compare 7,06 et 7,6.',
    '7,06 < 7,60, donc 7,06 < 7,6.',
  ),
  lecon(
    'Calcul et priorités',
    'Calcule d’abord ce qui est entre parenthèses. Sans parenthèses, effectue les multiplications avant les additions.',
    '3 + 4 × 2 = 3 + 8 = 11, tandis que (3 + 4) × 2 = 14.',
    'Calcule 5 + 3 × 4.',
    '5 + 12 = 17.',
  ),
  lecon(
    'Fractions',
    'Le dénominateur indique en combien de parts égales on partage l’unité. Le numérateur indique combien de parts on prend.',
    'Avec 8 parts égales, en prendre 3 représente 3/8.',
    'Sur 12 parts égales, quelle fraction représentent 6 parts ?',
    '6/12, soit 1/2.',
  ),
  lecon(
    'Géométrie et périmètres',
    'Le périmètre est la longueur du contour. Additionne les longueurs de tous les côtés dans la même unité.',
    'Un rectangle de 8 cm sur 3 cm a pour périmètre 8 + 3 + 8 + 3 = 22 cm.',
    'Quel est le périmètre d’un carré de 6 cm de côté ?',
    '4 × 6 = 24 cm.',
  ),
  lecon(
    'Grandeurs et mesures',
    'Convertis les mesures dans la même unité avant de les additionner ou de les comparer.',
    '2 m 35 cm, c’est 200 cm + 35 cm = 235 cm.',
    'Quelle est la longueur totale de deux rubans de 1,5 m et 75 cm ?',
    '150 cm + 75 cm = 225 cm, soit 2,25 m.',
  ),
  lecon(
    'Données et graphiques',
    'Sur un diagramme en barres, chaque barre représente une catégorie et sa hauteur donne la valeur.',
    'Si les barres de lundi et mardi indiquent 12 et 18 prêts, la valeur a augmenté de 6 prêts.',
    'Un relevé contient 8, 10 et 12 prêts sur trois jours. Combien y en a-t-il en tout ?',
    '8 + 10 + 12 = 30 prêts.',
  ),
];

const college = [
  lecon(
    'Nombres relatifs',
    'Sur la droite graduée, le plus grand nombre se trouve le plus à droite.',
    '−2 est plus grand que −5, car −2 est plus à droite.',
    'Classe −7, 1 et −3 du plus petit au plus grand.',
    '−7 < −3 < 1.',
  ),
  lecon(
    'Expressions et calcul',
    'Distribuer, c’est multiplier chaque terme d’une somme par le facteur devant la parenthèse.',
    '3 × (x + 2) = 3x + 6.',
    'Développe 4 × (x − 3).',
    '4x − 12.',
  ),
  lecon(
    'Fractions et proportionnalité',
    'Dans une situation proportionnelle, quand une quantité double, l’autre double aussi.',
    'Si 3 cahiers coûtent 18 DH au même prix unitaire, chaque cahier coûte 6 DH.',
    'Combien coûtent 5 de ces cahiers ?',
    '5 × 6 = 30 DH.',
  ),
  lecon(
    'Angles des triangles',
    'La somme des trois angles d’un triangle est 180°.',
    'Un triangle ayant deux angles de 70° et 50° a un troisième angle de 180° − 120° = 60°.',
    'Deux angles d’un triangle mesurent 35° et 85°. Combien mesure le troisième ?',
    '180° − 35° − 85° = 60°.',
  ),
  lecon(
    'Aires et volumes',
    'Le volume d’un pavé droit se calcule en multipliant longueur, largeur et hauteur, exprimées dans la même unité.',
    'Un pavé de 5 cm sur 4 cm sur 3 cm a un volume de 60 cm³.',
    'Calcule le volume d’un cube de 4 cm de côté.',
    '4 × 4 × 4 = 64 cm³.',
  ),
  lecon(
    'Statistiques',
    'La moyenne se calcule en divisant la somme des valeurs par le nombre de valeurs.',
    'La moyenne de 4, 8 et 9 vaut (4 + 8 + 9) ÷ 3 = 7.',
    'Quelle est la moyenne de 5, 7, 8 et 12 ?',
    '(5 + 7 + 8 + 12) ÷ 4 = 8.',
  ),
];

const parNiveau: Record<string, Lecon[]> = {
  CP: cp,
  CE1: cycleDeux,
  CE2: cycleDeux,
  CM1: cycleTrois,
  CM2: cycleTrois,
  '6eme': cycleTrois,
  '5eme': college,
  '4eme': college,
};

function contenuLecon(l: Lecon) {
  const texte = (type: 'heading' | 'paragraph', text: string) => ({
    type,
    ...(type === 'heading' ? { attrs: { level: 2 } } : {}),
    content: [{ type: 'text', text }],
  });
  return {
    type: 'doc',
    content: [
      texte('heading', 'À retenir'),
      texte('paragraph', l.regle),
      texte('heading', 'Exemple'),
      texte('paragraph', l.exemple),
      texte('heading', 'À toi de jouer'),
      texte('paragraph', l.question),
      texte('heading', 'Correction'),
      texte('paragraph', l.correction),
    ],
  };
}

const nombreDeCours = [4, 4, 4, 4, 8, 8];

function entrainement(niveau: string, unite: number, index: number): Lecon {
  const primaire = niveau === 'CP';
  const pas = primaire ? 1 : niveau === 'CE1' || niveau === 'CE2' ? 5 : 12;
  const a = (index + 2) * pas;
  const b = (index + 1) * pas + (primaire ? 1 : 3);
  switch (unite) {
    case 1:
      return lecon(
        `Ranger les nombres autour de ${a}`,
        'Pour ranger des nombres dans l’ordre croissant, commence par le plus petit. Place-les sur une droite graduée si nécessaire.',
        `Le nombre ${a - 1} est juste avant ${a}, puis vient ${a + 1}.`,
        `Range du plus petit au plus grand : ${a + 3}, ${a}, ${a + 1}, ${a - 1}.`,
        `${a - 1} < ${a} < ${a + 1} < ${a + 3}.`,
      );
    case 2:
      return lecon(
        `Calculer une somme avec ${a}`,
        'On peut changer l’ordre des termes d’une addition sans changer le total. Place le plus grand terme en premier pour faciliter le calcul mental.',
        `${a} + 2 = ${a + 2} : on avance de deux cases à partir de ${a}.`,
        `Un atelier a préparé ${a} fiches le matin et ${b} l’après-midi. Combien de fiches a-t-il préparées ?`,
        `${a} + ${b} = ${a + b} fiches.`,
      );
    case 3:
      return lecon(
        `Partager ${a * 2} objets en deux parts`,
        'Partager équitablement en deux, c’est préparer deux collections qui ont la même taille.',
        `Pour partager ${a * 2} jetons, distribue-les un par un alternativement. Chaque collection contient ${a} jetons.`,
        `On partage ${b * 2} cartes entre deux élèves. Combien de cartes chaque élève reçoit-il ?`,
        `Chaque élève reçoit ${b} cartes, puisque ${b} + ${b} = ${b * 2}.`,
      );
    case 4: {
      const longueur = index + 4;
      const largeur = index + 2;
      return lecon(
        `Le rectangle de ${longueur} cm sur ${largeur} cm`,
        primaire
          ? 'Un rectangle a quatre côtés et quatre angles droits. Les côtés opposés ont la même longueur.'
          : 'Pour calculer le périmètre d’un rectangle, additionne ses quatre côtés. Les côtés opposés sont égaux.',
        `Sur du papier quadrillé, dessine deux côtés horizontaux de ${longueur} cm et deux côtés verticaux de ${largeur} cm.`,
        primaire
          ? `Combien de côtés mesurent ${largeur} cm ?`
          : 'Combien de centimètres faut-il pour faire le tour du rectangle ?',
        primaire
          ? 'Deux côtés ont cette longueur.'
          : `${longueur} + ${largeur} + ${longueur} + ${largeur} = ${2 * (longueur + largeur)} cm.`,
      );
    }
    case 5: {
      const debut = index + 3;
      const fin = debut + 5;
      return lecon(
        `Mesurer entre ${debut} et ${fin} cm`,
        'Quand un objet ne commence pas au zéro de la règle, soustrais la graduation de départ à la graduation d’arrivée.',
        `De la graduation ${debut} à la graduation ${fin}, on parcourt ${fin - debut} centimètres.`,
        `Un deuxième segment commence sur ${debut} et finit sur ${fin + 2}. Quelle est sa longueur ?`,
        `${fin + 2} − ${debut} = ${fin + 2 - debut} cm.`,
      );
    }
    default:
      return lecon(
        `Comparer deux relevés autour de ${a}`,
        'Pour trouver la différence entre deux quantités, retire la plus petite quantité de la plus grande.',
        `Le groupe A compte ${a + 4} points et le groupe B ${a} points. L’écart est de 4 points.`,
        `Au tour suivant, le groupe A compte ${a + 7} points et le groupe B ${a + 2}. Quel est le nouvel écart ?`,
        `${a + 7} − ${a + 2} = 5 points.`,
      );
  }
}

/** Ajoute des unités de lecture au collège de démonstration, en conservant les cours existants. */
export async function ensureUnitesMathsDemo(prisma: PrismaClient): Promise<number> {
  const etab = await prisma.etablissement.findUnique({ where: { slug: 'college-demo' } });
  if (!etab) return 0;
  const etablissementId = etab.id;
  const matiere = await prisma.matiere.findFirst({
    where: { etablissementId, code: 'MATH', deletedAt: null },
  });
  if (!matiere) return 0;
  const niveaux = await prisma.niveau.findMany({
    where: { etablissementId, nom: { in: Object.keys(parNiveau) }, deletedAt: null },
    include: {
      classes: {
        where: { etablissementId, archivee: false, deletedAt: null },
        select: { id: true },
      },
    },
  });
  const affectations = await prisma.affectation.findMany({
    where: {
      etablissementId,
      matiereId: matiere.id,
      deletedAt: null,
      enseignant: { actif: true, deletedAt: null },
    },
    orderBy: { createdAt: 'asc' },
    select: { classeId: true, enseignantId: true },
  });
  let crees = 0;
  for (const niveau of niveaux) {
    if (!niveau.classes.length) continue;
    const idsClasses = new Set(niveau.classes.map(({ id }) => id));
    const auteurId = (affectations.find((a) => idsClasses.has(a.classeId)) ?? affectations[0])
      ?.enseignantId;
    if (!auteurId) continue;
    const existants = await prisma.cours.findMany({
      where: { etablissementId, matiereId: matiere.id, niveauId: niveau.id, deletedAt: null },
      select: { id: true, titre: true, auteurId: true, statut: true },
    });
    for (const [i, lecon] of (parNiveau[niveau.nom] ?? []).entries()) {
      const numero = i + 1;
      const prefixe = `Mathématiques — Unité ${numero}`;
      const titre = `${prefixe} : ${lecon.theme}`;
      const existant = existants.find((c) => c.titre === titre || c.titre === prefixe);
      if (existant && existant.statut !== 'PUBLIE') continue;
      const objectif = nombreDeCours[i] ?? 4;
      const lecons = [
        lecon,
        ...Array.from({ length: objectif - 1 }, (_, j) => entrainement(niveau.nom, numero, j + 1)),
      ];
      const ajouts = await prisma.$transaction(async (tx) => {
        const cours =
          existant ??
          (await tx.cours.create({
            data: {
              etablissementId,
              auteurId,
              matiereId: matiere.id,
              niveauId: niveau.id,
              titre,
              description: lecon.regle,
              statut: 'PUBLIE',
              publieLe: new Date(),
              classes: { create: niveau.classes.map(({ id }) => ({ classeId: id })) },
            },
          }));
        const coursId = cours.id;
        const chapitres = await tx.chapitre.findMany({
          where: { coursId, deletedAt: null },
          select: {
            titre: true,
            ordre: true,
            lecons: {
              where: { deletedAt: null, versionPublieeId: { not: null } },
              select: { id: true },
              take: 1,
            },
          },
        });
        const titresExistants = new Set(chapitres.map((ch) => ch.titre));
        const disponibles = chapitres.filter((ch) => ch.lecons.length > 0).length;
        const manquantes = lecons
          .filter((l) => !titresExistants.has(l.theme))
          .slice(0, Math.max(0, objectif - disponibles));
        if (!manquantes.length) return 0;
        const module =
          (await tx.module.findFirst({
            where: { coursId, deletedAt: null, titre: `Unité ${numero}` },
          })) ??
          (await tx.module.create({
            data: { etablissementId, coursId, titre: `Unité ${numero}`, ordre: 0 },
          }));
        let ordre = Math.max(-1, ...chapitres.map((ch) => ch.ordre)) + 1;
        for (const l of manquantes) {
          const contenu = contenuLecon(l);
          const erreurs = validerContenu(contenu);
          if (erreurs.length) throw new Error(`${l.theme} : ${erreurs.join(', ')}`);
          const chapitre = await tx.chapitre.create({
            data: { etablissementId, coursId, moduleId: module.id, titre: l.theme, ordre: ordre++ },
          });
          const page = await tx.lecon.create({
            data: {
              etablissementId,
              coursId,
              chapitreId: chapitre.id,
              titre: l.theme,
              ordre: 0,
              brouillon: contenu,
            },
          });
          const version = await tx.leconVersion.create({
            data: {
              etablissementId,
              auteurId: cours.auteurId,
              leconId: page.id,
              numero: 1,
              contenu,
              libelle: 'Publication',
            },
          });
          await tx.lecon.update({
            where: { id: page.id },
            data: { versionPublieeId: version.id, dernierSnapshotLe: new Date() },
          });
        }
        return manquantes.length;
      });
      crees += ajouts;
    }
  }
  return crees;
}
