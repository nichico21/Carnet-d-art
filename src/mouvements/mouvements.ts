import { Artiste } from '../types/artiste';
import { Artwork } from '../types/artwork';
import { ContenuVeille } from '../types/veille';
import { oeuvreAffichable } from '../artistes/artistes';
import { normaliserNom } from '../oeuvres/liens';
import { FICHES_MOUVEMENTS, FicheMouvement } from './fiches';

// Logique de l'onglet Mouvements : ordre, recherche, et tout ce qui se rattache à un mouvement.

export type OrdreMouvements = 'alphabetique' | 'ancien' | 'recent';

export function ficheDe(mouvement: string): FicheMouvement {
  return FICHES_MOUVEMENTS[mouvement] ?? {};
}

/** Les mouvements qui correspondent à la recherche, dans l'ordre choisi ; ceux sans dates viennent toujours en dernier. */
export function listeMouvements(mouvements: readonly string[], ordre: OrdreMouvements, recherche: string): string[] {
  const mots = normaliserNom(recherche).split(' ').filter(Boolean);
  const retenus = mouvements.filter((m) => mots.every((mot) => normaliserNom(m).includes(mot)));
  const parNom = (a: string, b: string) => a.localeCompare(b, 'fr');
  if (ordre === 'alphabetique') return retenus.sort(parNom);
  const sens = ordre === 'ancien' ? 1 : -1;
  return retenus.sort((a, b) => {
    const x = ficheDe(a).debut;
    const y = ficheDe(b).debut;
    if (x === undefined && y === undefined) return parNom(a, b);
    if (x === undefined) return 1;
    if (y === undefined) return -1;
    return (x - y) * sens || parNom(a, b);
  });
}

const annee = (a: number) => (a < 0 ? `${-a} av. J.-C.` : String(a));

/** « Vers 1870 – 1890 », « Depuis 1960 » ; null si le mouvement n'a pas de dates. */
export function libellePeriode({ debut, fin }: FicheMouvement): string | null {
  if (debut === undefined) return null;
  return fin === undefined ? `Depuis ${annee(debut)}` : `Vers ${annee(debut)} – ${annee(fin)}`;
}

const estDuMouvement = (mouvement: string, noms: readonly string[] | undefined) => {
  const cible = normaliserNom(mouvement);
  return (noms ?? []).some((n) => normaliserNom(n) === cible);
};

/** Les artistes du mouvement, les mieux représentés dans le catalogue d'abord. */
export function artistesDuMouvement(mouvement: string, artistes: readonly Artiste[]): Artiste[] {
  return artistes.filter((a) => estDuMouvement(mouvement, a.mouvements)).sort((a, b) => b.nombreOeuvres - a.nombreOeuvres || a.nom.localeCompare(b.nom, 'fr'));
}

/** Les contenus de la Veille consacrés au mouvement. */
export function contenusDuMouvement(mouvement: string, contenus: readonly ContenuVeille[]): ContenuVeille[] {
  return contenus.filter((c) => estDuMouvement(mouvement, c.mouvements));
}

/** Les œuvres classées dans le mouvement, précédées de celle qui l'illustre. */
export function oeuvresDuMouvement(mouvement: string, oeuvres: readonly Artwork[]): Artwork[] {
  const { illustration } = ficheDe(mouvement);
  const premiere = oeuvres.find((o) => o.id === illustration);
  const classees = oeuvres.filter((o) => o.id !== illustration && oeuvreAffichable(o) && estDuMouvement(mouvement, [o.mouvement]));
  return premiere ? [premiere, ...classees] : classees;
}

/**
 * Des œuvres dont le mouvement n'est pas encore déterminé, par les artistes du mouvement : une par artiste à tour de rôle,
 * pour que les plus prolifiques n'occupent pas toute la place.
 */
export function oeuvresDesArtistes(artistes: readonly Artiste[], parId: ReadonlyMap<string, Artwork>, dejaMontrees: readonly Artwork[], max = 30): Artwork[] {
  const montrees = new Set(dejaMontrees.map((o) => o.id));
  const piles = artistes.map((a) =>
    a.oeuvresIds
      .map((id) => parId.get(id))
      .filter((o): o is Artwork => o !== undefined && !montrees.has(o.id) && oeuvreAffichable(o) && normaliserNom(o.mouvement) === 'non determine'),
  );
  const choisies = new Map<string, Artwork>();
  for (let tour = 0; choisies.size < max && piles.some((p) => p.length > tour); tour++) {
    for (const pile of piles) {
      const oeuvre = pile[tour];
      if (oeuvre && choisies.size < max) choisies.set(oeuvre.id, oeuvre);
    }
  }
  return [...choisies.values()];
}
