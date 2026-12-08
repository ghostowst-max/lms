/**
 * Jeux « glisser-déposer » de « Mathématiques — Unité 3 » (6e), injectés dans
 * `prisma/jeux-glisser/moteur.html`. Les clés sont les noms des pages de `activites/maths-u3/6ap`.
 */
const poissons = (...seaux: string[][]) =>
  seaux.flatMap((textes, seau) => textes.map((t) => ({ t, seau })));
const p = (a: string, b: string) => ({ a, b });

export const GLISSER_MATHS_6E_U3: Record<string, { titre: string; donnees: object }[]> = {
  cube_pave_volume: [
    {
      titre: 'Les marmottes bâtisseuses',
      donnees: {
        scene: 'marmottes',
        titre: 'Les marmottes bâtisseuses',
        accueil: 'Donne à chaque marmotte la carotte qui porte son volume !',
        manches: [
          {
            consigne: 'Quel est le volume du cube ?',
            paires: [
              p('arête 2 cm', '8 cm³'),
              p('arête 3 cm', '27 cm³'),
              p('arête 4 cm', '64 cm³'),
              p('arête 5 cm', '125 cm³'),
            ],
            intrus: ['12 cm³'],
          },
          {
            consigne: 'Quel est le volume du pavé droit ?',
            paires: [
              p('5 × 2 × 3', '30'),
              p('4 × 4 × 2', '32'),
              p('10 × 3 × 2', '60'),
              p('7 × 2 × 2', '28'),
            ],
            intrus: ['15'],
          },
          {
            consigne: 'Quelle est la dimension qui manque ?',
            paires: [
              p('V = 24, base 4 × 3', 'h = 2'),
              p('V = 60, base 5 × 4', 'h = 3'),
              p('V = 40, base 5 × 2', 'h = 4'),
              p('cube V = 216', 'a = 6'),
            ],
            intrus: ['h = 12'],
          },
        ],
      },
    },
    {
      titre: 'Moustache trie les solides',
      donnees: {
        scene: 'peche',
        titre: 'Moustache trie les solides',
        accueil: 'Fais glisser chaque poisson dans le bon seau !',
        manches: [
          {
            consigne: 'Dimensions d’un solide : cube ou pavé ?',
            seaux: ['Cube', 'Pavé droit'],
            poissons: poissons(['3×3×3', '7×7×7', '10×10×10'], ['3×3×5', '2×4×6', '8×2×2']),
          },
          {
            consigne: 'Combien le cube en a-t-il ?',
            seaux: ['6', '8', '12'],
            poissons: poissons(['faces', 'carrés'], ['sommets', 'coins'], ['arêtes']),
          },
          {
            consigne: 'Compare le volume à 30 cm³',
            seaux: ['Moins de 30', '30', 'Plus de 30'],
            poissons: poissons(['2×2×2', '3×3×3'], ['2×3×5', '6×5×1'], ['4×4×4', '5×4×2']),
          },
        ],
      },
    },
    {
      titre: 'Les sauts de Rainette',
      donnees: {
        scene: 'rainette',
        titre: 'Les sauts de Rainette',
        accueil: 'Prends Rainette et pose-la sur le nénuphar de la bonne réponse !',
        manches: [
          {
            consigne: 'Le cube',
            questions: [
              { q: 'Combien de faces a un cube ?', bonne: '6', leurres: ['4', '8'] },
              {
                q: 'Volume d’un cube d’arête 3 cm ?',
                bonne: '27 cm³',
                leurres: ['9 cm³', '18 cm³'],
              },
              { q: 'Combien d’arêtes a un cube ?', bonne: '12', leurres: ['6', '8'] },
              {
                q: 'Volume d’un cube d’arête 4 cm ?',
                bonne: '64 cm³',
                leurres: ['16 cm³', '12 cm³'],
              },
            ],
          },
          {
            consigne: 'Le pavé droit',
            questions: [
              { q: 'Pavé 5 × 2 × 3 cm : volume ?', bonne: '30 cm³', leurres: ['10 cm³', '25 cm³'] },
              { q: 'Combien de sommets a un pavé droit ?', bonne: '8', leurres: ['6', '12'] },
              { q: 'Pavé 4 × 4 × 2 cm : volume ?', bonne: '32 cm³', leurres: ['16 cm³', '10 cm³'] },
              {
                q: 'Formule du volume d’un pavé ?',
                bonne: 'L × l × h',
                leurres: ['L + l + h', '2 × (L + l)'],
              },
            ],
          },
        ],
      },
    },
  ],
  volumes_capacites_m3: [
    {
      titre: 'Le train des capacités',
      donnees: {
        scene: 'train',
        titre: 'Le train des capacités',
        accueil: 'Accroche les wagons du plus petit au plus grand !',
        manches: [
          { consigne: 'Du plus petit au plus grand', wagons: ['1 mL', '1 cL', '1 dL', '1 L'] },
          {
            consigne: 'Du plus petit au plus grand',
            wagons: ['250 mL', '0,5 L', '75 cL', '1 dm³', '2 L'],
          },
          {
            consigne: 'Du plus petit au plus grand',
            wagons: ['500 cm³', '5 L', '50 dm³', '0,5 m³', '5 m³'],
          },
        ],
      },
    },
    {
      titre: 'La pêche au litre',
      donnees: {
        scene: 'peche',
        titre: 'La pêche au litre',
        accueil: 'Range chaque poisson : moins d’un litre, un litre ou plus d’un litre ?',
        manches: [
          {
            consigne: 'Compare à 1 litre',
            seaux: ['Moins de 1 L', 'Égal à 1 L', 'Plus de 1 L'],
            poissons: poissons(['500 mL', '9 dL'], ['100 cL', '1 dm³'], ['1 500 mL', '12 dL']),
          },
          {
            consigne: 'Compare à 1 m³',
            seaux: ['Moins de 1 m³', 'Égal à 1 m³', 'Plus de 1 m³'],
            poissons: poissons(
              ['900 L', '100 dm³'],
              ['1 000 L', '1 000 dm³'],
              ['1 001 L', '2 000 L'],
            ),
          },
          {
            consigne: 'Quelle unité choisir ?',
            seaux: ['mL', 'L', 'm³'],
            poissons: poissons(
              ['cuillère', 'goutte'],
              ['seau', 'bouteille'],
              ['piscine', 'citerne'],
            ),
          },
        ],
      },
    },
    {
      titre: 'La potion du hibou',
      donnees: {
        scene: 'potion',
        titre: 'La potion du hibou',
        accueil: 'Verse des fioles dans le chaudron pour obtenir exactement la bonne quantité !',
        manches: [
          {
            consigne: 'Prépare exactement 1 L de potion',
            but: 1000,
            fioles: [
              { t: '500 mL', v: 500 },
              { t: '25 cL', v: 250 },
              { t: '0,25 L', v: 250 },
              { t: '600 mL', v: 600 },
              { t: '9 dL', v: 900 },
            ],
          },
          {
            consigne: 'Prépare exactement 2 L de potion',
            but: 2000,
            fioles: [
              { t: '1 L', v: 1000 },
              { t: '75 cL', v: 750 },
              { t: '250 mL', v: 250 },
              { t: '18 dL', v: 1800 },
              { t: '600 mL', v: 600 },
            ],
          },
          {
            consigne: 'Prépare exactement 3 dm³ de potion',
            but: 3000,
            fioles: [
              { t: '1,5 L', v: 1500 },
              { t: '1 dm³', v: 1000 },
              { t: '500 cm³', v: 500 },
              { t: '2 800 mL', v: 2800 },
              { t: '80 cL', v: 800 },
            ],
          },
        ],
      },
    },
  ],
  fractions_quatre_operations: [
    {
      titre: 'La cantine des marmottes',
      donnees: {
        scene: 'marmottes',
        titre: 'La cantine des marmottes',
        accueil: 'Chaque marmotte a un calcul : donne-lui la carotte du bon résultat !',
        manches: [
          {
            consigne: 'Additionne ou soustrais',
            paires: [
              p('1/5 + 2/5', '3/5'),
              p('7/9 − 2/9', '5/9'),
              p('1/2 + 1/4', '3/4'),
              p('5/6 − 1/3', '1/2'),
            ],
            intrus: ['3/10'],
          },
          {
            consigne: 'Multiplie',
            paires: [
              p('1/2 × 1/3', '1/6'),
              p('2/3 × 3/5', '2/5'),
              p('3/4 × 2', '3/2'),
              p('3/4 × 1/3', '1/4'),
            ],
            intrus: ['5/8'],
          },
          {
            consigne: 'Divise',
            paires: [
              p('1/2 ÷ 1/4', '2'),
              p('2/5 ÷ 2', '1/5'),
              p('3/4 ÷ 3', '1/4'),
              p('2/3 ÷ 4/3', '1/2'),
            ],
            intrus: ['1/8'],
          },
        ],
      },
    },
    {
      titre: 'Les poissons fractions',
      donnees: {
        scene: 'peche',
        titre: 'Les poissons fractions',
        accueil: 'Range chaque fraction avec celle qui lui est égale !',
        manches: [
          {
            consigne: 'À quelle fraction est-elle égale ?',
            seaux: ['1/2', '1/3'],
            poissons: poissons(['2/4', '5/10', '4/8'], ['2/6', '3/9', '4/12']),
          },
          {
            consigne: 'À quelle fraction est-elle égale ?',
            seaux: ['1/4', '2/3', '3/4'],
            poissons: poissons(['2/8', '3/12'], ['4/6', '10/15'], ['6/8', '9/12']),
          },
          {
            consigne: 'Plus petit, égal ou plus grand que 1 ?',
            seaux: ['Moins que 1', 'Égal à 1', 'Plus que 1'],
            poissons: poissons(['3/7', '8/9'], ['5/5', '12/12'], ['9/4', '7/6']),
          },
        ],
      },
    },
    {
      titre: 'La chenille aux fractions',
      donnees: {
        scene: 'chenille',
        titre: 'La chenille aux fractions',
        accueil: 'Donne à la chenille seulement les bons fruits : elle grandit à chaque bouchée !',
        manches: [
          {
            consigne: 'Mange les fractions égales à 1/2',
            bons: ['2/4', '3/6', '5/10', '4/8'],
            mauvais: ['2/3', '1/4', '3/5'],
          },
          {
            consigne: 'Mange les fractions égales à 1/3',
            bons: ['2/6', '3/9', '4/12'],
            mauvais: ['3/6', '1/4', '2/5'],
          },
          {
            consigne: 'Mange les calculs qui font 1',
            bons: ['1/2+1/2', '3/4+1/4', '2/3×3/2', '1/5÷1/5'],
            mauvais: ['1/2×1/2', '2/3+2/3', '1/4+1/4'],
          },
        ],
      },
    },
  ],
  donnees_traitement_1: [
    {
      titre: 'Le train de l’enquête',
      donnees: {
        scene: 'train',
        titre: 'Le train de l’enquête',
        accueil: 'Accroche les wagons dans le bon ordre !',
        manches: [
          {
            consigne: 'Les étapes d’une enquête',
            wagons: ['question', 'réponses', 'tableau', 'diagramme'],
          },
          { consigne: 'Les notes dans l’ordre croissant', wagons: ['7', '9', '12', '15', '18'] },
          {
            consigne: 'Du moins choisi au plus choisi : foot 14, vélo 9, judo 3, natation 11',
            wagons: ['judo', 'vélo', 'natation', 'foot'],
          },
        ],
      },
    },
    {
      titre: 'Les marmottes enquêtrices',
      donnees: {
        scene: 'marmottes',
        titre: 'Les marmottes enquêtrices',
        accueil: 'Lis les données et donne la bonne carotte à chaque marmotte !',
        manches: [
          {
            consigne: 'Pommes 12, kiwis 7, figues 5, dattes 9. Quel effectif ?',
            paires: [p('pommes', '12'), p('kiwis', '7'), p('figues', '5'), p('dattes', '9')],
            intrus: ['33'],
          },
          {
            consigne: 'Chats 8, chiens 5, poissons 2',
            paires: [
              p('effectif total', '15'),
              p('chats − chiens', '3'),
              p('chats − poissons', '6'),
              p('chiens + poissons', '7'),
            ],
            intrus: ['10'],
          },
          {
            consigne: 'Le vocabulaire des données',
            paires: [
              p('nombre de fois', 'effectif'),
              p('lignes et colonnes', 'tableau'),
              p('des rectangles', 'bâtons'),
              p('un disque partagé', 'circulaire'),
            ],
            intrus: ['segment'],
          },
        ],
      },
    },
    {
      titre: 'Les tours de Zap',
      donnees: {
        scene: 'tours',
        titre: 'Les tours de Zap',
        accueil: 'Empile les cubes pour construire le diagramme, puis vérifie !',
        manches: [
          {
            consigne: 'Animaux : chats 6, chiens 4, lapins 2, poissons 8',
            colonnes: [
              { nom: 'Chats', n: 6 },
              { nom: 'Chiens', n: 4 },
              { nom: 'Lapins', n: 2 },
              { nom: 'Poissons', n: 8 },
            ],
          },
          {
            consigne: 'Livres lus : lundi 3, mardi 7, mercredi 5, jeudi 9',
            colonnes: [
              { nom: 'Lundi', n: 3 },
              { nom: 'Mardi', n: 7 },
              { nom: 'Mercredi', n: 5 },
              { nom: 'Jeudi', n: 9 },
            ],
          },
          {
            consigne: '24 élèves : 10 au foot, 6 au basket, 3 au judo, le reste à la natation',
            colonnes: [
              { nom: 'Foot', n: 10 },
              { nom: 'Basket', n: 6 },
              { nom: 'Judo', n: 3 },
              { nom: 'Natation', n: 5 },
            ],
          },
        ],
      },
    },
  ],
};
