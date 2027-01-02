// Ambiances musicales : quel morceau pour quelle salle, et le lecteur (fondus, silence quand la page est cachée).
const VOLUME = 0.35, FONDU = 1200;

/** Le morceau d'un musée : celui choisi dans l'éditeur, sinon celui de sa salle ou de son style. */
export function choisirAmbiance(ambiances, salle, mien) {
  const choisi = typeof mien?.musique === 'string' && ambiances.morceaux[mien.musique] ? mien.musique : null;
  return choisi || ambiances.salles[mien?.batiment?.style || salle] || Object.keys(ambiances.morceaux)[0];
}

/** Mention affichée dans les réglages : œuvre, interprète, licence. */
export const mention = (m) => `${m.compositeur}, ${m.titre}, ${m.interprete} (${m.licence})`;

export function creerLecteur(morceaux) {
  const audio = new Audio(); audio.loop = true; audio.preload = 'none';
  let id = null, marche = false, pret = false, fondu = 0;
  function vers(v, fin) {
    cancelAnimationFrame(fondu); const de = audio.volume, t0 = performance.now();
    (function pas() { const k = Math.min(1, (performance.now() - t0) / FONDU); audio.volume = de + (v - de) * k; if (k < 1) fondu = requestAnimationFrame(pas); else fin?.(); })();
  }
  function jouer() { if (!pret || !marche || !id || document.hidden) return; if (audio.paused) { audio.volume = 0; audio.play().then(() => vers(VOLUME)).catch(() => {}); } else vers(VOLUME); }
  function charger(n) { id = n; audio.src = morceaux[n].fichier; }
  addEventListener('pointerdown', () => { pret = true; jouer(); }, { once: true }); // les navigateurs attendent un geste avant tout son
  document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(fondu); audio.pause(); } else jouer(); });
  return {
    get morceau() { return id; }, audio,
    choisir(n) { if (n === id || !morceaux[n]) return; if (audio.paused) { charger(n); jouer(); } else { id = n; vers(0, () => { audio.pause(); charger(n); jouer(); }); } },
    marche(v) { marche = v; if (v) jouer(); else if (!audio.paused) vers(0, () => audio.pause()); },
  };
}
