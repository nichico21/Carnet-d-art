// Cadres : un profil par famille (cadres.json), coupé d'onglet et ajusté à chaque format.
import * as THREE from 'three';
import { eclairer } from './lumiere.js';

const LONGUEUR = 0.25; // mètres couverts par une image de dorure

function matiere(nom, d, texture, lot) {
  if (d.couleur) return eclairer(new THREE.MeshStandardMaterial({ color: d.couleur, roughness: d.rugosite, metalness: d.metal || 0, envMapIntensity: d.metal ? 1.6 : 1 }), { fixe: 0.62, lot });
  const m = new THREE.MeshStandardMaterial({
    map: texture(`matieres/cadre_${nom}.webp`, true), normalMap: texture(`matieres/cadre_${nom}_normale.webp`), roughness: 1, metalness: 1, envMapIntensity: 1.6,
  });
  m.roughnessMap = m.metalnessMap = texture(`matieres/cadre_${nom}_orm.webp`);
  return eclairer(m, { fixe: 0.62, lot });
}

export async function chargerCadres(texture) {
  const defs = await (await fetch('cadres.json', { cache: 'no-cache' })).json();
  for (const [nom, d] of Object.entries(defs)) {
    d.largeur = d.section[d.section.length - 1][0];
    d.profondeur = Math.max(...d.section.map((p) => p[1]));
    const faites = new Map(); // créées au premier accrochage : une salle ne charge que les cadres qu'elle montre
    d.materiau = (lot) => { if (!faites.has(lot)) faites.set(lot, matiere(nom, d, texture, lot)); return faites.get(lot); };
  }
  return defs;
}

/** Géométrie d'un cadre autour d'une œuvre de l × h mètres, centrée, face vers +z. */
export function geometrieCadre(def, l, h) {
  const S = def.section, arc = [0];
  for (let i = 1; i < S.length; i++) arc.push(arc[i - 1] + Math.hypot(S[i][0] - S[i - 1][0], S[i][1] - S[i - 1][1]));
  const T = arc[arc.length - 1], pos = [], nor = [], uv = [], idx = [];
  const nf = []; // normale de chaque segment du profil, dans le plan (saillie, z)
  for (let i = 0; i < S.length - 1; i++) { const a = S[i + 1][0] - S[i][0], b = S[i + 1][1] - S[i][1], n = Math.hypot(a, b); nf.push([-b / n, a / n]); }
  const cotes = [[1, 0, 0, -1, l, h], [0, 1, 1, 0, h, l], [-1, 0, 0, 1, l, h], [0, -1, -1, 0, h, l]]; // direction, extérieur, longueur, autre
  for (const [dx, dy, ox, oy, lg, au] of cotes) {
    for (let i = 0; i < S.length - 1; i++) {
      const b = pos.length / 3;
      for (const k of [i, i + 1]) {
        const [s, z] = S[k], vo = nf[k === i ? i - 1 : i + 1]; let n = nf[i];
        if (vo && vo[0] * n[0] + vo[1] * n[1] > 0.55) { n = [n[0] + vo[0], n[1] + vo[1]]; const q = Math.hypot(...n); n = [n[0] / q, n[1] / q]; }
        for (const e of [-1, 1]) {
          const t = e * (lg / 2 + s), r = au / 2 + s;
          pos.push(dx * t + ox * r, dy * t + oy * r, z); nor.push(ox * n[0], oy * n[0], n[1]); uv.push((t + lg / 2) / LONGUEUR, 1 - arc[k] / T);
        }
      }
      idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
