import { nettoyerInfos, PROFIL_VIDE, ProfilInfos } from '../profil/profil';

// Le stockage des informations du profil, sans rien qui dépende de React ni du téléphone : on lui donne le
// stockage à utiliser (AsyncStorage dans l'application, un faux stockage dans les tests).

export interface StockageSimple {
  getItem(cle: string): Promise<string | null>;
  setItem(cle: string, valeur: string): Promise<void>;
  removeItem(cle: string): Promise<void>;
}

export interface EtatProfil {
  infos: ProfilInfos;
  /** Adresse de la photo de profil choisie dans la galerie. */
  photo?: string;
  /** Faux jusqu'à la fin de la lecture du stockage. */
  pret: boolean;
}

export const CLE_INFOS = '@carnet-d-art/profil-v1';
export const CLE_PHOTO = '@carnet-d-art/profil-photo-v1';

export function creerStoreProfil(stockage: StockageSimple) {
  let etat: EtatProfil = { infos: PROFIL_VIDE, photo: undefined, pret: false };
  const ecouteurs = new Set<() => void>();
  let lecture: Promise<void> | null = null;

  const changer = (suivant: EtatProfil) => {
    etat = suivant;
    ecouteurs.forEach((f) => f());
  };

  function charger(): Promise<void> {
    if (!lecture) {
      lecture = (async () => {
        try {
          const [brut, photo] = await Promise.all([stockage.getItem(CLE_INFOS), stockage.getItem(CLE_PHOTO)]);
          const infos = brut ? nettoyerInfos(JSON.parse(brut)) : PROFIL_VIDE;
          changer({ infos, photo: photo || undefined, pret: true });
        } catch {
          changer({ ...etat, pret: true });
        }
      })();
    }
    return lecture;
  }

  return {
    /** Toujours le même objet tant que rien ne change (exigence de React pour lire un état extérieur). */
    lire: (): EtatProfil => etat,
    abonner(ecouteur: () => void): () => void {
      ecouteurs.add(ecouteur);
      void charger();
      return () => {
        ecouteurs.delete(ecouteur);
      };
    },
    charger,
    enregistrerInfos(infos: ProfilInfos): void {
      const propres = nettoyerInfos(infos);
      changer({ ...etat, infos: propres });
      stockage.setItem(CLE_INFOS, JSON.stringify(propres)).catch(() => {});
    },
    /** Sans adresse : la photo est retirée. */
    definirPhoto(adresse?: string): void {
      changer({ ...etat, photo: adresse || undefined });
      (adresse ? stockage.setItem(CLE_PHOTO, adresse) : stockage.removeItem(CLE_PHOTO)).catch(() => {});
    },
  };
}
