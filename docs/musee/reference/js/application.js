import { recevoirCarnet } from './collection.js';

// Le musée ouvert dans l'application Carnet d'art : retour, mise en veille, marges de l'écran. Dans un navigateur, rien de tout cela n'apparaît.
//
// Vers l'application : { type: 'pret' | 'fermer' } et, depuis interface.js, { type: 'fiche-oeuvre', id }.
// Depuis l'application (voir src/musee/pont.ts) : window.museeRetour(), window.museeVeille(vrai ou faux),
// window.museeCarnet('carnet=Q1,Q2'), et les variables --app-haut et --app-bas.
export const dansApplication = () => !!globalThis.ReactNativeWebView;
export const envoyer = (message) => globalThis.ReactNativeWebView?.postMessage(JSON.stringify(message));

/** retour() ferme ce qui est ouvert par-dessus la salle et dit s'il y avait quelque chose à fermer. */
export function relierApplication($, retour) {
  if (!dansApplication()) return;
  $('quitter').hidden = false; $('quitter').addEventListener('click', () => envoyer({ type: 'fermer' }));
  window.museeRetour = () => { if (!retour()) envoyer({ type: 'fermer' }); };
  window.museeVeille = (oui) => dispatchEvent(new CustomEvent('musee:veille', { detail: !!oui }));
  window.museeCarnet = (c) => recevoirCarnet(undefined, { hash: `#${c}`, pathname: location.pathname, search: location.search });
  envoyer({ type: 'pret' });
}
