import { Artwork } from '../types/artwork';
import { normaliserNom } from './liens';

// La recherche du catalogue par nom : le titre d'une œuvre ou le nom de son artiste.

/** Le texte de recherche de chaque œuvre (titre + artiste, sans accents ni majuscules), calculé une seule fois. */
const textes = new Map<string, string>();
function texteDe(a: Artwork): string {
  let s = textes.get(a.id);
  if (s === undefined) {
    s = `${normaliserNom(a.titre)} ${normaliserNom(a.artiste)}`;
    textes.set(a.id, s);
  }
  return s;
}

/**
 * Les œuvres dont le titre ou l'artiste contient tous les mots tapés (dans n'importe quel ordre, accents et majuscules ignorés) :
 * « gogh nuit » trouve « La Nuit étoilée » de Vincent van Gogh. Une recherche vide renvoie la liste telle quelle.
 */
export function filtrerParRecherche<T extends Artwork>(liste: readonly T[], requete: string): T[] {
  const mots = normaliserNom(requete).split(' ').filter(Boolean);
  if (mots.length === 0) return liste as T[];
  return liste.filter((a) => {
    const s = texteDe(a);
    return mots.every((m) => s.includes(m));
  });
}
