// L'image de couverture du profil et son cadrage. Logique pure : ni React ni téléphone.
//
// Une position se décrit par trois nombres, indépendants de la taille de l'écran :
//  - cx, cy : le point de l'image (de 0 à 1) qui se trouve au centre du cadre ;
//  - zoom : 1 = l'image remplit juste le cadre (comme « cover »), jusqu'à ZOOM_MAX.
// L'image ne peut jamais laisser de vide dans le cadre.

export const ZOOM_MAX = 4;

export interface Taille {
  largeur: number;
  hauteur: number;
}

export interface Position {
  cx: number;
  cy: number;
  zoom: number;
}

export const POSITION_INITIALE: Position = { cx: 0.5, cy: 0.5, zoom: 1 };

export type Couverture = ({ type: 'oeuvre'; id: string } | { type: 'photo'; fichier: string }) & Taille & Position;

const borne = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const valide = (t: Taille) => Number.isFinite(t.largeur) && Number.isFinite(t.hauteur) && t.largeur > 0 && t.hauteur > 0;

/** La taille de l'image à l'écran : elle remplit le cadre (zoom 1), puis grandit avec le zoom. */
export function tailleAffichee(cadre: Taille, image: Taille, zoom: number): Taille {
  const echelle = Math.max(cadre.largeur / image.largeur, cadre.hauteur / image.hauteur) * zoom;
  return { largeur: image.largeur * echelle, hauteur: image.hauteur * echelle };
}

/** Ramène une position dans ce qui est permis : zoom entre 1 et ZOOM_MAX, et aucun vide dans le cadre. */
export function borner(pos: Position, cadre: Taille, image: Taille): Position {
  if (!valide(cadre) || !valide(image) || !Number.isFinite(pos.cx) || !Number.isFinite(pos.cy) || !Number.isFinite(pos.zoom)) return POSITION_INITIALE;
  const zoom = borne(pos.zoom, 1, ZOOM_MAX);
  const t = tailleAffichee(cadre, image, zoom);
  const demiX = cadre.largeur / (2 * t.largeur);
  const demiY = cadre.hauteur / (2 * t.hauteur);
  return { zoom, cx: borne(pos.cx, demiX, 1 - demiX), cy: borne(pos.cy, demiY, 1 - demiY) };
}

/** Où dessiner l'image dans le cadre (coin haut gauche et taille), pour une position donnée. */
export function rectangle(pos: Position, cadre: Taille, image: Taille): { left: number; top: number; largeur: number; hauteur: number } {
  const p = borner(pos, cadre, image);
  const t = tailleAffichee(cadre, image, p.zoom);
  return { left: cadre.largeur / 2 - p.cx * t.largeur, top: cadre.hauteur / 2 - p.cy * t.hauteur, largeur: t.largeur, hauteur: t.hauteur };
}

/** Le doigt a glissé de (dx, dy) points depuis le départ : l'image suit le doigt. */
export function deplacer(depart: Position, dx: number, dy: number, cadre: Taille, image: Taille): Position {
  if (!valide(cadre) || !valide(image)) return POSITION_INITIALE;
  const p = borner(depart, cadre, image);
  const t = tailleAffichee(cadre, image, p.zoom);
  return borner({ ...p, cx: p.cx - dx / t.largeur, cy: p.cy - dy / t.hauteur }, cadre, image);
}

/** Les doigts se sont écartés d'un facteur `echelle` depuis le départ (1 = rien). Le centre du cadre reste en place. */
export function zoomer(depart: Position, echelle: number, cadre: Taille, image: Taille): Position {
  if (!Number.isFinite(echelle) || echelle <= 0) return borner(depart, cadre, image);
  return borner({ ...depart, zoom: depart.zoom * echelle }, cadre, image);
}

/** Relit ce qui est enregistré sur le téléphone ; null si cela n'a pas la bonne forme. */
export function nettoyerCouverture(brut: unknown): Couverture | null {
  if (!brut || typeof brut !== 'object') return null;
  const o = brut as Record<string, unknown>;
  const nombre = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
  if (!nombre(o.largeur) || !nombre(o.hauteur) || o.largeur <= 0 || o.hauteur <= 0) return null;
  const position: Position = {
    cx: nombre(o.cx) ? borne(o.cx, 0, 1) : 0.5,
    cy: nombre(o.cy) ? borne(o.cy, 0, 1) : 0.5,
    zoom: nombre(o.zoom) ? borne(o.zoom, 1, ZOOM_MAX) : 1,
  };
  const taille = { largeur: o.largeur, hauteur: o.hauteur };
  if (o.type === 'oeuvre' && typeof o.id === 'string' && o.id) return { type: 'oeuvre', id: o.id, ...taille, ...position };
  // un chemin relatif au dossier de documents, jamais en dehors
  if (o.type === 'photo' && typeof o.fichier === 'string' && o.fichier && !o.fichier.startsWith('/') && !o.fichier.split('/').includes('..')) return { type: 'photo', fichier: o.fichier, ...taille, ...position };
  return null;
}
