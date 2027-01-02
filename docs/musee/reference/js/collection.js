// Mes musées : enregistrés sur l'appareil, et règles d'accrochage utilisées par l'éditeur. Aucun affichage ici.
//
// Un musée est une scénographie (voir scenographie.js) avec en plus :
// { id, nom, teintes: { murs: { <teinte d'origine>: <teinte choisie> }, plafond, sol } }
import { MAX_OEUVRES, MAX_TOTAL, recul, serialiser } from './scenographie.js';

const CLE = 'musee.miens';
const lireTout = (boite) => { try { return JSON.parse(boite.getItem(CLE)) || {}; } catch (e) { return {}; } };

export function collection(boite = globalThis.localStorage) {
  const ecrire = (tout) => { try { boite.setItem(CLE, JSON.stringify(tout)); return true; } catch (e) { return false; } };
  return {
    liste: () => Object.values(lireTout(boite)).sort((a, b) => (b.modifie || 0) - (a.modifie || 0)),
    lire: (id) => lireTout(boite)[id] || null,
    enregistrer(m) { const tout = lireTout(boite); tout[m.id] = { ...JSON.parse(serialiser(m)), modifie: Date.now() }; return ecrire(tout); },
    supprimer(id) { const tout = lireTout(boite); delete tout[id]; return ecrire(tout); },
  };
}

/** Mes musées sous forme de texte, pour passer du navigateur à l'application ou d'un téléphone à l'autre. */
export const exporter = (liste) => JSON.stringify({ carnet: 'musees', version: 1, musees: liste });
/** Les musées d'un texte copié ; lève une erreur si ce n'en est pas un. Un musée déjà présent n'est repris que s'il est plus récent. */
export function importer(texte, boite) {
  const d = JSON.parse(texte); if (d?.carnet !== 'musees' || !Array.isArray(d.musees)) throw new Error('format');
  const bons = d.musees.filter((m) => m && /^m[\da-z]+$/.test(m.id) && typeof m.nom === 'string' && /^[\w-]+$/.test(m.salle) && Array.isArray(m.oeuvres));
  const neufs = bons.filter((m) => !((boite.lire(m.id)?.modifie || 0) >= (m.modifie || 0) && boite.lire(m.id)));
  return { ajoutes: neufs.filter((m) => boite.enregistrer(m)).length, connus: bons.length - neufs.length };
}

const CARNET = 'musee.carnet';
/** L'application ouvre le musée avec #carnet=Q1,Q2… : ses œuvres enregistrées. Ce qui suit le # n'est jamais envoyé au serveur. */
export function recevoirCarnet(boite = globalThis.localStorage, lieu = globalThis.location, histoire = globalThis.history) {
  const m = /^#carnet=([\w,-]*)$/.exec(lieu.hash || ''); if (!m) return false;
  try { boite.setItem(CARNET, JSON.stringify(m[1].split(',').filter(Boolean))); } catch (e) { return false; }
  histoire.replaceState(null, '', lieu.pathname + lieu.search); return true;
}
/** Identifiants des œuvres du carnet, ou null si l'application ne les a jamais transmis. */
export function lireCarnet(boite = globalThis.localStorage) { try { return JSON.parse(boite.getItem(CARNET)); } catch (e) { return null; } }

export const nouveau = (salle, nom, oeuvres = []) => ({ version: 1, id: `m${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`, nom, titre: nom, salle, teintes: { murs: {} }, oeuvres });

/**
 * Taille d'accrochage en mètres, d'après les dimensions du catalogue (« hauteur × largeur cm ») et les proportions de l'image.
 * taille : « estimee » quand le catalogue ne dit rien.
 */
export function mesurer(dimensions, ratio) {
  const m = /^\s*([\d.,]+)\s*×\s*([\d.,]+)\s*cm/.exec(dimensions || ''), v = m && [m[1], m[2]].map((x) => parseFloat(x.replace(',', '.')) / 100);
  if (!v || !(v[0] > 0.03 && v[1] > 0.03) || Math.max(...v) > 150) { // inconnues, ou absurdes
    const r = ratio || 0.8, g = 0.8; return { hauteur: r > 1 ? g / r : g, largeur: r > 1 ? g : g * r, taille: 'estimee' }; }
  let [h, l] = v; if (Math.max(h, l) > 15) { h /= 10; l /= 10; } // saisi en millimètres
  if (ratio) {
    const ecart = (a) => Math.abs(Math.log(a / ratio));
    if (ecart(l / h) > 0.2) { if (ecart(h / l) < 0.2) [h, l] = [l, h]; else { const s = Math.sqrt(h * l); h = s / Math.sqrt(ratio); l = s * Math.sqrt(ratio); } }
  }
  return { hauteur: h, largeur: l };
}

