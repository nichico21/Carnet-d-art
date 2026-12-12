#!/usr/bin/env node
/**
 * Propose le mouvement artistique de chaque œuvre à partir de Wikidata (données libres, CC0).
 *
 *   node scripts/proposer-mouvements.mjs --limite 30     → essai sur 30 œuvres, aucune fiche modifiée
 *   node scripts/proposer-mouvements.mjs                 → toutes les œuvres sans mouvement
 *   node scripts/proposer-mouvements.mjs --appliquer     → inscrit dans les fiches les propositions de confiance « haute »
 *                                                          (mouvement indiqué sur l'œuvre elle-même, sans ambiguïté)
 *   node scripts/proposer-mouvements.mjs --toutes        → reprend aussi les œuvres qui ont déjà un mouvement
 *   node scripts/proposer-mouvements.mjs --lot test1     → seulement les œuvres du lot scripts/qualif/test1.lot.txt
 *
 * Résultat détaillé : scripts/output/propositions-mouvements.json (à valider ensuite sur ton téléphone).
 * Les mouvements Wikidata que ta liste ne connaît pas sont listés à la fin : ajoute-les à
 * scripts/catalog/registres/mouvements_wikidata.json  ("libellé Wikidata": "nom dans ta liste").
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { anneeDe, anneeWikidata, construireTable, proposerMouvement } from './lib-mouvements.mjs';
import { lireLot } from './lib-qualif.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CATALOG = path.join(__dirname, 'catalog');
const API = process.env.WIKIDATA_API ?? 'https://www.wikidata.org/w/api.php';
const AGENT = 'CarnetDArt/1.0 (projet personnel; mouvements artistiques)';
const LOT = 50;

const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

export async function fetchJsonWikidata(url) {
  let erreur;
  for (let essai = 0; essai < 4; essai++) {
    try {
      const rep = await fetch(url, { headers: { 'User-Agent': AGENT, Accept: 'application/json' }, signal: AbortSignal.timeout(30000) });
      if (rep.ok) return await rep.json();
      erreur = new Error(`HTTP ${rep.status}`);
      if (rep.status !== 429 && rep.status < 500) break;
    } catch (e) { erreur = e; }
    await attendre(2000 * (essai + 1));
  }
  throw erreur;
}

/** Lit des entités Wikidata par lots de 50. props : « claims » ou « labels ». Retourne { Qxxx: entité }. */
export async function lireEntites(ids, props, fetchJson, pause = 300) {
  const resultat = {};
  const uniques = [...new Set(ids)];
  for (let i = 0; i < uniques.length; i += LOT) {
    const lot = uniques.slice(i, i + LOT);
    const url = `${API}?action=wbgetentities&format=json&ids=${lot.join('|')}&props=${props}&languages=fr|en`;
    const data = await fetchJson(url);
    for (const [id, e] of Object.entries(data.entities ?? {})) if (e && e.missing === undefined) resultat[id] = e;
    if (pause) await attendre(pause);
  }
  return resultat;
}

const retenus = (entite, propriete) => (entite?.claims?.[propriete] ?? []).filter((c) => c.rank !== 'deprecated');
const idsDe = (entite, propriete) => retenus(entite, propriete).map((c) => c.mainsnak?.datavalue?.value?.id).filter(Boolean);

/**
 * @param fiches  [{ id, titre, artiste, annee }]
 * @returns { propositions: { Qxxx: {...} }, nonReconnus: Map(libellé -> nombre d'œuvres) }
 */
export async function collecterPropositions(fiches, fetchJson, table, periodes, pause = 300, avancement = () => {}) {
  const oeuvres = await lireEntites(fiches.map((f) => f.id), 'claims', fetchJson, pause);
  avancement('œuvres lues');
  const idsArtistes = fiches.flatMap((f) => idsDe(oeuvres[f.id], 'P170'));
  const artistes = await lireEntites(idsArtistes, 'claims', fetchJson, pause);
  avancement('artistes lus');
  const idsMouvements = [
    ...fiches.flatMap((f) => idsDe(oeuvres[f.id], 'P135')),
    ...idsArtistes.flatMap((a) => idsDe(artistes[a], 'P135')),
  ];
  const mouvements = await lireEntites(idsMouvements, 'labels', fetchJson, pause);
  const libellesDe = (id) => ['fr', 'en'].map((l) => mouvements[id]?.labels?.[l]?.value).filter(Boolean);

  const propositions = {};
  const nonReconnus = new Map();
  for (const f of fiches) {
    const o = oeuvres[f.id];
    const createurs = idsDe(o, 'P170');
    const libellesOeuvre = idsDe(o, 'P135').flatMap(libellesDe);
    const libellesArtiste = createurs.flatMap((a) => idsDe(artistes[a], 'P135')).flatMap(libellesDe);
    const annee = anneeDe(f.annee) ?? anneeWikidata(retenus(o, 'P571')[0]?.mainsnak?.datavalue?.value);
    const p = proposerMouvement({ libellesOeuvre, libellesArtiste, annee }, table, periodes);
    propositions[f.id] = { titre: f.titre, artiste: f.artiste ?? null, annee, ...p, introuvableSurWikidata: !o };
    for (const l of new Set(p.nonReconnus)) nonReconnus.set(l, (nonReconnus.get(l) ?? 0) + 1);
  }
  return { propositions, nonReconnus };
}

