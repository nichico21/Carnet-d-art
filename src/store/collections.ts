import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { EtatCollections, creerStoreCollections } from './collectionsCore';

export const storeCollections = creerStoreCollections(AsyncStorage);

const lireEtat = (): EtatCollections => storeCollections.lire();

/** Les collections (la plus récente en premier) et les actions pour les modifier, depuis n'importe quel écran. */
export function useCollections() {
  const etat = useSyncExternalStore(storeCollections.abonner, lireEtat, lireEtat);
  return { collections: etat.collections, pret: etat.pret, actions: storeCollections };
}
