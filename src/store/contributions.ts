import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CONTRIBUTION_VIDE, Contribution, Contributions, creerStoreContributions } from './contributionsCore';

// Les contributions personnelles enregistrées sur le téléphone, accessibles de n'importe quel écran sans rien ajouter à App.tsx.

const store = creerStoreContributions(AsyncStorage);

/** Le magasin lui-même, pour les modules qui ne sont pas des composants (les visites d'exposition, par exemple). */
export const storeContributions = store;

/** Toutes les contributions, par identifiant d'œuvre : pour le récapitulatif d'une visite. */
export function useContributions(): Contributions {
  return useSyncExternalStore(store.abonner, store.lire, store.lire).contributions;
}

export function useContribution(idOeuvre: string): {
  contribution: Contribution;
  pret: boolean;
  definirCommentaire: (texte: string) => Promise<void>;
  ajouterVisite: (visite: { date: string; musee: string }) => Promise<void>;
  supprimerVisite: (idVisite: string) => Promise<void>;
} {
  const etat = useSyncExternalStore(store.abonner, store.lire, store.lire);
  return {
    contribution: etat.contributions[idOeuvre] ?? CONTRIBUTION_VIDE,
    pret: etat.pret,
    definirCommentaire: (texte) => store.definirCommentaire(idOeuvre, texte),
    ajouterVisite: (visite) => store.ajouterVisite(idOeuvre, visite),
    supprimerVisite: (idVisite) => store.supprimerVisite(idOeuvre, idVisite),
  };
}