// ------------------------------------------------------------------------------------------------

async function main() {
  const args = process.argv.slice(2);
  const iLim = args.indexOf('--limite');
  const limite = iLim >= 0 ? Number(args[iLim + 1]) : Infinity;
  const appliquer = args.includes('--appliquer');
  const toutes = args.includes('--toutes');
  const iLot = args.indexOf('--lot');
  const lot = iLot >= 0 ? new Set(lireLot(fs.readFileSync(path.join(__dirname, 'qualif', `${args[iLot + 1]}.lot.txt`), 'utf-8'))) : null;
  const dossier = path.join(CATALOG, 'artworks');
  const lireJson = (...p) => JSON.parse(fs.readFileSync(path.join(CATALOG, ...p), 'utf-8'));
  const table = construireTable(lireJson('registres', 'mouvements_wikidata.json'), lireJson('vocabularies', 'mouvements.json'));
  const periodes = lireJson('registres', 'mouvements_periodes.json');

  const cibles = [];
  for (const nom of fs.readdirSync(dossier).filter((f) => /^Q\d+\.json$/.test(f))) {
    if (cibles.length >= limite) break;
    if (lot && !lot.has(nom.slice(0, -5))) continue;
    const chemin = path.join(dossier, nom);
    const brut = fs.readFileSync(chemin, 'utf-8');
    let fiche;
    try { fiche = JSON.parse(brut); } catch { console.warn(`⚠ illisible : ${nom}`); continue; }
    const vide = !fiche.mouvement || fiche.mouvement === 'Non déterminé';
    if (vide || toutes) cibles.push({ chemin, brut, fiche });
  }
  console.log(`${cibles.length} œuvre(s) à examiner${appliquer ? '' : ' (aucune fiche ne sera modifiée)'}.`);
  if (cibles.length === 0) return;

  const { propositions, nonReconnus } = await collecterPropositions(
    cibles.map((c) => c.fiche), fetchJsonWikidata, table, periodes, 300, (m) => console.log('  ' + m));

  fs.mkdirSync(path.join(__dirname, 'output'), { recursive: true });
  const sortie = path.join(__dirname, 'output', 'propositions-mouvements.json');
  const anciennes = fs.existsSync(sortie) ? JSON.parse(fs.readFileSync(sortie, 'utf-8')) : {};
  fs.writeFileSync(sortie, JSON.stringify({ ...anciennes, ...propositions }, null, 2), 'utf-8');

  const comptes = { 'haute': 0, 'moyenne': 0, 'faible': 0, 'aucune': 0 };
  for (const p of Object.values(propositions)) comptes[p.confiance ?? 'aucune']++;
  const total = Object.keys(propositions).length;
  console.log(`\nRésultat sur ${total} œuvres :`);
  console.log(`  confiance haute   (mouvement indiqué sur l'œuvre)          : ${comptes.haute}`);
  console.log(`  confiance moyenne (déduit de l'artiste ou de plusieurs)   : ${comptes.moyenne}`);
  console.log(`  confiance faible  (artiste à plusieurs mouvements)         : ${comptes.faible}`);
  console.log(`  aucune proposition                                         : ${comptes.aucune}`);

  if (appliquer) {
    let ecrites = 0;
    for (const c of cibles) {
      const p = propositions[c.fiche.id];
      if (p?.confiance !== 'haute') continue;
      c.fiche.mouvement = p.propose;
      c.fiche.mouvements = [p.propose];
      fs.writeFileSync(c.chemin, JSON.stringify(c.fiche, null, 2) + (c.brut.endsWith('\n') ? '\n' : ''), 'utf-8');
      ecrites++;
    }
    console.log(`\n${ecrites} fiche(s) mise(s) à jour (confiance haute uniquement).`);
  }
  if (nonReconnus.size > 0) {
    console.log('\nMouvements Wikidata que ta liste ne connaît pas (à ajouter à registres/mouvements_wikidata.json) :');
    for (const [l, n] of [...nonReconnus].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(`  « ${l} » : ${n} œuvre(s)`);
  }
  console.log('\nDétail : scripts/output/propositions-mouvements.json');
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
