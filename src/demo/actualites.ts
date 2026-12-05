import { dateEnToutesLettres } from '../visites/visites';
import { Artwork } from '../types/artwork';

// Des actualités FICTIVES pour travailler l'aspect visuel du profil, en attendant de vrais contacts.
// Rien de tout cela n'est enregistré sur le téléphone ; pour tout retirer d'un coup, passer MODE_DEMO à false.

export const MODE_DEMO = true;

export interface ProfilDemo {
  id: string;
  prenom: string;
  /** Couleur de fond du rond qui porte l'initiale. */
  couleur: string;
}

export const PROFILS_DEMO: readonly ProfilDemo[] = [
  { id: 'armand', prenom: 'Armand', couleur: '#6C5CE7' },
  { id: 'mathilde', prenom: 'Mathilde', couleur: '#D97A34' },
  { id: 'clement', prenom: 'Clément', couleur: '#2E9E6B' },
  { id: 'clara', prenom: 'Clara', couleur: '#C0392B' },
];

interface Base {
  id: string;
  auteurId: string;
  /** Il y a combien de minutes cela a été publié. */
  ilYaMinutes: number;
  commentaire: string;
  aimes: number;
  commentaires: number;
}

export type PublicationDemo =
  | (Base & { type: 'visite'; titre: string; lieu: string; dateVisite: string; nbPhotos: number; illustration: Artwork })
  | (Base & { type: 'photo'; lieu: string; oeuvre: Artwork })
  | (Base & { type: 'decouverte'; oeuvre: Artwork });

const deuxChiffres = (n: number) => String(n).padStart(2, '0');
const isoLocal = (d: Date) => `${d.getFullYear()}-${deuxChiffres(d.getMonth() + 1)}-${deuxChiffres(d.getDate())}`;

/** « il y a 12 min », « il y a 3 h », « hier », « il y a 4 jours », « il y a 2 semaines », « il y a 3 mois ». */
export function libelleIlYa(minutes: number): string {
  const m = Math.max(0, Math.floor(minutes));
  if (m < 1) return "à l'instant";
  if (m < 60) return `il y a ${m} min`;
  const heures = Math.floor(m / 60);
  if (heures < 24) return `il y a ${heures} h`;
  const jours = Math.floor(heures / 24);
  if (jours === 1) return 'hier';
  if (jours < 7) return `il y a ${jours} jours`;
  const semaines = Math.floor(jours / 7);
  if (jours < 30) return `il y a ${semaines} ${semaines > 1 ? 'semaines' : 'semaine'}`;
  return `il y a ${Math.floor(jours / 30)} mois`;
}

/**
 * Le fil fictif, du plus récent au plus ancien, composé d'œuvres réelles du catalogue (celles qui ont une image).
 * Vide si le catalogue n'a pas assez d'images pour illustrer le fil.
 */
export function construireFilDemo(oeuvres: readonly Artwork[], maintenant: Date = new Date()): PublicationDemo[] {
  const candidates = oeuvres.filter((o) => o.imageUrl).sort((a, b) => a.id.localeCompare(b.id));
  if (candidates.length < 6) return [];
  const choisie = (k: number) => candidates[Math.floor((k * candidates.length) / 6)];
  const monet = candidates.find((o) => /monet/i.test(o.artiste)) ?? choisie(2);
  const date = (ilYaMinutes: number) => isoLocal(new Date(maintenant.getTime() - ilYaMinutes * 60_000));
  const visite = (id: string, auteurId: string, ilYaMinutes: number, o: Artwork, nbPhotos: number, commentaire: string, aimes: number, commentaires: number): PublicationDemo => {
    const dateVisite = date(ilYaMinutes);
    return { type: 'visite', id, auteurId, ilYaMinutes, titre: `Visite du ${dateEnToutesLettres(dateVisite)}`, lieu: o.lieuConservation, dateVisite, nbPhotos, illustration: o, commentaire, aimes, commentaires };
  };
  return [
    visite('d1', 'mathilde', 25, choisie(0), 12, 'Une belle matinée, presque personne dans les salles. À refaire absolument !', 14, 3),
    { type: 'decouverte', id: 'd2', auteurId: 'armand', ilYaMinutes: 180, oeuvre: monet, commentaire: "Magnifique découverte que cette œuvre de Monet, je ne la connaissais pas du tout !", aimes: 22, commentaires: 5 },
    { type: 'photo', id: 'd3', auteurId: 'clement', ilYaMinutes: 26 * 60, lieu: choisie(3).lieuConservation, oeuvre: choisie(3), commentaire: 'On ne se lasse pas de cette lumière.', aimes: 9, commentaires: 1 },
    visite('d4', 'clara', 2 * 24 * 60 + 90, choisie(4), 7, "Un parcours très bien pensé, avec des cartels passionnants.", 31, 8),
    { type: 'photo', id: 'd5', auteurId: 'armand', ilYaMinutes: 4 * 24 * 60, lieu: choisie(5).lieuConservation, oeuvre: choisie(5), commentaire: 'Le détail du drapé, de près, est incroyable.', aimes: 17, commentaires: 2 },
    { type: 'decouverte', id: 'd6', auteurId: 'mathilde', ilYaMinutes: 9 * 24 * 60, oeuvre: choisie(1), commentaire: 'Trouvée par hasard dans le catalogue, et maintenant elle est dans mes favoris.', aimes: 12, commentaires: 0 },
  ];
}
