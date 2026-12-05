import * as ImagePicker from 'expo-image-picker';

// Prendre une photo avec l'appareil du téléphone, ou en importer depuis la galerie. Les photos sont recompressées à ce stade,
// pour que cinquante photos de visite ne pèsent pas des centaines de mégaoctets.

const QUALITE = 0.7;
/** Nombre maximal de photos importées d'un coup. */
const IMPORT_MAX = 20;

export interface PhotoChoisie {
  uri: string;
  largeur?: number;
  hauteur?: number;
}

export interface ResultatCapture {
  photos: PhotoChoisie[];
  /** Vrai si l'accès à l'appareil photo a été refusé. */
  refus?: boolean;
}

const versPhoto = (a: { uri: string; width?: number; height?: number }): PhotoChoisie => ({ uri: a.uri, largeur: a.width, hauteur: a.height });

export async function prendrePhoto(): Promise<ResultatCapture> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) return { photos: [], refus: true };
  const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: QUALITE });
  return { photos: r.canceled ? [] : r.assets.map(versPhoto) };
}

export async function importerPhotos(): Promise<ResultatCapture> {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: IMPORT_MAX, quality: QUALITE });
  return { photos: r.canceled ? [] : r.assets.map(versPhoto) };
}
