// Accrochage : œuvre, cadre, cartel, projecteur. Chaque œuvre est un objet indépendant et déplaçable.
import * as THREE from 'three';
import { geometrieCadre } from './cadres.js';
import { COMMUN, eclairer, majLumieres } from './lumiere.js';
import { recul } from './scenographie.js';

export const HORS_REFLET = 1; // calque des petits objets qui ne se voient pas dans le parquet
const nettoyer = (v) => (v && !/à compléter|non déterminé|^http/i.test(v) ? v : '');

/** Tout le catalogue, par identifiant. */
export async function chargerCatalogue() {
  const j = await (await fetch('../../data/artworks.json')).json(), r = {};
  for (const a of j.ARTWORKS) r[a.id] = { ...a, ville: nettoyer(a.ville), pays: nettoyer(a.pays), mouvement: nettoyer(a.mouvement), lieuConservation: nettoyer(a.lieuConservation), technique: nettoyer(a.technique) };
  return r;
}

export function creerAccrochage(scene, salle, cadres, anisotropie) {
  const liste = [], repere = new THREE.Matrix4(), chargeur = new THREE.TextureLoader(); chargeur.setCrossOrigin('anonymous');
  const carte = new THREE.BoxGeometry(1, 1, 0.006), parLot = new Map();
  const lotDe = (s) => salle.lots?.[salle.murs[s.mur].salle] || COMMUN;
  const matieres = (lot) => { // cartel et projecteur : mêmes matières pour toutes les œuvres d'une pièce
    if (!parLot.has(lot)) parLot.set(lot, { tranche: eclairer(new THREE.MeshStandardMaterial({ color: 0xe9e4d8, roughness: 0.8 }), { fixe: 0.72, lot }), blanc: eclairer(new THREE.MeshStandardMaterial({ color: 0xd9d4c9, roughness: 0.55 }), { fixe: 0.5, lot }) });
    return parLot.get(lot);
  };
  const papier = (lot) => eclairer(new THREE.MeshStandardMaterial({ color: 0xf3efe6, roughness: 0.85 }), { fixe: 0.72, lot });
  const corps = new THREE.CylinderGeometry(0.036, 0.036, 0.15, 20); corps.rotateX(Math.PI / 2); corps.translate(0, 0, 0.03);
  const verre = new THREE.CircleGeometry(0.029, 20); verre.translate(0, 0, 0.1055);
  const tige = new THREE.CylinderGeometry(0.009, 0.009, 0.1, 8);
  const mVerre = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 2.9, 2.2) });

  function murDe(nom) {
    const m = salle.murs[nom], n = new THREE.Vector3(...m.normale), d = new THREE.Vector3(n.z, 0, -n.x);
    return { o: new THREE.Vector3(...m.origine), n, d, plafond: m.plafond || m.hauteur, rail: m.rail };
  }

  /** Replace une œuvre d'après sa fiche de scénographie : à rappeler après un déplacement. */
  function placer(t) {
    const s = t.scene, m = murDe(s.mur), lot = lotDe(s);
    if (t.lot !== lot) { // l'œuvre change de pièce : ses matières suivent les projecteurs de la nouvelle
      const p = papier(lot), q = matieres(lot), a = t.face.material; p.map = a.map; p.color.copy(a.color); a.dispose(); t.face.material = p; t.fond.material = q.tranche; t.tete.material = t.tige.material = q.blanc; t.cadre.material = cadres[s.cadre].materiau(lot); t.lot = lot;
    }
    t.normale = m.n; t.droite = m.d; t.demiL = s.largeur / 2 + cadres[s.cadre].largeur; t.demiH = s.hauteur / 2 + cadres[s.cadre].largeur;
    t.centre = m.o.clone().addScaledVector(m.d, s.x).setY(s.y); t.lumiere = s.lumiere * 1.1;
    t.source = m.o.clone().addScaledVector(m.d, s.x).addScaledVector(m.n, m.rail).setY(m.plafond - 0.16);
    t.groupe.position.copy(t.centre).addScaledVector(m.n, recul(salle.murs[s.mur], s, cadres[s.cadre].largeur)); t.groupe.rotation.set(0, Math.atan2(m.n.x, m.n.z), 0); t.pivot.rotation.z = -THREE.MathUtils.degToRad(s.rotation);
    t.cartel.position.set(t.demiL + 0.17, Math.max(-t.demiH + 0.06, 1.18 - s.y), 0.004);
    t.projecteur.position.copy(t.source); t.projecteur.children[0].lookAt(t.centre); t.projecteur.visible = salle.eclairage?.projecteurs !== false;
  }

  function accrocher(s) {
    const g = new THREE.Group(), pivot = new THREE.Group(), def = cadres[s.cadre], lot = lotDe(s), { tranche, blanc } = matieres(lot);
    const mat = new THREE.MeshBasicMaterial({ color: 0x8d867a, toneMapped: false });
    const toile = new THREE.Mesh(new THREE.PlaneGeometry(s.largeur + 0.004, s.hauteur + 0.004), mat); toile.position.z = def.section[0][1];
    const cadre = new THREE.Mesh(geometrieCadre(def, s.largeur, s.hauteur), def.materiau(lot));
    pivot.add(toile, cadre); g.add(pivot);
    const cartel = new THREE.Group(), fond = new THREE.Mesh(carte, tranche), face = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), papier(lot));
    fond.scale.set(0.17, 0.115, 1); face.scale.set(0.168, 0.113, 1); face.position.z = 0.0034; cartel.add(fond, face); g.add(cartel);
    const projecteur = new THREE.Group(), tete = new THREE.Group(), b = new THREE.Mesh(tige, blanc), c = new THREE.Mesh(corps, blanc); b.position.y = 0.09;
    tete.add(c, new THREE.Mesh(verre, mVerre)); projecteur.add(tete, b);
    for (const o of [cartel, projecteur]) o.traverse((e) => e.layers.set(HORS_REFLET));
    scene.add(g, projecteur);
    const t = { id: s.id, scene: s, forme: forme(s), groupe: g, pivot, toile, cadre, cartel, fond, face, projecteur, tete: c, tige: b, lot };
    toile.userData.oeuvre = t; cadre.userData.oeuvre = t; liste.push(t); placer(t); return t;
  }

  const forme = (s) => `${s.cadre} ${s.hauteur} ${s.largeur}`; // ce qui oblige à refaire toile et cadre
  /** Après un changement de cadre ou de taille. */
  function refaire(t) {
    const s = t.scene, def = cadres[s.cadre]; t.toile.geometry.dispose(); t.cadre.geometry.dispose();
    t.toile.geometry = new THREE.PlaneGeometry(s.largeur + 0.004, s.hauteur + 0.004); t.toile.position.z = def.section[0][1];
    t.cadre.geometry = geometrieCadre(def, s.largeur, s.hauteur); t.cadre.material = def.materiau(lotDe(s)); t.forme = forme(s); placer(t);
  }

  function decrocher(t) {
    scene.remove(t.groupe, t.projecteur); liste.splice(liste.indexOf(t), 1);
    for (const m of [t.toile, t.face]) { m.material.map?.dispose(); m.material.dispose(); m.geometry.dispose(); } t.cadre.geometry.dispose();
  }

  function image(t, url) {
    return new Promise((ok) => chargeur.load(url, (tx) => {
      tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = anisotropie();
      // l'image couvre la toile aux dimensions réelles : on rogne le léger surplus plutôt que de déformer
      const k = (tx.image.width / tx.image.height) / (t.scene.largeur / t.scene.hauteur);
      if (k > 1) { tx.repeat.x = 1 / k; tx.offset.x = (1 - 1 / k) / 2; } else { tx.repeat.y = k; tx.offset.y = (1 - k) / 2; }
      t.toile.material.map = tx; t.toile.material.color.set(0xf6f3ee); t.toile.material.needsUpdate = true; t.image = url; ok(true);
    }, undefined, () => ok(false)));
  }

  function ecrireCartel(t, a) {
    const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 672; c.height = 452;
    x.fillStyle = '#f6f2ea'; x.fillRect(0, 0, 672, 452); x.fillStyle = '#0f0d0b';
    const lignes = (texte, police, y, pas, max) => {
      x.font = police; let l = ''; const r = [];
      for (const m of texte.split(' ')) { if (l && x.measureText(`${l} ${m}`).width > 580) { r.push(l); l = m; } else l = l ? `${l} ${m}` : m; }
      r.push(l); r.slice(0, max).forEach((q, i) => x.fillText(i === max - 1 && r.length > max ? `${q}…` : q, 46, y + i * pas)); return y + Math.min(r.length, max) * pas;
    };
    let y = lignes(a.artiste, '600 42px Georgia, serif', 86, 48, 1); y = lignes(a.titre, 'italic 40px Georgia, serif', y + 14, 46, 2);
    x.fillStyle = '#3b3630'; y = lignes(String(a.annee || ''), '32px Georgia, serif', y + 10, 40, 1);
    if (a.technique) y = lignes(a.technique[0].toUpperCase() + a.technique.slice(1), '28px Georgia, serif', y + 6, 36, 1);
    if (a.lieuConservation) lignes(a.lieuConservation, '28px Georgia, serif', y, 36, 1);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = anisotropie();
    t.face.material.map = tx; t.face.material.color.set(0xffffff); t.face.material.needsUpdate = true;
  }

  function majToutes() {
    const marge = salle.eclairage?.marge; if (!salle.lots) { majLumieres(liste, marge); return; }
    for (const [cle, lot] of Object.entries(salle.lots)) majLumieres(liste.filter((t) => salle.murs[t.scene.mur].salle === cle), marge, lot);
  }
  /** Rend la mémoire d'une image ; la toile redevient unie. */
  function relacher(t) { const m = t.toile.material; if (!m.map) return; m.map.dispose(); m.map = null; m.color.set(0x8d867a); m.needsUpdate = true; t.image = null; }

  return { liste, relacher, accrocher, decrocher, refaire, forme, placer, image, ecrireCartel, majLumieres: majToutes };
}
