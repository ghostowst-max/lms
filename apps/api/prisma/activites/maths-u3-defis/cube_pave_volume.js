var o = outils;
var pave = function (L, l, h) { return o.cubes(L, l, h, 18); };
return {
  code: '6-cube-pave',
  titre: 'Défis : cubes et pavés',
  embleme: "🚚",
  couleurs: ['#a8470a', '#d9731a'],
  histoire: "Tu rejoins une équipe de déménageurs : trie, empile et charge le camion !",
  diplome: "Chef déménageur",
  missions: [
    {
      type: 'trier',
      titre: 'Je trie les objets',
      icone: '🔍',
      consigne: 'Fais glisser chaque objet dans la bonne boîte selon sa forme.',
      aide: 'Un cube a 6 faces carrées identiques. Un pavé droit a des faces rectangulaires.',
      zones: [
        { id: 'cube', nom: 'Cube' },
        { id: 'pave', nom: 'Pavé droit' },
        { id: 'autre', nom: 'Autre solide' },
      ],
      items: [
        { nom: 'Dé', dessin: o.objets.de(), zone: 'cube' },
        { nom: 'Glaçon', dessin: o.objets.glacon(), zone: 'cube' },
        { nom: 'Boîte à chaussures', dessin: o.objets.chaussures(), zone: 'pave' },
        { nom: 'Brique de lait', dessin: o.objets.brique(), zone: 'pave' },
        { nom: 'Balle', dessin: o.objets.balle(), zone: 'autre' },
        { nom: 'Canette', dessin: o.objets.canette(), zone: 'autre' },
      ],
    },
    {
      type: 'construire',
      titre: 'Je construis',
      icone: '🧱',
      aide: 'Volume = longueur × largeur × hauteur.',
      manches: [
        { consigne: 'Construis un pavé de <b>longueur 4</b>, <b>largeur 3</b> et <b>volume 24 cubes</b>.', volume: 24, L: 4, l: 3, sol: [4, 3, 2] },
        { consigne: 'Construis un <b>cube</b> qui contient <b>27 petits cubes</b>.', volume: 27, cube: true, sol: [3, 3, 3] },
        { consigne: 'Construis un pavé de <b>volume 30 cubes</b> et de <b>hauteur 5</b>.', volume: 30, h: 5, sol: [3, 2, 5] },
      ],
    },
    {
      type: 'poser',
      titre: 'Je mesure',
      icone: '📏',
      consigne: 'Chaque petit cube mesure 1 cm³. Place le bon volume sous chaque construction.',
      aide: 'Compte les cubes d’une couche, puis multiplie par le nombre de couches.',
      cibles: [
        { nom: 'Construction A', dessin: pave(3, 2, 2), rep: '12 cm³' },
        { nom: 'Construction B', dessin: pave(4, 2, 2), rep: '16 cm³' },
        { nom: 'Construction C', dessin: pave(2, 2, 2), rep: '8 cm³' },
        { nom: 'Construction D', dessin: pave(5, 2, 3), rep: '30 cm³' },
      ],
      intrus: ['10 cm³', '24 cm³'],
    },
    {
      type: 'charger',
      titre: 'Charge le camion',
      icone: '🚚',
      aide: 'Calcule d’abord le volume de chaque carton (longueur × largeur × hauteur), puis additionne.',
      manches: [
        { consigne: 'Le camion contient <b>60 dm³</b>. Remplis-le <b>exactement</b>, sans le surcharger.', capacite: 60, cartons: [{ nom: 'Petit carton', dim: [2, 2, 2] }, { nom: 'Carton moyen', dim: [3, 2, 2] }, { nom: 'Grand carton', dim: [4, 3, 2] }], sol: [0, 1, 2] },
        { consigne: 'Nouveau trajet : remplis <b>56 dm³</b> avec <b>exactement 4 cartons</b>.', capacite: 56, nombre: 4, cartons: [{ nom: 'Petit carton', dim: [2, 2, 2] }, { nom: 'Carton moyen', dim: [3, 2, 2] }, { nom: 'Grand carton', dim: [4, 3, 2] }], sol: [1, 2, 1] },
      ],
    },
    {
      type: 'trier',
      titre: 'Les patrons',
      icone: '✂️',
      consigne: 'Imagine que tu plies chaque dessin. Est-il possible de fermer un cube ?',
      aide: 'Il faut 6 carrés, et deux carrés ne doivent pas se retrouver sur la même face. Quatre carrés en bloc 2 × 2 ne se plient pas.',
      zones: [
        { id: 'oui', nom: 'On obtient un cube' },
        { id: 'non', nom: 'Impossible' },
      ],
      items: [
        { nom: 'Patron en croix', cache: true, dessin: o.patron([[1, 0], [0, 1], [1, 1], [2, 1], [1, 2], [1, 3]], 'patron en croix'), zone: 'oui' },
        { nom: 'Patron en T', cache: true, dessin: o.patron([[0, 0], [1, 0], [2, 0], [1, 1], [1, 2], [1, 3]], 'patron en T'), zone: 'oui' },
        { nom: 'Patron en escalier', cache: true, dessin: o.patron([[0, 0], [1, 0], [1, 1], [2, 1], [2, 2], [3, 2]], 'patron en escalier'), zone: 'oui' },
        { nom: 'Six carrés en ligne', cache: true, dessin: o.patron([[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0]], 'six carrés en ligne'), zone: 'non' },
        { nom: 'Rectangle de 2 sur 3', cache: true, dessin: o.patron([[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]], 'rectangle de deux sur trois'), zone: 'non' },
        { nom: 'Cinq carrés seulement', cache: true, dessin: o.patron([[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]], 'cinq carrés en croix'), zone: 'non' },
      ],
    },
  ],
};
