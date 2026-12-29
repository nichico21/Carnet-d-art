#!/usr/bin/env node
/**
 * Choisit un lot d'œuvres à qualifier (au hasard, mais de façon reproductible), parmi celles qui ne l'ont pas encore été.
 *
 *   node scripts/choisir-lot.mjs --nombre 100 --nom test1
 *
 * Écrit scripts/qualif/test1.lot.txt (un identifiant par ligne). Les autres commandes l'utilisent avec  --lot test1.
 * Pour retirer le même lot, relance avec la même graine ; pour un autre tirage, ajoute  --graine autre.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { choisirLot, lireLot } from './lib-qualif.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const option = (nom, defaut) => { const i = args.indexOf(nom); return i >= 0 ? args[i + 1] : defaut; };
const nombre = Number(option('--nombre', 100));
const nom = option('--nom', null);
const graine = option('--graine', nom ?? 'lot');
if (!nom || /^[A-Za-z0-9_-]+$/.test(nom) === false || Number.isInteger(nombre) === false || nombre <= 0) {
  console.error('Usage : node scripts/choisir-lot.mjs --nombre 100 --nom test1   (le nom : lettres, chiffres, - et _ seulement)');
  process.exit(1);
}

const dossier = path.join(__dirname, 'catalog', 'artworks');
const fiches = [];
for (const f of fs.readdirSync(dossier).filter((n) => /^Q\d+\.json$/.test(n))) {
  try { fiches.push(JSON.parse(fs.readFileSync(path.join(dossier, f), 'utf-8'))); } catch { console.warn(`⚠ illisible : ${f}`); }
}
const dejaPris = new Set();
const dossierLots = path.join(__dirname, 'qualif');
if (fs.existsSync(dossierLots)) {
  for (const f of fs.readdirSync(dossierLots).filter((n) => n.endsWith('.lot.txt') && n !== `${nom}.lot.txt`)) {
    for (const id of lireLot(fs.readFileSync(path.join(dossierLots, f), 'utf-8'))) dejaPris.add(id);
  }
}
const ids = choisirLot(fiches, nombre, graine, dejaPris);
const sortie = path.join(__dirname, 'qualif', `${nom}.lot.txt`);
fs.mkdirSync(path.dirname(sortie), { recursive: true });
fs.writeFileSync(sortie, `# Lot « ${nom} » — ${ids.length} œuvres (graine : ${graine})\n${ids.join('\n')}\n`, 'utf-8');
console.log(`${ids.length} œuvres choisies sur ${fiches.length} fiches → scripts/qualif/${nom}.lot.txt`);
console.log('\nEnsuite, dans l\'ordre :');
console.log(`  node scripts/analyser-images.mjs --lot ${nom}`);
console.log(`  node scripts/proposer-mouvements.mjs --lot ${nom}`);
console.log(`  node scripts/creer-page-qualification.mjs --lot ${nom}`);
