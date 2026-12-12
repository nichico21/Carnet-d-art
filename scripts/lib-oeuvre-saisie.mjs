/**
 * Ajout d'œuvres depuis le téléphone : lecture de l'export de la page « Nouvelle œuvre » (un code Wikidata par ligne),
 * requête Wikidata, fabrication des œuvres « brutes » attendues par generate-fiches.mjs.
 *
 * Format d'export :
 *   # Œuvres (2026-12-12)
 *   Q3589090 # Le Pont de l'Europe — Gustave Caillebotte
 */
import { trouverMusee } from './lib-tri.mjs';

const estQid = (s) => /^Q\d+$/.test(s);

/** Les codes Q… de l'export (début de ligne, avant un éventuel # commentaire), sans doublon. */
export function lireExportOeuvres(texte) {
  const qids = [];
  const ignorees = [];
  for (const ligne of String(texte ?? '').split(/\r?\n/)) {
    const l = ligne.trim();
    if (!l || l.startsWith('#') || l.startsWith('`')) continue;
    const m = /^(?:https?:\/\/www\.wikidata\.org\/(?:wiki|entity)\/)?(Q\d+)\b/i.exec(l);
    if (!m) { ignorees.push(l.slice(0, 60)); continue; }
    const q = m[1].toUpperCase();
    if (!qids.includes(q)) qids.push(q);
  }
  return { qids, ignorees };
}

/** Détail des œuvres demandées : comme la collecte par musée, plus la collection (P195) et son identifiant. */
export function requeteOeuvres(qids) {
  if (!qids.length || !qids.every(estQid)) throw new Error('Identifiants d\'œuvres invalides');
  return `
    SELECT ?item ?itemLabel ?creatorLabel ?image ?inception ?height ?width ?materialLabel ?genreLabel ?collection ?collectionLabel ?location ?locationLabel ?sitelinks WHERE {
      VALUES ?item { ${qids.map((q) => `wd:${q}`).join(' ')} }
      OPTIONAL { ?item wdt:P18 ?image. }
      OPTIONAL { ?item wdt:P170 ?creator. }
      OPTIONAL { ?item wdt:P571 ?inception. }
      OPTIONAL { ?item wdt:P2048 ?height. }
      OPTIONAL { ?item wdt:P2049 ?width. }
      OPTIONAL { ?item wdt:P186 ?material. }
      OPTIONAL { ?item wdt:P136 ?genre. }
      OPTIONAL { ?item wdt:P195 ?collection. }
      OPTIONAL { ?item wdt:P276 ?location. }
      OPTIONAL { ?item wikibase:sitelinks ?sitelinks. }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "fr,en". }
    }
  `;
}

const MOTS_SENSIBLES = ['nu', 'nudité', 'nu féminin', 'nu masculin', 'érotique', 'scène de nu'];
const sensible = (genres) => genres.some((g) => MOTS_SENSIBLES.some((m) => g.toLowerCase().includes(m)));
const qidDe = (uri) => String(uri ?? '').split('/').pop();

/**
 * Fusionne les lignes de la requête en une œuvre brute par code. Retourne { brutes, refusees } :
 * refusees = [{ qid, raison }] (introuvable, sans titre lisible, sans image).
 * Le lieu : collection (P195) sinon localisation (P276) ; ville et pays viennent de la fiche du musée du catalogue
 * quand on la trouve (par code Wikidata ou par nom), sinon « À compléter ».
 */
export function fusionnerOeuvres(bindings, qidsDemandes, fichesMusees) {
  const parQid = new Map();
  for (const b of bindings) {
    const qid = qidDe(b?.item?.value);
    if (!estQid(qid)) continue;
    const o = parQid.get(qid) ?? { genres: new Set(), matieres: new Set() };
    const prendre = (cle, v) => { if (o[cle] == null && v != null && v !== '') o[cle] = v; };
    prendre('titre', b.itemLabel?.value);
    prendre('artisteBrut', b.creatorLabel?.value);
    prendre('image', b.image?.value ? b.image.value.replace(/^http:\/\//, 'https://') : null);
    const annee = b.inception?.type === 'literal' ? /^(\d{4})/.exec(b.inception.value)?.[1] : null;
    prendre('annee', annee ?? null);
    prendre('hauteurCm', b.height?.value ? Number(b.height.value) : null);
    prendre('largeurCm', b.width?.value ? Number(b.width.value) : null);
    prendre('sitelinks', b.sitelinks?.value ? Number(b.sitelinks.value) : null);
    prendre('collectionQid', b.collection?.value ? qidDe(b.collection.value) : null);
    prendre('collectionNom', b.collectionLabel?.value);
    prendre('lieuQid', b.location?.value ? qidDe(b.location.value) : null);
    prendre('lieuNom', b.locationLabel?.value);
    if (b.genreLabel?.value) o.genres.add(b.genreLabel.value);
    if (b.materialLabel?.value) o.matieres.add(b.materialLabel.value);
    parQid.set(qid, o);
  }
  const brutes = [];
  const refusees = [];
  for (const qid of qidsDemandes) {
    const o = parQid.get(qid);
    if (!o) { refusees.push({ qid, raison: 'introuvable sur Wikidata' }); continue; }
    if (!o.titre || estQid(o.titre)) { refusees.push({ qid, raison: 'pas de titre lisible sur Wikidata' }); continue; }
    if (!o.image) { refusees.push({ qid, raison: 'pas d\'image sur Wikidata (propriété P18)' }); continue; }
    const artisteConnu = Boolean(o.artisteBrut) && !estQid(o.artisteBrut) && !/wikidata\.org/.test(o.artisteBrut);
    const museeQid = o.collectionQid && estQid(o.collectionQid) ? o.collectionQid : (o.lieuQid && estQid(o.lieuQid) ? o.lieuQid : null);
    const nomLieu = (o.collectionNom && !estQid(o.collectionNom) ? o.collectionNom : null) ?? (o.lieuNom && !estQid(o.lieuNom) ? o.lieuNom : null);
    const musee = trouverMusee(museeQid, fichesMusees, nomLieu);
    brutes.push({
      wikidataId: qid,
      titre: o.titre,
      artiste: artisteConnu ? o.artisteBrut : 'Artiste inconnu',
      annee: o.annee ?? null,
      image: o.image,
      technique: [...o.matieres][0] ?? null,
      hauteurCm: o.hauteurCm ?? null,
      largeurCm: o.largeurCm ?? null,
      genreWikidata: [...o.genres][0] ?? null,
      notoriete: o.sitelinks ?? 0,
      lieuConservation: musee?.nom ?? nomLieu ?? 'À compléter',
      ville: musee?.ville ?? 'À compléter',
      pays: musee?.pays ?? 'À compléter',
      localisationSuspecte: false,
      contenuSensible: sensible([...o.genres]),
    });
  }
  return { brutes, refusees };
}
