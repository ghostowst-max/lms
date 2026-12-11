export function estMatiereMaths(code?: string, nom?: string) {
  return (
    ['MAT', 'MATH', 'MATHS'].includes(code?.trim().toUpperCase() ?? '') ||
    /^(math|رياضيات|الرياضيات)/i.test(nom?.trim() ?? '')
  );
}
