import { Artwork } from '../types/artwork';
import { normaliserNom } from '../oeuvres/liens';

// Le modèle d'une « visite » d'exposition : ce qu'on y a vu, les photos, et les œuvres ajoutées en cours de route.
// Toutes les fonctions sont pures : elles renvoient une nouvelle visite, sans toucher à l'ancienne.

export interface PhotoVisite {
  id: string;
  /** Chemin RELATIF au dossier de documents de l'application (« visites/<visite>/<photo>.jpg ») : l'adresse complète change d'un téléphone à l'autre. */
  fichier: string;
  /** Date et heure de la prise, au format ISO. */
  prisLe: string;
  largeur?: number;
  hauteur?: number;
  /** Le texte de l'écriteau (le cartel) de l'œuvre photographiée, tapé ou lu par l'application ; absent s'il n'y en a pas. */
  ecriteau?: string;
}

export interface EntreeOeuvre {
  vu: boolean;
  photos: PhotoVisite[];
}

/** Une œuvre vue pendant la visite mais absente du catalogue : on garde son titre et son artiste. */
export interface OeuvreLibre {
  id: string;
  titre: string;
  artiste: string;
  photos: PhotoVisite[];
}

export interface AvisVisite {
  note: number;
  commentaire: string;
}

export interface Visite {
  id: string;
  expositionId: string;
  titre: string;
  lieu: string;
  imageUrl?: string;
  /** Jour de la visite, au format AAAA-MM-JJ. */
  date: string;
  terminee: boolean;
  /** Une note libre sur la visite, personnelle. */
  note: string;
  /** Un avis sur la visite : une note de 1 à 5 (0 s'il n'y en a pas) et un commentaire destiné à être partagé. */
  avis: AvisVisite;
  /** Les œuvres de l'exposition présentes dans le catalogue, plus celles qu'on y a ajoutées. */
  oeuvresIds: string[];
  entrees: Record<string, EntreeOeuvre>;
  libres: OeuvreLibre[];
  /** Les photos de la visite qui ne se rattachent à aucune œuvre. */
  photosLibres: PhotoVisite[];
  creeLe: string;
}

export type CiblePhoto = { type: 'oeuvre'; id: string } | { type: 'libre'; id: string } | { type: 'visite' };

export const LONGUEUR_MAX_NOTE = 2000;
export const LONGUEUR_MAX_AVIS = 1500;

const deuxChiffres = (n: number) => String(n).padStart(2, '0');

/** Le jour d'aujourd'hui, heure locale, au format AAAA-MM-JJ. */
export function aujourdhuiISO(maintenant: Date = new Date()): string {
  return `${maintenant.getFullYear()}-${deuxChiffres(maintenant.getMonth() + 1)}-${deuxChiffres(maintenant.getDate())}`;
}

const EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif']);

