/**
 * Cours complet « Français 6e — Unité 3 : Inventions et découvertes » (programme « La magie des
 * mots », 6e, unité 3). Chaque leçon est un document de leçon (liste blanche `validerContenu`) ;
 * les livres interactifs, l'activité et le jeu sont des `Jeu` HTML ajoutés par le seed.
 *
 * Écriture : `**gras**` et `//italique//` dans les textes.
 */

import { JEUX_U3 } from './francais-6e-u3-activites';

export interface Noeud {
  type: string;
  attrs?: Record<string, unknown>;
  content?: Noeud[];
  text?: string;
  marks?: { type: string }[];
}

/** Texte -> nœuds : `//italique//` d'abord (peut contenir du `**gras**`), puis le gras. */
const gras = (s: string, marques: { type: string }[]): Noeud[] =>
  s
    .split(/(\*\*[^*]+\*\*)/)
    .filter(Boolean)
    .map((x) =>
      x.startsWith('**') && x.endsWith('**') && x.length > 4
        ? { type: 'text', text: x.slice(2, -2), marks: [...marques, { type: 'bold' }] }
        : { type: 'text', text: x, ...(marques.length ? { marks: marques } : {}) },
    );
const inl = (s: string): Noeud[] =>
  s
    .split(/(\/\/[^/]+\/\/)/)
    .filter(Boolean)
    .flatMap((x) =>
      x.startsWith('//') && x.endsWith('//') && x.length > 4
        ? gras(x.slice(2, -2), [{ type: 'italic' }])
        : gras(x, []),
    );
const p = (s: string): Noeud => ({ type: 'paragraph', content: inl(s) });
const h2 = (s: string): Noeud => ({ type: 'heading', attrs: { level: 2 }, content: inl(s) });
const h3 = (s: string): Noeud => ({ type: 'heading', attrs: { level: 3 }, content: inl(s) });
const li = (s: string): Noeud => ({ type: 'listItem', content: [p(s)] });
const ul = (...items: string[]): Noeud => ({ type: 'bulletList', content: items.map(li) });
const ol = (...items: string[]): Noeud => ({ type: 'orderedList', content: items.map(li) });
/** Encadré « À retenir » (citation, affichée en post-it dans l'espace élève). */
const retenir = (...lignes: string[]): Noeud => ({ type: 'blockquote', content: lignes.map(p) });
const hr = (): Noeud => ({ type: 'horizontalRule' });
const tableau = (entetes: string[], lignes: string[][]): Noeud => ({
  type: 'table',
  content: [
    { type: 'tableRow', content: entetes.map((e) => ({ type: 'tableHeader', content: [p(e)] })) },
    ...lignes.map((l) => ({
      type: 'tableRow',
      content: l.map((c) => ({ type: 'tableCell', content: [p(c)] })),
    })),
  ],
});

/** Leçon du cours : blocs de texte, éventuellement suivis d'un livre / activité / jeu. */
export interface LeconUnite {
  titre: string;
  blocs: Noeud[];
  /** Page numérotée dans le sommaire du manuel, toutes sections confondues. */
  pageLivre?: number;
  /** Clé de l'activité HTML insérée après les blocs (voir le seed). */
  activite?: string;
}

