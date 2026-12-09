const normaliser = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

export function couvertureMatiere(titre: string, matiere?: string, matiereCode?: string) {
  const code = matiereCode?.toUpperCase() ?? '';
  const nom = normaliser(matiere ?? '');
  if (code.includes('MAT') || nom.startsWith('math')) {
    const sujet = normaliser(titre);
    if (/fraction|partag|divis|proportion/.test(sujet)) return '/cours/couverture-fractions.webp';
    if (/mesur|longueur|heure|duree|masse|volume/.test(sujet))
      return '/cours/couverture-mesures.webp';
    if (/nombre|calcul|addition|soustract|multipli|numerat/.test(sujet))
      return '/cours/couverture-calcul.webp';
    return '/cours/couverture-maths.webp';
  }
  if (
    /^(FR|FRA|AR|ARA|EN|ANG|ENG)$/.test(code) ||
    /franc|french|arabe|arabic|anglai|english/.test(nom)
  )
    return photoMatiere(matiere ?? '', matiereCode);
  if (['INFO', 'INF', 'TIC', 'INFORMATIQUE'].includes(code) || /informati|comput/.test(nom))
    return '/cours/couverture-informatique.webp';
  if (/SCI|SVT|PHY|CHIM|TECH/.test(code) || /scien|phys|chim|techno/.test(nom))
    return '/cours/couverture-sciences.webp';
  return '/cours/couverture-cours.webp';
}

export function couvertureCoursEleve(titre: string, matiere?: string, matiereCode?: string) {
  const sujet = normaliser(titre);
  if (/\bfractions?\b|\bpartages?\b|كسور/.test(sujet)) return '/cours/couverture-fractions.webp';
  if (
    /\b(geometrie|geometry|perimetres?|perimeters?|aires?|areas?|rectangles?|triangles?)\b|مساحة|محيط/.test(
      sujet,
    )
  )
    return '/cours/couverture-geometrie.webp';
  if (/\b(inventions?|decouvertes?|discoveries|explorations?)\b|اختراع|اكتشاف/.test(sujet))
    return '/cours/couverture-inventions.webp';
  if (/\b(mots|vocabulaire|lexique|alphabet|words|vocabulary)\b|مفردات|كلمات/.test(sujet))
    return '/cours/couverture-mots.webp';
  if (/\b(mesures?|measurements?|longueurs?|masses?|volumes?)\b|قياس/.test(sujet))
    return '/cours/couverture-mesures.webp';
  if (
    /\b(additions?|soustractions?|multiplications?|divisions?|calculs?|nombres?)\b|جمع|طرح|ضرب/.test(
      sujet,
    )
  )
    return '/cours/couverture-calcul.webp';
  if (/\bjeux?\b|\blet.s play\b/.test(sujet)) return '/cours/couverture-activites.webp';
  return couvertureMatiere(titre, matiere, matiereCode);
}

/** Photo d'une matière (une image par matière, repli générique). */
export function photoMatiere(nom: string, code?: string | null) {
  const c = (code ?? '').trim().toUpperCase();
  const n = normaliser(nom);
  const est = (codes: string[], re: RegExp) => codes.includes(c) || re.test(n);
  if (est(['MAT', 'MATH', 'MATHS'], /^math|رياضيات/)) return '/cours/couverture-maths.webp';
  if (est(['AR', 'ARA', 'ARABE'], /arabe|arabic|عربي/)) return '/cours/couverture-arabe.webp';
  if (est(['FR', 'FRA', 'FRANCAIS'], /francais|french|فرنس/)) return '/cours/couverture-mots.webp';
  if (est(['INFO', 'INF', 'TIC'], /informati|comput|معلوميات|حاسوب/))
    return '/cours/couverture-informatique.webp';
  if (est(['SCI', 'SVT', 'PHY', 'CHIM', 'PC'], /scien|phys|chim|علوم|فيزياء/))
    return '/cours/couverture-sciences.webp';
  if (est(['HG', 'HIST', 'GEO'], /histoire|geograph|history|تاريخ|جغراف/))
    return '/cours/couverture-histoire-geo.webp';
  if (est(['EN', 'ANG', 'ENG'], /anglais|english|انجليز/)) return '/cours/couverture-anglais.webp';
  if (est(['ART', 'ARTS', 'AP'], /\barts?\b|artistiqu|فنون|تشكيلي/))
    return '/cours/couverture-arts.webp';
  return '/cours/couverture-cours.webp';
}
