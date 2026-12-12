#!/usr/bin/env node
/**
 * Publie les données de l'appli sous forme de fichiers JSON dans docs/data/ (servis par GitHub Pages), pour que
 * l'appli les télécharge au démarrage sans qu'il faille la recompiler ni toucher au Codespace.
 *
 *   node scripts/publier-donnees.mjs
 *
 * Lit les fichiers générés src/data/*.generated.ts (écrits par build-veille-data.mjs, build-app-data.mjs…) et en extrait
 * les tableaux (et objets) exportés. Ajouter un autre jeu de données = ajouter une ligne dans JEUX
 * (et son pendant dans src/data/remote.ts).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RACINE = path.join(__dirname, '..');

/** fichier publié → fichier généré source, tableaux exportés (`export const X: T[] = [ … ];`) et objets (`export const X = { … } as {`) */
export const JEUX = [
  { fichier: 'veille.json', source: path.join('src', 'data', 'veille.generated.ts'), tableaux: ['CONTENUS_VEILLE', 'DERNIERS_AJOUTS', 'PLUS_CONSULTES'], objets: [] },
  { fichier: 'artworks.json', source: path.join('src', 'data', 'artworks.generated.ts'), tableaux: ['ARTWORKS'], objets: ['FACETTES'] },
];

/** Extrait les tableaux et objets exportés d'un fichier généré (contenu JSON). */
export function extraireDonnees(texte) {
  const donnees = {};
  for (const m of texte.matchAll(/export const ([A-Z][A-Z0-9_]*)\s*(?::[^=]+)?=\s*(\[[\s\S]*?\n\]);/g)) donnees[m[1]] = JSON.parse(m[2]);
  for (const m of texte.matchAll(/export const ([A-Z][A-Z0-9_]*)\s*(?::[^=]+)?=\s*(\{[\s\S]*?\n\})\s*(?:as\s*\{|;)/g)) donnees[m[1]] = JSON.parse(m[2]);
  return donnees;
}
export const extraireTableaux = extraireDonnees;

export function publier(jeux = JEUX, racine = RACINE) {
  const sortie = path.join(racine, 'docs', 'data');
  fs.mkdirSync(sortie, { recursive: true });
  const rapport = [];
  for (const jeu of jeux) {
    const chemin = path.join(racine, jeu.source);
    if (fs.existsSync(chemin) === false) { rapport.push(`⚠ ${jeu.source} absent : ${jeu.fichier} non publié`); continue; }
    const tout = extraireDonnees(fs.readFileSync(chemin, 'utf-8'));
    const contenu = { version: 1, genereLe: new Date().toISOString() };
    for (const nom of jeu.tableaux) {
      if (Array.isArray(tout[nom]) === false) throw new Error(`${jeu.source} : tableau ${nom} introuvable`);
      contenu[nom] = tout[nom];
    }
    for (const nom of jeu.objets ?? []) {
      if (tout[nom] === null || typeof tout[nom] !== 'object' || Array.isArray(tout[nom])) throw new Error(`${jeu.source} : objet ${nom} introuvable`);
      contenu[nom] = tout[nom];
    }
    fs.writeFileSync(path.join(sortie, jeu.fichier), JSON.stringify(contenu), 'utf-8');
    rapport.push(`✓ docs/data/${jeu.fichier} : ${jeu.tableaux.map((n) => `${n} ${contenu[n].length}`).join(', ')}`);
  }
  return rapport;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(publier().join('\n'));
}
