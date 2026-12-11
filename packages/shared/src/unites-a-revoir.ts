import { z } from 'zod';

/** Délai minimal (secondes) entre l'ouverture de la page de révision et « J'ai relu la leçon ». */
export const RELECTURE_MIN_SEC = 20;
/** Nombre de questions du quiz de rattrapage. */
export const QUIZ_RATTRAPAGE_QUESTIONS = 6;

export const reponsesQuizSchema = z.object({
  reponses: z
    .array(
      z.object({
        id: z.string().min(1).max(20),
        choix: z.array(z.number().int().min(0).max(9)).max(10),
      }),
    )
    .max(20),
});
export type ReponsesQuiz = z.infer<typeof reponsesQuizSchema>;

/** Question envoyée à l'élève : jamais la bonne réponse. */
export interface QuestionQuizEleve {
  id: string;
  enonce: string;
  choix: string[];
  /** true = plusieurs bonnes réponses (cases à cocher). */
  multiple: boolean;
}

export interface EtatUniteARevoir {
  leconId: string;
  coursId: string;
  titre: string;
  statut: 'EN_COURS' | 'REUSSIE';
  /** Seuil de réussite en pourcentage (réglage du parcours adaptatif). */
  seuil: number;
  scoreActivite: number | null;
  relue: boolean;
  /** Secondes à attendre avant de pouvoir confirmer la relecture. */
  attenteSec: number;
  tentativesQuiz: number;
  meilleurScore: number | null;
  /** Quiz commencé (reprise après rechargement de la page). */
  quiz: QuestionQuizEleve[] | null;
}

export interface CorrectionQuiz {
  score: number;
  seuil: number;
  reussi: boolean;
  /** Questions ratées avec l'explication (jamais la liste des bonnes réponses). */
  erreurs: { id: string; enonce: string; explication: string }[];
}

/** Unité bloquante renvoyée dans le plan du cours et dans l'erreur 403 `UNITE_VERROUILLEE`. */
export interface UniteBloquante {
  leconId: string;
  titre: string;
}
