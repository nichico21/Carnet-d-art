import { Artwork } from '../types/artwork';
import { Artiste } from '../types/artiste';
import { ContenuVeille } from '../types/veille';
import { niveauDepuisXp, serieAffichee, titreNiveau } from '../games/progression';
import { oeuvreAffichable } from '../artistes/artistes';

// Le profil : ce que la personne dit d'elle (ProfilInfos) et tout ce que l'on en déduit de son carnet (ProfilVue).
// La vue ne dépend pas de la provenance des données : plus tard, un serveur pourra fournir la même ProfilVue
// pour le profil d'une autre personne, et l'écran n'aura pas à changer.

// ---------- ce que la personne renseigne elle-même ----------

export interface ProfilInfos {
  nom: string;
  ville: string;
  bio: string;
  citation: string;
  tags: string[];
}

export const PROFIL_VIDE: ProfilInfos = { nom: '', ville: '', bio: '', citation: '', tags: [] };

export const LIMITES_PROFIL = { nom: 40, ville: 40, bio: 160, citation: 140, tags: 12, tag: 24 } as const;

/** « Paysages, nocturnes ; Art moderne » -> ['Paysages', 'nocturnes', 'Art moderne'] (sans doublon, 12 au plus, 24 caractères chacune). */
export function analyserTags(texte: string): string[] {
  const vus = new Set<string>();
  const tags: string[] = [];
  for (const brut of texte.split(/[,;\n]/)) {
    const tag = brut.replace(/\s+/g, ' ').trim().slice(0, LIMITES_PROFIL.tag).trim();
    const cle = tag.toLowerCase();
    if (tag === '' || vus.has(cle)) continue;
    vus.add(cle);
    tags.push(tag);
    if (tags.length >= LIMITES_PROFIL.tags) break;
  }
  return tags;
}

const net = (texte: unknown, max: number): string => (typeof texte === 'string' ? texte.replace(/[ \t]+/g, ' ').trim().slice(0, max).trim() : '');

/** Remet des informations (par exemple lues dans un stockage ancien ou abîmé) dans la forme attendue, avec leurs limites. */
export function nettoyerInfos(brut: Partial<ProfilInfos> | null | undefined): ProfilInfos {
  const b = brut ?? {};
  return {
    nom: net(b.nom, LIMITES_PROFIL.nom),
    ville: net(b.ville, LIMITES_PROFIL.ville),
    bio: net(b.bio, LIMITES_PROFIL.bio),
    citation: net(b.citation, LIMITES_PROFIL.citation),
    tags: Array.isArray(b.tags) ? analyserTags(b.tags.filter((t): t is string => typeof t === 'string').join(',')) : [],
  };
}

/** Adresse enregistrable d'une image choisie dans la galerie (au-delà de 1,5 Mo de texte, elle est refusée). */
export const TAILLE_MAX_PHOTO = 1_500_000;

export function adresseImage(asset: { uri: string; base64?: string | null; mimeType?: string | null }): { ok: true; uri: string } | { ok: false; raison: 'trop_lourde' } {
  if (asset.base64) {
    const adresse = `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`;
    return adresse.length > TAILLE_MAX_PHOTO ? { ok: false, raison: 'trop_lourde' } : { ok: true, uri: adresse };
  }
  return { ok: true, uri: asset.uri };
}

// ---------- libellés : « Mes » pour soi, « Ses » pour une autre personne ----------

export function libellesProfil(estMoi: boolean) {
  return {
    artistes: estMoi ? 'Mes artistes favoris' : 'Ses artistes favoris',
    oeuvres: 'Dernières œuvres ajoutées',
    contenus: estMoi ? 'Mes contenus enregistrés' : 'Ses contenus enregistrés',
    villes: estMoi ? 'Mes villes de cœur' : 'Ses villes de cœur',
    aPropos: estMoi ? 'À propos de moi' : 'À propos',
    jeux: estMoi ? 'Mes jeux' : 'Ses jeux',
  };
}

// ---------- la vue du profil ----------

export interface OeuvreRecente {
  oeuvre: Artwork;
  /** Note de 0 à 5 (0 = pas encore notée). */
  note: number;
}

export interface VilleDeCoeur {
  ville: string;
  nombre: number;
  /** Une œuvre favorite conservée dans cette ville, pour l'illustrer. */
  illustration?: Artwork;
}

export interface ProfilVue {
  id: string;
  estMoi: boolean;
  infos: ProfilInfos;
  photo?: string;
  /** Image du bandeau : l'œuvre ajoutée le plus récemment. */
  couvertureUrl?: string;
  stats: { oeuvres: number; expositions: number; artistes: number; villes: number };
  artistesFavoris: Artiste[];
  oeuvresRecentes: OeuvreRecente[];
  contenus: { aEcouter: number; aRegarder: number; aLire: number };
  villesDeCoeur: VilleDeCoeur[];
  villesEnPlus: number;
  jeux: { niveau: number; titre: string; xpDansNiveau: number; xpPourSuivant: number; serie: number; parties: number };
}

