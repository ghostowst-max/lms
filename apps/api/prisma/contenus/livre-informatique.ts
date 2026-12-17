import { scriptAtlasLecteur, styleAtlasLecteur } from './atlas-lecteur';

/** Prépare le fragment Atlas pour le lecteur d'activités, sans modifier le fichier fourni. */
export function preparerLivreInformatique(fragment: string): string {
  const ancienStockage = /  var KEY = 'atlas_'[^\r\n]+;[\s\S]*?(?=\r?\n\r?\n  var \$ =)/;
  if (!ancienStockage.test(fragment) || !fragment.includes('id="atlas-livre"'))
    throw new Error('Le fichier livreinfos.html ne contient pas le livre Atlas attendu.');

  // Le pont du LMS conserve des chaînes courtes par zone. Le découpage réversible conserve
  // également les réponses longues et les dessins, sans modifier le format interne d'Atlas.
  const stockage = `
  var KEY = 'lv-atlas_' + CFG.key + '_u2_v1';
  var S = {};
  try {
    var morceaux = JSON.parse(localStorage.getItem(KEY) || '{}');
    var texte = Object.keys(morceaux).sort().map(function (k) { return morceaux[k]; }).join('');
    if (texte) S = JSON.parse(decodeURIComponent(texte));
  } catch (e) {}
  ['stars', 'ok', 'tick', 'txt', 'cv', 'eval'].forEach(function (k) { if (!S[k]) S[k] = {}; });
  var saveT = null;
  function save() {
    clearTimeout(saveT);
    saveT = setTimeout(function () {
      try {
        var texte = encodeURIComponent(JSON.stringify(S));
        if (texte.length > 384000) {
          texte = encodeURIComponent(JSON.stringify(Object.assign({}, S, { cv: {} })));
        }
        var morceaux = {};
        for (var i = 0; i < texte.length; i += 480) {
          var cle = 'atlas-' + String(i / 480).padStart(4, '0');
          morceaux[cle] = texte.slice(i, i + 480);
        }
        localStorage.setItem(KEY, JSON.stringify(morceaux));
      } catch (e) {}
    }, 250);
  }`.trimStart();

  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Excel, mon assistant calcul</title>
<style>
body { margin: 0; }
#atlas-livre #atl-pdfBtn, #atlas-livre #atl-rstBtn { display: none; }
</style>
</head>
<body>
${fragment
  .replace(ancienStockage, () => stockage)
  .replace('w=vw-24', 'w=Math.max(1, vw - (vw <= 620 ? 46 : 108))')
  .replace("var want=(s2>=s1*0.85)?'spread':'single';", "var want = vw >= 800 ? 'spread' : 'single';")}
<style>${styleAtlasLecteur}</style>
<script>${scriptAtlasLecteur}</script>
</body>
</html>`;
}

