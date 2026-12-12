#!/usr/bin/env node
/**
 * Ajoute au fichier de champs de la veille (catalog/fields/veille.fields.json) les trois champs de la page
 * « Nouvelle veille » : rubrique, pays, lieux. Sans danger si on le relance : ce qui existe déjà n'est pas touché.
 * Complète ensuite les fiches existantes (valeurs vides) :  node scripts/generate-fiches-veille.mjs --migrer
 *
 *   node scripts/ajouter-champs-veille.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const chemin = path.join(path.dirname(fileURLToPath(import.meta.url)), 'catalog', 'fields', 'veille.fields.json');
const definition = JSON.parse(fs.readFileSync(chemin, 'utf-8'));
const AJOUTS = [
  { nom: 'rubrique', type: 'vocabulaire', vocabulaire: 'rubriques', obligatoire: false, source: 'curation' },
  { nom: 'pays', type: 'vocabulaire_liste', vocabulaire: 'pays', obligatoire: false, source: 'curation' },
  { nom: 'lieux', type: 'liste_libre', obligatoire: false, source: 'curation' },
];
const present = new Set(definition.champs.map((c) => c.nom));
const nouveaux = AJOUTS.filter((c) => present.has(c.nom) === false);
if (nouveaux.length === 0) { console.log('Les champs rubrique, pays et lieux sont déjà dans veille.fields.json.'); process.exit(0); }
// Placés juste avant « description », pour rester avec les champs de curation.
const i = definition.champs.findIndex((c) => c.nom === 'description');
definition.champs.splice(i >= 0 ? i : definition.champs.length, 0, ...nouveaux);
fs.writeFileSync(chemin, JSON.stringify(definition, null, 2) + '\n', 'utf-8');
console.log(`Ajouté à veille.fields.json : ${nouveaux.map((c) => c.nom).join(', ')}.`);
console.log('Ensuite : node scripts/generate-fiches-veille.mjs --migrer  (complète les fiches déjà créées).');
