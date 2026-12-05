import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { EtatReglages, creerStoreReglagesQuiAPeint } from './reglagesJeuxCore';

export const storeReglagesQuiAPeint = creerStoreReglagesQuiAPeint(AsyncStorage);

const lireEtat = (): EtatReglages => storeReglagesQuiAPeint.lire();

/** Les réglages du jeu « Qui a peint ? » (pret : la lecture du téléphone est terminée) et les actions pour les changer. */
export function useReglagesQuiAPeint() {
  const etat = useSyncExternalStore(storeReglagesQuiAPeint.abonner, lireEtat, lireEtat);
  return { reglages: etat.reglages, pret: etat.pret, actions: storeReglagesQuiAPeint };
}
