// Logique pure (sans réseau) de la préparation des candidats : requêtes Wikidata, fusion des lignes, score de qualité.
// Utilisée par candidats-musee.mjs ; testée dans scripts/tests/lib-tri.test.mjs.

/** Les types d'œuvres retenus, comme dans fetch-artworks.mjs (Q3305213 = peinture). */
export const TYPES_PAR_DEFAUT = ['Q3305213', 'Q860861', 'Q93184', 'Q11060274', 'Q1400264', 'Q220659'];
export const TYPE_PEINTURE = ['Q3305213'];

const estQid = (s) => /^Q\d+$/.test(s);

/**
 * 1re requête : seulement les identifiants et le nombre de pages Wikipédia (sitelinks), triés du plus au moins notoire.
 * Elle est légère (pas de libellés ni de champs optionnels), donc Wikidata peut trier tout un musée avant de couper.
 * C'est ce tri AVANT la coupe qui manquait : sans lui, Wikidata renvoie n'importe quelles lignes.
 */
export function requeteTop(museeQid, types, limite) {
  if (!estQid(museeQid)) throw new Error(`Identifiant de musée invalide : ${museeQid}`);
  if (!types.length || !types.every(estQid)) throw new Error('Types d\'œuvres invalides');
  const n = Math.max(1, Math.floor(limite));
  return `
    SELECT DISTINCT ?item ?sitelinks WHERE {
      VALUES ?type { ${types.map((t) => `wd:${t}`).join(' ')} }
      ?item wdt:P195 wd:${museeQid}.
      ?item wdt:P31 ?type.
      ?item wdt:P18 ?image.
      ?item wikibase:sitelinks ?sitelinks.
    }
    ORDER BY DESC(?sitelinks) ?item
    LIMIT ${n}
  `;
}

/** 2e requête : le détail des œuvres retenues (une ligne par combinaison de valeurs : on fusionne ensuite). */
export function requeteDetails(qids) {
  if (!qids.length || !qids.every(estQid)) throw new Error('Identifiants d\'œuvres invalides');
  return `
    SELECT ?item ?itemLabel ?creatorLabel ?image ?inception ?height ?width ?materialLabel ?genreLabel ?typeLabel ?locationLabel ?sitelinks WHERE {
      VALUES ?item { ${qids.map((q) => `wd:${q}`).join(' ')} }
      OPTIONAL { ?item wdt:P31 ?type. }
      OPTIONAL { ?item wdt:P18 ?image. }
      OPTIONAL { ?item wdt:P170 ?creator. }
      OPTIONAL { ?item wdt:P571 ?inception. }
      OPTIONAL { ?item wdt:P2048 ?height. }
      OPTIONAL { ?item wdt:P2049 ?width. }
      OPTIONAL { ?item wdt:P186 ?material. }
      OPTIONAL { ?item wdt:P136 ?genre. }
      OPTIONAL { ?item wdt:P276 ?location. }
      OPTIONAL { ?item wikibase:sitelinks ?sitelinks. }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "fr,en". }
    }
  `;
}

/** Les identifiants (Q…) et leur nombre de sitelinks, dans l'ordre reçu, sans doublon. */
export function lireTop(bindings) {
  const vus = new Set();
  const res = [];
  for (const b of bindings) {
    const qid = String(b?.item?.value ?? '').split('/').pop();
    if (!estQid(qid) || vus.has(qid)) continue;
    vus.add(qid);
    res.push({ qid, sitelinks: Number(b.sitelinks?.value ?? 0) || 0 });
  }
  return res;
}

const MOTS_SENSIBLES = ['nu', 'nudité', 'nu féminin', 'nu masculin', 'érotique', 'scène de nu'];
export const estSensible = (genres) => genres.some((g) => MOTS_SENSIBLES.some((m) => g.toLowerCase().includes(m)));

function annee(inception) {
  const m = inception && inception.type === 'literal' ? /^(\d{4})/.exec(inception.value) : null;
  return m ? m[1] : null;
}

