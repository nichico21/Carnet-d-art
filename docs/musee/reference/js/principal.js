import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { creerLot, eclairer, reglerSalle } from './lumiere.js';
import { creerReflet } from './reflet.js';
import { chargerCadres } from './cadres.js';
import { verifier, relire } from './scenographie.js';
import { chargerCatalogue, creerAccrochage, HORS_REFLET } from './oeuvres.js';
import { creerQualite } from './qualite.js';
import { creerVisite } from './visite.js';
import { creerInterface } from './interface.js';
import { collection, recevoirCarnet } from './collection.js';
import { creerAdresses } from './images.js';
import { relierApplication } from './application.js';
import { creerEditeur } from './editeur.js';
import { composer, regard, signature } from './pieces.js';

const $ = (i) => document.getElementById(i), Q = new URLSearchParams(location.search);
const PLAFOND_LUM = 4; // lumière maximale codée dans lumiere.webp (voir scripts/musee/matieres.py)

const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 0.95; renderer.info.autoReset = false;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xa89e8d);
const camera = new THREE.PerspectiveCamera(60, 1, 0.06, 60); camera.rotation.order = 'YXZ'; camera.layers.enable(HORS_REFLET);
const reflet = creerReflet();

const avance = new THREE.LoadingManager(); avance.onProgress = (u, n, t) => { $('barre').style.transform = `scaleX(${n / t})`; };
const chargeur = new THREE.TextureLoader(avance), textures = [];
function texture(url, couleur = false, repete = true) {
  const t = chargeur.load(url); if (couleur) t.colorSpace = THREE.SRGBColorSpace; if (repete) t.wrapS = t.wrapT = THREE.RepeatWrapping; textures.push(t); return t;
}
const repeter = (t, n) => { t.repeat.set(n, n); return t; };
// « no-cache » : toujours vérifier auprès du serveur, sinon une visite tout juste publiée reste inconnue du navigateur
const json = async (u) => { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw new Error(`${u} (${r.status})`); return r.json(); };

let niveau, decalage = 0; const caches = [], sols = []; // formes et matières du sol
function refleter() { if (niveau) for (const sol of sols) { sol.defines = { ...sol.defines }; if (niveau.reflet) sol.defines.REFLET = ''; else delete sol.defines.REFLET; sol.needsUpdate = true; } }
const qualite = creerQualite((n) => {
  niveau = n; for (const t of textures) { t.anisotropy = n.anisotropie; if (t.image) t.needsUpdate = true; }
  refleter();
  dimensionner();
});
function dimensionner() {
  const l = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, niveau ? niveau.pixels : 1)); renderer.setSize(l, h, false);
  camera.aspect = l / h; camera.fov = l > h ? 58 : 72; if (decalage) camera.setViewOffset(l, h, 0, decalage / 2, l, h); else camera.clearViewOffset(); camera.updateProjectionMatrix(); if (niveau && niveau.reflet) { const p = renderer.getPixelRatio(); reflet.taille(l * p, h * p, niveau.reflet); }
}
/** Remonte l'image pour que le panneau de l'éditeur ne cache pas ce qu'on regarde. */
function decaler(h) { if (h !== decalage) { decalage = h; dimensionner(); } }
addEventListener('resize', dimensionner); dimensionner();

const memoire = new Map(); // une image sert à toutes les pièces
const commune = (url, couleur, n = 1) => { const k = `${url} ${couleur} ${n}`; if (!memoire.has(k)) memoire.set(k, repeter(texture(url, couleur), n)); return memoire.get(k); };

