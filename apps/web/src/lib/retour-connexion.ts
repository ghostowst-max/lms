/**
 * Un élève qui scanne un QR code sans être connecté revient à son activité après la connexion.
 * Seules les adresses d'activité sont mémorisées (pas de redirection vers une adresse libre).
 */
const CLE = 'lms-retour';
const ACTIVITE = /^\/a\/[A-HJ-NP-Z2-9]{8}$/;

export function memoriserRetour(pathname: string): void {
  const chemin = pathname.replace(/^\/(fr|en|ar)(?=\/)/, '');
  if (ACTIVITE.test(chemin)) sessionStorage.setItem(CLE, chemin);
}

export function apresConnexion(): string {
  const chemin = sessionStorage.getItem(CLE);
  return chemin && ACTIVITE.test(chemin) ? chemin : '/dashboard';
}

export function oublierRetour(): void {
  sessionStorage.removeItem(CLE);
}
