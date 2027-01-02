// Le musée virtuel est une page du site, affichée dans l'application (voir MuseeVirtuel) ou, à défaut, dans le navigateur.
// Il ne voit pas ce qui est enregistré dans l'application : les œuvres du carnet lui sont transmises après le #,
// une partie de l'adresse qui n'est jamais envoyée au serveur.

export const SITE = 'https://nichico21.github.io/Carnet-d-art/';
const MUSEE = `${SITE}musee/reference/`;

/** Les œuvres du carnet, telles que le musée les lit : la plus récemment ajoutée en premier. */
export function carnetPourMusee(ids: readonly string[], datesAjout: Readonly<Record<string, number>> = {}): string {
  const tries = ids.filter((id) => /^[\w-]+$/.test(id)).sort((a, b) => (datesAjout[b] ?? 0) - (datesAjout[a] ?? 0));
  return `carnet=${tries.join(',')}`;
}

/** Adresse d'une de nos salles ; sans salle, celle de son propre musée (ou de sa création, s'il n'y en a pas encore). */
export function lienMusee(carnet: string, salle?: string): string {
  return `${MUSEE}${salle ? `?salle=${salle}` : '?creer'}#${carnet}`;
}