/** Donne leurs matières aux formes d'un élément (salle entière, pièce, passage ou meuble). Note dans `peints` ce que l'éditeur repeint. */
function habiller(racine, salle, teintes, lumiere, peints, { lot, cle } = {}) {
  const S = (o) => new THREE.MeshStandardMaterial(o), lisse = { sommets: salle.echelleLumiere, lot };
  const carte = (o) => S({ ...o, lightMap: lumiere, lightMapIntensity: PLAFOND_LUM * Math.PI });
  const sols = {}; const faireSol = (nom) => { if (sols[nom]) return sols[nom]; const ts = teintes.sols[nom], image = ts.images || 'parquet', auSol = (suite, couleur) => commune(`matieres/${image}${suite}.webp`, couleur, ts.repetition || 1);
    return (sols[nom] = eclairer(carte({ color: ts.couleur, map: auSol('', true), normalMap: auSol('_normale'), roughnessMap: auSol('_rugosite'), roughness: ts.rugosite || 1 }), { reflet, brillance: ts.brillance, lot })); };
  const marbre = (nom, rough) => { const f = (suite, couleur) => { const t = commune(`matieres/${nom}${suite}.webp`, couleur); t.flipY = false; return t; }; return S({ map: f('', true), normalMap: f('_normale'), roughness: rough }); };
  const stuc = salle.stuc || 0xf0ece2;
  // les matières ne sont créées que si l'élément s'en sert
  const M = {
    stuc: () => eclairer(carte({ color: stuc, roughness: 0.8 }), { lot }),
    d_stuc: () => eclairer(S({ color: stuc, roughness: 0.58 }), { ...lisse, mur: true }),
    d_taille: () => eclairer(S({ color: stuc, ...grain(teintes.murs.pierre), normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.88 }), lisse),
    d_voute: () => eclairer(S({ color: stuc, ...grain(teintes.murs.pierre), roughness: 0.92 }), lisse),
    d_fer: () => eclairer(S({ color: 0x55524d, roughness: 0.5, metalness: 0.3 }), lisse),
    d_cuir: () => eclairer(S({ color: 0x3a2a22, normalMap: commune('matieres/cuir_normale.webp', false, 1.6), roughnessMap: commune('matieres/cuir_rugosite.webp', false, 1.6), roughness: 0.95 }), lisse),
    d_bronze: () => eclairer(S({ color: 0x4a3d2c, roughness: 0.42, metalness: 0.75 }), lisse),
    d_bois: () => eclairer(S({ map: commune('matieres/chene.webp', true), normalMap: commune('matieres/chene_normale.webp', false), roughnessMap: commune('matieres/chene_rugosite.webp', false), roughness: 1 }), lisse),
    d_ombre: () => eclairer(S({ color: 0x1b1a19, roughness: 0.95 }), lisse),
    d_or: () => new THREE.MeshBasicMaterial({ color: new THREE.Color(1.15, 0.72, 0.32) }),
    d_etoile: () => new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.32, 1.05) }),
    d_socle: () => eclairer(S({ color: 0xded9cc, roughness: 0.62 }), lisse),
    d_sculpture_marble_bust_01: () => eclairer(marbre('marble_bust_01', 0.55), lisse),
    d_sculpture_horse_statue_01: () => eclairer(marbre('horse_statue_01', 0.5), lisse),
    verre: () => (salle.eclairage?.vitrail ? new THREE.MeshBasicMaterial({ color: new THREE.Color(1.98, 1.88, 1.68), map: commune('matieres/vitrail.webp', true) }) : new THREE.MeshBasicMaterial({ color: new THREE.Color(2.3, 2.42, 2.55) })),
  };
  // une teinte avec `images` est une maçonnerie : sa couleur se change, ses pierres restent
  const grain = (t) => (t.images ? { map: commune(`matieres/${t.images}.webp`, true, t.repetition), normalMap: commune(`matieres/${t.images}_normale.webp`, false, t.repetition) } : { normalMap: commune('matieres/platre_normale.webp', false, 0.55) });
  const mur = (t) => eclairer(carte({ color: t.couleur, ...grain(t), normalScale: new THREE.Vector2(t.relief, t.relief), roughness: t.rugosite }), { mur: true, lot });
  const faites = {};
  racine.traverse((o) => {
    if (!o.isMesh) return; const nom = o.material.name, teinte = nom.startsWith('mur_') && nom.slice(4);
    if (nom === 'sol') { peints.sols.push({ o, faireSol }); caches.push(o); return; }
    if (teinte && teintes.murs[teinte]) { if (!faites[nom]) peints.murs.push({ m: faites[nom] = mur(teintes.murs[teinte]), cle: cle || teinte, teinte }); } else if (M[nom]) faites[nom] ||= M[nom](); else { console.warn('matière inconnue', nom); return; }
    o.material = faites[nom]; if (nom === 'stuc' || nom === 'd_voute') peints.hauts.push(o.material);
  });
}

