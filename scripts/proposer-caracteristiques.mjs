#!/usr/bin/env node
/**
 * Montre ce que l'analyse d'image propose pour la température, la luminosité et la palette.
 * Ne modifie aucune fiche : c'est pour vérifier que les propositions te paraissent justes.
 *
 *   node scripts/proposer-caracteristiques.mjs               → 15 œuvres au hasard parmi celles déjà analysées
 *   node scripts/proposer-caracteristiques.mjs --nombre 40
 *   node scripts/proposer-caracteristiques.mjs Q3751961 Q17627520   → œuvres précises
 *   node scripts/proposer-caracteristiques.mjs --bilan       → répartition sur tout le catalogue analysé
 *
 * Prérequis : avoir lancé  node scripts/analyser-images.mjs  (version 2 de l'analyse).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { proposer } from './lib-caracteristiques.mjs';
import { VERSION_ANALYSE } from './lib-analyse.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DOSSIER = path.join(__dirname, 'catalog', 'artworks');
const args = process.argv.slice(2);
const iNb = args.indexOf('--nombre');
const nombre = iNb >= 0 ? Number(args[iNb + 1]) : 15;
const bilan = args.includes('--bilan');
const ids = args.filter((a, i) => /^Q\d+$/.test(a) && args[i - 1] !== '--nombre');

const fiches = [];
for (const f of fs.readdirSync(DOSSIER).filter((n) => n.endsWith('.json'))) {
  try {
    const fiche = JSON.parse(fs.readFileSync(path.join(DOSSIER, f), 'utf-8'));
    if (fiche.analyse?.version === VERSION_ANALYSE) fiches.push(fiche);
  } catch { /* fiche illisible : ignorée */ }
}
if (fiches.length === 0) {
  console.log(`Aucune fiche analysée (version ${VERSION_ANALYSE}). Lance d'abord : node scripts/analyser-images.mjs --limite 50`);
  process.exit(0);
}

if (bilan) {
  const compte = {};
  for (const f of fiches) {
    const p = proposer(f.analyse, f.titre);
    for (const [cle, v] of Object.entries(p)) for (const x of [].concat(v)) compte[`${cle} : ${x}`] = (compte[`${cle} : ${x}`] ?? 0) + 1;
  }
  console.log(`${fiches.length} œuvres analysées.\n`);
  for (const [k, n] of Object.entries(compte).sort()) console.log(`  ${k.padEnd(36)} ${String(n).padStart(5)}  (${Math.round((100 * n) / fiches.length)} %)`);
  process.exit(0);
}

let choisies = ids.length ? fiches.filter((f) => ids.includes(f.id)) : [...fiches].sort(() => Math.random() - 0.5).slice(0, nombre);
for (const id of ids) if (!fiches.some((f) => f.id === id)) console.log(`(${id} : pas encore analysée)`);
for (const f of choisies) {
  const a = f.analyse, p = proposer(a, f.titre);
  console.log(`${f.titre} — ${f.artiste ?? '?'}  [${f.id}]`);
  console.log(`   mesures : luminosité ${a.luminosite}, contraste ${a.contraste}, saturation ${a.saturation}, couleurs ${a.couleurs.map((c) => `${c.nom} ${Math.round(c.poids * 100)}%`).join(', ')}`);
  console.log(`   propose : ${p.temperature} · ${p.luminosite.join(' + ')} · ${p.palette.join(', ')}\n`);
}
