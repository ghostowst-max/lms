/** Types des réponses de l'API `/parcours/*` (parcours adaptatif). */
export type StatutCours = 'VERROUILLE' | 'EN_COURS' | 'MAITRISE';

export type Raison =
  | { code: 'SCORE_INSUFFISANT'; score: number; seuil: number }
  | {
      code: 'COMPETENCE_NON_MAITRISEE';
      competenceId: string;
      libelle: string;
      taux: number | null;
      seuil: number;
    }
  | { code: 'NON_EVALUE' }
  | { code: 'LECONS_NON_TERMINEES'; restantes: number }
  | { code: 'PREREQUIS_NON_MAITRISE'; coursId: string; titre: string; details: Raison[] };

export interface EtapeParcours {
  id: string;
  type: 'COURS' | 'EXERCICE' | 'EVALUATION';
  fait: boolean;
  score: number | null;
  difficulte: 'FACILE' | 'MOYEN' | 'DIFFICILE' | null;
  raison: string;
  pertinence: number;
  competence: string;
  exerciceId: string | null;
  leconId: string | null;
  coursId: string | null;
  titre: string;
  cours: string | null;
  niveau: string | null;
}

export interface ParcoursRemediation {
  id: string;
  competenceId: string;
  competence: string;
  matiere: string;
  tentative: number;
  statut: 'EN_COURS' | 'REUSSIE' | 'ECHOUEE';
  motif: string;
  tauxDebut: number;
  tauxFin: number | null;
  creeLe: string;
  termineLe: string | null;
  etapes: EtapeParcours[];
}

export interface CompetenceEleve {
  id: string;
  code: string;
  libelle: string;
  matiere: string;
  niveau: string;
  taux: number;
  reponses: number;
  statut: 'MAITRISEE' | 'A_RENFORCER' | 'EN_COURS';
}

export interface VueParcours {
  seuil: number;
  progression: {
    competencesEvaluees: number;
    competencesMaitrisees: number;
    pourcentage: number;
    coursOuverts: number;
    coursVerrouilles: number;
    coursMaitrises: number;
  };
  competences: CompetenceEleve[];
  lacunes: {
    competenceId: string;
    competence: string;
    matiere: string;
    niveau: string;
    taux: number;
    reponses: number;
    parcoursId: string | null;
  }[];
  remediations: ParcoursRemediation[];
  historique: ParcoursRemediation[];
  cours: {
    id: string;
    titre: string;
    matiere: string;
    niveau: string;
    statut: StatutCours;
    raisons: Raison[];
    score: number | null;
    deblocageManuel: boolean;
    aDesPrerequis: boolean;
  }[];
  revisions: {
    id: string;
    exerciceId: string;
    titre: string;
    competence: string;
    rang: number;
    delaiJours: number;
    dueLe: string;
    disponible: boolean;
  }[];
  anciennesLecons: (EtapeParcours & { parcoursId: string; competenceVisee: string })[];
}
