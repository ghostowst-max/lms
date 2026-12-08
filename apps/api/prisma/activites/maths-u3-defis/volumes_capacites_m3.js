var o = outils;
return {
  code: '6-volumes',
  titre: 'Défis : volumes et capacités',
  embleme: "🍹",
  couleurs: ['#0b6577', '#1593a8'],
  histoire: "Bienvenue dans la cuisine du chef : mesure, verse et prépare l'aquarium du restaurant !",
  diplome: "Chef des mesures",
  missions: [
    {
      type: 'poser',
      titre: 'Combien ça contient ?',
      icone: '🥄',
      consigne: 'Pose sur chaque image la quantité qui lui convient le mieux.',
      aide: 'Compare avec une grande bouteille d’eau : elle contient environ 1,5 L.',
      cibles: [
        { nom: 'Cuillère à café', dessin: o.objets.cuillere(), rep: '5 mL' },
        { nom: 'Verre de jus', dessin: o.objets.verre(), rep: '25 cL' },
        { nom: 'Brique de lait', dessin: o.objets.brique(), rep: '1 L' },
        { nom: 'Baignoire', dessin: o.objets.baignoire(), rep: '200 L' },
        { nom: 'Piscine', dessin: o.objets.piscine(), rep: '50 m³' },
      ],
    },
    {
      type: 'verser',
      titre: 'Je verse',
      icone: '💧',
      aide: '1 L = 1 000 mL et 1 dm³ = 1 L.',
      manches: [
        { consigne: 'La soupe demande <b>1,5 L</b> d’eau. Remplis la casserole.', cible: 1500, max: 2000, graduations: 4, pots: [500, 250, 100] },
        { consigne: 'Pour la pâte, il faut exactement <b>1 dm³</b> d’eau.', cible: 1000, max: 2000, graduations: 4, pots: [500, 200, 100] },
        { consigne: 'Pour le sirop, verse exactement <b>1 750 cm³</b> d’eau.', cible: 1750, max: 2000, graduations: 4, pots: [1000, 500, 250] },
      ],
    },
    {
      type: 'recette',
      titre: 'Le cocktail',
      icone: '🍹',
      aide: '1 L = 1 000 mL, 1 cL = 10 mL, 1 dL = 100 mL et 1 cm³ = 1 mL.',
      manches: [
        {
          consigne: 'Prépare <b>1 L</b> de cocktail : <b>50 cL</b> d’orange, <b>3 dL</b> d’ananas et <b>200 cm³</b> d’eau. Règle chaque dose en mL.',
          ingredients: [
            { nom: 'Jus d’orange', icone: '🍊', unite: 'mL', pas: 100, rep: 500 },
            { nom: 'Jus d’ananas', icone: '🍍', unite: 'mL', pas: 100, rep: 300 },
            { nom: 'Eau', icone: '💧', unite: 'mL', pas: 100, rep: 200 },
          ],
        },
        {
          consigne: 'Des invités arrivent : prépare maintenant <b>2 L</b> du même cocktail.',
          ingredients: [
            { nom: 'Jus d’orange', icone: '🍊', unite: 'mL', pas: 100, rep: 1000 },
            { nom: 'Jus d’ananas', icone: '🍍', unite: 'mL', pas: 100, rep: 600 },
            { nom: 'Eau', icone: '💧', unite: 'mL', pas: 100, rep: 400 },
          ],
        },
      ],
    },
    {
      type: 'construire',
      titre: 'L’aquarium',
      icone: '🐠',
      aide: 'Chaque cube mesure 1 dm de côté et contient 1 L. Volume = longueur × largeur × hauteur.',
      manches: [
        { consigne: 'Le poisson rouge a besoin de <b>24 L</b>. Construis un aquarium de <b>4 dm de long</b> et <b>2 dm de large</b>.', volume: 24, L: 4, l: 2, unite: 'L', sol: [4, 2, 3] },
        { consigne: 'Le grand aquarium doit contenir <b>60 L</b> et mesurer <b>3 dm de haut</b>.', volume: 60, h: 3, unite: 'L', sol: [5, 4, 3] },
      ],
    },
    {
      type: 'poser',
      titre: 'Les jumeaux',
      icone: '👯',
      consigne: 'Chaque quantité a un jumeau écrit dans une autre unité. Retrouve-le.',
      aide: '1 m³ = 1 000 dm³ = 1 000 L. 1 cm³ = 1 mL.',
      cibles: [
        { nom: '3 m³', rep: '3 000 L' },
        { nom: '3 dm³', rep: '3 L' },
        { nom: '300 cm³', rep: '30 cL' },
        { nom: '0,3 m³', rep: '300 L' },
        { nom: '30 cm³', rep: '30 mL' },
      ],
      intrus: ['30 L'],
    },
    {
      type: 'poser',
      titre: 'Du plus petit au plus grand',
      icone: '📶',
      consigne: 'Range les quantités, de la plus petite (case 1) à la plus grande (case 5).',
      aide: 'Écris d’abord toutes les quantités en litres.',
      cibles: [
        { nom: '1 — la plus petite', rep: '800 mL' },
        { nom: '2', rep: '1 dm³' },
        { nom: '3', rep: '15 L' },
        { nom: '4', rep: '0,2 m³' },
        { nom: '5 — la plus grande', rep: '1 m³' },
      ],
    },
  ],
};
