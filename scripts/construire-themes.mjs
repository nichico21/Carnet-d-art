#!/usr/bin/env node
/**
 * Construit les fichiers de vocabulaire des thèmes à partir du texte source.
 *
 *   node scripts/construire-themes.mjs           → écrit les deux fichiers ci-dessous
 *   node scripts/construire-themes.mjs --essai   → vérifie et résume, sans rien écrire
 *
 * Lit      : scripts/catalog/sources/themes_arbre.txt        (le fichier que tu modifies)
 * Écrit    : scripts/catalog/registres/themes_arbre.json      (l'arbre thème > sous-thème > tags)
 *            scripts/catalog/vocabularies/themes.json          (liste à plat des valeurs autorisées dans une fiche)
 *
 * À relancer chaque fois que tu modifies le texte source.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { aplatir, lireArbre, verifierArbre } from './lib-themes.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE = path.join(__dirname, 'catalog', 'sources', 'themes_arbre.txt');
const SORTIE_ARBRE = path.join(__dirname, 'catalog', 'registres', 'themes_arbre.json');
const SORTIE_PLAT = path.join(__dirname, 'catalog', 'vocabularies', 'themes.json');
const essai = process.argv.includes('--essai');

let arbre;
try {
  arbre = lireArbre(fs.readFileSync(SOURCE, 'utf-8'));
} catch (e) {
  console.error(`Erreur dans ${path.relative(path.join(__dirname, '..'), SOURCE)} : ${e.message}`);
  process.exit(1);
}
const problemes = verifierArbre(arbre);
if (problemes.length) {
  console.error('Le vocabulaire contient des doublons (une même valeur ne doit exister qu\'à un seul endroit) :');
  problemes.forEach((p) => console.error('  - ' + p));
  process.exit(1);
}

const plat = aplatir(arbre);
let nbSous = 0, nbTags = 0;
for (const t of arbre) for (const s of t.sousThemes) { nbSous++; nbTags += s.tags.length; }
console.log(`${arbre.length} thèmes, ${nbSous} sous-thèmes, ${nbTags} tags (${plat.length} valeurs utilisables dans une fiche).`);
for (const t of arbre) console.log(`  ${t.theme} : ${t.sousThemes.length} sous-thèmes, ${t.sousThemes.reduce((n, s) => n + s.tags.length, 0)} tags`);
if (essai) { console.log('\nEssai : rien n\'a été écrit.'); process.exit(0); }

fs.mkdirSync(path.dirname(SORTIE_ARBRE), { recursive: true });
fs.writeFileSync(SORTIE_ARBRE, JSON.stringify(arbre, null, 2) + '\n', 'utf-8');
fs.writeFileSync(SORTIE_PLAT, JSON.stringify(plat, null, 2) + '\n', 'utf-8');
console.log('\nÉcrit : catalog/registres/themes_arbre.json et catalog/vocabularies/themes.json');
console.log('Ensuite : node scripts/migrer-vocabulaire.mjs themes   (simulation) pour voir les fiches à mettre en conformité.');
