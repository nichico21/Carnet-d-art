import { StockageSimple } from './profilStoreCore';
import { Collection, avecOeuvre, nettoyerCollections, nettoyerNom, nomDisponible, nouvelleCollection, renommee, sansOeuvre, trierCollections } from '../collections/collections';

export const CLE_COLLECTIONS = '@carnet-d-art/collections-v1';

export interface EtatCollections {
  collections: Collection[];
  pret: boolean;
}

export type ResultatCreation = { ok: true; collection: Collection } | { ok: false; erreur: 'vide' | 'doublon' };

const idAleatoire = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/** Le stockage des collections ; comme les autres, il ne dépend ni de React ni du téléphone (on lui donne le stockage). */
export function creerStoreCollections(stockage: StockageSimple, genererId: () => string = idAleatoire, maintenant: () => number = () => Date.now()) {
  let etat: EtatCollections = { collections: [], pret: false };
  const ecouteurs = new Set<() => void>();
  let lecture: Promise<void> | null = null;

  const changer = (suivant: EtatCollections) => {
    etat = suivant;
    ecouteurs.forEach((f) => f());
  };

  function charger(): Promise<void> {
    if (!lecture) {
      lecture = (async () => {
        let collections: Collection[] = [];
        try {
          const brut = await stockage.getItem(CLE_COLLECTIONS);
          collections = brut ? nettoyerCollections(JSON.parse(brut)) : [];
        } catch {
          collections = [];
        }
        changer({ collections: trierCollections(collections), pret: true });
      })();
    }
    return lecture;
  }

  async function enregistrer(collections: Collection[]): Promise<void> {
    const triees = trierCollections(collections);
    changer({ collections: triees, pret: true });
    try {
      await stockage.setItem(CLE_COLLECTIONS, JSON.stringify(triees));
    } catch {
      // le téléphone n'a pas pu écrire : les collections restent en mémoire pour cette session
    }
  }

  async function modifier(id: string, f: (c: Collection) => Collection): Promise<void> {
    await charger(); // on n'écrase jamais ce qui est déjà enregistré
    const avant = etat.collections.find((c) => c.id === id);
    if (!avant) return;
    const apres = f(avant);
    if (apres !== avant) await enregistrer(etat.collections.map((c) => (c.id === id ? apres : c)));
  }

  return {
    lire: (): EtatCollections => etat,
    abonner(ecouteur: () => void): () => void {
      ecouteurs.add(ecouteur);
      void charger();
      return () => {
        ecouteurs.delete(ecouteur);
      };
    },
    charger,

    /** Crée une collection (éventuellement avec une première œuvre). Refuse un nom vide ou déjà pris. */
    async creer(nom: string, idOeuvre?: string): Promise<ResultatCreation> {
      await charger();
      if (!nettoyerNom(nom)) return { ok: false, erreur: 'vide' };
      if (!nomDisponible(etat.collections, nom)) return { ok: false, erreur: 'doublon' };
      let c = nouvelleCollection({ id: genererId(), nom, maintenant: maintenant() });
      if (!c) return { ok: false, erreur: 'vide' };
      if (idOeuvre) c = avecOeuvre(c, idOeuvre);
      await enregistrer([...etat.collections, c]);
      return { ok: true, collection: c };
    },

    /** Renomme ; retourne false si le nom est vide ou déjà pris par une autre collection. */
    async renommer(id: string, nom: string): Promise<boolean> {
      await charger();
      if (!nomDisponible(etat.collections, nom, id)) return false;
      await modifier(id, (c) => renommee(c, nom));
      return true;
    },

    async supprimer(id: string): Promise<void> {
      await charger();
      if (etat.collections.some((c) => c.id === id)) await enregistrer(etat.collections.filter((c) => c.id !== id));
    },

    ajouterOeuvre: (id: string, idOeuvre: string) => modifier(id, (c) => avecOeuvre(c, idOeuvre)),
    retirerOeuvre: (id: string, idOeuvre: string) => modifier(id, (c) => sansOeuvre(c, idOeuvre)),

    /** Range l'œuvre dans la collection, ou l'en retire si elle y est déjà. */
    basculerOeuvre: (id: string, idOeuvre: string) => modifier(id, (c) => (c.oeuvresIds.includes(idOeuvre) ? sansOeuvre(c, idOeuvre) : avecOeuvre(c, idOeuvre))),
  };
}
