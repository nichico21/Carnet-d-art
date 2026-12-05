import { Directory, File, Paths } from 'expo-file-system';
import { FichiersCouverture } from '../store/couvertureStoreCore';
import { extension } from '../visites/visites';

// Une photo choisie dans la galerie pour la couverture est copiée dans le dossier de documents de l'application
// (le dossier temporaire du sélecteur d'images est nettoyé par le téléphone). On ne garde que son chemin relatif.

/** L'adresse complète de la photo de couverture, à partir de son chemin relatif. */
export const uriCouverture = (fichier: string): string => new File(Paths.document, fichier).uri;

/** Copie la photo choisie et retourne son chemin relatif (un nom différent à chaque fois, pour que l'affichage se rafraîchisse). */
export async function copierCouverture(uriSource: string): Promise<string> {
  const fichier = `profil/couverture-${Date.now().toString(36)}.${extension(uriSource)}`;
  new Directory(Paths.document, 'profil').create({ intermediates: true, idempotent: true });
  new File(uriSource).copy(new File(Paths.document, fichier));
  return fichier;
}

export const fichiersCouverture: FichiersCouverture = {
  async supprimer(fichier) {
    const f = new File(Paths.document, fichier);
    if (f.exists) f.delete();
  },
};
