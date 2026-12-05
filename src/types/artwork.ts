export type Statut = 'brouillon' | 'valide';

/** Une source citée pour les textes d'une œuvre : un titre, et si possible l'adresse où la retrouver. */
export interface SourceOeuvre {
  titre: string;
  url?: string;
}

export interface Artwork {
  id: string;
  titre: string;
  artiste: string;
  artisteAnnees?: string;
  annee?: string;
  imageUrl?: string;
  technique?: string;
  dimensions?: string;
  lieuConservation: string;
  ville: string;
  pays: string;
  mouvement: string;
  themes: string[];
  description?: string;
  contexteCreation?: string;
  anecdote?: string;
    pourquoiCaCompte?: string;
  sources?: SourceOeuvre[];
  contenuSensible?: boolean;
  statut?: Statut;
}