import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { eclairer, reglerSalle } from './lumiere.js';
import { creerReflet } from './reflet.js';
import { chargerCadres } from './cadres.js';
import { verifier, relire } from './scenographie.js';
import { chargerCatalogue, creerAccrochage, HORS_REFLET } from './oeuvres.js';
import { creerQualite } from './qualite.js';
import { creerVisite } from './visite.js';
import { creerInterface } from './interface.js';
import { collection, recevoirCarnet } from './collection.js';
import { creerAdresses } from './images.js';
import { creerEditeur } from './editeur.js';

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

let niveau, sol, decalage = 0; const caches = [];
function refleter() { if (!sol || !niveau) return; sol.defines = { ...sol.defines }; if (niveau.reflet) sol.defines.REFLET = ''; else delete sol.defines.REFLET; sol.needsUpdate = true; }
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

function habiller(gltf, salle, teintes, lumiere) {
  const S = (o) => new THREE.MeshStandardMaterial(o), lisse = { sommets: salle.echelleLumiere }, platre = () => repeter(texture('matieres/platre_normale.webp'), 0.55);
  const carte = (o) => S({ ...o, lightMap: lumiere, lightMapIntensity: PLAFOND_LUM * Math.PI });
  const sols = {}; const faireSol = (nom) => { if (sols[nom]) return sols[nom]; const ts = teintes.sols[nom], image = ts.images || 'parquet', auSol = (suite, couleur) => repeter(texture(`matieres/${image}${suite}.webp`, couleur), ts.repetition || 1);
    return (sols[nom] = eclairer(carte({ color: ts.couleur, map: auSol('', true), normalMap: auSol('_normale'), roughnessMap: auSol('_rugosite'), roughness: ts.rugosite || 1 }), { reflet, brillance: ts.brillance })); };
  sol = faireSol(salle.sol);
  const cuir = () => ({ normalMap: repeter(texture('matieres/cuir_normale.webp'), 1.6), roughnessMap: repeter(texture('matieres/cuir_rugosite.webp'), 1.6) });
  const marbre = (nom, rough) => { const f = (x) => { const t = texture(x); t.flipY = false; return t; }; const c = texture(`matieres/${nom}.webp`, true); c.flipY = false; return S({ map: c, normalMap: f(`matieres/${nom}_normale.webp`), roughness: rough }); };
  const stuc = salle.stuc || 0xf0ece2;
  // les matières ne sont créées que si la salle s'en sert
  const M = {
    sol: () => sol,
    stuc: () => eclairer(carte({ color: stuc, roughness: 0.8 })),
    d_stuc: () => eclairer(S({ color: stuc, roughness: 0.58 }), { ...lisse, mur: true }),
    d_fer: () => eclairer(S({ color: 0x55524d, roughness: 0.5, metalness: 0.3 }), lisse),
    d_cuir: () => eclairer(S({ color: 0x3a2a22, ...cuir(), roughness: 0.95 }), lisse),
    d_bronze: () => eclairer(S({ color: 0x4a3d2c, roughness: 0.42, metalness: 0.75 }), lisse),
    d_bois: () => eclairer(S({ map: texture('matieres/chene.webp', true), normalMap: texture('matieres/chene_normale.webp'), roughnessMap: texture('matieres/chene_rugosite.webp'), roughness: 1 }), lisse),
    d_ombre: () => eclairer(S({ color: 0x1b1a19, roughness: 0.95 }), lisse),
    d_or: () => new THREE.MeshBasicMaterial({ color: new THREE.Color(1.15, 0.72, 0.32) }),
    d_etoile: () => new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.32, 1.05) }),
    d_socle: () => eclairer(S({ color: 0xded9cc, roughness: 0.62 }), lisse),
    d_sculpture_marble_bust_01: () => eclairer(marbre('marble_bust_01', 0.55), lisse),
    d_sculpture_horse_statue_01: () => eclairer(marbre('horse_statue_01', 0.5), lisse),
    verre: () => new THREE.MeshBasicMaterial({ color: new THREE.Color(2.3, 2.42, 2.55) }),
  };
  const mur = (t) => eclairer(carte({ color: t.couleur, normalMap: platre(), normalScale: new THREE.Vector2(t.relief, t.relief), roughness: t.rugosite }), { mur: true });
  const murs = {}, hauts = []; // matières repeintes par l'éditeur
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return; const nom = o.material.name, t = nom.startsWith('mur_') && teintes.murs[nom.slice(4)];
    if (t) { const k = nom.slice(4); o.material = murs[k] ||= mur(t); } else if (M[nom]) o.material = M[nom](); else console.warn('matière inconnue', nom);
    if (o.material === sol) caches.push(o); if (nom === 'stuc') hauts.push(o.material);
  });
  scene.add(gltf.scene);
  /** teintes : { murs: { <d'origine>: <choisie> }, plafond, sol }, ce qui manque garde la couleur d'origine. */
  return function peindre({ murs: choix = {}, plafond, sol: parquet } = {}) {
    for (const [k, m] of Object.entries(murs)) { const t = teintes.murs[choix[k]] || teintes.murs[k]; m.color.set(t.couleur); m.normalScale.set(t.relief, t.relief); m.roughness = t.rugosite; }
    for (const m of hauts) m.color.set(teintes.plafonds[plafond]?.couleur || stuc);
    const s = faireSol(teintes.sols[parquet] ? parquet : salle.sol); if (s !== sol) { sol = s; for (const o of caches) o.material = s; refleter(); }
  };
}

