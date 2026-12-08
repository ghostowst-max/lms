/**
 * Données des jeux de « Mathématiques — Unité 3 » (6e), injectées dans les gabarits de
 * `prisma/jeux-ia` (les mêmes que les cours créés avec l'IA).
 * `notion` = nom du fichier de la page de cours dans `activites/maths-u3/6ap`.
 */
const q = (question: string, bonne: string, ...leurres: [string, string]) => ({
  q: question,
  bonne,
  leurres,
});
const p = (a: string, b: string) => ({ a, b });
const s = (consigne: string, elements: string[], intrus: string[] = []) => ({
  consigne,
  elements,
  intrus,
});

export const JEUX_MATHS_6E_U3 = [
  {
    notion: 'cube_pave_volume',
    jeux: [
      {
        gabarit: 'fusee-quiz',
        titre: 'La fusée des volumes',
        donnees: {
          titre: 'La Fusée des Volumes',
          consigne: 'Fonce vers la planète qui porte la bonne réponse !',
          niveaux: [
            {
              titre: 'Cubes et pavés',
              court: 'Décrire',
              questions: [
                q('Combien de faces a un cube ?', '6', '8', '4'),
                q('Combien d’arêtes a un cube ?', '12', '6', '8'),
                q('Combien de sommets a un pavé droit ?', '8', '6', '12'),
                q('Les faces d’un cube sont des…', 'carrés', 'triangles', 'cercles'),
                q('Volume d’un cube d’arête 2 cm ?', '8 cm³', '6 cm³', '4 cm³'),
                q('Volume d’un cube d’arête 3 cm ?', '27 cm³', '9 cm³', '18 cm³'),
              ],
            },
            {
              titre: 'Je calcule',
              court: 'Calculer',
              questions: [
                q('Pavé 5 × 2 × 3 cm : volume ?', '30 cm³', '10 cm³', '25 cm³'),
                q('Pavé 4 × 4 × 2 cm : volume ?', '32 cm³', '10 cm³', '16 cm³'),
                q('Cube d’arête 5 cm : volume ?', '125 cm³', '25 cm³', '15 cm³'),
                q('Pavé 10 × 3 × 2 m : volume ?', '60 m³', '15 m³', '32 m³'),
                q('Volume 24, longueur 4, largeur 3. Hauteur ?', '2', '8', '6'),
                q('Volume 64 cm³ : arête du cube ?', '4 cm', '8 cm', '16 cm'),
              ],
            },
          ],
        },
      },
      {
        gabarit: 'cartes-paires',
        titre: 'Les cartes des solides',
        donnees: {
          titre: 'Les Cartes des Solides',
          niveaux: [
            {
              titre: 'Dimensions et volumes',
              court: 'Volumes',
              consigne: 'Associe chaque solide à son volume',
              paires: [
                p('cube de côté 2', '8'),
                p('cube de côté 3', '27'),
                p('cube de côté 4', '64'),
                p('pavé 2×3×5', '30'),
                p('pavé 4×5×1', '20'),
                p('pavé 6×2×4', '48'),
              ],
            },
            {
              titre: 'Le vocabulaire',
              court: 'Mots',
              consigne: 'Associe la question à la réponse',
              paires: [
                p('faces du cube', 'six'),
                p('arêtes du pavé', 'douze'),
                p('sommets du cube', 'huit'),
                p('face du cube', 'carré'),
                p('volume du cube', 'a × a × a'),
                p('volume du pavé', 'L × l × h'),
              ],
            },
          ],
        },
      },
    ],
  },
  {
    notion: 'volumes_capacites_m3',
    jeux: [
      {
        gabarit: 'peche-quiz',
        titre: 'La pêche aux litres',
        donnees: {
          titre: 'La Pêche aux Litres',
          consigne: 'Pêche le poisson qui porte la bonne réponse !',
          niveaux: [
            {
              titre: 'Les équivalences',
              court: 'Unités',
              questions: [
                q('1 dm³ = ?', '1 L', '10 L', '1 mL'),
                q('1 m³ = ?', '1 000 L', '100 L', '10 L'),
                q('1 cm³ = ?', '1 mL', '1 cL', '1 L'),
                q('1 L = ?', '100 cL', '10 cL', '1 000 cL'),
                q('2 m³ = ?', '2 000 dm³', '200 dm³', '20 dm³'),
                q('500 mL = ?', '0,5 L', '5 L', '0,05 L'),
              ],
            },
            {
              titre: 'Dans la vraie vie',
              court: 'Estimer',
              questions: [
                q('Une bouteille d’eau contient environ…', '1,5 L', '150 L', '15 mL'),
                q('Une cuillère à café contient environ…', '5 mL', '5 L', '50 cL'),
                q('Une baignoire contient environ…', '200 L', '2 L', '200 m³'),
                q('3,5 L = ?', '3 500 mL', '350 mL', '35 mL'),
                q('Aquarium de 5 × 3 × 2 dm : il contient…', '30 L', '10 L', '300 L'),
                q('4 000 cm³ = ?', '4 L', '40 L', '400 L'),
              ],
            },
          ],
        },
      },
      {
        gabarit: 'chenille-suites',
        titre: 'La chenille des capacités',
        donnees: {
          titre: 'La Chenille des Capacités',
          niveaux: [
            {
              titre: 'Je range',
              court: 'Ranger',
              suites: [
                s('Du plus petit au plus grand', ['1 mL', '1 cL', '1 dL', '1 L'], ['1 kg']),
                s('Du plus petit au plus grand', ['1 cm³', '1 dm³', '1 m³'], ['1 m²']),
                s('Du plus petit au plus grand', ['20 mL', '3 dL', '2 L', '15 L'], ['2 km']),
              ],
            },
            {
              titre: 'Plus difficile',
              court: 'Expert',
              suites: [
                s('Du plus petit au plus grand', ['250 mL', '0,5 L', '75 cL', '1 dm³'], ['3 g']),
                s('Du plus petit au plus grand', ['90 cL', '1,2 L', '15 dL', '2 000 mL']),
                s('Du plus petit au plus grand', ['500 L', '1 m³', '1 500 dm³', '2 m³']),
              ],
            },
          ],
        },
      },
    ],
  },
  {
    notion: 'fractions_quatre_operations',
    jeux: [
      {
        gabarit: 'marmottes-quiz',
        titre: 'Tape la bonne fraction',
        donnees: {
          titre: 'Tape la Bonne Fraction',
          consigne: 'Touche vite la marmotte qui montre le bon résultat !',
          niveaux: [
            {
              titre: 'Addition et soustraction',
              court: '+ et −',
              questions: [
                q('1/5 + 2/5 = ?', '3/5', '3/10', '2/5'),
                q('3/4 − 1/4 = ?', '1/2', '1/4', '3/4'),
                q('1/7 + 3/7 = ?', '4/7', '4/14', '3/7'),
                q('1/2 + 1/4 = ?', '3/4', '2/6', '1/6'),
                q('5/6 − 1/3 = ?', '1/2', '4/3', '2/3'),
                q('2/3 + 1/3 = ?', '1', '3/6', '2/9'),
              ],
            },
            {
              titre: 'Multiplication et division',
              court: '× et ÷',
              questions: [
                q('1/2 × 1/3 = ?', '1/6', '2/5', '2/3'),
                q('2/3 × 3/5 = ?', '2/5', '5/8', '5/15'),
                q('3/4 × 2 = ?', '3/2', '3/8', '5/4'),
                q('1/2 ÷ 1/4 = ?', '2', '1/8', '1/2'),
                q('2/5 ÷ 2 = ?', '1/5', '4/5', '4/10'),
                q('La moitié de 3/4 ?', '3/8', '3/2', '1/4'),
              ],
            },
          ],
        },
      },
      {
        gabarit: 'cartes-paires',
        titre: 'Les cartes des fractions',
        donnees: {
          titre: 'Les Cartes des Fractions',
          niveaux: [
            {
              titre: 'Fractions égales',
              court: 'Égales',
              consigne: 'Trouve les deux fractions égales',
              paires: [
                p('2/4', '1/2'),
                p('2/6', '1/3'),
                p('6/8', '3/4'),
                p('4/10', '2/5'),
                p('10/12', '5/6'),
                p('6/9', '2/3'),
              ],
            },
            {
              titre: 'Opérations',
              court: 'Calculs',
              consigne: 'Associe le calcul à son résultat',
              paires: [
                p('1/4 + 1/4', '1/2'),
                p('1/3 × 1/2', '1/6'),
                p('4/5 − 1/5', '3/5'),
                p('1/2 ÷ 2', '1/4'),
                p('3/8 + 4/8', '7/8'),
                p('2/3 × 3', '2'),
              ],
            },
          ],
        },
      },
    ],
  },
  {
    notion: 'donnees_traitement_1',
    jeux: [
      {
        gabarit: 'mare-suites',
        titre: 'La mare des données',
        donnees: {
          titre: 'La Mare des Données',
          niveaux: [
            {
              titre: 'Je range les effectifs',
              court: 'Ranger',
              suites: [
                s('Notes dans l’ordre croissant', ['7', '9', '12', '15', '18'], ['note']),
                s('Températures croissantes', ['8 °C', '14 °C', '19 °C', '23 °C'], ['midi']),
                s('Effectifs croissants', ['3', '11', '25', '40'], ['total']),
              ],
            },
            {
              titre: 'Mener une enquête',
              court: 'Enquête',
              suites: [
                s(
                  'Les étapes d’une enquête',
                  ['question', 'réponses', 'tableau', 'diagramme'],
                  ['gomme'],
                ),
                s('Compte les bâtonnets, de 5 en 5', ['5', '10', '15', '20', '25'], ['12']),
                s(
                  'Du moins choisi au plus choisi : chat 9, chien 6, poisson 2',
                  ['poisson', 'chien', 'chat'],
                  ['lapin'],
                ),
              ],
            },
          ],
        },
      },
      {
        gabarit: 'fusee-quiz',
        titre: 'La fusée des données',
        donnees: {
          titre: 'La Fusée des Données',
          consigne: 'Fonce vers la planète qui porte la bonne réponse !',
          niveaux: [
            {
              titre: 'Le vocabulaire',
              court: 'Mots',
              questions: [
                q('Le nombre de fois qu’une réponse apparaît ?', 'effectif', 'total', 'moyenne'),
                q('La somme de tous les effectifs ?', 'effectif total', 'écart', 'moyenne'),
                q('Un diagramme avec des rectangles ?', 'en bâtons', 'circulaire', 'une carte'),
                q('Pour suivre une température, on trace…', 'une courbe', 'un cube', 'un angle'),
                q('Les données sont rangées en lignes dans un…', 'tableau', 'cercle', 'segment'),
                q('Le plus haut bâton montre l’effectif…', 'le plus grand', 'le plus petit', 'nul'),
              ],
            },
            {
              titre: 'Je lis les données',
              court: 'Lire',
              questions: [
                q('Foot 12, basket 8, tennis 5. Total ?', '25', '20', '17'),
                q('Foot 12, basket 8. Écart ?', '4', '20', '8'),
                q('Lundi 14 °C, mardi 18 °C. Hausse ?', '4 °C', '32 °C', '2 °C'),
                q('Notes 10, 12, 14. Moyenne ?', '12', '36', '14'),
                q('Total 30, dont 18 filles. Garçons ?', '12', '48', '18'),
                q('Pommes 6, kiwis 9, figues 3. Le moins ?', 'figues', 'pommes', 'kiwis'),
              ],
            },
          ],
        },
      },
    ],
  },
];
