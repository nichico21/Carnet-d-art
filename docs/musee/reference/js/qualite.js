// Qualité : trois niveaux, choisis selon l'appareil puis ajustés d'après la fluidité mesurée.
export const NIVEAUX = {
  haute: { nom: 'Haute', pixels: 2, reflet: 0.5, anisotropie: 8 },
  moyenne: { nom: 'Moyenne', pixels: 1.5, reflet: 0.3, anisotropie: 4 },
  legere: { nom: 'Légère', pixels: 1, reflet: 0, anisotropie: 2 },
};
const ORDRE = ['legere', 'moyenne', 'haute'];

export function creerQualite(appliquer) {
  const q = new URLSearchParams(location.search).get('qualite');
  let choix = 'auto'; try { choix = localStorage.getItem('musee.qualite') || 'auto'; } catch (e) { /* stockage indisponible */ }
  if (NIVEAUX[q]) choix = q;
  const mobile = matchMedia('(pointer: coarse)').matches;
  let niveau = NIVEAUX[choix] ? choix : mobile ? 'moyenne' : 'haute';
  let n = 0, t = 0, pause = 4, ips = 0, lentes = 0, fluides = 0, essais = 3; // pause : le démarrage saccade toujours un peu
  return {
    get niveau() { return niveau; }, get choix() { return choix; }, get ips() { return ips; },
    demarrer() { appliquer(NIVEAUX[niveau]); },
    choisir(c) { choix = c; try { localStorage.setItem('musee.qualite', c); } catch (e) { /* idem */ } if (NIVEAUX[c]) niveau = c; n = t = lentes = fluides = 0; essais = 3; pause = 2; appliquer(NIVEAUX[niveau]); },
    /** À appeler à chaque image, avec la durée réelle depuis la précédente. */
    image(dt) {
      if (dt > 0.5) { n = t = 0; pause = 1; return; } // retour d'un autre onglet
      if (pause > 0) { pause -= dt; return; }
      n++; t += dt; if (t < 2) return;
      ips = n / t; n = t = 0;
      if (choix !== 'auto') return;
      const i = ORDRE.indexOf(niveau);
      // deux mesures lentes de suite pour descendre, deux fluides pour remonter ; après trois remontées, on se fixe
      lentes = ips < 34 ? lentes + 1 : 0; fluides = ips > 54 ? fluides + 1 : 0;
      const vers = lentes >= 2 && i > 0 ? i - 1 : fluides >= 2 && i < 2 && essais > 0 ? i + 1 : i;
      if (vers === i) return;
      if (vers > i) essais--;
      niveau = ORDRE[vers]; lentes = fluides = 0; pause = 1.5; appliquer(NIVEAUX[niveau]);
    },
  };
}
