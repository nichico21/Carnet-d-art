import { Directory, File, Paths } from 'expo-file-system';
import { GestionPhotos } from '../store/visitesCore';
import { cheminPhoto, extension } from './visites';

// Les photos d'une visite sont copiées dans le dossier de documents de l'application : le téléphone ne les nettoie jamais de lui-même
// (contrairement au dossier temporaire du sélecteur d'images). On ne garde que leur chemin relatif.

/** L'adresse complète d'une photo, à partir de son chemin relatif. */
export const uriPhoto = (fichier: string): string => new File(Paths.document, fichier).uri;

export const gestionPhotos: GestionPhotos = {
  async copier(uriSource, idVisite, idPhoto) {
    const fichier = cheminPhoto(idVisite, idPhoto, extension(uriSource));
    new Directory(Paths.document, 'visites', idVisite).create({ intermediates: true, idempotent: true });
    new File(uriSource).copy(new File(Paths.document, fichier));
    return fichier;
  },
  async supprimer(fichier) {
    const f = new File(Paths.document, fichier);
    if (f.exists) f.delete();
  },
  async supprimerVisite(idVisite) {
    const d = new Directory(Paths.document, 'visites', idVisite);
    if (d.exists) d.delete();
  },
};
