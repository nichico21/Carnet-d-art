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
  let n = 0, t = 0, pause = 2, monte = mobile, ips = 0;
  return {
    get niveau() { return niveau; }, get choix() { return choix; }, get ips() { return ips; },
    demarrer() { appliquer(NIVEAUX[niveau]); },
    choisir(c) { choix = c; try { localStorage.setItem('musee.qualite', c); } catch (e) { /* idem */ } if (NIVEAUX[c]) niveau = c; n = t = 0; pause = 2; appliquer(NIVEAUX[niveau]); },
    /** À appeler à chaque image, avec la durée réelle depuis la précédente. */
    image(dt) {
      if (dt > 0.5) { n = t = 0; pause = 1; return; } // retour d'un autre onglet
      if (pause > 0) { pause -= dt; return; }
      n++; t += dt; if (t < 2) return;
      ips = n / t; n = t = 0;
      if (choix !== 'auto') return;
      const i = ORDRE.indexOf(niveau);
      if (ips < 34 && i > 0) { niveau = ORDRE[i - 1]; monte = false; pause = 1.5; appliquer(NIVEAUX[niveau]); }
      else if (ips > 56 && monte && i < 2) { niveau = ORDRE[i + 1]; monte = false; pause = 1.5; appliquer(NIVEAUX[niveau]); }
    },
  };
}
