#!/usr/bin/env node
/**
 * Collecte les œuvres que tu as validées dans la page de tri.
 *
 * Tu colles le texte exporté par la page dans un fichier scripts/tri/<nom>.txt (par exemple scripts/tri/orsay-2026-12-05.txt),
 * puis tu lances :   node scripts/collecter-validees.mjs
 *
 * Pour chaque œuvre validée qui n'est pas encore dans ton projet, il crée sa fiche brouillon dans 0_workspace/
 * (comme generate-fiches.mjs) à partir des données déjà récupérées par candidats-musee.mjs : pas de nouvelle requête Wikidata.
 * Il se relance sans risque : ce qui est déjà collecté est ignoré.
 *
 * Option : --essai  → montre ce qui serait fait, sans rien écrire.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chargerRegistre, enregistrer } from './registry.mjs';
import { construireBrutes, lireExport } from './lib-tri.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RACINE = path.join(__dirname, '..');
const essai = process.argv.includes('--essai');

const lireJson = (chemin) => JSON.parse(fs.readFileSync(chemin, 'utf-8'));
const fichiers = (dossier, ext) => (fs.existsSync(dossier) ? fs.readdirSync(dossier).filter((f) => f.endsWith(ext)) : []);

// 1. Les décisions : tous les fichiers de scripts/tri/
const validees = [];
const ecartees = new Set();
for (const f of fichiers(path.join(__dirname, 'tri'), '.txt')) {
  const r = lireExport(fs.readFileSync(path.join(__dirname, 'tri', f), 'utf-8'));
  for (const q of r.validees) if (!validees.includes(q)) validees.push(q);
  for (const q of r.ecartees) ecartees.add(q);
}
const conflits = validees.filter((q) => ecartees.has(q));
const aTraiter = validees.filter((q) => !ecartees.has(q));
if (conflits.length) console.warn(`⚠ Validées dans un fichier et écartées dans un autre, ignorées : ${conflits.join(', ')}`);
if (aTraiter.length === 0) {
  console.log('Aucune œuvre validée dans scripts/tri/*.txt. Colle-y d\'abord le texte exporté par la page de tri.');
  process.exit(0);
}

// 2. Ce qui est déjà dans le projet
const dejaLa = new Set();
for (const liste of Object.values(chargerRegistre())) for (const q of liste) dejaLa.add(q);
for (const dossier of [path.join(__dirname, 'catalog', 'artworks'), path.join(RACINE, '0_workspace')]) {
  for (const f of fichiers(dossier, '.json')) dejaLa.add(f.slice(0, -5));
}
const nouvelles = aTraiter.filter((q) => !dejaLa.has(q));
console.log(`${validees.length} œuvres validées, ${aTraiter.length - nouvelles.length} déjà dans le projet, ${nouvelles.length} à collecter.`);
if (nouvelles.length === 0) process.exit(0);

// 3. Les données des candidats (produites par candidats-musee.mjs)
const candidatsParQid = new Map();
for (const f of fichiers(path.join(__dirname, 'output'), '.json').filter((n) => /^candidats-Q\d+\.json$/.test(n))) {
  const museeQid = f.slice('candidats-'.length, -'.json'.length);
  for (const c of lireJson(path.join(__dirname, 'output', f))) candidatsParQid.set(c.wikidataId, { museeQid, ...c });
}
const fichesMusees = fichiers(path.join(__dirname, 'catalog', 'musees'), '.json').map((f) => lireJson(path.join(__dirname, 'catalog', 'musees', f)));

const { brutes, introuvables } = construireBrutes(nouvelles, candidatsParQid, fichesMusees);
if (introuvables.length) {
  console.warn(`⚠ Introuvables dans les candidats (relance candidats-musee.mjs, ou collecte-les à part) : ${introuvables.join(' ')}`);
  console.warn(`   Pour une œuvre isolée : node scripts/fetch-artwork-by-id.mjs ${introuvables.join(' ')}`);
}
for (const o of brutes) {
  const alerte = o.ville === 'À compléter' ? '  ⚠ musée sans fiche : lieu/ville/pays à compléter' : '';
  console.log(`  - ${o.titre} (${o.artiste})${alerte}`);
}
if (brutes.length === 0 || essai) {
  if (essai) console.log('\nEssai : rien n\'a été écrit.');
  process.exit(0);
}

// 4. generate-fiches.mjs lit wikidata-artworks.json : on y met uniquement ces œuvres nouvelles
//    (fetch-artworks.mjs réécrit aussi ce fichier à chaque collecte), puis il crée les fiches brouillon.
const sortie = path.join(__dirname, 'output', 'wikidata-artworks.json');
fs.mkdirSync(path.dirname(sortie), { recursive: true });
fs.writeFileSync(sortie, JSON.stringify(brutes.map(({ museeQid, ...reste }) => reste), null, 2), 'utf-8');
execFileSync('node', [path.join(__dirname, 'generate-fiches.mjs')], { stdio: 'inherit' });

// 5. On note ces œuvres dans le registre seulement une fois les fiches créées.
let registre = chargerRegistre();
const parMusee = new Map();
for (const o of brutes) {
  if (!o.museeQid) continue;
  parMusee.set(o.museeQid, [...(parMusee.get(o.museeQid) ?? []), o.wikidataId]);
}
for (const [museeQid, ids] of parMusee) registre = enregistrer(registre, museeQid, ids);

console.log(`\n${brutes.length} fiche(s) brouillon créée(s) dans 0_workspace/. Pour les ajouter au catalogue : node scripts/promote-brouillons.mjs`);
