/* eslint-disable @next/next/no-img-element */

/** Images du logo (public/), 668 × 222 px, fond transparent. */
const IMAGES = {
  clair: '/logo-edtime.png?v=2',
  sombre: '/logo-edtime-blanc.png?v=2',
} as const;

/**
 * Logo « Edtime » : une image (horloge coiffée d'une toque de diplômé + mot-symbole dont
 * le « i » est un crayon), et non du texte. `fond` choisit la version : encre foncée, encre claire,
 * ou selon le thème affiché. L'icône du site reprend le pictogramme (app/icon.svg).
 */
export function Logo({
  size = 46,
  fond = 'clair',
}: {
  /** Hauteur en pixels ; la largeur suit les proportions de l'image. */
  size?: number;
  fond?: 'clair' | 'sombre' | 'theme';
}) {
  const image = (version: keyof typeof IMAGES, classe = '') => (
    <img
      src={IMAGES[version]}
      alt="Edtime"
      width={Math.round((size * 668) / 222)}
      height={size}
      className={`max-w-full shrink-0 ${classe}`}
    />
  );
  if (fond !== 'theme') return image(fond);
  return (
    <>
      {image('clair', 'logo-clair')}
      {image('sombre', 'logo-sombre')}
    </>
  );
}