export const UNITE_INVENTIONS = {
  titre: 'Français 6e — Unité 3 : Inventions et découvertes',
  description:
    'Unité complète : les deux livres interactifs, 12 leçons (grammaire, conjugaison, orthographe, vocabulaire, écriture), l’activité « L’atelier des inventeurs » et le jeu « Le labo des inventions ».',
  module: 'Unité 3 – Inventions et découvertes',
  chapitres: [
    {
      titre: 'Section 1 – Renseigner sur les inventions',
      lecons: [
        {
          titre: 'Ouverture – Le livre de la section 1',
          pageLivre: 1,
          blocs: [
            h2('Bienvenue au Club des inventions !'),
            p(
              'Dans cette unité, tu vas découvrir des **inventions** qui ont changé la vie des hommes : l’ampoule électrique, la voiture électrique, l’ordinateur… et tu apprendras à **renseigner** sur une invention, puis à **expliquer** un phénomène.',
            ),
            h3('Ce que tu vas apprendre'),
            ul(
              '**Grammaire :** la négation, la cause et la conséquence.',
              '**Conjugaison :** l’impératif présent et le conditionnel présent.',
              '**Orthographe :** les mots en -eil, -euil, -ail et l’accord de //tout//.',
              '**Vocabulaire :** les antonymes et le lexique de l’invention.',
              '**Écriture :** le texte informatif et le texte explicatif.',
            ),
            retenir(
              '**Ton projet de l’unité :** réaliser un petit journal sur les inventions, avec tes camarades.',
            ),
            p(
              'Feuillette le livre, écoute les audios et réponds directement sur les pages : tes réponses sont enregistrées.',
            ),
          ],
        },
        {
          titre: 'Grammaire – La négation',
          pageLivre: 9,
          blocs: [
            h2('Dire non : la phrase négative'),
            p(
              'Une phrase **affirmative** dit que quelque chose est vrai. Une phrase **négative** dit que ce n’est pas vrai.',
            ),
            tableau(
              ['Phrase affirmative', 'Phrase négative'],
              [
                ['La lampe fonctionne.', 'La lampe **ne** fonctionne **pas**.'],
                ['Ali utilise toujours sa tablette.', 'Ali **n’**utilise **jamais** sa tablette.'],
                ['Il reste de l’énergie.', 'Il **ne** reste **plus** d’énergie.'],
                ['Quelqu’un a vu le robot.', '**Personne n’**a vu le robot.'],
                ['Sara voit quelque chose.', 'Sara **ne** voit **rien**.'],
              ],
            ),
            h3('Comment construire la négation ?'),
            p(
              'La négation a **deux mots** qui entourent le verbe conjugué : **ne … pas**, **ne … plus**, **ne … jamais**, **ne … rien**, **personne ne …**',
            ),
            ul(
              'Devant une voyelle ou un h muet, //ne// devient **n’** : //Il **n’**invente **pas**.//',
              'Au passé composé, la négation entoure l’**auxiliaire** : //Edison **n’**a **pas** abandonné.//',
              'Avec un verbe à l’infinitif, les deux mots se placent **devant** : //Il préfère **ne pas** échouer.//',
            ),
            retenir(
              '**À retenir :** la négation se met **de part et d’autre** du verbe conjugué. N’oublie jamais le **ne** à l’écrit !',
            ),
            h3('À toi !'),
            ol(
              'Mets à la forme négative : //La voiture roule vite.//',
              'Remplace par //jamais// : //Le chercheur se décourage souvent.//',
              'Écris une phrase négative sur une invention que tu n’aimes pas.',
            ),
          ],
        },
        {
          titre: 'Conjugaison – L’impératif des verbes du 1er groupe',
          pageLivre: 11,
          blocs: [
            h2('Donner un ordre ou un conseil'),
            p(
              'L’**impératif** sert à donner un **ordre**, un **conseil** ou une **consigne**. On l’utilise beaucoup dans les modes d’emploi et les recettes.',
            ),
            retenir(
              '**À retenir :** l’impératif n’a que **trois personnes** et **pas de sujet** : //tu//, //nous//, //vous//.',
            ),
            tableau(
              ['Personne', 'brancher', 'allumer', 'inventer'],
              [
                ['(tu)', 'branch**e**', 'allum**e**', 'invent**e**'],
                ['(nous)', 'branch**ons**', 'allum**ons**', 'invent**ons**'],
                ['(vous)', 'branch**ez**', 'allum**ez**', 'invent**ez**'],
              ],
            ),
            h3('Attention au piège du « s »'),
            p(
              'À la 2e personne du singulier, les verbes du 1er groupe **ne prennent pas de s** : //Range ta trousse !// (et non //ranges//).',
            ),
            ul(
              'Exception : on ajoute un **s** devant //en// et //y// pour faciliter la prononciation : //Penses-y !// //Parles-en !//',
              'À la forme négative : //Ne touche pas les fils électriques !//',
            ),
            h3('Exemple : le mode d’emploi d’une lampe'),
            ol(
              '**Branche** la lampe sur la prise.',
              '**Appuie** sur le bouton.',
              '**Ne regarde pas** l’ampoule directement.',
            ),
          ],
        },
        {
          titre: 'Orthographe – Les mots en -eil, -euil, -ail, -ouil',
          pageLivre: 13,
          blocs: [
            h2('Des sons qui finissent en « ye »'),
            p(
              'Les sons [ɛj], [œj], [aj] et [uj] s’écrivent différemment selon que le mot est **masculin** ou **féminin**.',
            ),
            tableau(
              ['Son', 'Nom masculin', 'Nom féminin'],
              [
                ['[ɛj]', 'le révei**l**, le solei**l**', 'une abei**lle**, une bouteille'],
                ['[œj]', 'un faute**uil**, un écureuil', 'une feui**lle**'],
                ['[aj]', 'le travai**l**, un éventail', 'une batai**lle**, une médaille'],
                ['[uj]', 'le fenoui**l**', 'une grenoui**lle**, une citrouille'],
              ],
            ),
            retenir(
              '**À retenir :** les noms **masculins** se terminent par **-il** (//réveil, travail, fauteuil//) ; les noms **féminins** se terminent par **-ille** (//abeille, bataille, feuille//).',
              '**Attention :** après **c** et **g**, on écrit **-ueil** : //un accueil, un orgueil, un recueil//.',
            ),
            h3('Les mots de l’unité'),
            ul(
              'Edison a inventé un **appareil** qui a changé notre **travail** quotidien.',
              'Le **soleil** fournit de l’énergie aux panneaux solaires.',
              'Le **conseil** des inventeurs se réunit autour d’une **bouteille** d’eau.',
            ),
          ],
        },
        {
          titre: 'Vocabulaire – Les antonymes',
          pageLivre: 15,
          blocs: [
            h2('Des mots de sens contraire'),
            p(
              'Deux mots sont des **antonymes** quand ils ont des **sens contraires** : //allumer// ≠ //éteindre//, //ancien// ≠ //moderne//.',
            ),
            tableau(
              ['Mot', 'Antonyme', 'Comment ?'],
              [
                ['possible', '**im**possible', 'avec un préfixe'],
                ['connu', '**in**connu', 'avec un préfixe'],
                ['brancher', '**dé**brancher', 'avec un préfixe'],
                ['efficace', '**in**efficace', 'avec un préfixe'],
                ['ancien', 'moderne', 'un autre mot'],
                ['rapide', 'lent', 'un autre mot'],
                ['réussir', 'échouer', 'un autre mot'],
              ],
            ),
            retenir(
              '**À retenir :** on forme souvent un antonyme avec un **préfixe** : **in-**, **im-** (devant b, m, p), **il-** (devant l), **ir-** (devant r), **dé-**, **mal-**.',
              'Exemples : //lisible// → **il**lisible, //réel// → **ir**réel, //honnête// → **mal**honnête.',
            ),
            h3('À toi !'),
            ol(
              'Trouve l’antonyme : //utile//, //monter//, //fragile//, //visible//.',
              'Récris la phrase avec des antonymes : //Cette vieille machine est lente et bruyante.//',
            ),
          ],
        },
        {
          titre: 'Écrire – Le texte informatif',
          pageLivre: 19,
          blocs: [
            h2('Renseigner sur une invention'),
            p(
              'Un **texte informatif** donne des **informations vraies et précises** sur un sujet. Il répond aux questions du lecteur : //Quoi ? Qui ? Quand ? Comment ? À quoi ça sert ?//',
            ),
            h3('La structure du texte'),
            ol(
              '**Un titre** qui annonce le sujet.',
              '**Une introduction** : de quelle invention parle-t-on ?',
              '**Des paragraphes** : son inventeur, sa date, son fonctionnement, son utilité.',
              '**Une conclusion** : pourquoi cette invention est importante aujourd’hui.',
            ),
            h3('Exemple'),
            retenir(
              '**L’ampoule électrique.** En 1879, l’Américain Thomas Edison met au point une ampoule électrique qui éclaire pendant de longues heures. Avant elle, on s’éclairait avec des bougies et des lampes à huile. Grâce à cette invention, les maisons, les écoles et les rues sont éclairées la nuit.',
            ),
            h3('Ma liste de vérification'),
            ul(
              'J’utilise le **présent** et des phrases claires.',
              'Je donne des **dates**, des **noms** et des **chiffres** exacts.',
              'Je n’écris **pas mon avis** : je reste neutre.',
              'Je relis l’orthographe et la ponctuation.',
            ),
          ],
        },
      ] satisfies LeconUnite[],
    },
    {
      titre: 'Section 2 – Expliquer un phénomène',
      lecons: [
        {
          titre: 'Le livre de la section 2',
          pageLivre: 21,
          blocs: [
            h2('Comprendre le monde qui nous entoure'),
            p(
              'Dans cette section, tu vas **expliquer** des phénomènes, comme le **cycle de l’eau**, et lire l’histoire d’//Ada et l’inventeur Zangemann//.',
            ),
            retenir(
              '**Expliquer**, c’est répondre à la question **« Pourquoi ? »** ou **« Comment ? »** en enchaînant des causes et des conséquences.',
            ),
          ],
        },
        {
          titre: 'Grammaire – La cause et la conséquence',
          pageLivre: 25,
          blocs: [
            h2('Pourquoi ? Qu’est-ce que ça entraîne ?'),
            p(
              'La **cause** explique **pourquoi** un fait se produit. La **conséquence** est le **résultat** de ce fait.',
            ),
            tableau(
              ['Pour exprimer…', 'Mots de liaison', 'Exemple'],
              [
                [
                  'la **cause**',
                  'parce que, car, comme, puisque, grâce à, à cause de',
                  'L’eau s’évapore **car** le soleil la chauffe.',
                ],
                [
                  'la **conséquence**',
                  'donc, alors, c’est pourquoi, si bien que, par conséquent',
                  'Le soleil chauffe l’eau, **donc** elle s’évapore.',
                ],
              ],
            ),
            retenir(
              '**Astuce :** pour trouver la cause, pose la question **« Pourquoi ? »**. Pour trouver la conséquence, demande-toi **« Qu’est-ce que ça provoque ? »**.',
            ),
            h3('Grâce à ou à cause de ?'),
            ul(
              '**grâce à** introduit une cause **positive** : //Grâce à l’ampoule, on lit le soir.//',
              '**à cause de** introduit une cause **négative** : //À cause de la panne, l’usine s’arrête.//',
            ),
            h3('À toi !'),
            ol(
              'Souligne la cause : //Comme il pleut, la récolte d’eau augmente.//',
              'Complète avec //donc// ou //car// : //La batterie est vide, … le robot s’arrête.//',
            ),
          ],
        },
        {
          titre: 'Conjugaison – Le conditionnel présent',
          pageLivre: 27,
          blocs: [
            h2('Imaginer et demander poliment'),
            p(
              'Le **conditionnel présent** sert à exprimer un **souhait**, une **hypothèse** (un fait imaginé) ou une **demande polie** : //Si j’étais inventeur, je **créerais** un robot jardinier.//',
            ),
            retenir(
              '**La règle :** radical du **futur** (souvent l’infinitif) + terminaisons de l’**imparfait** : **-ais, -ais, -ait, -ions, -iez, -aient**.',
            ),
            tableau(
              ['Personne', 'inventer (1er groupe)', 'réfléchir (2e groupe)'],
              [
                ['je', 'inventer**ais**', 'réfléchir**ais**'],
                ['tu', 'inventer**ais**', 'réfléchir**ais**'],
                ['il / elle', 'inventer**ait**', 'réfléchir**ait**'],
                ['nous', 'inventer**ions**', 'réfléchir**ions**'],
                ['vous', 'inventer**iez**', 'réfléchir**iez**'],
                ['ils / elles', 'inventer**aient**', 'réfléchir**aient**'],
              ],
            ),
            h3('Attention !'),
            ul(
              'On entend toujours le **r** avant la terminaison : //je jouer**ais**//, //nous finir**ions**//.',
              'Ne confonds pas //je jouerai// (futur) et //je jouerais// (conditionnel) : ajoute //si…// pour vérifier.',
            ),
          ],
        },
        {
          titre: 'Orthographe – tout, toute, tous, toutes',
          pageLivre: 29,
          blocs: [
            h2('Accorder « tout »'),
            p(
              'Devant un nom, //tout// est un **déterminant** : il s’accorde en **genre** et en **nombre** avec le nom.',
            ),
            tableau(
              ['', 'Masculin', 'Féminin'],
              [
                ['Singulier', '**tout** le circuit', '**toute** la classe'],
                ['Pluriel', '**tous** les inventeurs', '**toutes** les machines'],
              ],
            ),
            retenir(
              '**À retenir :** cherche le **nom** qui suit et demande-toi s’il est masculin ou féminin, singulier ou pluriel.',
              '**Attention :** on écrit **tous** (sans t) au masculin pluriel.',
            ),
            h3('Exemples de l’unité'),
            ul(
              '**Toutes** les inventions ont commencé par une idée.',
              'Edison a travaillé **tout** le jour et **toute** la nuit.',
              '**Tous** les élèves présentent leur projet.',
            ),
          ],
        },
        {
          titre: 'Vocabulaire – Le lexique de l’invention',
          pageLivre: 31,
          blocs: [
            h2('Les mots de l’inventeur'),
            tableau(
              ['Mot', 'Sens'],
              [
                [
                  'un **inventeur**, une **inventrice**',
                  'personne qui crée quelque chose de nouveau',
                ],
                ['une **invention**', 'objet ou procédé qui n’existait pas avant'],
                [
                  'une **découverte**',
                  'ce qui existait déjà mais que l’on fait connaître (une planète, un vaccin…)',
                ],
                ['un **prototype**', 'premier modèle d’une invention, que l’on teste'],
                ['un **brevet**', 'document qui protège une invention'],
                ['une **expérience**', 'essai pour vérifier une idée'],
                ['**perfectionner**', 'rendre meilleur'],
              ],
            ),
            retenir(
              '**Inventer ou découvrir ?** On **invente** ce qui n’existait pas (l’ampoule). On **découvre** ce qui existait déjà (l’électricité, une étoile).',
            ),
            h3('La famille du mot « inventer »'),
            p(
              'inventer → un **inventeur**, une **inventrice**, une **invention**, **inventif**, **inventive**.',
            ),
            h3('Un inventeur du monde arabe'),
            p(
              'Au XIIIe siècle, l’ingénieur **al-Jazari** décrit dans un livre des **horloges à eau** et des **automates**, ancêtres de nos robots.',
            ),
          ],
        },
        {
          titre: 'Écrire – Le texte explicatif',
          pageLivre: 33,
          blocs: [
            h2('Expliquer un phénomène'),
            p(
              'Le **texte explicatif** répond à la question **« Pourquoi ? »** ou **« Comment ? »**. Il explique un phénomène étape par étape.',
            ),
            h3('Exemple : le cycle de l’eau'),
            ol(
              'Le soleil chauffe l’eau des mers : elle **s’évapore**.',
              'La vapeur monte et se refroidit, **c’est pourquoi** elle forme des **nuages**.',
              'Les gouttes deviennent lourdes, **donc** elles tombent : ce sont les **précipitations**.',
              'L’eau rejoint les rivières et la mer, **alors** le cycle recommence.',
            ),
            retenir(
              '**Pour bien expliquer :** utilise le **présent**, des **mots de liaison** de cause et de conséquence, et des mots qui marquent l’**ordre** (//d’abord, ensuite, puis, enfin//).',
            ),
            h3('Ma liste de vérification'),
            ul(
              'Mon titre pose une question : //Pourquoi… ? Comment… ?//',
              'J’explique les étapes dans l’**ordre**.',
              'J’emploie au moins **deux** mots de cause et **deux** mots de conséquence.',
              'J’utilise le **vocabulaire précis** du sujet.',
            ),
          ],
        },
      ] satisfies LeconUnite[],
    },
    {
      titre: 'Je m’entraîne et je joue',
      lecons: [
        {
          titre: 'Activité – L’atelier des inventeurs',
          activite: 'atelier',
          blocs: [
            h2('Six ateliers pour t’entraîner'),
            p(
              'Passe d’un atelier à l’autre : négation, impératif, cause et conséquence, conditionnel, //tout// et vocabulaire. Gagne des **étoiles** et ton **diplôme d’inventeur** !',
            ),
          ],
        },
        {
          titre: 'Jeu – Le labo des inventions',
          activite: 'jeu',
          blocs: [
            h2('Construis ta fusée !'),
            p(
              'Réponds vite et bien : chaque bonne réponse ajoute une pièce à ta fusée. Trois manches : les antonymes, les inventeurs et la frise du temps. Attention, tu n’as que **trois vies** !',
            ),
          ],
        },
        {
          titre: 'Bilan – J’évalue mes compétences',
          pageLivre: 37,
          blocs: [
            h2('Ce que je sais faire maintenant'),
            p(
              'Relis chaque phrase et vérifie que tu sais le faire. Sinon, retourne voir la leçon !',
            ),
            tableau(
              ['Je sais…', 'Leçon'],
              [
                [
                  'mettre une phrase à la **forme négative** (ne… pas, ne… jamais…)',
                  'Grammaire – La négation',
                ],
                ['conjuguer un verbe du 1er groupe à l’**impératif**', 'Conjugaison – L’impératif'],
                ['écrire les mots en **-eil / -eille**, **-ail / -aille**…', 'Orthographe'],
                ['trouver l’**antonyme** d’un mot', 'Vocabulaire – Les antonymes'],
                [
                  'reconnaître une **cause** et une **conséquence**',
                  'Grammaire – La cause et la conséquence',
                ],
                ['conjuguer au **conditionnel présent**', 'Conjugaison – Le conditionnel'],
                ['accorder **tout, toute, tous, toutes**', 'Orthographe – tout'],
                ['écrire un texte **informatif** et un texte **explicatif**', 'Écrire'],
              ],
            ),
            hr(),
            retenir(
              '**Projet final :** avec ton groupe, écris une page du journal des inventions : présente une invention (texte informatif) et explique comment elle fonctionne (texte explicatif).',
            ),
          ],
        },
      ] satisfies LeconUnite[],
    },
  ],
};

