import { useMemo, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ARTWORKS } from '../data/artworks.generated';
import { Position, Taille } from '../profil/couverture';
import { fichiersCouverture, uriCouverture } from '../profil/couvertureFichier';
import { EtatCouverture, creerStoreCouverture } from './couvertureStoreCore';

export const storeCouverture = creerStoreCouverture(AsyncStorage, fichiersCouverture);

const lireEtat = (): EtatCouverture => storeCouverture.lire();

/** L'image de couverture choisie (null : l'image par défaut) et les actions pour la changer. */
export function useCouverture() {
  const etat = useSyncExternalStore(storeCouverture.abonner, lireEtat, lireEtat);
  return { couverture: etat.couverture, pret: etat.pret, actions: storeCouverture };
}

export interface CouvertureAffichee extends Taille, Position {
  /** L'adresse de l'image à dessiner. */
  uri: string;
}

/** Ce qu'il faut pour dessiner la couverture choisie ; undefined si aucune (ou si son œuvre a quitté le catalogue). */
export function useCouvertureAffichee(): CouvertureAffichee | undefined {
  const { couverture } = useCouverture();
  return useMemo(() => {
    if (!couverture) return undefined;
    const { largeur, hauteur, cx, cy, zoom } = couverture;
    if (couverture.type === 'photo') return { uri: uriCouverture(couverture.fichier), largeur, hauteur, cx, cy, zoom };
    const imageUrl = ARTWORKS.find((a) => a.id === couverture.id)?.imageUrl;
    return imageUrl ? { uri: `${imageUrl}?width=1200`, largeur, hauteur, cx, cy, zoom } : undefined;
  }, [couverture]);
}