/** Réduit une œuvre trop grande pour un mur. */
export function ajuster(t, mur, bord) {
  const k = Math.min(1, (mur.accroche[1] - mur.accroche[0] - 2 * bord) / t.hauteur, (mur.longueur - 2 * bord - 0.2) / t.largeur);
  return k < 1 ? { ...t, hauteur: t.hauteur * k * 0.999, largeur: t.largeur * k * 0.999, taille: 'reduite' } : t;
}

export const ECART = [0.3, 0.12]; // mètres entre deux cadres, au moins : côte à côte (la place du cartel), et l'un sur l'autre
/** Position ramenée dans le mur. ok : rien ne gêne (passage, autre œuvre). impossible : trop grande pour ce mur. */
export function situer(mur, nom, o, x, y, oeuvres, cadres) {
  const e = cadres[o.cadre].largeur, mx = mur.longueur / 2 - o.largeur / 2 - e, [bas, haut] = mur.accroche;
  if (mx < 0 || o.hauteur + 2 * e > haut - bas + 1e-6) return { x, y, ok: false, impossible: true };
  const px = Math.max(-mx, Math.min(mx, x)), py = Math.max(bas + o.hauteur / 2 + e, Math.min(haut - o.hauteur / 2 - e, y));
  const porte = (mur.ouvertures || []).some((p) => Math.abs(p.x - px) < (p.largeur + o.largeur) / 2 + e);
  const voisin = oeuvres.some((p) => p !== o && p.mur === nom && Math.abs(p.x - px) < (p.largeur + o.largeur) / 2 + e + cadres[p.cadre].largeur + ECART[0] && Math.abs(p.y - py) < (p.hauteur + o.hauteur) / 2 + e + cadres[p.cadre].largeur + ECART[1]);
  return { x: px, y: py, ok: !porte && !voisin };
}

/**
 * Mur visé par un regard (départ et direction, [x, y, z]) : { mur, x, y } en coordonnées d'accrochage, ou null.
 * Les ouvertures se traversent. prolonge : accepte aussi les points hors du mur, pour suivre le doigt au-delà du bord.
 */
export function viser(murs, o, d, prolonge = false) {
  let mieux = null, loin = Infinity;
  for (const [nom, m] of Object.entries(murs)) {
    const n = m.normale, vers = d[0] * n[0] + d[2] * n[2]; if (vers >= -1e-4) continue; // de dos
    const k = ((m.origine[0] - o[0]) * n[0] + (m.origine[2] - o[2]) * n[2]) / vers; if (k <= 0 || k >= loin) continue;
    const x = (o[0] + d[0] * k - m.origine[0]) * n[2] - (o[2] + d[2] * k - m.origine[2]) * n[0], y = o[1] + d[1] * k;
    if (!prolonge && (Math.abs(x) > m.longueur / 2 || y < 0 || y > m.hauteur || (m.ouvertures || []).some((p) => Math.abs(p.x - x) < p.largeur / 2 && y < (p.hauteur || p.haut || m.hauteur)))) continue;
    loin = k; mieux = { mur: nom, x, y };
  }
  return mieux;
}

/** Aimante doucement au milieu du mur ou des panneaux, et à hauteur des yeux. */
export function aimanter(mur, x, y, force = 0.07) {
  const c = [0, ...(mur.panneaux || []).map((p) => p.x)].find((p) => Math.abs(p - x) < force);
  return { x: c ?? x, y: Math.abs(y - 1.6) < force ? 1.6 : y };
}

