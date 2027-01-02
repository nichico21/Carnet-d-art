// Éditeur d'accrochage : ajouter, déplacer, encadrer, repeindre. Tout est enregistré au fur et à mesure sur l'appareil.
import * as THREE from 'three';
import { accrocherOu, aimanter, capacite, chercher, lireCarnet, mesurer, reaccrocher, situer, viser } from './collection.js';
import { choisirAmbiance } from './musique.js';
import { BANCS, MAX_PIECES, SCULPTURES, STYLES, TAILLES, composer, nomPiece, nouvellePiece } from './pieces.js';

const el = (nom, props = {}, ...enfants) => { const e = document.createElement(nom); Object.assign(e, props); e.append(...enfants); return e; };
const ESTIMEES = [['Petite', 0.45], ['Moyenne', 0.8], ['Grande', 1.5]];

/** moteur : { salle, cadres, teintes, mur, visite, camera, scene, peindre, decaler, dire, musique, montrer } ; musee : enregistré par boite (voir collection.js) */
export function creerEditeur($, moteur, musee, boite, catalogue, fournies) {
  const { salle, cadres, teintes, ambiances, mur, visite, camera, dire } = moteur;
  let actif = false, choisie = null, prise = null, vise = null, passe = [], connu = JSON.stringify(musee);
  const ed = { get actif() { return actif; } }, rayon = new THREE.Raycaster();
  const fiche = (id) => catalogue.find((a) => a.id === id);

  // contour de l'œuvre choisie
  const trait = new THREE.MeshBasicMaterial({ color: 0xd8738f, toneMapped: false }), contour = new THREE.Group();
  for (let i = 0; i < 4; i++) contour.add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), trait));
  contour.visible = false; contour.traverse((o) => o.layers.set(1)); moteur.scene.add(contour);
  function entourer(ok = true) {
    contour.visible = actif && !!choisie; if (!contour.visible) return;
    const t = choisie, l = t.demiL + 0.035, h = t.demiH + 0.035, e = 0.012; trait.color.set(ok ? 0xd8738f : 0xff3b30);
    contour.position.copy(t.centre).addScaledVector(t.normale, 0.055); contour.rotation.copy(t.groupe.rotation);
    [[0, h, 2 * l + e, e], [0, -h, 2 * l + e, e], [l, 0, e, 2 * h + e], [-l, 0, e, 2 * h + e]].forEach(([x, y, a, b], i) => { contour.children[i].position.set(x, y, 0); contour.children[i].scale.set(a, b, 1); });
  }

  /** Met les murs en accord avec le musée : n'ajoute, ne refait et n'enlève que ce qui a changé. */
  let suite = Promise.resolve(); // une reconstruction attend la précédente
  const accorder = () => (suite = suite.then(accorderVraiment).catch((e) => { console.error(e); dire('Une pièce n’a pas pu se charger. Vérifie ta connexion, puis réessaie.', 5000); }));
  async function accorderVraiment() {
    const bati = musee.batiment ? await moteur.rebatir(musee.batiment) : false;
    for (const t of [...mur.liste]) if (!musee.oeuvres.some((o) => o.id === t.id)) { if (t === choisie) choisie = null; mur.decrocher(t); }
    for (const o of musee.oeuvres) {
      const t = mur.liste.find((q) => q.id === o.id);
      if (!t) { moteur.montrer(mur.accrocher(o)); continue; }
      t.scene = o; if (t.forme !== mur.forme(o)) mur.refaire(t); else mur.placer(t);
    }
    mur.majLumieres(); moteur.peindre(musee.teintes); entourer(); if (bati) { if (!visite.libre(visite.x, visite.z)) visite.aller(salle.depart.x, salle.depart.z, salle.depart.cap * Math.PI / 180, 0.02); moteur.photographier(); } moteur.alentours(true);
    $('edn').textContent = `${musee.oeuvres.length} / ${capacite(salle)} œuvres`; $('edu').disabled = !passe.length;
  }
  function noter() {
    const s = JSON.stringify(musee); if (s === connu) return;
    passe.push(connu); if (passe.length > 60) passe.shift(); connu = s; $('edu').disabled = false;
    if (!boite.enregistrer(musee)) dire('Enregistrement impossible : la mémoire du navigateur est pleine ou bloquée.', 6000);
  }
  const changer = (f) => { f(); noter(); return accorder(); };
  async function annuler() {
    if (!passe.length) return; connu = passe.pop(); const avant = JSON.parse(connu);
    for (const k of Object.keys(musee)) delete musee[k]; Object.assign(musee, avant);
    boite.enregistrer(musee); await accorder(); moteur.musique(musee); if (panneau === 'ambiance') ambiance(); else if (panneau === 'pieces') pieces(Math.min(rang, musee.batiment.pieces.length - 1)); else if (choisie) details(); else fermer();
  }

  // --- panneau du bas
  let panneau = null;
  function ouvrir(nom, titre, ...contenu) {
    panneau = nom; $('pan').replaceChildren(el('button', { className: 'ferme', ariaLabel: 'Fermer', textContent: '×', onclick: fermer }), el('h2', { textContent: titre }), ...contenu);
    $('pan').classList.add('vu'); document.body.classList.add('panneau'); moteur.decaler($('pan').offsetHeight);
  }
  function fermer() { panneau = null; choisie = null; entourer(); $('pan').classList.remove('vu'); document.body.classList.remove('panneau'); moteur.decaler(0); }
  const boutons = (liste) => el('div', { className: 'choix' }, ...liste.map(([t, f, on]) => { const b = el('button', { textContent: t, className: on ? 'on' : '', onclick: f }); if (on !== undefined) b.ariaPressed = String(!!on); return b; }));
  const pastilles = (liste, on, f) => el('div', { className: 'pastilles' }, ...Object.entries(liste).map(([k, t]) => { const b = el('button', { title: t.nom, ariaLabel: t.nom, className: k === on ? 'on' : '', onclick: () => f(k) }); b.style.background = t.couleur; b.ariaPressed = String(k === on); return b; }));
  const sous = (t) => el('h3', { textContent: t });

  function details() {
    const t = choisie, o = t.scene, a = fiche(o.id), def = cadres[o.cadre];
    const liste = el('div', { className: 'cadres' }, ...Object.entries(cadres).map(([k, c]) => {
      const b = el('button', { title: c.nom, ariaLabel: c.nom, className: k === o.cadre ? 'on' : '', onclick: () => encadrer(k) }, el('i')); b.ariaPressed = String(k === o.cadre);
      if (c.couleur) b.style.background = c.couleur; else b.style.backgroundImage = `url(matieres/cadre_${k}.webp)`; return b;
    }));
    const defile = $('pan').querySelector('.cadres')?.scrollLeft || 0;
    const dits = { reduite: 'Trop grande pour ce musée, cette œuvre est montrée réduite.', estimee: 'Dimensions inconnues : choisis la taille qui te semble juste.' }[o.taille];
    ouvrir('oeuvre', a?.titre || 'Œuvre', el('p', { className: 'sous', textContent: a?.artiste || '' }), sous(`Cadre : ${def.nom.toLowerCase()}`), liste,
      ...(o.taille === 'estimee' ? [sous('Taille'), boutons(ESTIMEES.map(([n, g]) => [n, () => retailler(g), Math.abs(Math.max(o.hauteur, o.largeur) - g) < 0.01]))] : []),
      sous('Glisse le tableau pour le déplacer'), boutons([['Centrer', () => aligner('x')], ['Hauteur des yeux', () => aligner('y')], ['Retirer', retirer]]), ...(dits ? [el('p', { className: 'sous', textContent: dits })] : []));
    $('pan').querySelector('.cadres').scrollLeft = defile; entourer();
  }
  const tenter = (o, x = o.x, y = o.y) => situer(salle.murs[o.mur], o.mur, o, x, y, musee.oeuvres, cadres);
  function essayer(change, refus) { // applique un changement de format s'il tient encore à cet endroit
    const o = choisie.scene, n = { ...o, ...change }, autres = musee.oeuvres.filter((q) => q !== o), p = situer(salle.murs[n.mur], n.mur, n, n.x, n.y, autres, cadres);
    if (!p.ok) { dire(refus); return; }
    changer(() => Object.assign(o, change, { x: p.x, y: p.y })); details();
  }
  const encadrer = (k) => essayer({ cadre: k }, 'Ce cadre est trop large ici : écarte d’abord le tableau de ses voisins.');
  const retailler = (g) => { const o = choisie.scene, k = g / Math.max(o.hauteur, o.largeur); essayer({ hauteur: o.hauteur * k, largeur: o.largeur * k }, 'Pas assez de place ici pour cette taille.'); };
  function aligner(axe) {
    const o = choisie.scene, m = salle.murs[o.mur], milieux = [0, ...(m.panneaux || []).map((p) => p.x)].sort((a, b) => Math.abs(a - o.x) - Math.abs(b - o.x));
    const p = axe === 'y' ? tenter(o, o.x, 1.6) : milieux.map((x) => tenter(o, x)).find((q) => q.ok);
    if (!p?.ok) { dire('La place est déjà prise.'); return; }
    changer(() => Object.assign(o, { x: p.x, y: p.y })); if (axe === 'x') devant(choisie);
  }
  function retirer() { const o = choisie.scene; changer(() => { musee.oeuvres = musee.oeuvres.filter((q) => q !== o); }); fermer(); dire('Œuvre retirée. « Annuler » la remet en place.'); }

  let partout = false;
  const cleDe = (z) => z.cle || z.teinte, zonesDe = () => salle.zones.filter((z) => z.teinte);
  const zoneIci = (zones = zonesDe()) => zones.find((z) => visite.x >= z.x[0] && visite.x <= z.x[1] && visite.z >= z.z[0] && visite.z <= z.z[1]) || zones.reduce((a, b) => (Math.abs((b.x[0] + b.x[1]) / 2 - visite.x) < Math.abs((a.x[0] + a.x[1]) / 2 - visite.x) ? b : a));
  function ambiance() {
    const z = zoneIci(), origines = [...new Set(zonesDe().map(cleDe))], T = musee.teintes, refaire = (f) => { changer(f); ambiance(); }, haut = $('pan').scrollTop;
    ouvrir('ambiance', 'Ambiance', sous(origines.length > 1 && !partout ? `Murs : ${z.nom.toLowerCase()}` : 'Murs'),
      pastilles(teintes.murs, T.murs[cleDe(z)] || z.teinte, (k) => refaire(() => { for (const o of partout ? origines : [cleDe(z)]) T.murs[o] = k; })),
      ...(origines.length > 1 ? [boutons([['Cette salle', () => { partout = false; ambiance(); }, !partout], ['Toutes les salles', () => { partout = true; ambiance(); }, partout]])] : []),
      sous('Plafond'), pastilles(teintes.plafonds, T.plafond, (k) => refaire(() => { T.plafond = k; })),
      sous('Sol'), boutons(Object.entries(teintes.sols).map(([k, s]) => [s.nom, () => refaire(() => { T.sol = k; }), (T.sol || salle.sol) === k])),
      sous('Musique'), boutons([...Object.entries(ambiances.morceaux).map(([k, m]) => [m.nom, k]), ['Sans', false]].map(([t, v]) => [t, () => { refaire(() => { musee.musique = v; }); moteur.musique(musee); }, (musee.musique === false ? false : choisirAmbiance(ambiances, salle.id, musee)) === v])),
      boutons([['Revenir aux couleurs d’origine', () => refaire(() => { musee.teintes = { murs: {} }; })]]));
    $('pan').scrollTop = haut;
  }

  // --- pièces du musée composé
  let rang = 0;
  function pieces(i = rang) {
    const B = musee.batiment, P = B.pieces, p = P[rang = i], vers = (k) => { const z = salle.zones.filter((q) => q.cle)[k]; visite.aller((z.x[0] + z.x[1]) / 2 - (z.x[1] - z.x[0]) * 0.38, z.z[1] - 1.5, -1.15, 0.05); };
    async function refaire(f, ou = rang) {
      const avant = JSON.parse(JSON.stringify(B)); f(); const r = reaccrocher(musee.oeuvres, composer(B, moteur.modeles), cadres);
      if (r.perdues) { Object.assign(B, avant); dire(`${r.perdues} œuvre${r.perdues > 1 ? 's n’auraient' : ' n’aurait'} plus de place. Retire d’abord des tableaux.`, 4500); pieces(rang); return; }
      for (const k of Object.keys(musee.teintes.murs)) if (!P.some((q) => q.id === k)) delete musee.teintes.murs[k];
      await changer(() => { musee.oeuvres = r.oeuvres; }); moteur.musique(musee); pieces(ou); vers(ou);
    }
    const un = (liste, cle) => boutons(Object.entries(liste).map(([k, t]) => [t, () => refaire(() => { p[cle] = k; }), (p[cle] || '') === k])), haut = $('pan').scrollTop;
    ouvrir('pieces', 'Pièces', boutons([...P.map((q, k) => [String(k + 1), () => { pieces(k); vers(k); }, k === i]), ...(P.length < MAX_PIECES ? [['Ajouter', () => refaire(() => P.push(nouvellePiece(B.style, 'moyenne', P)), P.length)]] : [])]),
      sous(`${nomPiece(i)} : taille`), un(TAILLES, 'taille'), sous('Bancs'), un(BANCS, 'banc'), sous('Sculptures'), un(SCULPTURES, 'sculpture'),
      ...(P.length > 1 ? [boutons([['Retirer cette pièce', () => refaire(() => P.splice(i, 1), Math.max(0, i - 1))]])] : []),
      sous('Style du musée'), boutons(Object.entries(STYLES).map(([k, t]) => [t, () => refaire(() => { B.style = k; }), B.style === k])));
    $('pan').scrollTop = haut;
  }

  // --- choix d'une œuvre
  function choisir(cible) {
    if (musee.oeuvres.length >= capacite(salle)) { dire(`${capacite(salle)} œuvres, c’est le maximum : retires-en une pour en ajouter une autre.`, 4500); return; }
    fermer(); vise = cible; visite.fige = true; $('cat').classList.add('vu'); resultats();
  }
  const fermerCat = () => { $('cat').classList.remove('vu'); $('cq').blur(); visite.fige = false; };
  const vignette = (a) => (fournies[a.id] ? `oeuvres/vignettes/${a.id}.webp` : `${a.imageUrl.split('?')[0]}?width=250`);
  let source = null; // ce que montre la liste sans recherche : carnet ou visites
  function resultats() {
    const q = $('cq').value.trim(), carnet = lireCarnet(); source ||= carnet?.length ? 'carnet' : 'visites';
    const R = q ? chercher(catalogue, q) : source === 'carnet' ? (carnet || []).map(fiche).filter(Boolean) : catalogue.filter((a) => fournies[a.id]);
    for (const b of $('ca').children) { const on = q ? b.textContent === q : b.dataset.source === source; b.className = on ? 'on' : ''; b.ariaPressed = String(on); }
    $('ci').textContent = q ? (R.length ? '' : 'Aucune œuvre trouvée. Essaie un autre mot.')
      : source === 'visites' ? 'Les œuvres de nos visites. Cherche plus haut dans tout le catalogue pour en trouver d’autres.'
        : R.length ? `${R.length} œuvre${R.length > 1 ? 's' : ''} enregistrée${R.length > 1 ? 's' : ''} dans ton carnet` : 'Pour retrouver ici tes œuvres enregistrées, ouvre le musée depuis l’appli : Profil, Mes goûts, puis « Mon musée ».';
    $('cl').replaceChildren(...R.map((a) => {
      const la = musee.oeuvres.some((o) => o.id === a.id), im = el('img', { loading: 'lazy', alt: '', src: vignette(a) }); im.onerror = () => { im.style.visibility = 'hidden'; };
      return el('button', { disabled: la, onclick: () => ajouter(a, im) }, im, el('b', { textContent: a.titre }), el('span', { textContent: la ? 'Déjà accrochée' : a.artiste }));
    }));
    $('cat').firstElementChild.scrollTop = 0;
  }
  async function ajouter(a, im) {
    const f = fournies[a.id], t = f ? { hauteur: f.hauteur, largeur: f.largeur, image: f.image } : mesurer(a.dimensions, im.naturalWidth ? im.naturalWidth / im.naturalHeight : 0);
    const cadre = choisie?.scene.cadre || musee.oeuvres.at(-1)?.cadre || f?.cadre || 'gorge';
    const r = accrocherOu(salle, vise, { id: a.id, rotation: 0, lumiere: 1, ...t, cadre }, musee.oeuvres, cadres);
    if (r.refus) { dire('Plus de place pour cette œuvre : retire ou rapproche d’autres tableaux.', 4500); return; }
    fermerCat(); await changer(() => musee.oeuvres.push(r)); choisie = mur.liste.find((q) => q.id === a.id); devant(choisie); details();
  }
  /** Se place face à une œuvre, à une distance qui la montre entière au-dessus du panneau. */
  function devant(t) {
    const ideal = Math.max(2, t.demiL * 3.6, t.demiH * 3.2);
    for (let i = 0; i < 40; i++) {
      const d = Math.max(0.8, ideal + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 0.2), x = t.centre.x + t.normale.x * d, z = t.centre.z + t.normale.z * d;
      if (visite.libre(x, z)) { visite.aller(x, z, Math.atan2(t.normale.x, t.normale.z), 0); return; }
    }
  }

  // --- gestes dans la salle
  const sur = (x, y) => { rayon.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), camera); return rayon.ray; };
  const point = (x, y) => { const r = sur(x, y); return viser(salle.murs, r.origin.toArray(), r.direction.toArray()); };
  function oeuvreSous(x, y) { // l'œuvre compte si le mur visé est bien le sien : rien ne la cache
    const p = point(x, y); if (!p) return null;
    return mur.liste.find((t) => t.scene.mur === p.mur && Math.abs(p.x - t.scene.x) < t.demiL + 0.05 && Math.abs(p.y - t.scene.y) < t.demiH + 0.05) || null;
  }
  ed.taper = (x, y) => {
    const t = oeuvreSous(x, y); if (t) { choisie = t; details(); return; }
    if (panneau) { fermer(); return; }
    const p = point(x, y); if (p) choisir(p);
  };
  ed.prendre = (x, y) => {
    if (!actif || !choisie || oeuvreSous(x, y) !== choisie) return false;
    const p = point(x, y), o = choisie.scene; prise = { dx: o.x - p.x, dy: o.y - p.y, x, y, avant: { mur: o.mur, x: o.x, y: o.y }, bon: null, bouge: 0 }; return true;
  };
  ed.glisser = (x, y) => {
    prise.bouge += Math.abs(x - prise.x) + Math.abs(y - prise.y); prise.x = x; prise.y = y; if (prise.bouge < 6) return;
    const o = choisie.scene, r = sur(x, y), p = viser(salle.murs, r.origin.toArray(), r.direction.toArray()) || viser({ [o.mur]: salle.murs[o.mur] }, r.origin.toArray(), r.direction.toArray(), true);
    if (!p) return;
    const m = salle.murs[p.mur], a = aimanter(m, p.x + prise.dx, p.y + prise.dy), q = situer(m, p.mur, o, a.x, a.y, musee.oeuvres, cadres);
    if (q.impossible) return; // l'œuvre ne tient pas sur ce mur : elle reste où elle est
    Object.assign(o, { mur: p.mur, x: q.x, y: q.y }); if (q.ok) prise.bon = { mur: p.mur, x: q.x, y: q.y };
    mur.placer(choisie); mur.majLumieres(); entourer(q.ok);
  };
  ed.lacher = () => {
    if (!prise) return; const o = choisie.scene, { bouge, bon, avant } = prise; prise = null; if (bouge < 6) return;
    const ok = situer(salle.murs[o.mur], o.mur, o, o.x, o.y, musee.oeuvres, cadres).ok; if (!ok) { Object.assign(o, bon || avant); dire('Pas la place ici : je le remets à l’endroit libre le plus proche.'); }
    changer(() => {});
  };
  ed.pas = (dt) => { // près du bord de l'écran, la salle tourne pour aller chercher un autre mur
    if (!prise || prise.bouge < 6) return; const b = innerWidth * 0.1, s = prise.x < b ? 1 : prise.x > innerWidth - b ? -1 : 0;
    if (s) { visite.tourner(s * dt * 0.8); ed.glisser(prise.x, prise.y); }
  };

  ed.entrer = () => { actif = true; document.body.classList.add('edite'); accorder(); dire(musee.oeuvres.length ? 'Touche un tableau pour le modifier, un mur pour en ajouter un' : 'Touche un mur pour y accrocher ta première œuvre', 5000); };
  ed.sortir = () => { fermer(); actif = false; entourer(); document.body.classList.remove('edite'); };
  $('edu').onclick = annuler; $('eda').onclick = () => { const p = point(innerWidth / 2, innerHeight / 2); choisir(p || { mur: Object.keys(salle.murs)[0], x: 0 }); };
  $('edb').onclick = () => { choisie = null; entourer(); ambiance(); }; $('cx').onclick = fermerCat;
  $('edc').hidden = !musee.batiment; $('edc').onclick = () => { choisie = null; entourer(); pieces(Math.max(0, salle.zones.filter((z) => z.cle).indexOf(zoneIci()))); };
  let attente; $('cq').oninput = () => { clearTimeout(attente); attente = setTimeout(resultats, 180); };
  const compte = {}; for (const a of catalogue) if (a.artiste && !/inconnu|anonyme/i.test(a.artiste)) compte[a.artiste] = (compte[a.artiste] || 0) + 1;
  const puce = (t, s) => { const b = el('button', { textContent: t, onclick: () => { source = s; $('cq').value = ''; resultats(); } }); b.dataset.source = s; return b; };
  $('ca').replaceChildren(puce('Mon carnet', 'carnet'), puce('Nos visites', 'visites'), ...Object.entries(compte).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([n]) => el('button', { textContent: n, onclick: () => { $('cq').value = n; resultats(); } })));
  addEventListener('keydown', (e) => { if (e.key !== 'Escape' || !actif) return; if ($('cat').classList.contains('vu')) fermerCat(); else fermer(); });
  /** Ferme ce qui est ouvert, sinon termine l'accrochage ; faux si l'éditeur n'est pas ouvert. */
  ed.retourner = () => { if (!actif) return false; if ($('cat').classList.contains('vu')) fermerCat(); else if (panneau) fermer(); else $('edt').click(); return true; };
  return ed;
}
