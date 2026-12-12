/**
 * Analyse d'une image d'œuvre à partir de ses pixels : couleurs dominantes, luminosité, saturation.
 * Module « pur » (aucun accès réseau ni fichier) : testable sans rien installer de plus.
 */

export const COULEURS = ['rouge', 'orange', 'jaune', 'vert', 'bleu', 'violet', 'rose', 'marron', 'noir', 'gris', 'blanc'];

/** Convertit un pixel RGB (0-255) en teinte (0-360), saturation (0-1), valeur (0-1). */
export function versTSV(r, g, b) {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn), d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max === 0 ? 0 : d / max, v: max };
}

/** Range un pixel dans l'une des couleurs de COULEURS. */
export function nommerCouleur(r, g, b) {
  const { h, s, v } = versTSV(r, g, b);
  if (v < 0.16) return 'noir';
  // Gris : vraiment peu saturé. Un pixel un peu teinté (vert pâle, bleu fané…) garde sa couleur.
  if (s < 0.09) return v > 0.82 ? 'blanc' : 'gris';
  if (s < 0.18 && v < 0.35) return 'gris';
  // Teintes chaudes sombres ou ternes : ce que l'œil appelle « marron » (bruns, terres, ocres foncés).
  const chaud = h < 50 || h >= 345;
  if (chaud && h >= 8 && h < 50 && (v < 0.62 || s < 0.42)) return 'marron';
  if (h >= 345 || h < 14) return v > 0.7 && s < 0.55 ? 'rose' : v < 0.4 ? 'marron' : 'rouge';
  if (h < 42) return 'orange';
  if (h < 68) return 'jaune';
  if (h < 165) return 'vert';
  if (h < 258) return 'bleu';
  if (h < 295) return 'violet';
  return s < 0.6 && v > 0.7 ? 'rose' : 'violet';
}

/**
 * @param {Uint8Array|Buffer} rgb pixels RVB entrelacés (3 octets par pixel)
 * @returns {{luminosite:number, contraste:number, saturation:number, couleurs:{nom:string, poids:number}[], dominante:string|null}}
 */
export function analyserPixels(rgb, nbPixels = Math.floor(rgb.length / 3)) {
  if (nbPixels <= 0) return { luminosite: 0, contraste: 0, saturation: 0, couleurs: [], dominante: null };
  const comptes = Object.fromEntries(COULEURS.map((c) => [c, 0]));
  let somLum = 0, somLum2 = 0, somSat = 0;
  for (let i = 0; i < nbPixels; i++) {
    const r = rgb[3 * i], g = rgb[3 * i + 1], b = rgb[3 * i + 2];
    comptes[nommerCouleur(r, g, b)]++;
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    somLum += lum;
    somLum2 += lum * lum;
    somSat += versTSV(r, g, b).s;
  }
  // Contraste = écart-type de la luminance, ramené à 0-100 (127,5 = maximum possible : moitié noir, moitié blanc).
  const moyenne = somLum / nbPixels;
  const contraste = Math.sqrt(Math.max(0, somLum2 / nbPixels - moyenne * moyenne)) / 127.5 * 100;
  const classees = COULEURS.map((nom) => ({ nom, poids: comptes[nom] / nbPixels }))
    .filter((c) => c.poids >= 0.05)
    .sort((a, b) => b.poids - a.poids)
    .slice(0, 4)
    .map((c) => ({ nom: c.nom, poids: Math.round(c.poids * 100) / 100 }));
  return {
    luminosite: Math.round((moyenne / 255) * 100),
    contraste: Math.round(contraste),
    saturation: Math.round((somSat / nbPixels) * 100),
    couleurs: classees,
    dominante: classees[0]?.nom ?? null,
  };
}

/** Rapport largeur/hauteur arrondi à 3 décimales (null si dimensions invalides). */
export function rapport(largeur, hauteur) {
  if (!(largeur > 0) || !(hauteur > 0)) return null;
  return Math.round((largeur / hauteur) * 1000) / 1000;
}

/** Adresse de la miniature : pour Wikimedia Commons, on demande une largeur réduite plutôt que l'image complète. */
export function urlMiniature(url, largeur = 400) {
  if (typeof url !== 'string') return null;
  if (!/^https?:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\//i.test(url)) return url;
  const sansParam = url.split('?')[0];
  return `${sansParam}?width=${largeur}`;
}

export const VERSION_ANALYSE = 3;
