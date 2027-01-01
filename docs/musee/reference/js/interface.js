// Interface : fiche, réglages, musique, messages.
import { NIVEAUX } from './qualite.js';

const PISTE = 'https://commons.wikimedia.org/wiki/Special:FilePath/Erik%20Satie%20-%20gymnopedies%20-%20la%201%20ere.%20lent%20et%20douloureux.ogg';

export function creerInterface($, { visite, qualite, visites, salle }) {
  let minuteur, affichee = null, retour = null;
  const dire = (t, d = 2600) => { $('msg').textContent = t; $('msg').classList.add('vu'); clearTimeout(minuteur); minuteur = setTimeout(() => $('msg').classList.remove('vu'), d); };
  const cm = (m) => String(Math.round(m * 1000) / 10).replace('.', ',');

  function ouvrir(t, a) {
    if (!a) { dire('La fiche arrive, encore un instant.'); return; }
    visite.fige = true; affichee = a; retour = document.activeElement;
    $('fimg').src = t.image || a.imageUrl; $('fimg').alt = a.titre; $('ft').textContent = a.titre; $('fa').textContent = a.artiste;
    const L = [['Date', a.annee], ['Technique', a.technique], ['Dimensions', `${cm(t.scene.hauteur)} × ${cm(t.scene.largeur)} cm`], ['Mouvement', a.mouvement], ['Conservée à', [a.lieuConservation, a.ville].filter(Boolean).join(', ')]];
    $('fl').replaceChildren(...L.filter((l) => l[1]).flatMap(([k, v]) => { const d = document.createElement('dt'), e = document.createElement('dd'); d.textContent = k; e.textContent = v; return [d, e]; }));
    $('fc').hidden = !window.ReactNativeWebView; $('fiche').classList.add('vu'); $('fx').focus({ preventScroll: true });
  }
  function fermer() { for (const i of ['fiche', 'reg']) $(i).classList.remove('vu'); visite.fige = false; affichee = null; if (retour) retour.focus({ preventScroll: true }); }
  $('fx').addEventListener('click', fermer); $('rx').addEventListener('click', fermer);
  for (const i of ['fiche', 'reg']) $(i).addEventListener('click', (e) => { if (e.target === $(i)) fermer(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') fermer(); });
  // Dans l'application, ce message ouvrira la fiche complète du Carnet d'art.
  $('fc').addEventListener('click', () => { if (affichee) window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'fiche-oeuvre', id: affichee.id })); });

  const audio = new Audio(); audio.loop = true; audio.volume = 0.35; audio.preload = 'none'; audio.src = PISTE;
  let mus = true; try { mus = localStorage.getItem('mus') !== '0'; } catch (e) { /* stockage indisponible */ }
  const lancer = () => { if (mus && audio.paused) audio.play().catch(() => {}); };
  const etatMus = () => { $('mus').classList.toggle('off', !mus); $('mus').setAttribute('aria-pressed', String(mus)); };
  addEventListener('pointerdown', lancer, { once: true });
  $('mus').addEventListener('click', () => { mus = !mus; try { localStorage.setItem('mus', mus ? '1' : '0'); } catch (e) { /* idem */ } if (mus) lancer(); else audio.pause(); etatMus(); }); etatMus();

  $('rs').replaceChildren(...visites.map((v) => {
    const a = document.createElement('a'), p = new URLSearchParams(location.search); p.delete('scenographie'); p.delete('locale'); p.set('salle', v.salle);
    a.href = `?${p}`; a.textContent = v.nom; if (v.salle === salle.id) { a.className = 'on'; a.setAttribute('aria-current', 'page'); } return a;
  }));
  const boutonsQualite = () => $('rq').replaceChildren(...[['auto', 'Automatique'], ...Object.entries(NIVEAUX).map(([k, n]) => [k, n.nom])].map(([k, nom]) => {
    const b = document.createElement('button'); b.textContent = nom; b.className = qualite.choix === k ? 'on' : ''; b.addEventListener('click', () => { qualite.choisir(k); boutonsQualite(); }); return b;
  }));
  $('rg').addEventListener('click', () => { boutonsQualite(); visite.fige = true; retour = $('rg'); $('reg').classList.add('vu'); });
  $('sens').addEventListener('click', () => { const d = visite.inverser(); $('sens').textContent = d === 1 ? 'Regard : le doigt tire la salle' : 'Regard : le doigt montre où regarder'; });
  return { dire, ouvrir, fermer };
}