/** L'extension d'une photo d'après son adresse ; « jpg » si on ne la reconnaît pas. */
export function extension(uri: string): string {
  const m = /\.([a-zA-Z0-9]{3,4})(?:\?|#|$)/.exec(uri);
  const e = m ? m[1].toLowerCase() : '';
  return EXTENSIONS.has(e) ? e : 'jpg';
}

/** Le chemin d'une photo, relatif au dossier de documents. */
export const cheminPhoto = (idVisite: string, idPhoto: string, ext: string) => `visites/${idVisite}/${idPhoto}.${ext}`;

// ───────────────────────────── Création et lecture ─────────────────────────────

/** Vrai si « AAAA-MM-JJ » est un vrai jour du calendrier (le 31 février n'existe pas). */
export function dateValide(iso: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return false;
  const [annee, mois, jour] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const d = new Date(Date.UTC(annee, mois - 1, jour));
  return d.getUTCFullYear() === annee && d.getUTCMonth() === mois - 1 && d.getUTCDate() === jour;
}

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/** « 2026-11-15 » devient « 15 novembre 2026 » (« 1er » pour le premier du mois) ; une date qui n'existe pas est rendue telle quelle. */
export function dateEnToutesLettres(iso: string): string {
  if (!dateValide(iso)) return iso;
  const jour = Number(iso.slice(8, 10));
  return `${jour === 1 ? '1er' : jour} ${MOIS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
}

/** Une visite libre n'est rattachée à aucune exposition : ses œuvres et ses photos s'ajoutent au fil de la visite. */
export const estLibre = (visite: Visite): boolean => visite.expositionId === '';

export function nouvelleVisite(params: {
  id: string;
  expositionId: string;
  titre: string;
  lieu: string;
  imageUrl?: string;
  oeuvresIds: readonly string[];
  /** Le jour de la visite (AAAA-MM-JJ) ; aujourd'hui si absent ou invalide. */
  date?: string;
  maintenant?: Date;
}): Visite {
  const maintenant = params.maintenant ?? new Date();
  return {
    id: params.id,
    expositionId: params.expositionId,
    titre: params.titre,
    lieu: params.lieu,
    ...(params.imageUrl ? { imageUrl: params.imageUrl } : {}),
    date: params.date && dateValide(params.date) ? params.date : aujourdhuiISO(maintenant),
    terminee: false,
    note: '',
    avis: { note: 0, commentaire: '' },
    oeuvresIds: [...new Set(params.oeuvresIds)],
    entrees: {},
    libres: [],
    photosLibres: [],
    creeLe: maintenant.toISOString(),
  };
}

export const entreeDe = (visite: Visite, idOeuvre: string): EntreeOeuvre => visite.entrees[idOeuvre] ?? { vu: false, photos: [] };

/** La visite en cours pour une exposition, s'il y en a une. */
export function visiteEnCours(visites: readonly Visite[], expositionId: string): Visite | undefined {
  return visites.find((v) => v.expositionId === expositionId && !v.terminee);
}

/** Une visite hors exposition, nommée d'après son jour (« Visite du 15 novembre 2026 ») ; le lieu et son image sont facultatifs. */
export function nouvelleVisiteLibre(params: { id: string; lieu?: string; imageUrl?: string; date?: string; maintenant?: Date }): Visite {
  const base = nouvelleVisite({ id: params.id, expositionId: '', titre: '', lieu: (params.lieu ?? '').trim().slice(0, 120), imageUrl: params.imageUrl, oeuvresIds: [], date: params.date, maintenant: params.maintenant });
  return { ...base, titre: `Visite du ${dateEnToutesLettres(base.date)}` };
}

/** Du plus récent au plus ancien : par jour de visite, puis par date de création. */
export function trierVisites(visites: readonly Visite[]): Visite[] {
  return [...visites].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.creeLe < b.creeLe ? 1 : a.creeLe > b.creeLe ? -1 : 0));
}

export function progression(visite: Visite): { vues: number; total: number; libres: number } {
  return {
    vues: visite.oeuvresIds.filter((id) => entreeDe(visite, id).vu).length,
    total: visite.oeuvresIds.length,
    libres: visite.libres.length,
  };
}

/** Toutes les photos de la visite, rattachées ou non, dans l'ordre où elles ont été prises. */
export function toutesLesPhotos(visite: Visite): PhotoVisite[] {
  const photos = [
    ...visite.photosLibres,
    ...Object.values(visite.entrees).flatMap((e) => e.photos),
    ...visite.libres.flatMap((l) => l.photos),
  ];
  return photos.sort((a, b) => (a.prisLe < b.prisLe ? -1 : a.prisLe > b.prisLe ? 1 : a.id.localeCompare(b.id)));
}

export const LONGUEUR_MAX_ECRITEAU = 1500;

/** Le texte d'un écriteau, mis au propre : sauts de ligne unifiés, espaces de début et de fin retirés, longueur limitée. */
export function nettoyerEcriteau(texte: string): string {
  return texte.replace(/\r\n?/g, '\n').trim().slice(0, LONGUEUR_MAX_ECRITEAU).trim();
}

/**
 * Écrit (ou efface, si le texte est vide) l'écriteau d'une photo, où qu'elle soit rangée dans la visite.
 * Renvoie la même visite si la photo n'existe pas ou si rien ne change.
 */
export function avecEcriteau(visite: Visite, idPhoto: string, texte: string): Visite {
  const propre = nettoyerEcriteau(texte);
  let change = false;
  const maj = (p: PhotoVisite): PhotoVisite => {
    if (p.id !== idPhoto || (p.ecriteau ?? '') === propre) return p;
    change = true;
    const suivante: PhotoVisite = { ...p };
    if (propre) suivante.ecriteau = propre;
    else delete suivante.ecriteau;
    return suivante;
  };
  const photosLibres = visite.photosLibres.map(maj);
  const entrees = Object.fromEntries(Object.entries(visite.entrees).map(([id, e]) => [id, { ...e, photos: e.photos.map(maj) }]));
  const libres = visite.libres.map((l) => ({ ...l, photos: l.photos.map(maj) }));
  return change ? { ...visite, photosLibres, entrees, libres } : visite;
}

export const nombrePhotos = (visite: Visite): number => toutesLesPhotos(visite).length;

const pluriel = (n: number, un: string, plusieurs: string) => `${n} ${n > 1 ? plusieurs : un}`;

/** « 7 œuvres vues · 12 photos » : le résumé d'une visite en une ligne. */
export function resumeTexte(visite: Visite): string {
  const { vues, libres } = progression(visite);
  const morceaux = [pluriel(vues + libres, 'œuvre vue', 'œuvres vues'), pluriel(nombrePhotos(visite), 'photo', 'photos')];
  return morceaux.join(' · ');
}

/** Les fichiers de toutes les photos de la visite. */
export const fichiersDeLaVisite = (visite: Visite): string[] => toutesLesPhotos(visite).map((p) => p.fichier);

// ───────────────────────────── Modifications ─────────────────────────────

export function avecVu(visite: Visite, idOeuvre: string, vu: boolean): Visite {
  const entree = entreeDe(visite, idOeuvre);
  if (entree.vu === vu) return visite;
  return { ...visite, entrees: { ...visite.entrees, [idOeuvre]: { ...entree, vu } } };
}

/** Ajoute une œuvre du catalogue à la liste de la visite (rien ne change si elle y est déjà). */
export function avecOeuvre(visite: Visite, idOeuvre: string): Visite {
  return visite.oeuvresIds.includes(idOeuvre) ? visite : { ...visite, oeuvresIds: [...visite.oeuvresIds, idOeuvre] };
}

/** Ajoute à la liste des œuvres du catalogue qu'on ne connaissait pas au départ (l'exposition a pu être complétée depuis). */
export function avecOeuvres(visite: Visite, ids: readonly string[]): Visite {
  const nouvelles = ids.filter((id) => !visite.oeuvresIds.includes(id));
  return nouvelles.length ? { ...visite, oeuvresIds: [...visite.oeuvresIds, ...new Set(nouvelles)] } : visite;
}

export function avecLibre(visite: Visite, libre: { id: string; titre: string; artiste: string }): Visite {
  return { ...visite, libres: [...visite.libres, { id: libre.id, titre: libre.titre.trim(), artiste: libre.artiste.trim(), photos: [] }] };
}

export const sansLibre = (visite: Visite, idLibre: string): Visite => ({ ...visite, libres: visite.libres.filter((l) => l.id !== idLibre) });

export function avecPhoto(visite: Visite, cible: CiblePhoto, photo: PhotoVisite): Visite {
  if (cible.type === 'visite') return { ...visite, photosLibres: [...visite.photosLibres, photo] };
  if (cible.type === 'libre') {
    return { ...visite, libres: visite.libres.map((l) => (l.id === cible.id ? { ...l, photos: [...l.photos, photo] } : l)) };
  }
  const entree = entreeDe(visite, cible.id);
  // une photo prise devant une œuvre prouve qu'on l'a vue
  return { ...visite, entrees: { ...visite.entrees, [cible.id]: { vu: true, photos: [...entree.photos, photo] } } };
}

/** Retire une photo, où qu'elle soit rattachée. */
export function sansPhoto(visite: Visite, idPhoto: string): Visite {
  const autre = (p: PhotoVisite) => p.id !== idPhoto;
  return {
    ...visite,
    photosLibres: visite.photosLibres.filter(autre),
    entrees: Object.fromEntries(Object.entries(visite.entrees).map(([id, e]) => [id, { ...e, photos: e.photos.filter(autre) }])),
    libres: visite.libres.map((l) => ({ ...l, photos: l.photos.filter(autre) })),
  };
}

export const avecNote = (visite: Visite, note: string): Visite => ({ ...visite, note: note.trim() ? note.slice(0, LONGUEUR_MAX_NOTE) : '' });
/** La note de l'avis : un nombre entier de 0 (pas de note) à 5 ; toute autre valeur est ramenée dans cet intervalle. */
export const noteAvis = (valeur: unknown): number => (typeof valeur === 'number' && Number.isFinite(valeur) ? Math.min(5, Math.max(0, Math.round(valeur))) : 0);

export function avecAvisNote(visite: Visite, note: number): Visite {
  const n = noteAvis(note);
  return n === visite.avis.note ? visite : { ...visite, avis: { ...visite.avis, note: n } };
}

export function avecAvisCommentaire(visite: Visite, texte: string): Visite {
  const t = texte.trim() ? texte.slice(0, LONGUEUR_MAX_AVIS) : '';
  return t === visite.avis.commentaire ? visite : { ...visite, avis: { ...visite.avis, commentaire: t } };
}

/**
 * L'image qui représente une visite, partout où elle apparaît : l'illustration de l'exposition, ou celle du musée pour une visite hors exposition ;
 * à défaut, sa première photo ; sinon rien.
 */
export function illustrationVisite(visite: Visite): { type: 'image'; url: string } | { type: 'photo'; fichier: string } | null {
  if (visite.imageUrl) return { type: 'image', url: visite.imageUrl };
  const premiere = toutesLesPhotos(visite)[0];
  return premiere ? { type: 'photo', fichier: premiere.fichier } : null;
}

export const terminee = (visite: Visite, fin: boolean): Visite => (visite.terminee === fin ? visite : { ...visite, terminee: fin });

// ───────────────────────────── Recherche d'une œuvre à ajouter ─────────────────────────────

/**
 * Les œuvres du catalogue qui correspondent à ce qu'on a tapé : tous les mots tapés doivent se retrouver dans le titre ou l'artiste
 * (sans tenir compte des accents ni des majuscules). Celles dont le titre commence par la saisie passent en premier.
 */
export function chercherOeuvres(saisie: string, oeuvres: readonly Artwork[], options: { exclues?: ReadonlySet<string>; max?: number } = {}): Artwork[] {
  const mots = normaliserNom(saisie).split(' ').filter(Boolean);
  if (mots.length === 0) return [];
  const { exclues, max = 20 } = options;
  const debut = normaliserNom(saisie);
  const trouvees = oeuvres.filter((a) => {
    if (exclues?.has(a.id)) return false;
    const texte = ` ${normaliserNom(a.titre)} ${normaliserNom(a.artiste)} `;
    return mots.every((m) => texte.includes(m));
  });
  const rang = (a: Artwork) => (normaliserNom(a.titre).startsWith(debut) ? 0 : 1);
  return trouvees.sort((a, b) => rang(a) - rang(b) || a.titre.localeCompare(b.titre, 'fr') || a.id.localeCompare(b.id)).slice(0, max);
}

// ───────────────────────────── Lecture du stockage ─────────────────────────────

const texte = (v: unknown): v is string => typeof v === 'string';

function nettoyerPhotos(brut: unknown): PhotoVisite[] {
  if (!Array.isArray(brut)) return [];
  return brut.flatMap((x): PhotoVisite[] => {
    const o = x as Record<string, unknown> | null;
    if (!o || !texte(o.id) || !o.id || !texte(o.fichier) || !o.fichier || !texte(o.prisLe)) return [];
    return [
      {
        id: o.id,
        fichier: o.fichier,
        prisLe: o.prisLe,
        ...(typeof o.largeur === 'number' ? { largeur: o.largeur } : {}),
        ...(typeof o.hauteur === 'number' ? { hauteur: o.hauteur } : {}),
        ...(texte(o.ecriteau) && nettoyerEcriteau(o.ecriteau) ? { ecriteau: nettoyerEcriteau(o.ecriteau) } : {}),
      },
    ];
  });
}

/** Ce qui est lu sur le téléphone, nettoyé : une visite qui n'a pas la bonne forme est écartée, jamais de plantage. */
function nettoyerAvis(brut: unknown): AvisVisite {
  const o = brut && typeof brut === 'object' ? (brut as Record<string, unknown>) : {};
  return { note: noteAvis(o.note), commentaire: texte(o.commentaire) && o.commentaire.trim() ? o.commentaire.slice(0, LONGUEUR_MAX_AVIS) : '' };
}

export function nettoyerVisites(brut: unknown): Visite[] {
  if (!Array.isArray(brut)) return [];
  const vues = new Set<string>();
  const sortie: Visite[] = [];
  for (const x of brut) {
    const o = x as Record<string, unknown> | null;
    if (!o || !texte(o.id) || !o.id || vues.has(o.id) || !texte(o.expositionId) || !texte(o.titre) || !texte(o.date) || !/^\d{4}-\d{2}-\d{2}$/.test(o.date)) continue;
    vues.add(o.id);
    const entrees: Record<string, EntreeOeuvre> = {};
    if (o.entrees && typeof o.entrees === 'object' && !Array.isArray(o.entrees)) {
      for (const [id, e] of Object.entries(o.entrees as Record<string, unknown>)) {
        const eo = e as Record<string, unknown> | null;
        if (eo && typeof eo === 'object') entrees[id] = { vu: eo.vu === true, photos: nettoyerPhotos(eo.photos) };
      }
    }
    const libres: OeuvreLibre[] = Array.isArray(o.libres)
      ? o.libres.flatMap((l): OeuvreLibre[] => {
          const lo = l as Record<string, unknown> | null;
          return lo && texte(lo.id) && lo.id && texte(lo.titre) ? [{ id: lo.id, titre: lo.titre, artiste: texte(lo.artiste) ? lo.artiste : '', photos: nettoyerPhotos(lo.photos) }] : [];
        })
      : [];
    sortie.push({
      id: o.id,
      expositionId: o.expositionId,
      titre: o.titre,
      lieu: texte(o.lieu) ? o.lieu : '',
      ...(texte(o.imageUrl) && o.imageUrl ? { imageUrl: o.imageUrl } : {}),
      date: o.date,
      terminee: o.terminee === true,
      note: texte(o.note) ? o.note.slice(0, LONGUEUR_MAX_NOTE) : '',
      avis: nettoyerAvis(o.avis),
      oeuvresIds: Array.isArray(o.oeuvresIds) ? [...new Set(o.oeuvresIds.filter(texte))] : [],
      entrees,
      libres,
      photosLibres: nettoyerPhotos(o.photosLibres),
      creeLe: texte(o.creeLe) ? o.creeLe : `${o.date}T00:00:00.000Z`,
    });
  }
  return trierVisites(sortie);
}
