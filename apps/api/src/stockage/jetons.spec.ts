import { detecterType, nomPropre } from '../medias/signature';
import { cleFichiers, cleValide, signer, verifier } from './jetons';

const S = cleFichiers('secret-de-test-tres-long-0123456789abcdef');

describe('adresses signées des fichiers', () => {
  it('clé exacte : seulement cette clé, jusqu’à expiration', () => {
    const j = signer(S, 'medias/e/c/a.png', 60, 1_000_000);
    expect(verifier(S, j, 'medias/e/c/a.png', 1_000_000)).toBe(true);
    expect(verifier(S, j, 'medias/e/c/b.png', 1_000_000)).toBe(false);
    expect(verifier(S, j, 'medias/e/c/a.png', 1_000_000 + 61_000)).toBe(false);
  });

  it('dossier : tout ce qui est dessous, rien à côté', () => {
    const j = signer(S, 'ressources/livre/6e/', 60);
    expect(verifier(S, j, 'ressources/livre/6e/p-001.jpg')).toBe(true);
    expect(verifier(S, j, 'ressources/livre/cm2/p-001.jpg')).toBe(false);
  });

  it('jeton modifié ou signé avec une autre clé : refusé', () => {
    const j = signer(S, 'ressources/livre/6e/', 60);
    const [charge] = j.split('.');
    const forge = Buffer.from(JSON.stringify({ p: 'ressources/', e: 9e9 })).toString('base64url');
    expect(verifier(S, `${forge}.${j.split('.')[1]}`, 'ressources/x.jpg')).toBe(false);
    expect(
      verifier(cleFichiers('autre-secret-tres-long-0123456789abcdef'), j, 'ressources/livre/6e/a'),
    ).toBe(false);
    expect(verifier(S, `${charge}`, 'ressources/livre/6e/a')).toBe(false);
  });

  it('clés acceptées : pas de remontée de dossier ni de chemin absolu', () => {
    expect(cleValide('ressources/livre/6e/6e-u3-001.jpg')).toBe(true);
    for (const c of ['../etc/passwd', 'a/../b', '/abs', 'a//b', 'a/./b', 'a b', ''])
      expect(cleValide(c)).toBe(false);
  });
});

describe('type réel d’un fichier', () => {
  const tete = (...o: (number | string)[]) =>
    Buffer.concat([
      ...o.map((x) => (typeof x === 'string' ? Buffer.from(x, 'latin1') : Buffer.from([x]))),
      Buffer.alloc(32),
    ]);
  it('reconnaît les formats acceptés', () => {
    expect(detecterType(tete(0x89, 'PNG', 0x0d, 0x0a, 0x1a, 0x0a))?.mime).toBe('image/png');
    expect(detecterType(tete(0xff, 0xd8, 0xff, 0xe0))?.mime).toBe('image/jpeg');
    expect(detecterType(tete('RIFF', 0, 0, 0, 0, 'WEBP'))?.mime).toBe('image/webp');
    expect(detecterType(tete('%PDF-1.7'))?.genre).toBe('PDF');
    expect(detecterType(tete('ID3', 4))?.mime).toBe('audio/mpeg');
    expect(detecterType(tete(0, 0, 0, 0x20, 'ftypisom'))?.mime).toBe('video/mp4');
    expect(detecterType(tete(0, 0, 0, 0x20, 'ftypM4A '))?.genre).toBe('AUDIO');
  });
  it('refuse SVG, HTML, exécutables et QuickTime', () => {
    for (const t of ['<svg xmlns=', '<!doctype html>', 'MZ\x90\x00'])
      expect(detecterType(tete(t))).toBeNull();
    expect(detecterType(tete(0, 0, 0, 0x14, 'ftypqt  '))).toBeNull();
  });
  it('nettoie le nom affiché', () => {
    expect(nomPropre('C:\\fakepath\\pho"to<1>.png')).toBe('photo1.png');
    expect(nomPropre('   ')).toBe('fichier');
  });
});
