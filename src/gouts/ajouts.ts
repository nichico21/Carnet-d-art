// Les ajouts au Carnet dans le temps : le résumé (7 et 30 derniers jours) et le décompte jour par jour du calendrier.
// Les dates d'ajout (en millisecondes) viennent du carnet ; une œuvre enregistrée avant qu'on les retienne n'en a pas.

const deuxChiffres = (n: number) => String(n).padStart(2, '0');

/** Le jour, dans le fuseau du téléphone, au format AAAA-MM-JJ. */
export const jourLocal = (d: Date): string => `${String(d.getFullYear()).padStart(4, '0')}-${deuxChiffres(d.getMonth() + 1)}-${deuxChiffres(d.getDate())}`;

export interface ResumeAjouts {
  /** Toutes les œuvres enregistrées. */
  total: number;
  /** Ajoutées aujourd'hui ou durant les 6 jours précédents. */
  sur7: number;
  /** Ajoutées aujourd'hui ou durant les 29 jours précédents. */
  sur30: number;
  /** Enregistrées sans date d'ajout connue : elles ne comptent dans aucune période. */
  sansDate: number;
}

const dateValide = (t: unknown): t is number => typeof t === 'number' && Number.isFinite(t) && !Number.isNaN(new Date(t).getTime());

/** Le décompte des œuvres enregistrées (`ids`), d'après leur date d'ajout. */
export function resumerAjouts(ids: readonly string[], datesAjout: Readonly<Record<string, number>>, maintenant: Date = new Date()): ResumeAjouts {
  const auj = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate());
  const depuis = (jours: number) => jourLocal(new Date(auj.getFullYear(), auj.getMonth(), auj.getDate() - jours));
  const debut7 = depuis(6);
  const debut30 = depuis(29);
  const fin = jourLocal(auj);
  const r: ResumeAjouts = { total: ids.length, sur7: 0, sur30: 0, sansDate: 0 };
  for (const id of ids) {
    const t = datesAjout[id];
    if (!dateValide(t)) {
      r.sansDate += 1;
      continue;
    }
    const jour = jourLocal(new Date(t));
    if (jour > fin) continue;
    if (jour >= debut30) r.sur30 += 1;
    if (jour >= debut7) r.sur7 += 1;
  }
  return r;
}

/** Pour chaque jour (AAAA-MM-JJ), les œuvres enregistrées ce jour-là (dans l'ordre des `ids`). */
export function ajoutsParJour(ids: readonly string[], datesAjout: Readonly<Record<string, number>>): Record<string, string[]> {
  const jours: Record<string, string[]> = {};
  for (const id of ids) {
    const t = datesAjout[id];
    if (!dateValide(t)) continue;
    (jours[jourLocal(new Date(t))] ??= []).push(id);
  }
  return jours;
}
