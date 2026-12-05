import { RubriqueVeille } from './rubriques';

// Les illustrations des six galets de la Veille. Tu les choisis une fois pour toutes : elles ne changent jamais.

/** Une illustration : l'adresse d'une image (« https://… »), ou une image rangée dans le projet : require('../../assets/rubriques/musees.jpg'). */
export type Illustration = string | number;

/**
 * Une illustration par rubrique, à remplir ci-dessous (undefined = pas d'image : le galet reste uni, avec son titre).
 *
 * Exemples :
 *   'Œuvres': 'https://commons.wikimedia.org/wiki/Special:FilePath/Claude_Monet_-_Water_Lilies_-_1906.jpg',
 *   'Musées': require('../../assets/rubriques/musees.jpg'),
 *
 * L'adresse d'une œuvre, d'un artiste ou d'un musée de ton catalogue se lit dans sa fiche (champ image ou imageUrl).
 * Une image de Wikimedia Commons est automatiquement réduite à 700 points de large.
 */
export const ILLUSTRATIONS_RUBRIQUES: Readonly<Record<RubriqueVeille, Illustration | undefined>> = {
  'Œuvres': require('../../assets/rubriques/JeuneFille.jpg'),
  Artistes: require('../../assets/rubriques/Claude_Monet.jpg'),
  Mouvements: require('../../assets/rubriques/Bord_des_falaises.jpg'),
  'Musées': require('../../assets/rubriques/louvre.jpg'),
  'Actualités': undefined,
  Divers: require('../../assets/rubriques/Curiosités.png'),
};

/** L'image à afficher pour une illustration : rien si elle est absente ou vide ; une adresse Commons sans réglage reçoit une largeur de 700. */
export function sourceIllustration(valeur: Illustration | undefined): Illustration | undefined {
  if (typeof valeur === 'number') return valeur;
  if (typeof valeur !== 'string') return undefined;
  const adresse = valeur.trim();
  if (adresse === '') return undefined;
  if (/^https?:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\//i.test(adresse) && !adresse.includes('?')) return `${adresse}?width=700`;
  return adresse;
}
