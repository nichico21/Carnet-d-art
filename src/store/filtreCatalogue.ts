// Une fiche d'œuvre peut demander d'ouvrir le catalogue filtré sur un artiste ou un musée. Elle ne connaît pas l'écran du
// catalogue : elle dépose sa demande ici, et le catalogue la reprend, tout de suite s'il est ouvert, sinon à son ouverture.

export interface FiltreCatalogue {
  artiste?: string;
  musee?: string;
}

type Ecouteur = (filtre: FiltreCatalogue) => void;

let enAttente: FiltreCatalogue | null = null;
const ecouteurs = new Set<Ecouteur>();

export function demanderFiltreCatalogue(filtre: FiltreCatalogue): void {
  if (ecouteurs.size > 0) {
    enAttente = null;
    ecouteurs.forEach((e) => e(filtre));
  } else {
    enAttente = filtre;
  }
}

/** La demande déposée alors que le catalogue n'était pas ouvert, une seule fois. */
export function consommerFiltreEnAttente(): FiltreCatalogue | null {
  const f = enAttente;
  enAttente = null;
  return f;
}

export function ecouterFiltreCatalogue(ecouteur: Ecouteur): () => void {
  ecouteurs.add(ecouteur);
  return () => {
    ecouteurs.delete(ecouteur);
  };
}
