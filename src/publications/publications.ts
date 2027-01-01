import { Artwork } from '../types/artwork';

// Les publications des utilisateurs : des photos en carrousel, une légende, des « J'aime » et des commentaires.

/** Gros plan sur une partie de l'image : zoom (1 : entière), et position de 0 (bord gauche ou haut) à 1 (bord droit ou bas). */
export interface Cadrage {
  zoom: number;
  x: number;
  y: number;
}

/** Une photo est soit une œuvre du catalogue (entière ou en gros plan), soit une image quelconque (celle du téléphone, par exemple). */
export type PhotoPublication = { id: string; oeuvre: Artwork; cadrage?: Cadrage } | { id: string; uri: string; ratio?: number };

export interface Auteur {
  nom: string;
  photo?: string;
}

export interface Commentaire {
  auteur: Auteur;
  texte: string;
}

export interface Publication {
  id: string;
  auteur: Auteur;
  lieu?: string;
  ilYaMinutes: number;
  photos: PhotoPublication[];
  legende: string;
  aimes: number;
  commentaires: Commentaire[];
}

/** Comme sur Instagram : la première photo donne sa forme à toute la publication, du portrait 4:5 au paysage très large. */
const RATIO_MIN = 4 / 5;
const RATIO_MAX = 1.91;
export const ratioPublication = (ratio?: number | null): number => (ratio && ratio > 0 ? Math.min(RATIO_MAX, Math.max(RATIO_MIN, ratio)) : 1);
