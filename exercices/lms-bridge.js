// Le document original s'exécute dans un iframe isolé. Le parent garde l'authentification.
(() => {
  const canal = 'lms-exercice';
  const demandes = new Map();
  let demarrer;
  let numero = 0;
  let envoi = false;
  let termine = false;

  addEventListener('message', ({ source, data }) => {
    if (source !== parent || data?.canal !== canal) return;
    if (data.action === 'initialiser' && demarrer) {
      const lancer = demarrer;
      demarrer = undefined;
      document.documentElement.lang = data.langue;
      lancer(data.jeu);
    } else if (data.action === 'resultat' && demandes.has(data.numero)) {
      demandes.get(data.numero)(data.statut);
      demandes.delete(data.numero);
    } else if (data.action === 'terminer') {
      termine = true;
    }
  });

  window.LMS_MODELE = {
    initialiser(lancer) {
      demarrer = lancer;
    },
    get bloque() {
      return envoi || termine;
    },
    brouillon(reponse) {
      if (!envoi && !termine) parent.postMessage({ canal, action: 'brouillon', reponse }, '*');
    },
    async envoyer(reponse) {
      if (envoi || termine) return;
      envoi = true;
      const id = ++numero;
      const statut = await new Promise((resolve) => {
        demandes.set(id, resolve);
        parent.postMessage({ canal, action: 'repondre', numero: id, reponse }, '*');
      });
      envoi = false;
      termine = Boolean(statut);
      return statut;
    },
    // Les tableaux du LMS contiennent du texte. On le place dans le cadre image du modèle.
    vignette(nom) {
      const canvas = document.createElement('canvas');
      canvas.width = 520;
      canvas.height = 310;
      const ctx = canvas.getContext('2d');
      ctx.font = 'bold 44px sans-serif';
      const lignes = [];
      let ligne = '';
      for (const mot of nom.split(/\s+/)) {
        const suite = ligne ? ligne + ' ' + mot : mot;
        if (ligne && ctx.measureText(suite).width > 464) {
          lignes.push(ligne);
          ligne = mot;
        } else ligne = suite;
      }
      if (ligne) lignes.push(ligne);
      const pas = Math.min(53, 286 / (lignes.length || 1));
      ctx.font = 'bold ' + Math.min(44, pas * 0.83) + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#232044';
      lignes.forEach((texte, i) =>
        ctx.fillText(texte, 260, 155 + (i - (lignes.length - 1) / 2) * pas, 464),
      );
      return canvas.toDataURL();
    },
  };
})();
