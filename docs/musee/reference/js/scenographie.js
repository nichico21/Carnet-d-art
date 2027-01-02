// Scénographie : quelles œuvres, sur quel mur, où, dans quel cadre. C'est le fichier que l'éditeur écrira.
//
// { version: 1, salle: "classique-ivoire", titre: "…",
//   oeuvres: [{ id: "Q…", mur: "ivoire-nord", x: -1.7, y: 1.6, rotation: 0, hauteur: 0.56, largeur: 0.46, cadre: "dore", lumiere: 1, image: "…" }] }
//
// x : mètres depuis le milieu du mur, vers la droite quand on le regarde. y : hauteur du centre de l'œuvre.
// hauteur et largeur : mètres, sans le cadre. rotation : degrés. image : facultative (copie locale), sinon celle du catalogue.

export const VERSION = 1;
export const MAX_TOTAL = 36; // dans un musée composé, toutes pièces confondues
export const MAX_OEUVRES = 12; // projecteurs calculés en même temps dans les matières
const nombre = (v, defaut) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : defaut);

/** Vérifie et complète une scénographie ; renvoie aussi la liste lisible des problèmes. */
export function verifier(brut, salle, cadres) {
  const soucis = [], oeuvres = [];
  for (const o of brut.oeuvres || []) {
    const mur = salle.murs[o.mur];
    if (!o.id || !mur) { soucis.push(`${o.id || 'œuvre sans identifiant'} : mur « ${o.mur} » inconnu`); continue; }
    const cadre = cadres[o.cadre] ? o.cadre : Object.keys(cadres)[0], e = cadres[cadre].largeur;
    const h = nombre(o.hauteur, 0), l = nombre(o.largeur, 0);
    if (!(h > 0.03 && l > 0.03)) { soucis.push(`${o.id} : dimensions manquantes`); continue; }
    const mx = mur.longueur / 2 - l / 2 - e, [bas, haut] = mur.accroche;
    if (mx < 0 || h + 2 * e > haut - bas) { soucis.push(`${o.id} : trop grande pour le mur`); continue; }
    const x = Math.max(-mx, Math.min(mx, nombre(o.x, 0))), y = Math.max(bas + h / 2 + e, Math.min(haut - h / 2 - e, nombre(o.y, 1.6)));
    if ((mur.ouvertures || []).some((p) => Math.abs(p.x - x) < (p.largeur + l) / 2 + e)) { soucis.push(`${o.id} : devant un passage`); continue; }
    const n = { id: o.id, mur: o.mur, x, y, rotation: nombre(o.rotation, 0), hauteur: h, largeur: l, cadre, lumiere: Math.max(0, Math.min(2, nombre(o.lumiere, 1))) };
    if (o.image) n.image = o.image;
    if (o.taille) n.taille = o.taille; // « estimee » (dimensions inconnues) ou « reduite » (trop grande pour le mur)
    for (const p of oeuvres) if (p.mur === n.mur && Math.abs(p.x - x) < (p.largeur + l) / 2 + e + cadres[p.cadre].largeur && Math.abs(p.y - y) < (p.hauteur + h) / 2 + e + cadres[p.cadre].largeur) soucis.push(`${n.id} et ${p.id} se chevauchent`);
    const bords = (mur.panneaux || []).flatMap((p) => [p.x - p.largeur / 2, p.x + p.largeur / 2]);
    if (bords.some((b) => Math.abs(b - x) < l / 2 + e)) soucis.push(`${n.id} : à cheval sur une moulure`);
    oeuvres.push(n);
  }
  for (const q of salle.batie ? salle.zones.filter((z) => z.cle).map((z) => z.cle) : ['']) {
    const n = oeuvres.filter((o) => !q || salle.murs[o.mur].salle === q).length; if (n > MAX_OEUVRES) soucis.push(`${n} œuvres : seules les ${MAX_OEUVRES} premières auront leur projecteur`);
  }
  const s = { version: VERSION, salle: salle.id, titre: brut.titre || '', oeuvres };
  for (const k of ['id', 'nom', 'teintes', 'musique', 'batiment']) if (brut[k] !== undefined) s[k] = brut[k]; // musées composés dans l'éditeur, voir collection.js
  return { scenographie: s, soucis };
}

/**
 * Mètres dont une œuvre s'écarte du mur pour passer devant les moulures au lieu d'être traversée par elles.
 * Reliefs et hauteurs : CIMAISE et PANNEAU dans scripts/musee/modules.py et salle.py.
 */
export function recul(mur, o, cadre) {
  const l = o.largeur / 2 + cadre, h = o.hauteur / 2 + cadre, ancien = mur.accroche[0] > 0.3; // salle classique : cimaise à 0,78 m
  if (ancien && o.y - h < 0.84) return 0.048;
  const montants = (mur.panneaux || []).flatMap((p) => [[p.x - p.largeur / 2, p.x - p.largeur / 2 + 0.07], [p.x + p.largeur / 2 - 0.07, p.x + p.largeur / 2]]);
  return montants.some(([a, b]) => o.x + l > a && o.x - l < b) || (montants.length && (o.y - h < 1.02 || o.y + h > mur.hauteur - 0.95)) ? 0.032 : 0;
}

export const serialiser = (s) => JSON.stringify({ ...s, oeuvres: s.oeuvres.map((o) => ({ ...o, x: +o.x.toFixed(3), y: +o.y.toFixed(3) })) }, null, 2);

const cle = (salle) => `musee.scenographie.${salle}`;
export function enregistrer(s) { try { localStorage.setItem(cle(s.salle), serialiser(s)); return true; } catch (e) { return false; } }
export function relire(salle) { try { return JSON.parse(localStorage.getItem(cle(salle))); } catch (e) { return null; } }
export function oublier(salle) { try { localStorage.removeItem(cle(salle)); } catch (e) { /* rien à oublier */ } }
