var o = outils;
var panier = o.picto([['pomme', 6], ['banane', 4], ['orange', 8], ['fraise', 10]]);
/* Diagramme en bâtons des livres lus. */
var diagramme = (function () {
  var noms = ['Lina', 'Omar', 'Sara', 'Adam'], v = [5, 2, 8, 4], c = '', i;
  for (i = 0; i <= 8; i += 2) c += '<path d="M28 ' + (150 - i * 16) + 'h232" stroke="#d8d0f5"/>' + o.texte(14, 154 - i * 16, i);
  for (i = 0; i < 4; i++) c += o.rect(44 + i * 56, 150 - v[i] * 16, 32, v[i] * 16, '#4a90d9') + o.texte(60 + i * 56, 168, noms[i]);
  return o.svg(264, 174, c, 'Livres lus : Lina 5, Omar 2, Sara 8, Adam 4');
})();
return {
  code: '6-donnees',
  titre: 'Défis : les données',
  embleme: "📊",
  couleurs: ['#256037', '#2f8f55'],
  histoire: "Mène l'enquête au marché et à l'école : compte, range et dessine les résultats !",
  diplome: "Expert des données",
  missions: [
    {
      type: 'enquete',
      titre: 'L’enquête',
      icone: '🔍',
      aide: 'Touche chaque fruit déjà compté pour ne pas le compter deux fois.',
      manches: [
        {
          consigne: 'La caisse du marchand s’est renversée ! Compte chaque sorte de fruit. Tu peux toucher un fruit pour le cocher.',
          objets: [['pomme', 7], ['banane', 5], ['orange', 6], ['fraise', 9]],
          noms: ['Pommes', 'Bananes', 'Oranges', 'Fraises'],
        },
      ],
    },
    {
      type: 'graphe',
      titre: 'Le marché de fruits',
      icone: '📊',
      aide: 'Compte les fruits ligne par ligne, puis monte chaque bâton jusqu’au bon nombre.',
      manches: [
        {
          consigne: 'Compte les fruits, puis construis le diagramme en bâtons (tire les bâtons vers le haut).',
          image: panier,
          noms: ['Pommes', 'Bananes', 'Oranges', 'Fraises'],
          valeurs: [6, 4, 8, 10],
          max: 12,
          pas: 2,
        },
      ],
    },
    {
      type: 'poser',
      titre: 'Je complète le tableau',
      icone: '📋',
      image: diagramme,
      consigne: 'Observe le diagramme des livres lus, puis complète le tableau.',
      aide: 'Lis la hauteur de chaque bâton sur l’axe de gauche. Le total est la somme des effectifs.',
      cibles: [
        { nom: 'Lina', rep: '5' },
        { nom: 'Omar', rep: '2' },
        { nom: 'Sara', rep: '8' },
        { nom: 'Adam', rep: '4' },
        { nom: 'Total', rep: '19' },
      ],
      intrus: ['6', '17'],
    },
    {
      type: 'graphe',
      titre: 'La météo',
      icone: '⛅',
      aide: 'Chaque jour a son point : relis la température dans le bulletin et place le point à la bonne hauteur.',
      manches: [
        {
          consigne: 'Bulletin de la semaine : <b>lundi 14 °C, mardi 18 °C, mercredi 22 °C, jeudi 16 °C, vendredi 20 °C</b>. Place les points de la courbe.',
          noms: ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven'],
          valeurs: [14, 18, 22, 16, 20],
          max: 24,
          pas: 2,
          courbe: true,
        },
      ],
    },
    {
      type: 'poser',
      titre: 'Le podium des lecteurs',
      icone: '🏆',
      image: diagramme,
      consigne: 'D’après le diagramme, installe les enfants sur le podium.',
      aide: 'Le bâton le plus haut correspond à la 1re place.',
      cibles: [
        { nom: '🥇 1re place', rep: 'Sara' },
        { nom: '🥈 2e place', rep: 'Lina' },
        { nom: '🥉 3e place', rep: 'Adam' },
        { nom: '4e place', rep: 'Omar' },
      ],
    },
  ],
};
