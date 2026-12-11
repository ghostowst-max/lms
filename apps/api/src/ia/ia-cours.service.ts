import { readFileSync } from 'fs';
import { join } from 'path';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { z } from 'zod';
import {
  creerCoursIaSchema,
  EtapeCoursIa,
  exercicesLeconIaSchema,
  jeuCoursIaSchema,
  NoeudDoc,
  PlanCoursIa,
  planCoursIaSchema,
  QuestionQcmIa,
  redigerLeconIaSchema,
  GABARITS_JEU_IA,
  GabaritJeuIa,
  LISTE_GABARITS_JEU_IA,
  TypeJeuIa,
  validerContenu,
} from '@lms/shared';
import { AuthUser } from '../common/auth-user';
import { CoursService } from '../cours/cours.service';
import { JeuxService } from '../cours/jeux.service';
import { LeconsService } from '../cours/lecons.service';
import { ExercicesService } from '../exercices/exercices.service';
import { PrismaService } from '../prisma/prisma.service';
import { IaPedagogieService } from './ia-pedagogie.service';
import { IaService, UsageIA } from './ia.service';
import { enLigne } from './lecon-doc';
import {
  construireActiviteModele,
  contenuGlisser,
  contenuQcm,
  contenuQuizChrono,
  contenuRelier,
} from './modeles-exercices';

type Plan = z.output<typeof planCoursIaSchema>;
type Creer = z.output<typeof creerCoursIaSchema>;
type Exercices = z.output<typeof exercicesLeconIaSchema>;
type JeuEntree = z.output<typeof jeuCoursIaSchema>;
type Rediger = z.output<typeof redigerLeconIaSchema>;

/** Gabarits de jeux dérivés des modèles « Let's play » (dossier prisma/jeux-ia). */
const GABARITS: Record<GabaritJeuIa, { fichier: string; nom: string }> = {
  fusee: { fichier: 'fusee-quiz', nom: 'La Fusée des Questions' },
  peche: { fichier: 'peche-quiz', nom: 'La Pêche aux Réponses' },
  marmottes: { fichier: 'marmottes-quiz', nom: 'Tape la Bonne Réponse' },
  cartes: { fichier: 'cartes-paires', nom: 'Les Cartes Magiques' },
  mare: { fichier: 'mare-suites', nom: 'La Mare aux Suites' },
  chenille: { fichier: 'chenille-suites', nom: 'La Chenille Gourmande des Suites' },
};
const nomJeu = (g: GabaritJeuIa | 'auto') => (g === 'auto' ? 'Le jeu du cours' : GABARITS[g].nom);
const MARQUE = '/*__DONNEES_IA__*/null';

/**
 * Données JSON -> littéral JavaScript sûr dans un <script> : `<` (donc `</script>`) et les
 * séparateurs de ligne Unicode sont échappés. Les données ne deviennent jamais du code.
 */
export function injecterDonnees(gabarit: string, donnees: unknown): string {
  if (!gabarit.includes(MARQUE)) throw new Error('Gabarit sans marque de données');
  const json = JSON.stringify(donnees)
    .replace(/</g, '\\u003c')
    .split(String.fromCharCode(0x2028))
    .join('\\u2028')
    .split(String.fromCharCode(0x2029))
    .join('\\u2029');
  return gabarit.replace(MARQUE, () => json);
}

const p = (texte: string): NoeudDoc => {
  const c = enLigne(texte);
  return c.length ? { type: 'paragraph', content: c } : { type: 'paragraph' };
};

/**
 * Création d'un cours complet par l'IA à partir du formulaire de l'enseignant, en étapes courtes
 * (chacune un appel IA), pilotées par la page web : plan -> structure (sans IA) -> pour chaque
 * notion une leçon « Cours » rédigée et une leçon « Exercices » (QCM publiés et incrustés) -> un
 * jeu (données de l'IA injectées dans un gabarit vérifié). Le cours reste en BROUILLON : rien
 * n'est visible des élèves avant la relecture et la publication par l'enseignant. Toutes les
 * écritures passent par les services habituels (mêmes droits, mêmes validations).
 */
