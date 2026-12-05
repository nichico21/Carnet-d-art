#!/usr/bin/env node
/**
 * Prépare une sélection d'œuvres candidates pour un musée : les plus notoires d'abord (classées par score),
 * hors œuvres déjà collectées ou déjà triées. Produit :
 *   - scripts/output/candidats-<QID>.json  (les candidats avec leur score)
 *   - docs/tri/<qid>.html                  (la page de tri, à ouvrir sur le téléphone)
 *
 * Usage :
 *   node scripts/candidats-musee.mjs Q23402                      → Orsay, 300 candidats
 *   node scripts/candidats-musee.mjs "Musée d'Orsay" --nombre 150
 *   node scripts/candidats-musee.mjs Q23402 --peintures           → seulement les peintures
 *   Option : --repo proprietaire/depot (pour le lien du ticket ; défaut nichico21/Carnet-d-art)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chargerRegistre } from './registry.mjs';
import { TYPES_PAR_DEFAUT, TYPE_PEINTURE, classer, fusionnerDetails, lireListeQ, lireTop, requeteDetails, requeteTop } from './lib-tri.mjs';
import { genererPageTri } from './page-tri.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RACINE = path.join(__dirname, '..');
const UA = { 'User-Agent': 'CarnetDArtApp/0.1 (prototype personnel de catalogue artistique)' };
const TAILLE_LOT = 40;

function lireArguments() {
  const args = process.argv.slice(2);
  const opts = { nombre: 300, types: TYPES_PAR_DEFAUT, repo: 'nichico21/Carnet-d-art', musee: null };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--nombre') opts.nombre = Math.max(1, Math.min(1000, Number(args[++i]) || 300));
    else if (a === '--repo') opts.repo = args[++i];
    else if (a === '--peintures') opts.types = TYPE_PEINTURE;
    else if (!a.startsWith('--') && !opts.musee) opts.musee = a;
  }
  if (!opts.musee) {
    console.error('Usage : node scripts/candidats-musee.mjs <Qxxxxx ou nom du musée> [--nombre 300] [--peintures]');
    process.exit(1);
  }
  return opts;
}

async function json(url) {
  for (let essai = 1; essai <= 4; essai++) {
    const res = await fetch(url, { headers: { ...UA, Accept: 'application/sparql-results+json, application/json' } });
    if (res.ok) return res.json();
    if (![429, 502, 503, 504].includes(res.status) || essai === 4) throw new Error(`Wikidata a répondu ${res.status} :\n${(await res.text()).slice(0, 400)}`);
    const attente = essai * 15000;
    console.log(`  Erreur ${res.status}, nouvel essai dans ${attente / 1000}s (${essai}/4)...`);
    await new Promise((r) => setTimeout(r, attente));
  }
}

const sparql = (requete) => json('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(requete));

async function resoudreMusee(saisie) {
  if (/^Q\d+$/i.test(saisie)) {
    const qid = saisie.toUpperCase();
    const data = await json(`https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${qid}&props=labels&languages=fr|en&format=json`);
    const labels = data.entities?.[qid]?.labels ?? {};
    return { qid, nom: labels.fr?.value ?? labels.en?.value ?? qid };
  }
  const data = await json(`https://www.wikidata.org/w/api.php?action=wbsearchentities&format=json&search=${encodeURIComponent(saisie)}&language=fr&type=item&limit=1`);
  const t = data.search?.[0];
  if (!t) throw new Error(`Aucun résultat Wikidata pour "${saisie}". Essaie avec l'identifiant Qxxxxx.`);
  console.log(`  → Musée résolu : "${t.label}" (${t.id}) — ${t.description ?? 'pas de description'}`);
  return { qid: t.id, nom: t.label };
}

function dejaConnus(qid) {
  const connus = new Set(chargerRegistre()[qid] ?? []);
  const dossierFiches = path.join(__dirname, 'catalog', 'artworks');
  if (fs.existsSync(dossierFiches)) for (const f of fs.readdirSync(dossierFiches)) if (/^Q\d+\.json$/.test(f)) connus.add(f.slice(0, -5));
  // Tout ce qui figure dans scripts/tri/*.txt (validé ou écarté) a déjà été jugé : on ne le repropose pas.
  const dossierTri = path.join(__dirname, 'tri');
  if (fs.existsSync(dossierTri)) {
    for (const f of fs.readdirSync(dossierTri)) {
      if (f.endsWith('.txt')) for (const q of lireListeQ(fs.readFileSync(path.join(dossierTri, f), 'utf-8'))) connus.add(q);
    }
  }
  return connus;
}

async function main() {
  const opts = lireArguments();
  const musee = await resoudreMusee(opts.musee);
  console.log(`Musée : ${musee.nom} (${musee.qid})`);

  const connus = dejaConnus(musee.qid);
  console.log(`  ${connus.size} œuvres déjà collectées ou triées : elles ne seront pas reproposées.`);

  const limite = Math.min(5000, opts.nombre + connus.size + 50);
  console.log(`Recherche des ${limite} œuvres les plus notoires...`);
  const top = lireTop((await sparql(requeteTop(musee.qid, opts.types, limite))).results.bindings);
  const retenus = top.filter((t) => !connus.has(t.qid)).slice(0, opts.nombre);
  console.log(`  ${top.length} trouvées, ${retenus.length} nouvelles retenues.`);
  if (retenus.length === 0) { console.log('Rien de nouveau à proposer.'); return; }

  const lignes = [];
  for (let i = 0; i < retenus.length; i += TAILLE_LOT) {
    const lot = retenus.slice(i, i + TAILLE_LOT).map((t) => t.qid);
    console.log(`  Détails ${i + 1}–${i + lot.length} sur ${retenus.length}...`);
    lignes.push(...(await sparql(requeteDetails(lot))).results.bindings);
    await new Promise((r) => setTimeout(r, 2000));
  }

  const candidats = classer(fusionnerDetails(lignes, musee.nom)).map((c) => ({ ...c, museeQid: musee.qid, museeNom: musee.nom }));
  fs.mkdirSync(path.join(__dirname, 'output'), { recursive: true });
  const fichierJson = path.join(__dirname, 'output', `candidats-${musee.qid}.json`);
  fs.writeFileSync(fichierJson, JSON.stringify(candidats, null, 2), 'utf-8');

  const date = new Date().toISOString().slice(0, 10);
  const dossierPage = path.join(RACINE, 'docs', 'tri');
  fs.mkdirSync(dossierPage, { recursive: true });
  const fichierPage = path.join(dossierPage, `${musee.qid.toLowerCase()}.html`);
  fs.writeFileSync(fichierPage, genererPageTri({ musee: musee.nom, qid: musee.qid, repo: opts.repo, date, candidats }), 'utf-8');

  console.log(`\n${candidats.length} candidats (sur ${retenus.length} demandés ; les autres n'ont pas de titre lisible).`);
  console.log('Les 8 premiers :');
  for (const c of candidats.slice(0, 8)) console.log(`  ${String(c.score).padStart(3)}  ${c.titre} — ${c.artiste ?? 'artiste inconnu'} (${c.sitelinks} pages)`);
  console.log(`\nPage de tri : ${path.relative(RACINE, fichierPage)}`);
  console.log(`Données     : ${path.relative(RACINE, fichierJson)}`);
}

main().catch((err) => {
  console.error('Erreur fatale :', err.message);
  process.exit(1);
});
