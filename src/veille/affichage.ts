// Affichage des contenus de veille dans le grand visuel : images qui portent déjà du texte, titres nettoyés, hauteurs.

/**
 * Sites dont les images portent déjà le titre du contenu écrit dessus : un titre posé par-dessus se superposerait au
 * texte de l'image. Pour ces contenus, l'image est montrée en haut, sans texte par-dessus. Ajoute un site ici au besoin.
 */
export const HOTES_IMAGES_A_TEXTE: readonly string[] = ['arte.tv'];

function hoteDe(url: string): string {
  const m = /^https?:\/\/([^/?#:]+)/i.exec(url.trim());
  return m ? m[1].toLowerCase() : '';
}

/** Vrai si l'image de ce contenu porte déjà du texte (voir HOTES_IMAGES_A_TEXTE). */
export function imageAvecTexte(url?: string): boolean {
  if (!url) return false;
  const hote = hoteDe(url);
  return HOTES_IMAGES_A_TEXTE.some((d) => hote === d || hote.endsWith(`.${d}`));
}

const echapper = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Le titre tel qu'on l'affiche en grand : sans le nom de la source à la fin (« … | ARTE ») ni la formule
 * « - Regarder le documentaire complet ». Un titre qui deviendrait trop court est laissé tel quel.
 */
export function titreAffiche(titre: string, source?: string): string {
  const original = titre.replace(/\s+/g, ' ').trim();
  let t = original;
  if (source && source.trim()) t = t.replace(new RegExp(`\\s*[|–—-]\\s*${echapper(source.trim())}\\s*$`, 'i'), '');
  t = t.replace(/\s*[-–—]\s*Regarder\b[^|]*$/i, '');
  t = t.trim();
  return t.length >= 8 ? t : original;
}

/** Hauteur de l'image des contenus à image avec texte : un peu plus large que haute, en proportion de la largeur de l'écran. */
export function hauteurImageEmpilee(largeur: number): number {
  return Math.round(largeur * 0.55);
}

/** Espace nécessaire sous cette image : étiquette, titre sur deux lignes, source et tirets. */
const ESPACE_TEXTE_EMPILE = 164;

/** Hauteur du bandeau : 88 % de la largeur de l'écran, au moins ce qu'il faut pour l'image et son texte. */
export function hauteurBandeau(largeur: number): number {
  return Math.max(Math.round(largeur * 0.80), hauteurImageEmpilee(largeur) + ESPACE_TEXTE_EMPILE);
}
