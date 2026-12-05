// La lecture d'un écriteau (cartel) par reconnaissance de texte : la partie qui ne dépend pas du téléphone, donc testable.

/** D'où vient l'image à lire : une nouvelle photo, une photo de la galerie, ou la photo ouverte elle-même. */
export type SourceLecture = 'appareil' | 'galerie' | 'cette-photo';

export type ErreurLecture = 'refus' | 'annule' | 'indisponible' | 'vide' | 'echec';

export type ResultatLecture = { texte: string } | { erreur: ErreurLecture };

/** Ce que renvoie la bibliothèque de reconnaissance : un texte complet et des blocs de lignes. */
export interface ResultatOcr {
  text?: string;
  blocks?: { text?: string; lines?: { text?: string }[] }[];
}

const finitParMotCoupe = /[A-Za-zÀ-ÿ]-$/;
const commenceParMinuscule = /^[a-zà-ÿ]/;

/** Les lignes d'un bloc, recollées en un paragraphe : un mot coupé en fin de ligne (« peintu- » / « re ») est recomposé. */
function paragraphe(lignes: string[]): string {
  let sortie = '';
  for (const ligne of lignes) {
    if (!sortie) sortie = ligne;
    else if (finitParMotCoupe.test(sortie) && commenceParMinuscule.test(ligne)) sortie = sortie.slice(0, -1) + ligne;
    else sortie += ` ${ligne}`;
  }
  return sortie.replace(/[ \t]+/g, ' ').trim();
}

const lignesDe = (texte: string | undefined): string[] =>
  (texte ?? '')
    .split(/\r\n?|\n/)
    .map((l) => l.trim())
    .filter(Boolean);

/**
 * Met en forme ce que la bibliothèque a lu : un paragraphe par bloc de texte, séparés par une ligne vide.
 * Sans bloc, on garde simplement les lignes du texte complet. Texte vide si rien n'a été reconnu.
 */
export function assemblerTexte(resultat: ResultatOcr | null | undefined): string {
  if (!resultat) return '';
  const paragraphes = (resultat.blocks ?? [])
    .map((b) => {
      const lignes = (b.lines ?? []).map((l) => (l.text ?? '').trim()).filter(Boolean);
      return paragraphe(lignes.length > 0 ? lignes : lignesDe(b.text));
    })
    .filter(Boolean);
  if (paragraphes.length > 0) return paragraphes.join('\n\n');
  return lignesDe(resultat.text).join('\n');
}

/** Ajoute le texte lu à ce qui est déjà écrit, sans rien effacer : une ligne vide les sépare. */
export const ajouterAuTexte = (existant: string, lu: string): string => (existant.trim() ? `${existant.trimEnd()}\n\n${lu}` : lu);

/** Le message à montrer quand la lecture n'a pas abouti ; null si l'utilisateur a simplement annulé. */
export function messageErreur(erreur: ErreurLecture): { titre: string; texte: string } | null {
  switch (erreur) {
    case 'annule':
      return null;
    case 'refus':
      return { titre: "Accès à l'appareil photo refusé", texte: "Autorise l'appareil photo pour Carnet d'Art dans les réglages du téléphone, puis réessaie." };
    case 'vide':
      return { titre: 'Aucun texte reconnu', texte: "Rapproche-toi de l'écriteau, cadre-le bien droit et évite les reflets, puis réessaie. Tu peux aussi recopier le texte à la main." };
    case 'indisponible':
    case 'echec':
      return {
        titre: "La lecture n'a pas fonctionné",
        texte: "La lecture automatique n'existe que dans l'application installée, pas dans Expo Go. Si tu es dans l'application installée, réessaie avec une photo plus nette ; tu peux aussi recopier le texte à la main.",
      };
  }
}