/**
 * Architecture « Open edX » : Section (module) > Sous-section (chapitre) > Unité (leçon). Les unités
 * sont reprises des chapitres ci-dessus par leur titre (le seed déplace les leçons existantes sans
 * perdre la progression des élèves).
 */
const unites = UNITE_INVENTIONS.chapitres.flatMap((c) => c.lecons as LeconUnite[]);
const u = (debut: string): LeconUnite => {
  const l = unites.find((x) => x.titre.startsWith(debut));
  if (!l) throw new Error(`Unité introuvable : ${debut}`);
  return l;
};
export interface SectionUnite {
  titre: string;
  sousSections: { titre: string; unites: LeconUnite[] }[];
}
export const SECTIONS_INVENTIONS: SectionUnite[] = [
  {
    titre: 'Section 1 – Renseigner sur les inventions',
    sousSections: [
      { titre: '1.1 Découvrir la section', unites: [u('Ouverture')] },
      {
        titre: '1.2 Grammaire et conjugaison',
        unites: [u('Grammaire – La négation'), u('Conjugaison – L’impératif')],
      },
      {
        titre: '1.3 Orthographe et vocabulaire',
        unites: [u('Orthographe – Les mots en'), u('Vocabulaire – Les antonymes')],
      },
      { titre: '1.4 Écrire un texte informatif', unites: [u('Écrire – Le texte informatif')] },
    ],
  },
  {
    titre: 'Section 2 – Expliquer un phénomène',
    sousSections: [
      { titre: '2.1 Découvrir la section', unites: [u('Le livre de la section 2')] },
      {
        titre: '2.2 Grammaire et conjugaison',
        unites: [u('Grammaire – La cause'), u('Conjugaison – Le conditionnel')],
      },
      {
        titre: '2.3 Orthographe et vocabulaire',
        unites: [u('Orthographe – tout'), u('Vocabulaire – Le lexique')],
      },
      { titre: '2.4 Écrire un texte explicatif', unites: [u('Écrire – Le texte explicatif')] },
    ],
  },
  {
    titre: 'Section 3 – Je m’entraîne et je joue',
    sousSections: [
      { titre: '3.1 S’entraîner', unites: [u('Activité – L’atelier')] },
      {
        titre: '3.2 Jouer',
        unites: [
          u('Jeu – Le labo'),
          ...JEUX_U3.map((j): LeconUnite => ({
            titre: j.titreUnite,
            activite: j.cle,
            blocs: [h2(j.titreUnite.replace('Jeu – ', '')), p(j.intro)],
          })),
        ],
      },
      { titre: '3.3 Faire le bilan', unites: [u('Bilan')] },
    ],
  },
];
