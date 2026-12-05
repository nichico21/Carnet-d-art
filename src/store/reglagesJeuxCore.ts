import { REGLAGES_DEFAUT, ReglagesQuiAPeint, normaliserReglages } from '../games/reglages';
import { StockageSimple } from './profilStoreCore';

export const CLE_REGLAGES_QUI_A_PEINT = '@carnet-d-art/jeux-reglages-qui-a-peint-v1';

export interface EtatReglages {
  reglages: ReglagesQuiAPeint;
  /** Faux jusqu'à la fin de la lecture du stockage. */
  pret: boolean;
}

const copie = (r: ReglagesQuiAPeint): ReglagesQuiAPeint => ({ indices: r.indices, mouvements: [...r.mouvements], epoques: [...r.epoques], musees: [...r.musees] });

/** Le stockage des réglages du jeu « Qui a peint ? » ; ni React ni téléphone : on lui donne le stockage. */
export function creerStoreReglagesQuiAPeint(stockage: StockageSimple) {
  let etat: EtatReglages = { reglages: copie(REGLAGES_DEFAUT), pret: false };
  const ecouteurs = new Set<() => void>();
  let lecture: Promise<void> | null = null;

  const changer = (suivant: EtatReglages) => {
    etat = suivant;
    ecouteurs.forEach((f) => f());
  };

  function charger(): Promise<void> {
    if (!lecture) {
      lecture = (async () => {
        let reglages = copie(REGLAGES_DEFAUT);
        try {
          const brut = await stockage.getItem(CLE_REGLAGES_QUI_A_PEINT);
          if (brut) reglages = normaliserReglages(JSON.parse(brut));
        } catch {
          reglages = copie(REGLAGES_DEFAUT);
        }
        changer({ reglages, pret: true });
      })();
    }
    return lecture;
  }

  async function enregistrer(reglages: ReglagesQuiAPeint): Promise<void> {
    changer({ reglages, pret: true });
    try {
      await stockage.setItem(CLE_REGLAGES_QUI_A_PEINT, JSON.stringify(reglages));
    } catch {
      // le téléphone n'a pas pu écrire : les réglages restent en mémoire pour cette session
    }
  }

  return {
    lire: (): EtatReglages => etat,
    abonner(ecouteur: () => void): () => void {
      ecouteurs.add(ecouteur);
      void charger();
      return () => {
        ecouteurs.delete(ecouteur);
      };
    },
    charger,

    /** Enregistre ces réglages (nettoyés au passage). */
    async definir(reglages: ReglagesQuiAPeint): Promise<void> {
      await charger(); // on n'écrase jamais ce qui est déjà enregistré avant de l'avoir lu
      await enregistrer(normaliserReglages(reglages));
    },

    /** Revient aux réglages d'origine (sans indices, aucune restriction). */
    async reinitialiser(): Promise<void> {
      await charger();
      await enregistrer(copie(REGLAGES_DEFAUT));
    },
  };
}