async function demarrer() {
  const gl = new GLTFLoader(avance); gl.setMeshoptDecoder(MeshoptDecoder);
  // l'adresse choisit une salle (?salle=) ou un accrochage précis (?scenographie=), qui nomme sa salle
  const propre = (v) => (v || '').replace(/[^\w-]/g, ''), visites = await json('visites.json');
  recevoirCarnet(); addEventListener('hashchange', () => recevoirCarnet());
  // sans salle demandée, on retrouve son dernier musée
  const boite = collection(), dernierMien = ['salle', 'scenographie', 'mien'].some((k) => Q.has(k)) ? null : boite.liste()[0];
  const mien = Q.has('mien') ? boite.lire(propre(Q.get('mien'))) : dernierMien || null;
  if (dernierMien) { Q.set('mien', mien.id); history.replaceState(null, '', `?${Q}`); }
  const voulue = visites.find((v) => v.salle === propre(Q.get('salle'))) || visites[0];
  const fournie = mien || await json(`scenographies/${propre(Q.get('scenographie')) || voulue.scenographie}.json`), ici = `salles/${propre(fournie.salle)}`;
  $('titre').textContent = fournie.titre;
  const lumiere = texture(`${ici}/lumiere.webp`, false, false); lumiere.flipY = false; lumiere.channel = 1;
  const [salle, teintes, gltf, cadres] = await Promise.all([json(`${ici}/salle.json`), json('teintes.json'), gl.loadAsync(`${ici}/salle.glb`), chargerCadres(texture)]);
  reglerSalle(salle.eclairage); if (salle.eclairage?.fond) scene.background.set(salle.eclairage.fond);
  const peindre = habiller(gltf, salle, teintes, lumiere); if (mien) peindre(mien.teintes);
  const brute = (!mien && Q.has('locale') && relire(salle.id)) || fournie;
  const { scenographie, soucis } = verifier(brute, salle, cadres); soucis.forEach((s) => console.warn('scénographie :', s));
  const mur = creerAccrochage(scene, salle, cadres, () => (niveau ? Math.max(4, niveau.anisotropie) : 4));
  scenographie.oeuvres.forEach((o) => mur.accrocher(o)); mur.majLumieres();
  let fiches = {}, editeur = null;
  const visite = creerVisite(salle, $, { prise: { prendre: (x, y) => !!editeur?.prendre(x, y), glisser: (x, y) => editeur.glisser(x, y), lacher: () => editeur.lacher() }, surTape(x, y) { if (editeur?.actif) { editeur.taper(x, y); return; } const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), camera); const t = r.intersectObjects(scene.children, true)[0]?.object.userData.oeuvre; if (t && t === cible) ui.ouvrir(t, fiches[t.id]); } });
  const ui = creerInterface($, { visite, qualite, visites, salle, cadres, boite, mien: mien && scenographie, json, editer });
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
  const images = Promise.all(mur.liste.map(montrer));
  async function editer() {
    await catalogue; if (!Object.keys(fiches).length) return;
    if (!editeur) {
      const fournies = {}; // nos copies locales : image, dimensions vérifiées
      await Promise.all(visites.map(async (v) => { for (const o of (await json(`scenographies/${v.scenographie}.json`)).oeuvres) if (o.image) fournies[o.id] = o; }));
      scenographie.teintes ||= {}; scenographie.teintes.murs ||= {};
      editeur = creerEditeur($, { salle, cadres, teintes, mur, visite, camera, scene, peindre, decaler, dire: ui.dire, musique: ui.musique, montrer }, scenographie, boite, Object.values(fiches), fournies);
      $('edt').addEventListener('click', () => { editeur.sortir(); const p = new URLSearchParams(location.search); p.delete('editer'); history.replaceState(null, '', `?${p}`); affiche = null; ui.dire('C’est enregistré. Touche « Modifier » pour le retoucher quand tu veux.', 4500); });
    }
    editeur.entrer();
  }
  await new Promise((ok) => { if (textures.every((t) => t.image)) ok(); else avance.onLoad = ok; setTimeout(ok, 15000); });

  const pm = new THREE.PMREMGenerator(renderer); // reflets : la salle photographiée par elle-même
  scene.environment = pm.fromScene(scene, 0.01, 0.05, 40, { position: new THREE.Vector3(0, 1.7, 0) }).texture;
  qualite.demarrer(); await renderer.compileAsync(scene, camera);

  let dernier = performance.now(), affiche = null; const mesure = Q.has('mesure'); $('mesure').hidden = !mesure; let tm = 0;
  function image(now) {
    const reel = (now - dernier) / 1000; dernier = now; visite.pas(Math.min(0.05, reel)); if (editeur?.actif) editeur.pas(Math.min(0.05, reel));
    camera.position.set(visite.x, salle.yeux, visite.z); camera.rotation.set(visite.pitch, visite.yaw, 0);
    cible = visite.proche(mur.liste); const id = cible && !visite.fige && !editeur?.actif ? cible.id : '';
    if (id !== affiche) { affiche = id; $('voir').classList.toggle('vu', !!id); if (id) { $('vt').textContent = fiches[id]?.titre || ''; $('va').textContent = fiches[id]?.artiste || ''; } }
    renderer.info.reset(); if (niveau.reflet) reflet.rendre(renderer, scene, camera, caches); renderer.render(scene, camera);
    qualite.image(reel);
    if (mesure && now - tm > 1000) { tm = now; const r = renderer.info.render, o = performance.getEntriesByType('resource').reduce((s, e) => s + (e.encodedBodySize || 0), 0); $('mesure').textContent = `${Math.round(qualite.ips) || '…'} images/s · qualité ${niveau.nom.toLowerCase()} · ${r.calls} dessins · ${Math.round(r.triangles / 1000)} k triangles · ${(o / 1e6).toFixed(1)} Mo`; }
    requestAnimationFrame(image);
  }
  requestAnimationFrame(image); $('accueil').classList.add('fini'); ui.dire(matchMedia('(pointer: coarse)').matches ? 'Manette pour avancer, glisse pour regarder' : 'Flèches ou ZQSD pour avancer, glisse pour regarder', 5000);
  window.musee = { visite, mur, scene, renderer, qualite, scenographie, images, catalogue, THREE, camera, get editeur() { return editeur; } };
  if (Q.has('mien') && !mien) ui.dire('Ce musée n’est pas enregistré sur cet appareil.', 6000); else if (mien && Q.has('editer')) await editer();
}
demarrer().catch((e) => { console.error(e); $('etat').textContent = `La salle n’a pas pu se charger (${e.message}). Recharge la page.`; });
