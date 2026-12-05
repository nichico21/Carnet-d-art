// L'avancement de l'enregistrement des photos importées : « 3 / 12 » et la largeur de la barre.

export interface ProgresImport {
  fait: number;
  total: number;
}

/** La part faite, en pourcentage entier entre 0 et 100. */
export function pourcentage(progres: ProgresImport | null): number {
  if (!progres || progres.total <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((progres.fait / progres.total) * 100)));
}

/** Le message affiché pendant l'import : tant qu'on ne connaît pas le nombre de photos, on prépare. */
export function libelleProgres(progres: ProgresImport | null): string {
  if (!progres || progres.total <= 0) return 'Préparation des photos…';
  return `Enregistrement des photos : ${Math.min(progres.fait, progres.total)} / ${progres.total}`;
}
