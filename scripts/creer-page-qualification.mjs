#!/usr/bin/env node
/**
 * Crée la page de qualification d'un lot : docs/qualif/<lot>.html (à ouvrir sur le téléphone via GitHub Pages).
 *
 *   node scripts/creer-page-qualification.mjs --lot test1
 *
 * Utilise les analyses d'image (analyser-images.mjs) et les propositions de mouvement (proposer-mouvements.mjs)
 * déjà calculées : lance-les avant, sinon la page s'ouvre avec moins de propositions.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { construireDonnees, lireLot } from './lib-qualif.mjs';
import { genererPageQualification } from './page-qualification.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RACINE = path.join(__dirname, '..');
const args = process.argv.slice(2);
const option = (nom, defaut) => { const i = args.indexOf(nom); return i >= 0 ? args[i + 1] : defaut; };
const nom = option('--lot', null);
const repo = option('--repo', 'nichico21/Carnet-d-art');
if (!nom) { console.error('Usage : node scripts/creer-page-qualification.mjs --lot test1'); process.exit(1); }

const lireJson = (...p) => JSON.parse(fs.readFileSync(path.join(__dirname, ...p), 'utf-8'));
const fichierLot = path.join(__dirname, 'qualif', `${nom}.lot.txt`);
if (fs.existsSync(fichierLot) === false) { console.error(`Lot introuvable : scripts/qualif/${nom}.lot.txt (lance d'abord choisir-lot.mjs)`); process.exit(1); }
const arbre = path.join(__dirname, 'catalog', 'registres', 'themes_arbre.json');
if (fs.existsSync(arbre) === false) { console.error('themes_arbre.json absent : lance d\'abord  node scripts/construire-themes.mjs'); process.exit(1); }

const ids = lireLot(fs.readFileSync(fichierLot, 'utf-8'));
const fiches = [];
for (const id of ids) {
  const chemin = path.join(__dirname, 'catalog', 'artworks', `${id}.json`);
  if (fs.existsSync(chemin) === false) { console.warn(`⚠ fiche absente : ${id}`); continue; }
  fiches.push(JSON.parse(fs.readFileSync(chemin, 'utf-8')));
}
const fichierProps = path.join(__dirname, 'output', 'propositions-mouvements.json');
const propositionsMouvements = fs.existsSync(fichierProps) ? JSON.parse(fs.readFileSync(fichierProps, 'utf-8')) : {};

const donnees = construireDonnees({
  nom, repo, date: new Date().toISOString().slice(0, 10), fiches, propositionsMouvements,
  vocabMouvements: lireJson('catalog', 'vocabularies', 'mouvements.json'),
  arbreThemes: lireJson('catalog', 'registres', 'themes_arbre.json'),
  definition: lireJson('catalog', 'registres', 'caracteristiques.json'),
});

const sortie = path.join(RACINE, 'docs', 'qualif', `${nom}.html`);
fs.mkdirSync(path.dirname(sortie), { recursive: true });
fs.writeFileSync(sortie, genererPageQualification(donnees), 'utf-8');

const avec = (f) => donnees.oeuvres.filter(f).length;
console.log(`${donnees.oeuvres.length} œuvres dans la page.`);
console.log(`  avec une analyse d'image (couleurs, luminosité) : ${avec((o) => Object.keys(o.auto).length > 0)}`);
console.log(`  avec un mouvement proposé                      : ${avec((o) => o.mv.propose)}`);
console.log(`  avec un mouvement déjà inscrit                  : ${avec((o) => o.mv.courant)}`);
console.log(`\nPage : docs/qualif/${nom}.html`);
console.log('Pour la voir sur ton téléphone :');
console.log(`  git add docs scripts && git commit -m "Page de qualification ${nom}" && git push`);
console.log(`  puis ouvre https://${repo.split('/')[0]}.github.io/${repo.split('/')[1]}/qualif/${nom}.html (compte une minute)`);
