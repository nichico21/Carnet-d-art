import { adresseImage } from './profil';

export type ResultatPhoto = { ok: true; uri: string } | { ok: false; raison: 'annule' | 'indisponible' | 'trop_lourde' };

/**
 * Ouvre la galerie, laisse recadrer en carré et rend l'image sous forme enregistrable.
 * Le module de photos est chargé seulement ici : une version de l'application installée sans lui
 * ne plante pas, elle répond « indisponible ».
 */
export async function choisirPhoto(): Promise<ResultatPhoto> {
  let ImagePicker: typeof import('expo-image-picker');
  try {
    ImagePicker = await import('expo-image-picker');
  } catch {
    return { ok: false, raison: 'indisponible' };
  }
  try {
    const resultat = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
      base64: true,
    });
    if (resultat.canceled) return { ok: false, raison: 'annule' };
    return adresseImage(resultat.assets[0]);
  } catch {
    return { ok: false, raison: 'indisponible' };
  }
}
