#!/usr/bin/env node
/**
 * Inscrit dans les fiches les qualifications validées sur le téléphone.
 *
 *   node scripts/appliquer-qualifications.mjs --essai   → contrôle et résume, sans rien écrire
 *   node scripts/appliquer-qualifications.mjs           → écrit dans les fiches
 *
 * Lit tous les fichiers scripts/qualif/*.export.txt (le texte copié depuis la page).
 * Une qualification qui ne respecte pas tes listes (mouvement, thèmes, caractéristiques) est refusée et signalée.
 * Les champs modifiés : mouvement, themes, caracteristiques, qualifieLe. Le reste de la fiche n'est pas touché.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { appliquerQualification, lireExportQualif, verifierQualification } from './lib-qualif.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const essai = process.argv.includes('--essai');
const lireJson = (...p) => JSON.parse(fs.readFileSync(path.join(__dirname, ...p), 'utf-8'));
const contexte = {
  vocabMouvements: lireJson('catalog', 'vocabularies', 'mouvements.json'),
  arbreThemes: lireJson('catalog', 'registres', 'themes_arbre.json'),
  definition: lireJson('catalog', 'registres', 'caracteristiques.json'),
};

const dossierQualif = path.join(__dirname, 'qualif');
const exports = fs.existsSync(dossierQualif) ? fs.readdirSync(dossierQualif).filter((f) => f.endsWith('.export.txt')) : [];
if (exports.length === 0) {
  console.log('Aucun fichier scripts/qualif/*.export.txt. Colle-y d\'abord le texte exporté par la page de qualification.');
  process.exit(0);
}

const parId = new Map();
for (const f of exports) {
  const { qualifications, erreurs } = lireExportQualif(fs.readFileSync(path.join(dossierQualif, f), 'utf-8'));
  for (const e of erreurs) console.warn(`⚠ ${f}, ${e}`);
  for (const q of qualifications) parId.set(q.id, { ...q, fichier: f });
}

const date = new Date().toISOString().slice(0, 10);
let ok = 0, refusees = 0, absentes = 0, inchangees = 0;
for (const q of parId.values()) {
  const problemes = verifierQualification(q, contexte);
  if (problemes.length) { refusees++; console.warn(`✕ ${q.id} (${q.fichier}) refusée :\n   - ${problemes.join('\n   - ')}`); continue; }
  const chemin = path.join(__dirname, 'catalog', 'artworks', `${q.id}.json`);
  if (fs.existsSync(chemin) === false) { absentes++; console.warn(`⚠ ${q.id} : pas de fiche dans le catalogue`); continue; }
  const brut = fs.readFileSync(chemin, 'utf-8');
  const fiche = JSON.parse(brut);
  const nouvelle = appliquerQualification(fiche, q, fiche.qualifieLe ?? date);
  if (JSON.stringify(nouvelle) === JSON.stringify(fiche)) { inchangees++; continue; }
  ok++;
  if (essai === false) fs.writeFileSync(chemin, JSON.stringify(nouvelle, null, 2) + (brut.endsWith('\n') ? '\n' : ''), 'utf-8');
}
console.log(`\n${parId.size} qualification(s) lue(s) : ${ok} ${essai ? 'à écrire' : 'écrite(s)'}, ${inchangees} déjà à jour, ${refusees} refusée(s), ${absentes} sans fiche.`);
if (essai) console.log('Essai : rien n\'a été écrit.');
else if (ok) console.log('Ensuite : node scripts/build-app-data.mjs pour transmettre les mouvements et thèmes à l\'appli.');
