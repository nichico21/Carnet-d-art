// Données publiées en ligne (GitHub Pages, dossier docs/data) : l'appli les télécharge au démarrage et remplace,
// SUR PLACE, le contenu des tableaux embarqués. Les écrans continuent d'importer les mêmes constantes.
//
// - Une copie est gardée sur le téléphone : hors connexion, on retrouve la dernière version téléchargée.
// - Si le téléchargement est trop lent, l'appli démarre avec la copie (ou les données embarquées) et
//   le téléchargement se termine en arrière-plan pour le prochain lancement.
// - Rien n'est remplacé si le fichier est absent, illisible ou vide : les données embarquées restent.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { CONTENUS_VEILLE, DERNIERS_AJOUTS, PLUS_CONSULTES } from './veille.generated';

const BASE = 'https://nichico21.github.io/Carnet-d-art/data/';
const PREFIXE_CACHE = 'donnees-distantes:v1:';
const DELAI_MAX_MS = 2500;

type Tableau = unknown[];

/** Un jeu de données publié : le fichier, et les tableaux embarqués qu'il remplace. */
const JEUX: { fichier: string; tableaux: Record<string, Tableau> }[] = [
  {
    fichier: 'veille.json',
    tableaux: { CONTENUS_VEILLE, DERNIERS_AJOUTS, PLUS_CONSULTES },
  },
];

function estValide(liste: unknown): liste is Tableau {
  return (
    Array.isArray(liste) &&
    liste.length > 0 &&
    liste.every((x) => x !== null && typeof x === 'object' && typeof (x as { id?: unknown }).id === 'string')
  );
}

/** Remplace le contenu des tableaux (même objet, même référence). Retourne vrai si quelque chose a changé. */
function appliquer(contenu: unknown, tableaux: Record<string, Tableau>): boolean {
  if (contenu === null || typeof contenu !== 'object') return false;
  const donnees = contenu as Record<string, unknown>;
  if (donnees.version !== 1) return false;
  let change = false;
  for (const nom of Object.keys(tableaux)) {
    const nouveau = donnees[nom];
    if (estValide(nouveau) === false) continue;
    tableaux[nom].splice(0, tableaux[nom].length, ...nouveau);
    change = true;
  }
  return change;
}

async function lireCopie(fichier: string): Promise<unknown> {
  try {
    const texte = await AsyncStorage.getItem(PREFIXE_CACHE + fichier);
    return texte ? JSON.parse(texte) : null;
  } catch {
    return null;
  }
}

async function telecharger(fichier: string): Promise<unknown> {
  const reponse = await fetch(`${BASE}${fichier}?t=${Date.now()}`);
  if (reponse.ok === false) throw new Error(`réponse ${reponse.status}`);
  const texte = await reponse.text();
  const contenu = JSON.parse(texte);
  if (contenu && contenu.version === 1) {
    try {
      await AsyncStorage.setItem(PREFIXE_CACHE + fichier, texte);
    } catch {
      /* copie impossible : sans importance */
    }
  }
  return contenu;
}

async function chargerUnJeu(jeu: (typeof JEUX)[number]): Promise<void> {
  // 1. La copie gardée sur le téléphone, tout de suite.
  appliquer(await lireCopie(jeu.fichier), jeu.tableaux);
  // 2. La version en ligne, si elle arrive assez vite.
  const enLigne = telecharger(jeu.fichier).catch(() => null);
  const delai = new Promise<null>((resolve) => setTimeout(() => resolve(null), DELAI_MAX_MS));
  const recu = await Promise.race([enLigne, delai]);
  if (recu) appliquer(recu, jeu.tableaux);
}

/** À appeler une fois au démarrage, avant d'afficher les écrans. Ne lève jamais d'erreur. */
export async function chargerDonneesDistantes(): Promise<void> {
  try {
    await Promise.all(JEUX.map(chargerUnJeu));
  } catch {
    /* on garde les données embarquées */
  }
}