/** Fusionne les lignes de la 2e requête en une fiche par œuvre. Une œuvre sans titre lisible (juste un Q…) est ignorée. */
export function fusionnerDetails(bindings, nomMusee = '') {
  const parQid = new Map();
  for (const b of bindings) {
    const qid = String(b?.item?.value ?? '').split('/').pop();
    if (!estQid(qid)) continue;
    const o = parQid.get(qid) ?? { wikidataId: qid, genres: new Set(), types: new Set(), matieres: new Set(), lieux: new Set() };
    const prendre = (cle, v) => { if (o[cle] == null && v != null && v !== '') o[cle] = v; };
    prendre('titre', b.itemLabel?.value);
    prendre('artisteBrut', b.creatorLabel?.value);
    prendre('image', b.image?.value ? b.image.value.replace(/^http:\/\//, 'https://') : null);
    prendre('annee', annee(b.inception));
    prendre('hauteurCm', b.height?.value ? Number(b.height.value) : null);
    prendre('largeurCm', b.width?.value ? Number(b.width.value) : null);
    prendre('sitelinks', b.sitelinks?.value ? Number(b.sitelinks.value) : null);
    if (b.genreLabel?.value) o.genres.add(b.genreLabel.value);
    if (b.typeLabel?.value) o.types.add(b.typeLabel.value);
    if (b.materialLabel?.value) o.matieres.add(b.materialLabel.value);
    if (b.locationLabel?.value) o.lieux.add(b.locationLabel.value);
    parQid.set(qid, o);
  }
  const res = [];
  for (const o of parQid.values()) {
    if (!o.titre || estQid(o.titre) || !o.image) continue;
    const artisteBrut = o.artisteBrut ?? null;
    const artisteConnu = Boolean(artisteBrut) && !estQid(artisteBrut) && !/wikidata\.org/.test(artisteBrut);
    const court = nomMusee.toLowerCase().replace("musée d'", '').replace('musée du ', '');
    const lieux = [...o.lieux];
    res.push({
      wikidataId: o.wikidataId,
      titre: o.titre,
      artiste: artisteConnu ? artisteBrut : null,
      annee: o.annee ?? null,
      image: o.image,
      type: [...o.types][0] ?? null,
      genre: [...o.genres][0] ?? null,
      technique: [...o.matieres][0] ?? null,
      hauteurCm: o.hauteurCm ?? null,
      largeurCm: o.largeurCm ?? null,
      sitelinks: o.sitelinks ?? 0,
      sensible: estSensible([...o.genres]),
      // Une localisation actuelle qui ne mentionne pas le musée attendu est suspecte (dépôt ailleurs, erreur de tag).
      localisationSuspecte: Boolean(court) && lieux.length > 0 && !lieux.some((l) => l.toLowerCase().includes(court)),
    });
  }
  return res;
}

/**
 * Score de qualité de 0 à 100, avec le détail de ce qui le compose.
 * Le poids principal est la notoriété (pages Wikipédia, échelle logarithmique : passer de 1 à 10 pages compte plus que de 40 à 50).
 */
export function scorer(o) {
  const notoriete = Math.min(60, Math.round(12 * Math.log2(1 + Math.max(0, o.sitelinks || 0))));
  const artiste = o.artiste ? 15 : 0;
  const date = o.annee ? 10 : 0;
  const dimensions = o.hauteurCm && o.largeurCm ? 5 : 0;
  const genre = o.genre || o.technique ? 5 : 0;
  const malus = o.localisationSuspecte ? -20 : 0;
  const total = Math.max(0, Math.min(100, notoriete + artiste + date + dimensions + genre + malus));
  return { score: total, details: { notoriete, artiste, date, dimensions, genre, malus } };
}

/** Classe les candidats par score décroissant (égalité : plus de sitelinks, puis identifiant, pour un ordre stable). */
export function classer(candidats) {
  return candidats
    .map((o) => ({ ...o, ...scorer(o) }))
    .sort((a, b) => b.score - a.score || b.sitelinks - a.sitelinks || a.wikidataId.localeCompare(b.wikidataId));
}

/** Lit une liste d'identifiants Q… dans un texte (un par ligne ou séparés par des espaces, « # » commence un commentaire). */
export function lireListeQ(texte) {
  const res = [];
  const vus = new Set();
  for (const ligne of String(texte ?? '').split(/\r?\n/)) {
    const sansCommentaire = ligne.split('#')[0];
    for (const mot of sansCommentaire.split(/[\s,;]+/)) {
      const q = mot.trim().toUpperCase();
      if (estQid(q) && !vus.has(q)) { vus.add(q); res.push(q); }
    }
  }
  return res;
}

const sansAccents = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * Lit le texte exporté par la page de tri : une section « # Validées » puis une section « # Écartées ».
 * Sans aucun titre de section (liste collée à la main), tout est considéré comme validé.
 */
export function lireExport(texte) {
  const lignes = String(texte ?? '').split(/\r?\n/);
  const titre = (l) => { const m = /^\s*#\s*(validee|ecartee)s?\b/.exec(sansAccents(l)); return m ? m[1] : null; };
  const avecTitres = lignes.some((l) => titre(l));
  const sections = { validee: [], ecartee: [] };
  let courante = avecTitres ? null : 'validee';
  for (const l of lignes) {
    const t = titre(l);
    if (t) { courante = t; continue; }
    if (!courante) continue;
    for (const q of lireListeQ(l)) if (!sections[courante].includes(q)) sections[courante].push(q);
  }
  return { validees: sections.validee, ecartees: sections.ecartee };
}

/** Trouve la fiche du musée : par identifiant Wikidata si la fiche en a un, sinon par son nom (ou un de ses « nomsCatalogue »). */
export function trouverMusee(museeQid, fichesMusees, nom = null) {
  const par = fichesMusees.find((m) => museeQid && m?.wikidataId === museeQid);
  if (par) return par;
  if (!nom) return null;
  const cible = sansAccents(nom);
  return fichesMusees.find((m) => [m?.nom, ...(m?.nomsCatalogue ?? [])].some((n) => n && sansAccents(n) === cible)) ?? null;
}

/**
 * Transforme les candidats validés au format « brut » attendu par generate-fiches.mjs.
 * Les œuvres introuvables dans les candidats sont renvoyées à part (à collecter avec fetch-artwork-by-id.mjs).
 */
export function construireBrutes(qids, candidatsParQid, fichesMusees) {
  const brutes = [];
  const introuvables = [];
  for (const qid of qids) {
    const c = candidatsParQid.get(qid);
    if (!c) { introuvables.push(qid); continue; }
    const musee = trouverMusee(c.museeQid, fichesMusees, c.museeNom);
    brutes.push({
      wikidataId: qid,
      titre: c.titre,
      artiste: c.artiste ?? 'Artiste inconnu',
      annee: c.annee ?? null,
      image: c.image,
      technique: c.technique ?? null,
      hauteurCm: c.hauteurCm ?? null,
      largeurCm: c.largeurCm ?? null,
      genreWikidata: c.genre ?? null,
      notoriete: c.sitelinks ?? 0,
      lieuConservation: musee?.nom ?? c.museeNom ?? 'À compléter',
      ville: musee?.ville ?? 'À compléter',
      pays: musee?.pays ?? 'À compléter',
      localisationSuspecte: Boolean(c.localisationSuspecte),
      contenuSensible: Boolean(c.sensible),
      museeQid: c.museeQid ?? null,
    });
  }
  return { brutes, introuvables };
}
