// Ambiances musicales : quel morceau pour quelle salle, et le lecteur (fondus, silence quand la page est cachée).
const VOLUME = 0.35, FONDU = 1200;

/** Le morceau d'un musée : celui choisi dans l'éditeur, sinon celui de sa salle ou de son style. */
export function choisirAmbiance(ambiances, salle, mien) {
  const choisi = typeof mien?.musique === 'string' && ambiances.morceaux[mien.musique] ? mien.musique : null;
  return choisi || ambiances.salles[mien?.batiment?.style || salle] || Object.keys(ambiances.morceaux)[0];
}

/** Mention affichée dans les réglages : [texte, lien] à la suite. Les licences demandent l'auteur, la source, la licence et les retouches. */
export const mention = (m) => [[[m.titre, m.compositeur, m.interprete].filter((t, i, l) => l.indexOf(t) === i || i === 0).join(', '), m.source], [m.licence, m.licenceUrl]];

export function creerLecteur(morceaux) {
  const audio = new Audio(); audio.loop = true; audio.preload = 'none';
  let id = null, charge = null, marche = false, pret = false, veille = false, fondu = 0; // id : morceau voulu ; charge : morceau dans le lecteur
  const cache = () => document.hidden || veille; // veille : l'application est passée à l'arrière-plan
  function vers(v, fin) {
    cancelAnimationFrame(fondu); const de = audio.volume, t0 = performance.now();
    (function pas() { const k = Math.min(1, (performance.now() - t0) / FONDU); audio.volume = de + (v - de) * k; if (k < 1) fondu = requestAnimationFrame(pas); else fin?.(); })();
  }
  function charger() { if (charge !== id) { charge = id; audio.src = morceaux[id].fichier; } }
  function jouer() {
    if (!pret || !marche || !id || cache()) return;
    if (!audio.paused && charge !== id) { vers(0, () => { audio.pause(); jouer(); }); return; } // l'ancien morceau s'éteint avant le nouveau
    charger(); if (audio.paused) { audio.volume = 0; audio.play().then(() => (marche && !cache() ? jouer() : audio.pause())).catch(() => {}); } else vers(VOLUME);
  }
  addEventListener('pointerdown', () => { pret = true; jouer(); }, { once: true }); // les navigateurs attendent un geste avant tout son
  const suivre = () => { if (cache()) { cancelAnimationFrame(fondu); audio.pause(); } else jouer(); };
  document.addEventListener('visibilitychange', suivre); addEventListener('musee:veille', (e) => { veille = e.detail; suivre(); });
  return {
    get morceau() { return id; }, audio,
    choisir(n) { if (n === id || !morceaux[n]) return; id = n; if (audio.paused) charger(); jouer(); },
    marche(v) { marche = v; if (v) jouer(); else if (!audio.paused) vers(0, () => audio.pause()); },
  };
}
