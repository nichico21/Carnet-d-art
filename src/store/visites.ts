import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { gestionPhotos } from '../visites/photos';
import { Visite } from '../visites/visites';
import { storeContributions } from './contributions';
import { EtatVisites, LienContributions, creerStoreVisites } from './visitesCore';

// Les visites d'exposition enregistrées sur le téléphone, accessibles de n'importe quel écran sans rien ajouter à App.tsx.

const lien: LienContributions = {
  marquerVu: (idOeuvre, visite) => storeContributions.ajouterVisite(idOeuvre, visite),
  retirerVu: (idOeuvre, visiteId) => storeContributions.retirerVisiteLiee(idOeuvre, visiteId),
  retirerVisite: (visiteId) => storeContributions.retirerVisitesLiees(visiteId),
};

export const storeVisites = creerStoreVisites(AsyncStorage, gestionPhotos, lien);

const lireEtat = (): EtatVisites => storeVisites.lire();

/** Toutes les visites, de la plus récente à la plus ancienne, et les actions pour les modifier. */
export function useVisites() {
  const etat = useSyncExternalStore(storeVisites.abonner, lireEtat, lireEtat);
  return { visites: etat.visites, pret: etat.pret, actions: storeVisites };
}

/** Une visite d'après son identifiant ; null si elle n'existe pas (ou plus). */
export function useVisite(id: string | null): Visite | null {
  const etat = useSyncExternalStore(storeVisites.abonner, lireEtat, lireEtat);
  return id ? etat.visites.find((v) => v.id === id) ?? null : null;
}
