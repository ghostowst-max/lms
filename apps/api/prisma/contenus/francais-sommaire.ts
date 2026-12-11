/** Sommaire de français du primaire (CE1 à 6e) : titres seulement, tirés du fichier « Sommaire Français primaire ». */
export interface SommaireNiveau {
  niveau: string;
  themes: { titre: string; rubriques: { titre: string; unites: string[] }[] }[];
}

export const SOMMAIRE_FRANCAIS: SommaireNiveau[] = [
  {
    niveau: 'CE1',
    themes: [
      {
        titre: 'La vie scolaire',
        rubriques: [
          {
            titre: 'Grammaire',
            unites: ['La phrase : identification / ponctuation', 'Qu’est-ce qu’un mot ?'],
          },
          {
            titre: 'Conjugaison',
            unites: ['Le présent de l’indicatif des verbes être et avoir', 'L’axe du temps'],
          },
          {
            titre: 'Orthographe',
            unites: [
              'Les sons [é, er, ez, et], [è, ê, ai], [oeu, eu] et [e]',
              'Les mots invariables de temps',
            ],
          },
          {
            titre: 'Lexique',
            unites: ['Le champ lexical de l’école', 'Les synonymes'],
          },
          {
            titre: 'Production de l’écrit',
            unites: ['Écrire une phrase simple', 'Écrire une phrase longue'],
          },
        ],
      },
      {
        titre: 'La grande famille',
        rubriques: [
          {
            titre: 'Grammaire',
            unites: ['Le verbe', 'Le sujet'],
          },
          {
            titre: 'Conjugaison',
            unites: ['L’infinitif', 'Les groupes verbaux'],
          },
          {
            titre: 'Orthographe',
            unites: [
              '[in, ain, ein, im, aim], [un, um]',
              '[an, en, am, em] et [on, om]',
              'm devant m, b, p',
            ],
          },
          {
            titre: 'Lexique',
            unites: ['Le champ lexical de la famille', 'Les antonymes'],
          },
          {
            titre: 'Production de l’écrit',
            unites: [
              'Écrire une phrase descriptive à partir d’une image',
              'Écrire un paragraphe descriptif à partir d’une image',
            ],
          },
        ],
      },
      {
        titre: 'La nourriture et la santé',
        rubriques: [
          {
            titre: 'Grammaire',
            unites: ['Le GN : le nom', 'Le GN : le déterminant'],
          },
          {
            titre: 'Conjugaison',
            unites: [
              'Le présent de l’indicatif des verbes en -er',
              'Le présent des verbes en -cer et -ger',
            ],
          },
          {
            titre: 'Orthographe',
            unites: ['Le son [o], [au], [eau]', 'L’accord sujet / verbe'],
          },
          {
            titre: 'Lexique',
            unites: ['Le champ lexical de la santé', 'Les sigles'],
          },
          {
            titre: 'Production de l’écrit',
            unites: ['Rédiger une fin de récit', 'Rédiger un début de récit'],
          },
        ],
      },
      {
        titre: 'La ville / Le village',
        rubriques: [
          {
            titre: 'Grammaire',
            unites: ['Le GN : nom propre / nom commun', 'Les pronoms personnels'],
          },
          {
            titre: 'Conjugaison',
            unites: [
              'Le présent de l’indicatif des verbes faire et dire',
              'Le présent des verbes pouvoir et vouloir',
            ],
          },
          {
            titre: 'Orthographe',
            unites: ['Les sons [k] et [gn]', 'Le genre et le nombre des noms'],
          },
          {
            titre: 'Lexique',
            unites: ['Le champ lexical de la ville / du village', 'Les familles de mots'],
          },
          {
            titre: 'Production de l’écrit',
            unites: ['Rédiger une carte postale', 'Rédiger une lettre narrative'],
          },
        ],
      },
      {
        titre: 'Le monde et les animaux',
        rubriques: [
          {
            titre: 'Grammaire',
            unites: ['La phrase déclarative', 'La phrase affirmative et négative'],
          },
          {
            titre: 'Conjugaison',
            unites: [
              'Le présent de l’indicatif des verbes en -ir',
              'Le futur simple des verbes en -er et -ir',
            ],
          },
          {
            titre: 'Orthographe',
            unites: ['Les sons [f] et [ch]', 'Les mots invariables de lieu'],
          },
          {
            titre: 'Lexique',
            unites: ['Le champ lexical des animaux', 'Le mot étiquette'],
          },
          {
            titre: 'Production de l’écrit',
            unites: ['Compléter une recette', 'Rédiger une charte'],
          },
        ],
      },
      {
        titre: 'Les fêtes',
        rubriques: [
          {
            titre: 'Grammaire',
            unites: ['L’adjectif qualificatif', 'Les types de phrases'],
          },
          {
            titre: 'Conjugaison',
            unites: [
              'Le passé composé des verbes en -er',
              'Rappel : présent, futur simple, passé composé',
            ],
          },
          {
            titre: 'Orthographe',
            unites: [
              'Les sons [g] et [j]',
              'Les mots en [œ] euil/euille, [ej] eil/eille, [aj] ail/aille',
            ],
          },
          {
            titre: 'Lexique',
            unites: ['Le champ lexical de la musique', 'Les homonymes'],
          },
          {
            titre: 'Production de l’écrit',
            unites: ['Compléter un dialogue', 'Rédiger un dialogue'],
          },
        ],
      },
    ],
  },
  {
    niveau: 'CE2',
    themes: [
      {
        titre: 'Le monde des amis',
        rubriques: [
          {
            titre: 'Grammaire',
            unites: ['Les types et les formes de phrases', 'Accord S / V (3ᵉ personne)'],
          },
          {
            titre: 'Conjugaison',
            unites: ['L’axe du temps : passé / présent / futur', 'Infinitifs et groupes'],
          },
          {
            titre: 'Orthographe',
            unites: ['Les voyelles nasales', 'Le féminin des noms'],
          },
          {
            titre: 'Lexique',
            unites: ['Le dictionnaire (1) : découvrir le dictionnaire', 'Le champ lexical'],
          },
          {
            titre: 'Production de l’écrit',
            unites: ['Rédiger la fin d’une histoire', 'Rédiger le début d’une histoire'],
          },
        ],
      },
      {
        titre: 'La vie associative',
        rubriques: [
          {
            titre: 'Grammaire',
            unites: [
              'La phrase : GS / GV (phrase minimale)',
              'La phrase enrichie par une expression de temps ou de lieu',
            ],
          },
          {
            titre: 'Conjugaison',
            unites: [
              'Le présent de l’indicatif des verbes du 1er groupe et des verbes aller, faire, venir',
              'Le passé composé des verbes du 1er groupe',
            ],
          },
          {
            titre: 'Orthographe',
            unites: ['Les sons [s] et [z]', 'é ou er ?'],
          },
          {
            titre: 'Lexique',
            unites: [
              'Le dictionnaire (2) : l’ordre alphabétique',
              'Les synonymes et les antonymes',
            ],
          },
          {
            titre: 'Production de l’écrit',
            unites: ['Rédiger la suite des événements', 'Rédiger un récit'],
          },
        ],
      },
      {
        titre: 'La protection contre les dangers',
        rubriques: [
          {
            titre: 'Grammaire',
            unites: ['L’expression de la cause', 'Les COD, COI et les pronoms COD / COI'],
          },
          {
            titre: 'Conjugaison',
            unites: [
              'Le présent de l’indicatif des verbes du 2ᵉ groupe',
              'Le passé composé des verbes irréguliers',
            ],
          },
          {
            titre: 'Orthographe',
            unites: ['Les sons [g] et [j]', 'Les homonymes'],
          },
          {
            titre: 'Lexique',
            unites: ['Le dictionnaire (3) : chercher un mot', 'La comparaison'],
          },
          {
            titre: 'Production de l’écrit',
            unites: [
              'Rédiger un texte explicatif à partir d’une image',
              'Rédiger un texte explicatif',
            ],
          },
        ],
      },
      {
        titre: 'Métiers et professions',
        rubriques: [
          {
            titre: 'Grammaire',
            unites: ['Le groupe nominal enrichi', 'Les déterminants possessifs'],
          },
          {
            titre: 'Conjugaison',
            unites: [
              'L’imparfait de l’indicatif des verbes du 1er groupe et des verbes avoir et être',
              'L’imparfait des verbes du 2ᵉ groupe',
            ],
          },
          {
            titre: 'Orthographe',
            unites: ['Les adverbes', 'Le pluriel des noms (1)'],
          },
          {
            titre: 'Lexique',
            unites: ['Les familles de mots', 'Les suffixes'],
          },
          {
            titre: 'Production de l’écrit',
            unites: ['Décrire à partir d’une image', 'Décrire un lieu'],
          },
        ],
      },
      {
        titre: 'L’eau et la vie',
        rubriques: [
          {
            titre: 'Grammaire',
            unites: ['Nom propre et nom commun', 'Les déterminants démonstratifs'],
          },
          {
            titre: 'Conjugaison',
            unites: [
              'Le futur simple des verbes du 1er et du 2ᵉ groupe',
              'Le futur simple des verbes du 3ᵉ groupe',
            ],
          },
          {
            titre: 'Orthographe',
            unites: ['Les sons [oi / oy / oe] et [oin / ouin]', 'Les homonymes : ce/se – ces/ses'],
          },
          {
            titre: 'Lexique',
            unites: ['Les préfixes', 'Les expressions imagées'],
          },
          {
            titre: 'Production de l’écrit',
            unites: [
              'Rédiger un texte informatif à partir d’images',
              'Rédiger un texte informatif',
            ],
          },
        ],
      },
      {
        titre: 'Les voyages et les excursions',
        rubriques: [
          {
            titre: 'Grammaire',
            unites: ['L’accord nom / adjectif', 'La phrase verbale et la phrase non verbale'],
          },
          {
            titre: 'Conjugaison',
            unites: ['L’impératif présent', 'Le passé composé des verbes des 2ᵉ et 3ᵉ groupes'],
          },
          {
            titre: 'Orthographe',
            unites: ['Les sons [f], [v], [p] / [b]', 'Le pluriel des noms (2)'],
          },
          {
            titre: 'Lexique',
            unites: ['Les paronymes', 'Les homonymes / homographes'],
          },
          {
            titre: 'Production de l’écrit',
            unites: ['Donner des conseils et des consignes', 'Rédiger un texte injonctif'],
          },
        ],
      },
    ],
  },
  {
    niveau: 'CM1',
    themes: [
      {
        titre: 'La civilisation marocaine',
        rubriques: [
          {
            titre: 'Grammaire',
            unites: ['Phrase', 'GNS et GV', 'classes de mots'],
          },
          {
            titre: 'Conjugaison',
            unites: ['Présent, passé, futur', 'infinitif', 'groupes verbaux'],
          },
          {
            titre: 'Orthographe',
            unites: ['Graphies [k] et [s]', 'homonymes ou/où'],
          },
          {
            titre: 'Lexique',
            unites: ['Utilisation du dictionnaire'],
          },
          {
            titre: 'Production de l’écrit',
            unites: ['Reconstituer un texte informatif', 'présenter son pays'],
          },
        ],
      },
      {
        titre: 'Vie culturelle et artistique au Maroc',
        rubriques: [
          {
            titre: 'Grammaire',
            unites: ['Noms et déterminants', 'genre et nombre'],
          },
          {
            titre: 'Conjugaison',
            unites: ['Avoir / être / faire / dire / aller / prendre (présent)', 'passé composé'],
          },
          {
            titre: 'Orthographe',
            unites: ['Marques du pluriel', 'homonymes a/à, est/et'],
          },
          {
            titre: 'Lexique',
            unites: ['Familles de mots', 'champ lexical de l’art'],
          },
          {
            titre: 'Production de l’écrit',
            unites: ['Texte narratif court', 'description artistique'],
          },
        ],
      },
      {
        titre: 'Les loisirs',
        rubriques: [
          {
            titre: 'Grammaire',
            unites: ['Phrase déclarative, interrogative, impérative'],
          },
          {
            titre: 'Conjugaison',
            unites: ['Verbes pronominaux', 'impératif (1er et 2e groupes)'],
          },
          {
            titre: 'Orthographe',
            unites: ['Accord verbe/sujet', 'lettre finale muette', 'féminin des noms'],
          },
          {
            titre: 'Lexique',
            unites: ['Synonymes', 'antonymes'],
          },
          {
            titre: 'Production de l’écrit',
            unites: ['Texte informatif ou injonctif'],
          },
        ],
      },
      {
        titre: 'Agriculture, industrie et commerce',
        rubriques: [
          {
            titre: 'Grammaire',
            unites: ['Phrase exclamative', 'adjectifs qualificatifs'],
          },
          {
            titre: 'Conjugaison',
            unites: ['Présent des verbes pronominaux', 'imparfait (1er groupe)'],
          },
          {
            titre: 'Orthographe',
            unites: ['Accord de l’adjectif'],
          },
          {
            titre: 'Lexique',
            unites: ['Suffixes', 'mots génériques et spécifiques'],
          },
          {
            titre: 'Production de l’écrit',
            unites: ['Texte informatif sur l’agriculture'],
          },
        ],
      },
      {
        titre: 'La forêt',
        rubriques: [
          {
            titre: 'Grammaire',
            unites: ['COD / COI', 'phrase affirmative et négative'],
          },
          {
            titre: 'Conjugaison',
            unites: ['Imparfait (2e groupe)', 'impératif (3e groupe)'],
          },
          {
            titre: 'Orthographe',
            unites: ['Graphies [g]/[j]', 'féminin en -eur'],
          },
          {
            titre: 'Lexique',
            unites: ['Champ lexical de la forêt'],
          },
          {
            titre: 'Production de l’écrit',
            unites: ['Texte explicatif ou injonctif'],
          },
        ],
      },
      {
        titre: 'Le tourisme',
        rubriques: [
          {
            titre: 'Grammaire',
            unites: ['Adjectifs possessifs et démonstratifs'],
          },
          {
            titre: 'Conjugaison',
            unites: ['Passé composé (2e groupe)', 'être et avoir'],
          },
          {
            titre: 'Orthographe',
            unites: ['Homonymes son/sont, on/ont, c’est/ces/ses'],
          },
          {
            titre: 'Lexique',
            unites: ['Sens propre / figuré', 'champ lexical du voyage'],
          },
          {
            titre: 'Production de l’écrit',
            unites: ['Texte narratif court'],
          },
        ],
      },
    ],
  },
  {
    niveau: 'CM2',
    themes: [
      {
        titre: 'Les Marocains du monde',
        rubriques: [
          {
            titre: 'Grammaire',
            unites: ['Le GNS et le GV', 'indicateurs du temps', 'classes de mots'],
          },
          {
            titre: 'Conjugaison',
            unites: [
              'Verbes du 1er et 2e groupes au présent',
              'présent des verbes usuels du 3e groupe',
              'verbes d’état et d’action',
            ],
          },
          {
            titre: 'Orthographe',
            unites: ['Féminin des noms en -ée', 'accents', 'mots invariables'],
          },
          {
            titre: 'Lexique',
            unites: ['Utilisation du dictionnaire', 'ordre alphabétique'],
          },
          {
            titre: 'Production de l’écrit',
            unites: ['Reconstituer un texte narratif', 'produire un message électronique'],
          },
        ],
      },
      {
        titre: 'Les devoirs et les droits de l’enfant',
        rubriques: [
          {
            titre: 'Grammaire',
            unites: [
              'Phrase déclarative, interrogative, impérative, exclamative',
              'adjectif qualificatif',
            ],
          },
          {
            titre: 'Conjugaison',
            unites: ['Passé composé (1er et 2e groupes)', 'impératif présent'],
          },
          {
            titre: 'Orthographe',
            unites: [
              'Accord du participe passé avec être',
              'accord verbe/sujet',
              'accord de l’adjectif',
            ],
          },
          {
            titre: 'Lexique',
            unites: ['Article du dictionnaire', 'lexique des droits et devoirs'],
          },
          {
            titre: 'Production de l’écrit',
            unites: ['Compléter un texte lacunaire', 'produire un texte informatif'],
          },
        ],
      },
      {
        titre: 'Les technologies de l’information et de la communication',
        rubriques: [
          {
            titre: 'Grammaire',
            unites: ['Phrase affirmative et négative', 'COD et COI'],
          },
          {
            titre: 'Conjugaison',
            unites: ['Présent des verbes pronominaux', 'futur simple (1er et 2e groupes)'],
          },
          {
            titre: 'Orthographe',
            unites: ['Graphies du son [k]', 'féminin en -eur', 'homonymes son/sont, on/ont'],
          },
          {
            titre: 'Lexique',
            unites: ['Familles de mots', 'niveaux de langue', 'lexique des TICE'],
          },
          {
            titre: 'Production de l’écrit',
            unites: ['Reconstituer un texte explicatif', 'produire un texte injonctif'],
          },
        ],
      },
      {
        titre: 'Les inventions et les créations',
        rubriques: [
          {
            titre: 'Grammaire',
            unites: ['Articles définis / indéfinis', 'adjectifs épithètes et attributs'],
          },
          {
            titre: 'Conjugaison',
            unites: ['Futur simple (3e groupe)', 'imparfait (1er et 2e groupes)'],
          },
          {
            titre: 'Orthographe',
            unites: ['Homonymes près/prêt', 'accord de l’adjectif'],
          },
          {
            titre: 'Lexique',
            unites: ['Synonymes', 'antonymes'],
          },
          {
            titre: 'Production de l’écrit',
            unites: ['Produire un texte informatif ou descriptif'],
          },
        ],
      },
      {
        titre: 'Le monde des océans et de l’espace',
        rubriques: [
          {
            titre: 'Grammaire',
            unites: ['Adjectifs possessifs et démonstratifs', 'conjonctions de coordination'],
          },
          {
            titre: 'Conjugaison',
            unites: ['Passé récent', 'futur proche', 'impératif (3e groupe)'],
          },
          {
            titre: 'Orthographe',
            unites: ['Lettres muettes', 'leur/leurs', 'ces/ses'],
          },
          {
            titre: 'Lexique',
            unites: ['Préfixes', 'suffixes'],
          },
          {
            titre: 'Production de l’écrit',
            unites: ['Produire un texte explicatif ou injonctif'],
          },
        ],
      },
      {
        titre: 'Les jeux et les sports',
        rubriques: [
          {
            titre: 'Grammaire',
            unites: ['Pronoms démonstratifs et possessifs'],
          },
          {
            titre: 'Conjugaison',
            unites: ['Passé composé', 'imparfait (3e groupe)'],
          },
          {
            titre: 'Orthographe',
            unites: ['Pluriel des noms en -al et -ou'],
          },
          {
            titre: 'Lexique',
            unites: ['Homonymes', 'lexique thématique'],
          },
          {
            titre: 'Production de l’écrit',
            unites: ['Produire un texte informatif', 'compléter une BD'],
          },
        ],
      },
    ],
  },
  {
    niveau: '6eme',
    themes: [
      {
        titre: 'Des civilisations universelles',
        rubriques: [
          {
            titre: 'Grammaire',
            unites: [
              'La phrase nominale et la phrase verbale',
              'L’adjectif qualificatif : épithète et attribut',
            ],
          },
          {
            titre: 'Conjugaison',
            unites: ['Le présent des verbes usuels', 'L’imparfait des verbes usuels'],
          },
          {
            titre: 'Orthographe',
            unites: ['Les accents', 'L’accord de l’adjectif qualificatif'],
          },
          {
            titre: 'Lexique',
            unites: ['L’utilisation du dictionnaire', 'Les gentilés (pays / villes + suffixes)'],
          },
          {
            titre: 'Production de l’écrit',
            unites: ['Mettre en ordre un texte narratif'],
          },
          {
            titre: 'Projet',
            unites: ['Réaliser un dossier sur les civilisations universelles'],
          },
        ],
      },
      {
        titre: 'La citoyenneté et le comportement civique',
        rubriques: [
          {
            titre: 'Grammaire',
            unites: ['La pronominalisation des compléments du verbe', 'La phrase interrogative'],
          },
          {
            titre: 'Conjugaison',
            unites: ['Le passé composé des verbes usuels', 'Le futur simple des verbes usuels'],
          },
          {
            titre: 'Orthographe',
            unites: [
              'L’accord du verbe avec le sujet',
              'L’accord du participe passé avec « être » et « avoir »',
            ],
          },
          {
            titre: 'Lexique',
            unites: [
              'Les synonymes',
              'Lexique thématique de la citoyenneté et du comportement civique',
            ],
          },
          {
            titre: 'Production de l’écrit',
            unites: ['Compléter les bulles d’une bande dessinée'],
          },
          {
            titre: 'Projet',
            unites: ['Réaliser une charte sur la citoyenneté et le comportement civique'],
          },
        ],
      },
      {
        titre: 'Sciences et technologies',
        rubriques: [
          {
            titre: 'Grammaire',
            unites: ['La négation', 'La cause'],
          },
          {
            titre: 'Conjugaison',
            unites: [
              'L’impératif des verbes du 1er groupe',
              'Le conditionnel des verbes usuels du 1er et du 2e groupes',
            ],
          },
          {
            titre: 'Orthographe',
            unites: [
              'Les mots terminés par (euil, euille, eil/eille, ail, aille)',
              'Tout, toute, tous, toutes',
            ],
          },
          {
            titre: 'Lexique',
            unites: ['Les antonymes', 'Lexique thématique des sciences et technologies'],
          },
          {
            titre: 'Production de l’écrit',
            unites: ['Mettre en ordre un texte informatif'],
          },
          {
            titre: 'Projet',
            unites: ['Réaliser un journal sur les sciences et technologies'],
          },
        ],
      },
      {
        titre: 'L’énergie dans notre vie',
        rubriques: [
          {
            titre: 'Grammaire',
            unites: ['Le CCL et le CCT', 'L’expansion et la réduction de la phrase'],
          },
          {
            titre: 'Conjugaison',
            unites: [
              'Le conditionnel présent des verbes du 3e groupe et des verbes pronominaux',
              'L’impératif des verbes usuels du 2e groupe',
            ],
          },
          {
            titre: 'Orthographe',
            unites: ['Le pluriel des noms en « at » et « ail »', 'Quel(s), Quelle(s), Qu’elle(s)'],
          },
          {
            titre: 'Lexique',
            unites: ['Les préfixes et les suffixes', 'Lexique thématique de l’énergie'],
          },
          {
            titre: 'Production de l’écrit',
            unites: ['Compléter un texte explicatif'],
          },
          {
            titre: 'Projet',
            unites: ['Réaliser une affiche sur la protection de l’énergie'],
          },
        ],
      },
      {
        titre: 'Les défis de la vie contemporaine',
        rubriques: [
          {
            titre: 'Grammaire',
            unites: ['Le CCM', 'La voix active et la voix passive (verbe au présent)'],
          },
          {
            titre: 'Conjugaison',
            unites: [
              'Le présent des verbes pronominaux usuels',
              'Le passé composé des verbes pronominaux usuels',
            ],
          },
          {
            titre: 'Orthographe',
            unites: ['Le pluriel des noms en « ou » et en « eu »', 'Peu, peux, peut'],
          },
          {
            titre: 'Lexique',
            unites: ['Le mot étiquette', 'Lexique thématique des défis de la vie contemporaine'],
          },
          {
            titre: 'Production de l’écrit',
            unites: ['Produire un récit (souvenir, événement…)'],
          },
          {
            titre: 'Projet',
            unites: ['Réaliser un reportage sur les défis de la vie contemporaine'],
          },
        ],
      },
      {
        titre: 'Art et créativité',
        rubriques: [
          {
            titre: 'Grammaire',
            unites: ['La comparaison', 'Le discours direct et le discours indirect'],
          },
          {
            titre: 'Conjugaison',
            unites: [
              'L’impératif des verbes du 3e groupe et des verbes pronominaux',
              'L’imparfait des verbes pronominaux usuels',
            ],
          },
          {
            titre: 'Orthographe',
            unites: ['Le pluriel des mots composés', 'Les mots invariables'],
          },
          {
            titre: 'Lexique',
            unites: ['Lexique thématique de l’art et de la créativité', 'Les noms composés'],
          },
          {
            titre: 'Production de l’écrit',
            unites: ['Produire un texte descriptif'],
          },
          {
            titre: 'Projet',
            unites: ['Réaliser un dossier sur l’art et la créativité'],
          },
        ],
      },
    ],
  },
];
