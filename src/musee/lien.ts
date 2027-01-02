// Le musée virtuel s'ouvre dans le navigateur. Il ne voit pas ce qui est enregistré dans l'application :
// les œuvres du carnet lui sont transmises après le #, une partie de l'adresse qui n'est jamais envoyée au serveur.

const MUSEE = 'https://nichico21.github.io/Carnet-d-art/musee/reference/';

/** Adresse du musée avec les œuvres du carnet, la plus récemment ajoutée en premier. */
export function lienMusee(ids: readonly string[], datesAjout: Readonly<Record<string, number>> = {}): string {
  const tries = ids.filter((id) => /^[\w-]+$/.test(id)).sort((a, b) => (datesAjout[b] ?? 0) - (datesAjout[a] ?? 0));
  return `${MUSEE}#carnet=${tries.join(',')}`;
}
