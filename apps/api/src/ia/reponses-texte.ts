import { contenuExerciceSchema, reponseExerciceSchema } from '@lms/shared';

/** Texte lisible d'une bonne réponse (pour le modèle), selon le type d'exercice. */
export function bonneReponse(contenu: unknown): string | null {
  const c = contenuExerciceSchema.safeParse(contenu);
  if (!c.success) return null;
  const x = c.data;
  switch (x.type) {
    case 'QCM_UNIQUE':
      return x.options.find((o) => o.id === x.bonne)?.texte ?? null;
    case 'QCM_MULTIPLE':
      return x.options
        .filter((o) => x.bonnes.includes(o.id))
        .map((o) => o.texte)
        .join(' ; ');
    case 'VRAI_FAUX':
      return x.reponse ? 'Vrai' : 'Faux';
    case 'TEXTE_A_TROUS':
      return x.trous.map((t) => `${t.id} = ${t.acceptees[0]}`).join(' ; ');
    case 'REPONSE_COURTE':
    case 'OUVERTE':
    case 'MATHS':
    default:
      return null;
  }
}

/** Texte lisible de la réponse d'un élève (les identifiants d'options sont remplacés). */
export function reponseEleve(contenu: unknown, reponse: unknown): string | null {
  const r = reponseExerciceSchema.safeParse(reponse);
  if (!r.success) return null;
  const c = contenuExerciceSchema.safeParse(contenu);
  const options = c.success && 'options' in c.data ? c.data.options : [];
  const texteOption = (id: string) => options.find((o) => o.id === id)?.texte ?? id;
  const x = r.data;
  switch (x.type) {
    case 'QCM_UNIQUE':
      return texteOption(x.choix);
    case 'QCM_MULTIPLE':
      return x.choix.map(texteOption).join(' ; ');
    case 'VRAI_FAUX':
      return x.valeur ? 'Vrai' : 'Faux';
    case 'TEXTE_A_TROUS':
      return Object.entries(x.trous)
        .map(([k, v]) => `${k} = ${v}`)
        .join(' ; ');
    case 'REPONSE_COURTE':
    case 'OUVERTE':
      return x.texte.slice(0, 2000);
    case 'MATHS':
      return x.formule;
    default:
      return JSON.stringify(x).slice(0, 500);
  }
}
