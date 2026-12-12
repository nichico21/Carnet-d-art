/**
 * Proposer le mouvement artistique d'une œuvre à partir de Wikidata.
 *
 * Ordre de confiance :
 *   1. le mouvement indiqué sur l'œuvre elle-même (propriété P135 de l'œuvre) ;
 *   2. à défaut, les mouvements de son artiste (P135 de l'artiste), départagés par la date de l'œuvre
 *      lorsqu'il y en a plusieurs.
 * Les mouvements Wikidata sont traduits vers TA liste (vocabularies/mouvements.json) grâce à la table
 * registres/mouvements_wikidata.json (libellé Wikidata -> nom de ta liste).
 *
 * Module « pur » : aucun accès réseau ni fichier.
 */

export function normaliser(texte) {
  return String(texte ?? '')
    .toLowerCase()
    .replace(/œ/g, 'oe').replace(/æ/g, 'ae')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Table { libellé: nom } -> Map(libellé normalisé -> nom), complétée par les noms de ta liste eux-mêmes. */
export function construireTable(tableWikidata, vocabulaire = []) {
  const m = new Map(Object.entries(tableWikidata).map(([l, v]) => [normaliser(l), v]));
  for (const v of vocabulaire) if (!m.has(normaliser(v))) m.set(normaliser(v), v);
  return m;
}

/** Année d'une œuvre : « 1889 », « vers 1650 », « 1503-1519 » (prend la première), « 3e siècle » non géré -> null. */
export function anneeDe(texte) {
  if (texte === null || texte === undefined) return null;
  const m = /(?<![0-9])(-?\d{3,4})(?![0-9])/.exec(String(texte));
  return m ? Number(m[1]) : null;
}

/** Année d'une valeur de temps Wikidata (« +1889-00-00T00:00:00Z »). */
export function anneeWikidata(valeurTemps) {
  const m = /^([+-]?)(\d{1,5})-/.exec(valeurTemps?.time ?? '');
  return m ? (m[1] === '-' ? -1 : 1) * Number(m[2]) : null;
}

/** Distance entre une année et une période (0 si dedans). */
function ecart(annee, periode) {
  if (annee === null || !periode) return null;
  if (annee < periode[0]) return periode[0] - annee;
  if (annee > periode[1]) return annee - periode[1];
  return 0;
}

/** Trie des noms de mouvements : d'abord ceux dont la période contient l'année, puis les plus proches, puis les plus précis (période courte). */
export function departager(noms, annee, periodes) {
  const cle = (n) => {
    const p = periodes[n];
    const e = ecart(annee, p);
    return [e === null ? 1e9 : e, p ? p[1] - p[0] : 1e9];
  };
  return [...noms].sort((a, b) => {
    const [ea, la] = cle(a), [eb, lb] = cle(b);
    return ea - eb || la - lb;
  });
}

/**
 * @param {{ libellesOeuvre: string[], libellesArtiste: string[], annee: number|null }} entree libellés Wikidata (fr et en mélangés)
 * @returns {{ propose: string|null, source: 'oeuvre'|'artiste'|null, confiance: 'haute'|'moyenne'|'faible'|null, autres: string[], nonReconnus: string[] }}
 */
export function proposerMouvement({ libellesOeuvre = [], libellesArtiste = [], annee = null }, table, periodes = {}) {
  const nonReconnus = [];
  const traduire = (libelles) => {
    const noms = [];
    for (const l of libelles) {
      const n = table.get(normaliser(l));
      if (n) { if (!noms.includes(n)) noms.push(n); } else nonReconnus.push(l);
    }
    return noms;
  };
  const deOeuvre = traduire(libellesOeuvre);
  const deArtiste = traduire(libellesArtiste);

  if (deOeuvre.length > 0) {
    const classes = departager(deOeuvre, annee, periodes);
    return { propose: classes[0], source: 'oeuvre', confiance: classes.length === 1 ? 'haute' : 'moyenne', autres: classes.slice(1), nonReconnus };
  }
  if (deArtiste.length > 0) {
    const classes = departager(deArtiste, annee, periodes);
    const dedans = annee !== null && ecart(annee, periodes[classes[0]]) === 0;
    return { propose: classes[0], source: 'artiste', confiance: classes.length === 1 && dedans ? 'moyenne' : 'faible', autres: classes.slice(1), nonReconnus };
  }
  return { propose: null, source: null, confiance: null, autres: [], nonReconnus };
}
