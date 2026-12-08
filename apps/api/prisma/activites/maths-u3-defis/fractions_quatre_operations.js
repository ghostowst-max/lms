var o = outils;
/* Barre partagée en parts égales dont n sont coloriées. */
var barre = function (n, parts) {
  var c = '', u = 120 / parts, i;
  for (i = 0; i < parts; i++) c += o.rect(2 + i * u, 2, u, 30, i < n ? '#ff6b57' : '#ffe9b0');
  return o.svg(124, 34, c, n + ' parts coloriées sur ' + parts);
};
return {
  code: '6-fractions',
  titre: 'Défis : les fractions',
  embleme: "🍕",
  couleurs: ['#a93226', '#d9503a'],
  histoire: "Tu travailles à la pizzeria : sers les clients et réussis les recettes !",
  diplome: "Maître pizzaïolo",
  missions: [
    {
      type: 'colorier',
      titre: 'La pizzeria',
      icone: '🍕',
      aide: 'Mets d’abord les deux fractions au même dénominateur : le nombre de parts de la pizza.',
      manches: [
        { consigne: 'Léa mange <b>1/8</b> de la pizza et Sami <b>3/8</b>. Colorie ce qu’ils ont mangé à eux deux.', parts: 8, rep: 4 },
        { consigne: 'Colorie <b>1/2 + 1/4</b> de la pizza.', parts: 8, rep: 6 },
        { consigne: 'Il restait <b>5/6</b> de la pizza, on mange <b>1/3</b>. Colorie ce qui reste.', parts: 6, rep: 3 },
      ],
    },
    {
      type: 'colorier',
      titre: 'La tablette de chocolat',
      icone: '🍫',
      aide: 'Prendre une fraction « de » quelque chose, c’est multiplier. Pour diviser, multiplie par l’inverse.',
      manches: [
        { consigne: 'Colorie <b>2/3 × 3/4</b> de la tablette.', cols: 4, rows: 3, rep: 6 },
        { consigne: 'Colorie <b>1/2 × 1/3</b> de la tablette.', cols: 3, rows: 2, rep: 1 },
        { consigne: 'La moitié de la tablette est partagée entre 3 amis : colorie la part d’un ami, <b>1/2 ÷ 3</b>.', cols: 4, rows: 3, rep: 2 },
      ],
    },
    {
      type: 'recette',
      titre: 'Les crêpes',
      icone: '🥞',
      aide: 'Pour 8 personnes on double. Pour 2 on prend la moitié. Pour 6, on prend les 3/2 de la recette.',
      manches: [
        {
          consigne: 'Recette pour <b>4 personnes</b> : 250 g de farine, 4 œufs, 1/2 L de lait. Prépare-la pour <b>8 personnes</b>.',
          ingredients: [
            { nom: 'Farine', icone: '🌾', unite: 'g', pas: 25, rep: 500 },
            { nom: 'Œufs', icone: '🥚', rep: 8 },
            { nom: 'Lait', icone: '🥛', sur: 4, unite: 'L', rep: 4 },
          ],
        },
        {
          consigne: 'Même recette (4 personnes : 250 g, 4 œufs, 1/2 L), mais pour <b>2 personnes</b>.',
          ingredients: [
            { nom: 'Farine', icone: '🌾', unite: 'g', pas: 25, rep: 125 },
            { nom: 'Œufs', icone: '🥚', rep: 2 },
            { nom: 'Lait', icone: '🥛', sur: 4, unite: 'L', rep: 1 },
          ],
        },
        {
          consigne: 'Et maintenant pour <b>6 personnes</b> (recette pour 4 : 250 g, 4 œufs, 1/2 L).',
          ingredients: [
            { nom: 'Farine', icone: '🌾', unite: 'g', pas: 25, rep: 375 },
            { nom: 'Œufs', icone: '🥚', rep: 6 },
            { nom: 'Lait', icone: '🥛', sur: 4, unite: 'L', rep: 3 },
          ],
        },
      ],
    },
    {
      type: 'poser',
      titre: 'Le bon résultat',
      icone: '🎯',
      consigne: 'Glisse le résultat (simplifié) sur chaque opération.',
      aide: '+ et − : même dénominateur. × : numérateurs entre eux, dénominateurs entre eux. ÷ : multiplier par l’inverse.',
      cibles: [
        { nom: '2/5 + 1/5', rep: '3/5' },
        { nom: '3/4 − 1/2', rep: '1/4' },
        { nom: '2/3 × 3/5', rep: '2/5' },
        { nom: '1/2 ÷ 1/4', rep: '2' },
        { nom: '1/3 + 1/6', rep: '1/2' },
      ],
      intrus: ['3/10', '1/8'],
    },
    {
      type: 'trier',
      titre: 'La balance de 1',
      icone: '⚖️',
      consigne: 'Le résultat est-il plus petit que 1, égal à 1, ou plus grand que 1 ?',
      aide: 'Calcule, puis compare le numérateur au dénominateur.',
      zones: [
        { id: 'moins', nom: 'Plus petit que 1' },
        { id: 'un', nom: 'Égal à 1' },
        { id: 'plus', nom: 'Plus grand que 1' },
      ],
      items: [
        { nom: '1/4 + 2/4', dessin: barre(3, 4), zone: 'moins' },
        { nom: '2/3 × 1/2', zone: 'moins' },
        { nom: '3/5 + 2/5', zone: 'un' },
        { nom: '4/7 × 7/4', zone: 'un' },
        { nom: '5/6 + 1/3', zone: 'plus' },
        { nom: '3/4 ÷ 1/2', zone: 'plus' },
      ],
    },
  ],
};