@Injectable()
export class IaCoursService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ia: IaService,
    private readonly pedagogie: IaPedagogieService,
    private readonly cours: CoursService,
    private readonly lecons: LeconsService,
    private readonly exercices: ExercicesService,
    private readonly jeux: JeuxService,
  ) {}

  private async noms(user: AuthUser, matiereId: string, niveauId: string) {
    const db = this.prisma.tenant(user.etablissementId);
    const [matiere, niveau] = await Promise.all([
      db.matiere.findFirst({ where: { id: matiereId }, select: { nom: true } }),
      db.niveau.findFirst({ where: { id: niveauId }, select: { nom: true } }),
    ]);
    if (!matiere) throw new BadRequestException('Matière inconnue');
    if (!niveau) throw new BadRequestException('Niveau inconnu');
    return { matiere: matiere.nom, niveau: niveau.nom };
  }

  /** 1. Plan proposé par l'IA (rien n'est créé : l'enseignant le relit et le modifie). */
  async plan(user: AuthUser, dto: Plan) {
    const n = await this.noms(user, dto.matiereId, dto.niveauId);
    // Même règle que la création du cours, vérifiée AVANT l'appel à l'IA (pas de plan inutile).
    if (user.role === 'ENSEIGNANT') {
      const affecte = await this.prisma.tenant(user.etablissementId).affectation.count({
        where: { enseignantId: user.id, matiereId: dto.matiereId },
      });
      if (!affecte) throw new ForbiddenException('Matière non affectée à cet enseignant');
    }
    const r = await this.ia.appeler<{ resultat: PlanCoursIa; usage: UsageIA }>(
      user,
      'GENERATION',
      '/v1/cours/plan',
      {
        sujet: dto.sujet,
        niveau: n.niveau.slice(0, 40),
        matiere: n.matiere.slice(0, 100),
        sections: dto.sections,
        notions: dto.notions,
        ...(dto.consignes ? { consignes: dto.consignes } : {}),
      },
    );
    return { plan: r.resultat, ...n };
  }

  /** 2. Structure du cours (brouillon) : sections, sous-sections par notion, unités vides. */
  async creer(user: AuthUser, dto: Creer) {
    const n = await this.noms(user, dto.matiereId, dto.niveauId);
    const c = await this.cours.creer(user, {
      titre: dto.plan.titre,
      description: dto.plan.description || undefined,
      matiereId: dto.matiereId,
      niveauId: dto.niveauId,
    });
    const etapes: EtapeCoursIa[] = [];
    for (const s of dto.plan.sections) {
      const m = await this.cours.creerModule(user, c.id, { titre: s.titre });
      for (const notion of s.notions) {
        const ch = await this.cours.creerChapitre(user, m.id, { titre: notion.titre });
        const cours = await this.cours.creerLecon(user, ch.id, {
          titre: 'Cours',
          competenceIds: [],
        });
        const exos = await this.cours.creerLecon(user, ch.id, {
          titre: 'Exercices',
          competenceIds: [],
        });
        const base = { notion: notion.titre, objectif: notion.objectif };
        etapes.push({
          type: 'lecon',
          leconId: cours.id,
          titre: `${notion.titre} — cours`,
          ...base,
        });
        etapes.push({
          type: 'exercices',
          leconId: exos.id,
          titre: `${notion.titre} — exercices`,
          ...base,
        });
      }
    }
    if (dto.jeu) {
      const m = await this.cours.creerModule(user, c.id, { titre: 'Je joue' });
      const ch = await this.cours.creerChapitre(user, m.id, { titre: 'Le jeu du cours' });
      const l = await this.cours.creerLecon(user, ch.id, {
        titre: nomJeu(dto.jeu),
        competenceIds: [],
      });
      etapes.push({ type: 'jeu', leconId: l.id, titre: nomJeu(dto.jeu) });
    }
    return { coursId: c.id, titre: dto.plan.titre, ...n, etapes };
  }

  /** Leçon modifiable par l'appelant (droits du cours) et sa révision actuelle. */
  private async leconEcrivable(user: AuthUser, leconId: string) {
    const l = await this.prisma.tenant(user.etablissementId).lecon.findFirst({
      where: { id: leconId },
      select: {
        id: true,
        coursId: true,
        version: true,
        cours: { select: { matiereId: true, niveauId: true } },
      },
    });
    if (!l) throw new NotFoundException('Leçon introuvable');
    await this.cours.acces(user, l.coursId, 'ecrire');
    return l;
  }

  private async ecrire(user: AuthUser, leconId: string, revision: number, contenu: NoeudDoc) {
    const problemes = validerContenu(contenu);
    if (problemes.length)
      throw new BadRequestException({ code: 'REPONSE_INVALIDE', message: problemes.join(' ; ') });
    await this.lecons.enregistrerContenu(user, leconId, { contenu, revision });
  }

  /** 3a. Leçon « Cours » rédigée par l'IA. */
  async rediger(user: AuthUser, leconId: string, dto: Rediger) {
    const l = await this.leconEcrivable(user, leconId);
    const { contenu } = await this.pedagogie.genererLecon(user, dto);
    await this.ecrire(user, leconId, l.version, contenu);
    return { ok: true };
  }

  /** 3b. Leçon « Exercices » : QCM de l'IA publiés (entraînement) et incrustés dans la leçon. */
  async exercicesLecon(user: AuthUser, leconId: string, dto: Exercices) {
    const l = await this.leconEcrivable(user, leconId);
    if (dto.modele !== 'banque') return this.activiteSurModele(user, leconId, l, dto);
    const r = await this.ia.appeler<{ resultat: { questions: QuestionQcmIa[] }; usage: UsageIA }>(
      user,
      'GENERATION',
      '/v1/generer',
      {
        sujet: `${dto.notion}${dto.objectif ? ` — ${dto.objectif}` : ''}`.slice(0, 300),
        niveau: dto.niveau,
        nombre: dto.nombre,
      },
    );
    const blocs: NoeudDoc[] = [
      p(`Entraîne-toi sur **${dto.notion}**. Lis bien chaque question, puis choisis ta réponse.`),
    ];
    for (const [i, q] of r.resultat.questions.entries()) {
      const ex = await this.exercices.creer(user, {
        titre: `${dto.notion.slice(0, 150)} — Q${i + 1}`,
        matiereId: l.cours.matiereId,
        niveauId: l.cours.niveauId,
        difficulte: 'MOYEN',
        tags: ['ia', 'cours-ia', `notion:${dto.notion.slice(0, 33)}`],
        competenceIds: [],
        enonce: q.enonce,
        contenu: {
          type: 'QCM_UNIQUE',
          options: q.options.map((texte, j) => ({ id: `o${j + 1}`, texte })),
          bonne: `o${q.bonne + 1}`,
        },
        indices: [],
        explication: q.explication || undefined,
        tentativesMax: null,
        dureeMaxSec: null,
        parametres: [],
      });
      await this.exercices.publier(user, ex.id, { entrainement: true });
      blocs.push({ type: 'exercice', attrs: { exerciceId: ex.id, titre: ex.titre } }, p(''));
    }
    await this.ecrire(user, leconId, l.version, { type: 'doc', content: blocs });
    return { exercices: r.resultat.questions.length };
  }

  /**
   * 3c. Leçon « Exercices » sur un modèle d'activité (QCM interactif, quiz chrono, relier, glisser) :
   * l'IA fournit seulement des données ; elles remplissent un modèle fixe, incrusté dans la leçon.
   */
  private async activiteSurModele(
    user: AuthUser,
    leconId: string,
    l: Awaited<ReturnType<IaCoursService['leconEcrivable']>>,
    dto: Exercices,
  ) {
    const noms = await this.noms(user, l.cours.matiereId, l.cours.niveauId);
    const c = { ...noms, notion: dto.notion };
    const sujet = `${dto.notion}${dto.objectif ? ` — ${dto.objectif}` : ''}`.slice(0, 300);
    let fichier: string;
    let contenu: unknown;
    if (dto.modele === 'qcm' || dto.modele === 'quiz-chrono') {
      const r = await this.ia.appeler<{ resultat: { questions: QuestionQcmIa[] }; usage: UsageIA }>(
        user,
        'GENERATION',
        '/v1/generer',
        { sujet, niveau: dto.niveau, nombre: Math.max(dto.nombre, 4) },
      );
      fichier = dto.modele === 'qcm' ? 'qcm.html' : 'quiz-chrono.html';
      contenu =
        dto.modele === 'qcm'
          ? contenuQcm(c, r.resultat.questions)
          : contenuQuizChrono(c, r.resultat.questions);
    } else {
      const type = dto.modele === 'relier' ? 'paires' : 'suites';
      const r = await this.ia.appeler<{ resultat: never; usage: UsageIA }>(
        user,
        'GENERATION',
        '/v1/jeu',
        {
          type,
          sujet: dto.notion,
          niveau: dto.niveau,
          notions: [dto.notion],
          matiere: noms.matiere,
        },
      );
      fichier = dto.modele === 'relier' ? 'relier.html' : 'glisser.html';
      contenu =
        dto.modele === 'relier' ? contenuRelier(c, r.resultat) : contenuGlisser(c, r.resultat);
    }
    const titre = `Activité — ${dto.notion}`.slice(0, 200);
    const jeu = await this.jeux.creer(
      user,
      l.coursId,
      {
        titre,
        description: `Activité interactive créée par l'IA : ${dto.notion}.`.slice(0, 500),
        html: construireActiviteModele(fichier, contenu),
      },
      true,
    );
    await this.ecrire(user, leconId, l.version, {
      type: 'doc',
      content: [
        p(`Entraîne-toi sur **${dto.notion}**.`),
        { type: 'activite', attrs: { jeuId: jeu.id, titre: jeu.titre } },
        p(''),
      ],
    });
    return { exercices: 1, jeuId: jeu.id };
  }

  /** Choisit le gabarit (au besoin avec l'IA), demande les données à l'IA et les injecte. */
  async fabriquerJeu(
    user: AuthUser,
    dto: Pick<JeuEntree, 'gabarit' | 'sujet' | 'niveau' | 'notions'>,
  ) {
    // « auto » : l'IA choisit le type de jeu d'après le contenu, puis l'un des gabarits de ce type.
    let choix: GabaritJeuIa;
    let raison: string | null = null;
    if (dto.gabarit === 'auto') {
      const c = await this.ia.appeler<{
        resultat: { type: TypeJeuIa; raison: string };
        usage: UsageIA;
      }>(user, 'GENERATION', '/v1/jeu/choix', {
        sujet: dto.sujet,
        niveau: dto.niveau,
        notions: dto.notions,
      });
      const possibles = LISTE_GABARITS_JEU_IA.filter((x) => GABARITS_JEU_IA[x] === c.resultat.type);
      choix = possibles[Math.floor(Math.random() * possibles.length)] ?? 'fusee';
      raison = c.resultat.raison;
    } else choix = dto.gabarit;
    const g = GABARITS[choix];
    const r = await this.ia.appeler<{
      resultat: { titre: string; consigne: string };
      usage: UsageIA;
    }>(user, 'GENERATION', '/v1/jeu', {
      type: GABARITS_JEU_IA[choix],
      sujet: dto.sujet,
      niveau: dto.niveau,
      notions: dto.notions,
    });
    const gabarit = readFileSync(
      join(process.cwd(), 'prisma', 'jeux-ia', `${g.fichier}.html`),
      'utf8',
    );
    return {
      choix,
      raison,
      nom: g.nom,
      consigne: r.resultat.consigne,
      titre: (r.resultat.titre || g.nom).slice(0, 200),
      description: (r.resultat.consigne || `Jeu créé par l'IA (${g.nom}).`).slice(0, 500),
      html: injecterDonnees(gabarit, r.resultat),
    };
  }

  /** 4. Jeu du cours : données de l'IA injectées dans un gabarit, ajouté au cours (et à la leçon). */
  async jeu(user: AuthUser, coursId: string, dto: JeuEntree) {
    await this.cours.acces(user, coursId, 'ecrire');
    const f = await this.fabriquerJeu(user, dto);
    const jeu = await this.jeux.creer(user, coursId, {
      titre: f.titre,
      description: f.description,
      html: f.html,
    });
    if (dto.leconId) {
      const l = await this.leconEcrivable(user, dto.leconId);
      if (l.coursId !== coursId) throw new BadRequestException('Leçon d’un autre cours');
      await this.lecons.modifier(user, dto.leconId, { titre: jeu.titre });
      await this.ecrire(user, dto.leconId, l.version, {
        type: 'doc',
        content: [
          p(f.consigne || 'À toi de jouer !'),
          { type: 'activite', attrs: { jeuId: jeu.id, titre: jeu.titre } },
          p(''),
        ],
      });
    }
    return { jeuId: jeu.id, titre: jeu.titre, gabarit: f.choix, modele: f.nom, raison: f.raison };
  }
}
