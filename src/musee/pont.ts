// Échanges entre l'application et la page du musée (docs/musee/reference/js/application.js).

export type MessageMusee = { type: 'pret' } | { type: 'fermer' } | { type: 'fiche-oeuvre'; id: string };

/** Un message de la page, ou null s'il n'est pas de ceux qu'on attend. */
export function lireMessage(texte: string): MessageMusee | null {
  try {
    const m = JSON.parse(texte);
    if (m?.type === 'pret' || m?.type === 'fermer') return { type: m.type };
    if (m?.type === 'fiche-oeuvre' && typeof m.id === 'string') return { type: m.type, id: m.id };
  } catch {
    // pas un message du musée
  }
  return null;
}

// Chaque script finit par « true » : c'est ce que demande react-native-webview.
/** Marges de l'écran (encoche, barre de gestes), que la page ne connaît pas toujours sur Android. */
export const scriptMarges = (haut: number, bas: number) =>
  `(function(){var e=document.documentElement;if(e){e.style.setProperty('--app-haut','${Math.round(haut)}px');e.style.setProperty('--app-bas','${Math.round(bas)}px');}})();true;`;
/** Retour : ferme ce qui est ouvert dans la page, ou demande à quitter. */
export const SCRIPT_RETOUR = 'window.museeRetour&&window.museeRetour();true;';
export const scriptVeille = (oui: boolean) => `window.museeVeille&&window.museeVeille(${oui});true;`;
export const scriptCarnet = (carnet: string) => `window.museeCarnet&&window.museeCarnet(${JSON.stringify(carnet)});true;`;
