import { Artwork } from '../types/artwork';
import { Artiste } from '../types/artiste';
import { CategorieJeu, JeuDef } from '../types/jeux';
import { libelleDates, oeuvreDeRepli } from '../artistes/artistes';
import { melangerSelonJour, oeuvresDuJour, premierePhrase, teaserDe } from './accueil';

// Le bandeau de l'accueil : trois diapositives, « L'œuvre du jour », « L'artiste du jour » et « Le jeu du jour ».

/**
 * Écran de la pile Jeux (JeuxStack) qui ouvre chaque jeu jouable, par identifiant de jeu.
 * Un jeu n'est proposé « du jour » que s'il est disponible ET listé ici : quand tu ajoutes un jeu
 * dans JeuxStack, ajoute-le aussi ici.
 */
export const ECRAN_DU_JEU: Readonly<Record<string, string>> = {
  'qui-a-peint': 'QuiAPeint',
  ordre: 'Ordre',
};

const LIBELLES_CATEGORIE: Record<CategorieJeu, string> = {
  regard: 'Regard',
  memoire: 'Mémoire',
  culture: 'Culture',
  gouts: 'Goûts',
};

export type ActionDiapo =
  | { type: 'oeuvre'; oeuvre: Artwork }
  | { type: 'artiste'; artiste: Artiste }
  | { type: 'jeu'; jeu: JeuDef; ecran: string };

export interface DiapoBandeau {
  /** Identifiant unique de la diapositive. */
  id: string;
  /** Petit titre en majuscules au-dessus du titre. */
  etiquette: string;
  icone: 'sparkles' | 'person' | 'game-controller';
  titre: string;
  sousTitre: string;
  /** Petit texte sous le sous-titre (peut être vide). */
  texte: string;
  bouton: string;
  imageUrl?: string;
  action: ActionDiapo;
}

/** L'image qui illustre un artiste : une de ses œuvres, à défaut son portrait. */
function illustrationDe(artiste: Artiste, parId: ReadonlyMap<string, Artwork>): string | undefined {
  return oeuvreDeRepli(artiste, parId)?.imageUrl ?? artiste.imageUrl;
}

function estLArtisteDe(artiste: Artiste, nomArtisteOeuvre?: string): boolean {
  return !!nomArtisteOeuvre && (artiste.nom === nomArtisteOeuvre || artiste.nomsCatalogue.includes(nomArtisteOeuvre));
}

/** L'artiste du jour : stable pour la journée, avec de quoi l'illustrer, et si possible pas l'artiste de l'œuvre du jour. */
export function artisteDuJour(artistes: readonly Artiste[], jour: string, parId: ReadonlyMap<string, Artwork>, nomArtisteAEviter?: string): Artiste | null {
  const candidats = artistes.filter((a) => illustrationDe(a, parId) !== undefined);
  const melanges = melangerSelonJour(candidats, jour, 'ad');
  return melanges.find((a) => !estLArtisteDe(a, nomArtisteAEviter)) ?? melanges[0] ?? null;
}

/** Le jeu du jour : un jeu disponible qui a un écran, changeant chaque jour. */
export function jeuDuJour(jeux: readonly JeuDef[], jour: string): JeuDef | null {
  const jouables = jeux.filter((j) => j.disponible && ECRAN_DU_JEU[j.id] !== undefined);
  return melangerSelonJour(jouables, jour, 'jd')[0] ?? null;
}

export interface EntreesBandeau {
  oeuvres: readonly Artwork[];
  artistes: readonly Artiste[];
  jeux: readonly JeuDef[];
  jour: string;
  /** Œuvres choisies à la main pour « L'œuvre du jour » (voir selection.ts). */
  choisies?: readonly string[];
  /** Petits textes écrits à la main, par identifiant d'œuvre (voir selection.ts). */
  accroches?: Readonly<Record<string, string>>;
}

/**
 * Les diapositives du jour, dans l'ordre : l'œuvre, l'artiste, le jeu. Une diapositive qui n'a pas de matière
 * (aucun artiste illustrable, aucun jeu disponible…) est simplement absente.
 */
export function construireBandeau(entrees: EntreesBandeau): DiapoBandeau[] {
  const { oeuvres, artistes, jeux, jour, choisies = [], accroches = {} } = entrees;
  const parId = new Map(oeuvres.map((o) => [o.id, o] as const));
  const tirees = oeuvresDuJour(oeuvres, jour, { choisies, nombre: 3 });
  const diapos: DiapoBandeau[] = [];

  const oeuvre = tirees[0];
  if (oeuvre) {
    diapos.push({
      id: `oeuvre-${oeuvre.id}`,
      etiquette: "L'ŒUVRE DU JOUR",
      icone: 'sparkles',
      titre: oeuvre.titre,
      sousTitre: `${oeuvre.artiste}${oeuvre.annee ? `, ${oeuvre.annee}` : ''}`,
      texte: '',
      bouton: "Découvrir",
      imageUrl: oeuvre.imageUrl,
      action: { type: 'oeuvre', oeuvre },
    });
  }

  const artiste = artisteDuJour(artistes, jour, parId, oeuvre?.artiste);
  if (artiste) {
    diapos.push({
      id: `artiste-${artiste.id}`,
      etiquette: "L'ARTISTE DU JOUR",
      icone: 'person',
      titre: artiste.nom,
      sousTitre: [libelleDates(artiste), artiste.mouvements[0]].filter(Boolean).join(' · '),
      texte: artiste.accroche || premierePhrase(artiste.description ?? '', 150),
      bouton: "Découvrir",
      imageUrl: illustrationDe(artiste, parId),
      action: { type: 'artiste', artiste },
    });
  }

  const jeu = jeuDuJour(jeux, jour);
  if (jeu) {
    const couverture = tirees[1] ?? tirees[0];
    diapos.push({
      id: `jeu-${jeu.id}`,
      etiquette: 'LE JEU DU JOUR',
      icone: 'game-controller',
      titre: jeu.titre,
      sousTitre: '',
      texte: jeu.description,
      bouton: 'Jouer',
      imageUrl: couverture?.imageUrl,
      action: { type: 'jeu', jeu, ecran: ECRAN_DU_JEU[jeu.id] },
    });
  }

  return diapos;
}