/** Un buste ou un meuble, tout près du mur, cacherait l'œuvre. */
const cachee = (mur, o, x, obstacles) => obstacles.some(([x0, z0, x1, z1]) => {
  const n = mur.normale, c = [(x0 + x1) / 2 - mur.origine[0], (z0 + z1) / 2 - mur.origine[2]], loin = c[0] * n[0] + c[1] * n[2], cote = c[0] * n[2] - c[1] * n[0];
  return loin > 0 && loin < 1.5 && Math.abs(cote - x) < (o.largeur + (n[2] ? x1 - x0 : z1 - z0)) / 2 + 0.3;
});
/** Place libre et dégagée la plus proche du point visé, sur ce mur. null s'il n'y en a pas. */
export function placeLibre(mur, nom, o, x, oeuvres, cadres, obstacles = []) {
  const e = cadres[o.cadre].largeur, essais = (mur.panneaux || []).filter((p) => o.largeur + 2 * e < p.largeur - 0.1).map((p) => p.x).sort((a, b) => Math.abs(a - x) - Math.abs(b - x));
  const proches = []; for (let d = 0; d <= mur.longueur; d += 0.1) proches.push(x + d, x - d);
  for (const libre of essais.length ? [true, false] : [false]) /* d’abord sans toucher aux moulures */ for (const c of [...essais, ...proches]) { if (Math.abs(c) > mur.longueur / 2) continue; const p = situer(mur, nom, o, c, 1.6, oeuvres, cadres); if (p.ok && !(libre && recul(mur, { ...o, ...p }, e)) && !cachee(mur, o, p.x, obstacles)) return p; }
  return null;
}

/** Nombre d'œuvres que la salle peut recevoir. */
export const capacite = (salle) => (salle.batie ? Math.min(MAX_TOTAL, MAX_OEUVRES * salle.zones.filter((z) => z.cle).length) : MAX_OEUVRES);
const pieceLibre = (salle, cle, oeuvres) => !salle.batie || oeuvres.filter((o) => salle.murs[o.mur].salle === cle).length < MAX_OEUVRES;

/** Choisit le mur : celui qu'on regarde d'abord, puis les autres de la même salle, puis le reste. */
export function accrocherOu(salle, vise, o, oeuvres, cadres) {
  if (oeuvres.length >= capacite(salle)) return { refus: 'plein' };
  const noms = Object.keys(salle.murs).filter((n) => pieceLibre(salle, salle.murs[n].salle, oeuvres)), ici = salle.murs[vise.mur]?.salle;
  noms.sort((a, b) => (b === vise.mur) - (a === vise.mur) || (salle.murs[b].salle === ici) - (salle.murs[a].salle === ici) || salle.murs[b].longueur - salle.murs[a].longueur);
  for (const reduire of [false, true]) for (const nom of noms) {
    const mur = salle.murs[nom], t = reduire ? ajuster(o, mur, cadres[o.cadre].largeur) : o, p = placeLibre(mur, nom, t, nom === vise.mur ? vise.x : 0, oeuvres, cadres, salle.obstacles);
    if (p) return { ...t, mur: nom, x: p.x, y: p.y };
  }
  return { refus: 'place' };
}

/** Raccroche des œuvres dans une autre salle, dans le même ordre. perdues : celles qui n'y tiennent pas. */
export function transferer(oeuvres, salle, cadres) {
  const r = [], noms = Object.keys(salle.murs); let perdues = 0;
  for (const o of oeuvres) { const p = accrocherOu(salle, { mur: noms[r.length % noms.length], x: 0 }, o, r, cadres); if (p.refus) perdues++; else r.push(p); }
  return { oeuvres: r, perdues };
}

/** Après un changement de pièces : chaque œuvre reste à sa place si elle le peut, sinon elle va au plus près. */
export function reaccrocher(oeuvres, salle, cadres) {
  const r = [], loin = [];
  for (const o of oeuvres) { const m = salle.murs[o.mur], p = m && situer(m, o.mur, o, o.x, o.y, r, cadres); if (p?.ok && pieceLibre(salle, m.salle, r)) r.push({ ...o, x: p.x, y: p.y }); else loin.push(o); }
  let perdues = 0;
  for (const o of loin) { const p = accrocherOu(salle, { mur: salle.murs[o.mur] ? o.mur : Object.keys(salle.murs)[0], x: o.x }, o, r, cadres); if (p.refus) perdues++; else r.push(p); }
  return { oeuvres: oeuvres.map((o) => r.find((q) => q.id === o.id)).filter(Boolean), perdues };
}

const plat = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** Recherche sans accents, tous les mots exigés, dans le titre, l'artiste et le mouvement. Les titres qui commencent par la demande passent devant. */
export function chercher(catalogue, demande, n = 60) {
  const mots = plat(demande).split(/\s+/).filter(Boolean); if (!mots.length) return [];
  const r = [];
  for (const a of catalogue) { a.cle ??= plat(`${a.titre} ${a.artiste} ${a.mouvement}`); if (mots.every((m) => a.cle.includes(m))) r.push(a); }
  const debut = mots.join(' '), rang = (a) => (a.cle.startsWith(debut) ? 0 : plat(a.artiste).includes(debut) ? 1 : 2);
  return r.sort((a, b) => rang(a) - rang(b)).slice(0, n);
}
