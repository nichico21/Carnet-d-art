// Musée composé : des pièces calculées à l'avance, mises bout à bout d'ouest en est. Règles seulement, aucun affichage.
//
// batiment : { style: 'classique', pieces: [{ id: 'a', taille: 'moyenne', banc: 'banc_cuir', sculpture: 'buste' }] }
// modeles : pieces/pieces.json, écrit par scripts/musee/pieces.sh

export const PRET = false; // passe à true quand les pièces définitives sont installées dans pieces/
export const MAX_PIECES = 6;
export const STYLES = { classique: 'Classique', contemporain: 'Contemporain', nocturne: 'Nocturne' };
export const TAILLES = { petite: 'Petite', moyenne: 'Moyenne', grande: 'Grande' };
export const BANCS = { '': 'Aucun', banc_cuir: 'Cuir', banc_chene: 'Chêne' };
export const SCULPTURES = { '': 'Aucune', buste: 'Buste', cheval: 'Cheval', deux: 'Les deux' };
const ORDINAUX = ['Première', 'Deuxième', 'Troisième', 'Quatrième', 'Cinquième', 'Sixième'];
const COIN = 0.68; // mètres entre les murs et l'axe d'un socle, dans un angle

export const nomPiece = (i) => `${ORDINAUX[i]} pièce`;
export const nouvellePiece = (style, taille, pieces = []) => ({ id: 'abcdefghijklmnopqrstuvwxyz'.split('').find((c) => !pieces.some((p) => p.id === c)), taille, banc: style === 'classique' ? 'banc_cuir' : 'banc_chene', sculpture: '' });
export const nouveauBatiment = (style, tailles) => ({ style, pieces: tailles.reduce((l, t) => [...l, nouvellePiece(style, t, l)], []) });
/** Ce qui oblige à reconstruire. */
export const signature = (b) => (b ? JSON.stringify(b) : '');

const arrondi = (v) => Math.round(v * 1000) / 1000 || 0;
/** Décrit le musée comme une salle ordinaire (zones, murs, obstacles), avec en plus la liste des éléments à poser. */
export function composer(batiment, modeles) {
  const S = modeles[batiment.style], P = batiment.pieces, zones = [], obstacles = [], murs = {}, elements = []; let x = 0;
  P.forEach((p, i) => {
    const ouvertures = (i > 0) + (i < P.length - 1), m = S.pieces[`${p.taille}-${ouvertures}`], l = m.longueur, d = m.largeur, t = i && i === P.length - 1 ? -1 : 1; // la dernière est retournée : son ouverture passe à l'ouest
    if (i) {
      x += S.epaisseur / 2; elements.push({ genre: 'passage', fichier: `${batiment.style}/passage`, x: arrondi(x), z: 0, tour: 0 });
      zones.push({ nom: 'Passage', passage: true, x: [arrondi(x - S.epaisseur / 2 - 0.5), arrondi(x + S.epaisseur / 2 + 0.5)], z: [-S.passage.rayon, S.passage.rayon] }); x += S.epaisseur / 2 + l / 2;
    }
    elements.push({ genre: 'piece', cle: p.id, fichier: `${batiment.style}/${p.taille}-${ouvertures}`, x: arrondi(x), z: 0, tour: t < 0 ? Math.PI : 0 });
    zones.push({ nom: nomPiece(i), cle: p.id, teinte: S.mur, x: [arrondi(x - l / 2), arrondi(x + l / 2)], z: [-d / 2, d / 2] });
    const envers = { nord: 'sud', sud: 'nord', est: 'ouest', ouest: 'est' };
    for (const [nom, w] of Object.entries(m.murs)) murs[`${p.id}-${t < 0 ? envers[nom] : nom}`] = { ...w, salle: p.id, origine: [arrondi(x + t * w.origine[0]), 0, arrondi(t * w.origine[2])], normale: w.normale.map((n) => arrondi(n * t)) };
    const poser = (nom, mx, mz, tour) => {
      const q = S.meubles[nom], [a, b] = q.emprise; elements.push({ genre: 'meuble', fichier: `${batiment.style}/${nom}`, ombre: q.demi, x: arrondi(x + mx), z: arrondi(mz), tour });
      obstacles.push([x + mx - a, mz - b, x + mx + a, mz + b].map(arrondi));
    };
    if (p.banc) for (const bx of m.bancs) poser(p.banc, bx, 0, 0);
    if (p.sculpture === 'buste' || p.sculpture === 'deux') poser('buste', l / 2 - COIN, COIN - d / 2, 0);
    if (p.sculpture === 'cheval' || p.sculpture === 'deux') poser('cheval', COIN - l / 2, d / 2 - COIN, Math.PI);
    x += l / 2;
  });
  const z = zones[0];
  return { id: 'compose', nom: 'Musée composé', batie: true, yeux: 1.65, echelleLumiere: S.echelleLumiere, sol: S.sol, stuc: S.stuc, eclairage: S.eclairage, depart: { x: z.x[0] + 0.9, z: z.z[1] - 1.5, cap: -68 }, zones, obstacles, murs, elements };
}

/**
 * Ce qu'on voit du point (x, z) à travers l'enfilade des portes : renvoie voit(ox, oz, rayon), vrai si un objet peut être aperçu.
 * Vu de dessus, chaque porte resserre l'éventail des directions possibles ; rien n'est jamais caché à tort.
 */
export function regard(salle, x, z) {
  const portes = salle.zones.filter((q) => q.passage).flatMap((q) => [q.x[0] + 0.5, q.x[1] - 0.5].map((px) => ({ px, r: q.z[1] + 0.05 })));
  return (ox, oz, rayon = 0) => {
    const sens = Math.sign(ox - x), loin = Math.abs(ox - x); let bas = -Infinity, haut = Infinity;
    for (const p of portes) {
      const d = (p.px - x) * sens; if (d <= 0.05 || d >= loin - rayon) continue; // derrière soi, ou plus loin que l'objet
      bas = Math.max(bas, (-p.r - z) / d); haut = Math.min(haut, (p.r - z) / d); if (bas > haut) return false;
    }
    if (bas === -Infinity) return true;
    const pres = Math.max(0.1, loin - rayon), bords = [oz - rayon - z, oz + rayon - z].flatMap((v) => [v / pres, v / (loin + rayon)]);
    return Math.max(...bords) >= bas && Math.min(...bords) <= haut;
  };
}