/** teintes choisies : { murs: { <teinte d'origine, ou pièce>: <choisie> }, plafond, sol }, ce qui manque garde la couleur d'origine. */
function peindreTout(peints, salle, teintes, { murs: choix = {}, plafond, sol: parquet } = {}) {
  for (const { m, cle, teinte } of peints.murs) { const t = teintes.murs[choix[cle]] || teintes.murs[teinte]; m.color.set(t.couleur); const o = teintes.murs[teinte], r = o.images ? o.relief : t.relief; m.normalScale.set(r, r); m.roughness = o.images ? o.rugosite : t.rugosite; }
  for (const m of peints.hauts) m.color.set(teintes.plafonds[plafond]?.couleur || salle.stuc || 0xf0ece2);
  const nom = teintes.sols[parquet] ? parquet : salle.sol; if (peints.sol === nom) return; peints.sol = nom; sols.length = 0;
  for (const { o, faireSol } of peints.sols) { o.material = faireSol(nom); sols.push(o.material); } refleter();
}

/** Pose tous les éléments d'un musée composé. Renvoie ce qui se repeint, et le groupe à retirer pour reconstruire. */
async function batir(salle, teintes, charger) {
  const groupe = new THREE.Group(), poses = [], peints = { murs: [], hauts: [], sols: [] }, lots = Object.fromEntries(salle.zones.filter((z) => z.cle).map((z) => [z.cle, creerLot()])), v = new THREE.Vector3();
  const prets = await Promise.all(salle.elements.map((e) => charger(e.fichier))); caches.length = 0;
  salle.elements.forEach((e, i) => {
    const o = prets[i].clone(true), lumiere = e.genre === 'meuble' ? null : memoireLumiere(e.fichier); o.position.set(e.x, 0, e.z); o.rotation.y = e.tour; groupe.add(o); groupe.updateMatrixWorld(true); poses.push({ o, e, z: salle.zones.find((q) => q.cle === e.cle && e.cle) });
    habiller(o, salle, teintes, lumiere, peints, { lot: lots[e.cle] || (e.genre === 'meuble' ? lots[salle.zones.find((z) => z.cle && e.x > z.x[0] && e.x < z.x[1]).cle] : vide), cle: e.cle || (e.genre === 'passage' ? salle.zones.filter((z) => z.cle && z.x[1] < e.x).at(-1).cle : undefined) });
    o.traverse((m) => { // le dessin du sol continue d'une pièce à l'autre
      if (m.material?.name !== 'sol') return; m.geometry = m.geometry.clone(); m.userData.propre = true; const p = m.geometry.attributes.position, uv = new Float32Array(p.count * 2);
      for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k).applyMatrix4(m.matrixWorld); uv[2 * k] = v.x / 2.4; uv[2 * k + 1] = -v.z / 2.4; } m.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    });
    if (!e.ombre) return;
    const s = new THREE.Mesh(new THREE.PlaneGeometry(2 * e.ombre, 2 * e.ombre), new THREE.MeshBasicMaterial({ map: commune(`pieces/${e.fichier}/ombre.webp`, true), blending: THREE.MultiplyBlending, premultipliedAlpha: true, transparent: true, depthWrite: false, toneMapped: false }));
    s.rotation.x = -Math.PI / 2; s.position.y = 0.003; s.layers.set(HORS_REFLET); o.add(s);
  });
  return { groupe, peints, lots, poses };
}
const vide = creerLot();
const memoireLumiere = (fichier) => { const k = `lumiere ${fichier}`; if (!memoire.has(k)) { const t = texture(`pieces/${fichier}/lumiere.webp`, false, false); t.flipY = false; t.channel = 1; memoire.set(k, t); } return memoire.get(k); };