export interface EntreesProfil {
  id?: string;
  estMoi?: boolean;
  infos: ProfilInfos;
  photo?: string;
  oeuvres: readonly Artwork[];
  artistes: readonly Artiste[];
  contenusVeille: readonly ContenuVeille[];
  favoris: Readonly<Record<string, boolean>>;
  notes: Readonly<Record<string, number>>;
  /** Moment (en millisecondes) où chaque œuvre a été ajoutée aux favoris ; facultatif. */
  datesAjout?: Readonly<Record<string, number>>;
  artistesFavoris: Readonly<Record<string, boolean>>;
  expositionsFavorites: Readonly<Record<string, boolean>>;
  veilleEnregistres: Readonly<Record<string, boolean>>;
  jeux: { xp: number; parties: number; serie: number; dernierJourJoue: string | null };
  aujourdhui: string;
}

const VILLES_IGNOREES = new Set(['', 'inconnue', 'non déterminée', 'non determinee']);

export interface OptionsVue {
  maxOeuvres?: number;
  maxArtistes?: number;
  maxVilles?: number;
}

export function construireProfilVue(e: EntreesProfil, options: OptionsVue = {}): ProfilVue {
  const { maxOeuvres = 8, maxArtistes = 10, maxVilles = 4 } = options;

  // œuvres favorites : celles qui existent encore dans le catalogue
  const favorites = e.oeuvres.filter((o) => e.favoris[o.id] === true);

  // les plus récemment ajoutées d'abord ; sans date : les mieux notées, puis l'ordre alphabétique
  const dates = e.datesAjout ?? {};
  const recentes = favorites
    .filter(oeuvreAffichable)
    .map((oeuvre) => ({ oeuvre, note: e.notes[oeuvre.id] ?? 0, date: dates[oeuvre.id] }))
    .sort((a, b) => {
      const da = typeof a.date === 'number' ? a.date : null;
      const db = typeof b.date === 'number' ? b.date : null;
      if (da !== null && db !== null) return db - da || a.oeuvre.titre.localeCompare(b.oeuvre.titre, 'fr');
      if (da !== null) return -1;
      if (db !== null) return 1;
      return b.note - a.note || a.oeuvre.titre.localeCompare(b.oeuvre.titre, 'fr');
    })
    .slice(0, maxOeuvres)
    .map(({ oeuvre, note }) => ({ oeuvre, note }));

  // villes des œuvres favorites, les plus fréquentes d'abord
  const parVille = new Map<string, { nombre: number; illustration?: Artwork }>();
  for (const o of favorites) {
    const ville = o.ville.trim();
    if (VILLES_IGNOREES.has(ville.toLowerCase())) continue;
    const entree = parVille.get(ville) ?? { nombre: 0 };
    entree.nombre += 1;
    if (!entree.illustration && oeuvreAffichable(o)) entree.illustration = o;
    parVille.set(ville, entree);
  }
  const villes = [...parVille.entries()]
    .map(([ville, v]) => ({ ville, nombre: v.nombre, illustration: v.illustration }))
    .sort((a, b) => b.nombre - a.nombre || a.ville.localeCompare(b.ville, 'fr'));

  // contenus de veille enregistrés, regroupés par usage
  const contenus = { aEcouter: 0, aRegarder: 0, aLire: 0 };
  for (const c of e.contenusVeille) {
    if (e.veilleEnregistres[c.id] !== true) continue;
    if (c.type === 'podcast') contenus.aEcouter += 1;
    else if (c.type === 'documentaire' || c.type === 'video') contenus.aRegarder += 1;
    else if (c.type === 'article') contenus.aLire += 1;
  }

  const niveau = niveauDepuisXp(e.jeux.xp);
  const artistesFavoris = e.artistes
    .filter((a) => e.artistesFavoris[a.id] === true)
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
    .slice(0, maxArtistes);

  return {
    id: e.id ?? 'moi',
    estMoi: e.estMoi ?? true,
    infos: e.infos,
    photo: e.photo,
    couvertureUrl: recentes[0]?.oeuvre.imageUrl,
    stats: {
      oeuvres: favorites.length,
      expositions: Object.values(e.expositionsFavorites).filter(Boolean).length,
      artistes: e.artistes.filter((a) => e.artistesFavoris[a.id] === true).length,
      villes: villes.length,
    },
    artistesFavoris,
    oeuvresRecentes: recentes,
    contenus,
    villesDeCoeur: villes.slice(0, maxVilles),
    villesEnPlus: Math.max(0, villes.length - maxVilles),
    jeux: {
      niveau: niveau.niveau,
      titre: titreNiveau(niveau.niveau),
      xpDansNiveau: niveau.xpDansNiveau,
      xpPourSuivant: niveau.xpPourSuivant,
      serie: serieAffichee(e.jeux.serie, e.jeux.dernierJourJoue, e.aujourdhui),
      parties: e.jeux.parties,
    },
  };
}
