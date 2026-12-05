import * as ImagePicker from 'expo-image-picker';
import { ResultatLecture, SourceLecture, assemblerTexte } from './ocrCore';

// La lecture d'un écriteau avec la bibliothèque de reconnaissance de texte de Google (ML Kit), qui travaille sur le téléphone, sans internet.
// Cette bibliothèque contient du code natif : elle ne marche que dans l'application construite (eas build), pas dans Expo Go.

const QUALITE = 1;

type Reconnaisseur = { recognize(uri: string): Promise<{ text: string; blocks: { text: string; lines: { text: string }[] }[] }> };

async function reconnaisseur(): Promise<Reconnaisseur | null> {
  try {
    const module = await import('@react-native-ml-kit/text-recognition');
    const r = module.default as Reconnaisseur | undefined;
    return r && typeof r.recognize === 'function' ? r : null;
  } catch {
    return null;
  }
}

/** Lit le texte d'une image. */
export async function lireTexte(uri: string): Promise<ResultatLecture> {
  const lecteur = await reconnaisseur();
  if (!lecteur) return { erreur: 'indisponible' };
  try {
    const texte = assemblerTexte(await lecteur.recognize(uri));
    return texte ? { texte } : { erreur: 'vide' };
  } catch {
    return { erreur: 'echec' };
  }
}

/** Obtient l'image de l'écriteau (photo prise ou choisie), puis la lit. Pour « cette-photo », l'adresse de la photo ouverte est donnée. */
export async function lireEcriteauDepuis(source: SourceLecture, uriPhotoOuverte: string): Promise<ResultatLecture> {
  let uri = uriPhotoOuverte;
  if (source === 'appareil') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) return { erreur: 'refus' };
    const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: QUALITE });
    if (r.canceled || !r.assets[0]) return { erreur: 'annule' };
    uri = r.assets[0].uri;
  } else if (source === 'galerie') {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: false, quality: QUALITE });
    if (r.canceled || !r.assets[0]) return { erreur: 'annule' };
    uri = r.assets[0].uri;
  }
  return lireTexte(uri);
}