async function demarrer() {
  const gl = new GLTFLoader(avance); gl.setMeshoptDecoder(MeshoptDecoder);
  // l'adresse choisit une salle (?salle=) ou un accrochage précis (?scenographie=), qui nomme sa salle
  const propre = (v) => (v || '').replace(/[^\w-]/g, ''), [visites, ambiances] = await Promise.all([json('visites.json'), json('ambiances.json')]);
  recevoirCarnet(); addEventListener('hashchange', () => recevoirCarnet());
  // sans salle demandée, on retrouve son dernier musée
  const boite = collection(), dernierMien = ['salle', 'scenographie', 'mien'].some((k) => Q.has(k)) ? null : boite.liste()[0];
  const mien = Q.has('mien') ? boite.lire(propre(Q.get('mien'))) : dernierMien || null;
  if (dernierMien) { Q.set('mien', mien.id); history.replaceState(null, '', `?${Q}`); }
  const voulue = visites.find((v) => v.salle === propre(Q.get('salle'))) || visites[0];
  const fournie = mien || await json(`scenographies/${propre(Q.get('scenographie')) || voulue.scenographie}.json`), ici = `salles/${propre(fournie.salle)}`;
  $('titre').textContent = fournie.titre;
  const bati = !!fournie.batiment, [salle, teintes, cadres, modeles] = await Promise.all([bati ? {} : json(`${ici}/salle.json`), json('teintes.json'), chargerCadres(texture), bati ? json('pieces/pieces.json') : null]);
  if (bati) Object.assign(salle, composer(fournie.batiment, modeles));
  let peints, poses = [], groupe = null, faite = ''; const charges = new Map(); // pièces déjà reçues
  const charger = (f) => { if (!charges.has(f)) { const p = gl.loadAsync(`pieces/${f}/salle.glb`).then((g) => g.scene); p.catch(() => charges.delete(f)); charges.set(f, p); } return charges.get(f); };
  const ambiancer = () => { reglerSalle(salle.eclairage); scene.background.set(salle.eclairage?.fond || 0xa89e8d); };
  const peindre = (choix) => peindreTout(peints, salle, teintes, choix);
  /** Construit ou reconstruit le musée composé. Sans effet si rien n'a changé. */
  async function rebatir(batiment) {
    const s = signature(batiment); if (s === faite) return false;
    const neuve = composer(batiment, modeles), r = await batir(neuve, teintes, charger);
    if (groupe) { scene.remove(groupe); groupe.traverse((o) => { if (o.isMesh) { o.material.dispose(); if (o.userData.propre) o.geometry.dispose(); } }); }
    for (const k of Object.keys(salle)) delete salle[k]; Object.assign(salle, neuve, { lots: r.lots }); poses = r.poses; groupe = r.groupe; peints = r.peints; faite = s; scene.add(groupe); ambiancer(); return true;
  }
  if (bati) await rebatir(fournie.batiment);
  else {
    const gltf = await gl.loadAsync(`${ici}/salle.glb`), lumiere = texture(`${ici}/lumiere.webp`, false, false); lumiere.flipY = false; lumiere.channel = 1;
    peints = { murs: [], hauts: [], sols: [] }; ambiancer(); habiller(gltf.scene, salle, teintes, lumiere, peints); scene.add(gltf.scene);
  }
  peindre(mien?.teintes);
  const brute = (!mien && Q.has('locale') && relire(salle.id)) || fournie;
  const { scenographie, soucis } = verifier(brute, salle, cadres); soucis.forEach((s) => console.warn('scénographie :', s));
  const mur = creerAccrochage(scene, salle, cadres, () => (niveau ? Math.max(4, niveau.anisotropie) : 4));
  scenographie.oeuvres.forEach((o) => mur.accrocher(o)); mur.majLumieres();
  let fiches = {}, editeur = null;
  const visite = creerVisite(salle, $, { prise: { prendre: (x, y) => !!editeur?.prendre(x, y), glisser: (x, y) => editeur.glisser(x, y), lacher: () => editeur.lacher() }, surTape(x, y) { if (editeur?.actif) { editeur.taper(x, y); return; } const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), camera); const t = r.intersectObjects(scene.children, true)[0]?.object.userData.oeuvre; if (t && t === cible) ui.ouvrir(t, fiches[t.id]); } });
  const ui = creerInterface($, { visite, qualite, visites, salle, cadres, ambiances, boite, mien: mien && scenographie, json, editer });
  let cible = null; $('voir').addEventListener('click', () => { if (cible) ui.ouvrir(cible, fiches[cible.id]); });

  // le catalogue (titres, cartels, fiches) arrive à part : il ne retarde pas l'entrée dans la salle
  const catalogue = chargerCatalogue().then((f) => { fiches = f; for (const t of mur.liste) if (f[t.id]) mur.ecrireCartel(t, f[t.id]); affiche = null; }).catch(() => ui.dire('Catalogue indisponible : les fiches ne s’ouvriront pas.', 5000));
  const adresse = creerAdresses();
  async function montrer(t) { // image et cartel : la copie locale d'abord, sinon Wikimedia, de moins en moins grande
    if (fiches[t.id]) mur.ecrireCartel(t, fiches[t.id]);
    if (t.scene.image && await mur.image(t, t.scene.image)) return true;
    await catalogue; const url = fiches[t.id]?.imageUrl; if (!url) return false;
    for (const [l, pause] of [[1280, 1000], [960, 3000], [500, 0]]) {
      if (!mur.liste.includes(t)) return false; const a = await adresse(url);
      if (a && await mur.image(t, a.replace('/1280px-', `/${l}px-`))) return true; await new Promise((ok) => setTimeout(ok, pause));
    }
    ui.dire(`L’image de « ${fiches[t.id].titre} » n’a pas pu être chargée.`, 4500); return false;
  }
  // dans un long musée, seules les pièces proches gardent leurs images, et les petits objets lointains ne sont pas dessinés
  const rang = (x) => { const L = salle.zones.filter((z) => z.cle); let r = 0; L.forEach((z, i) => { if (x > z.x[0] - 0.3) r = i; }); return r; };
  let rangIci = -1; const occupes = new Set();
  const charge = async (t) => { if (occupes.has(t) || t.toile.material.map) return; occupes.add(t); try { await montrer(t); } finally { occupes.delete(t); } };
  function alentours(force) {
    const r = salle.batie ? rang(visite.x) : 0; if (r === rangIci && !force) return []; rangIci = r;
    return mur.liste.map((t) => { const d = salle.batie ? Math.abs(rang(t.centre.x) - r) : 0; if (d > 2 && mur.liste.length > 16) { mur.relacher(t); return null; } return charge(t); });
  }
  function masquer() { // ce que les portes cachent n'est pas dessiné
    const voit = regard(salle, visite.x, visite.z);
    for (const { o, e, z } of poses) o.visible = z ? voit(Math.max(z.x[0], Math.min(z.x[1], visite.x)), 0, 0.01) || voit(e.x, 0, (z.x[1] - z.x[0]) / 2) : voit(e.x, e.z, e.genre === 'passage' ? 1.8 : e.ombre);
    // vu exactement par la tranche, le mur d'une autre pièce peut percer devant le nôtre : on le repousse en profondeur
    for (const { o, z } of poses) if (z) { const ailleurs = visite.x < z.x[0] - 0.3 || visite.x > z.x[1] + 0.3; if (o.userData.ailleurs !== ailleurs) { o.userData.ailleurs = ailleurs; o.traverse((m) => { if (/^mur/.test(m.material?.name || m.name)) { m.material.polygonOffset = ailleurs; m.material.polygonOffsetFactor = m.material.polygonOffsetUnits = 1; } }); } }
    for (const t of mur.liste) { t.groupe.visible = voit(t.centre.x, t.centre.z, Math.max(0.4, t.demiL + 0.35)); t.cartel.visible = Math.abs(t.centre.x - visite.x) < 16; t.projecteur.visible = t.cartel.visible && t.groupe.visible; }
  }
  const images = Promise.all(alentours(true));
  function photographier() { const pm = new THREE.PMREMGenerator(renderer), avant = scene.environment; scene.environment = pm.fromScene(scene, 0.01, 0.05, 40, { position: new THREE.Vector3(0, 1.7, 0) }).texture; avant?.dispose(); pm.dispose(); } // reflets : la salle photographiée par elle-même
  async function editer() {
    await catalogue; if (!Object.keys(fiches).length) return;
    if (!editeur) {
      const fournies = {}; // nos copies locales : image, dimensions vérifiées
      await Promise.all(visites.map(async (v) => { for (const o of (await json(`scenographies/${v.scenographie}.json`)).oeuvres) if (o.image) fournies[o.id] = o; }));
      scenographie.teintes ||= {}; scenographie.teintes.murs ||= {};
      editeur = creerEditeur($, { salle, cadres, teintes, ambiances, mur, visite, camera, scene, peindre, modeles, rebatir, photographier, decaler, dire: ui.dire, musique: ui.musique, montrer: charge, alentours }, scenographie, boite, Object.values(fiches), fournies);
      $('edt').addEventListener('click', () => { editeur.sortir(); const p = new URLSearchParams(location.search); p.delete('editer'); history.replaceState(null, '', `?${p}`); affiche = null; ui.dire('C’est enregistré. Touche « Modifier » pour le retoucher quand tu veux.', 4500); });
    }
    editeur.entrer();
  }
  await new Promise((ok) => { if (textures.every((t) => t.image)) ok(); else avance.onLoad = ok; setTimeout(ok, 15000); });

  photographier(); qualite.demarrer(); await renderer.compileAsync(scene, camera);

  let dernier = performance.now(), affiche = null; const mesure = Q.has('mesure'); $('mesure').hidden = !mesure; let tm = 0;
  function image(now) {
    const reel = (now - dernier) / 1000; dernier = now; visite.pas(Math.min(0.05, reel)); if (editeur?.actif) editeur.pas(Math.min(0.05, reel));
    if (salle.batie) { alentours(); masquer(); }
    camera.position.set(visite.x, salle.yeux, visite.z); camera.rotation.set(visite.pitch, visite.yaw, 0);
    cible = visite.proche(mur.liste); const id = cible && !visite.fige && !editeur?.actif ? cible.id : '';
    if (id !== affiche) { affiche = id; $('voir').classList.toggle('vu', !!id); if (id) { $('vt').textContent = fiches[id]?.titre || ''; $('va').textContent = fiches[id]?.artiste || ''; } }
    renderer.info.reset(); if (niveau.reflet) reflet.rendre(renderer, scene, camera, caches); renderer.render(scene, camera);
    qualite.image(reel);
    if (mesure && now - tm > 1000) { tm = now; const r = renderer.info.render, o = performance.getEntriesByType('resource').reduce((s, e) => s + (e.encodedBodySize || 0), 0); $('mesure').textContent = `${Math.round(qualite.ips) || '…'} images/s · qualité ${niveau.nom.toLowerCase()} · ${r.calls} dessins · ${Math.round(r.triangles / 1000)} k triangles · ${(o / 1e6).toFixed(1)} Mo`; }
    requestAnimationFrame(image);
  }
  requestAnimationFrame(image); $('accueil').classList.add('fini'); ui.dire(matchMedia('(pointer: coarse)').matches ? 'Manette pour avancer, glisse pour regarder' : 'Flèches ou ZQSD pour avancer, glisse pour regarder', 5000);
  relierApplication($, () => editeur?.retourner() || ui.retourner());
  if (Q.has('creer')) { Q.delete('creer'); history.replaceState(null, '', `?${Q}`); if (!mien) ui.creer(); } // l'application ouvre « Mon musée » alors qu'il n'y en a pas encore
  window.musee = { visite, mur, scene, renderer, qualite, scenographie, images, catalogue, THREE, camera, get editeur() { return editeur; } };
  if (Q.has('mien') && !mien) ui.dire('Ce musée n’est pas enregistré sur cet appareil.', 6000); else if (mien && Q.has('editer')) await editer();
}
demarrer().catch((e) => { console.error(e); $('etat').textContent = `La salle n’a pas pu se charger (${e.message}). Recharge la page.`; });
