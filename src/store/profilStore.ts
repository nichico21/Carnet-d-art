import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { EtatProfil, creerStoreProfil } from './profilStoreCore';

// Le profil enregistré sur le téléphone, accessible de n'importe quel écran sans rien ajouter à App.tsx.

const store = creerStoreProfil(AsyncStorage);

export function useProfilLocal(): EtatProfil & {
  enregistrerInfos: typeof store.enregistrerInfos;
  definirPhoto: typeof store.definirPhoto;
} {
  const etat = useSyncExternalStore(store.abonner, store.lire, store.lire);
  return { ...etat, enregistrerInfos: store.enregistrerInfos, definirPhoto: store.definirPhoto };
}
