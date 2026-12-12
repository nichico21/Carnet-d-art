#!/usr/bin/env node
/**
 * Publie les données de l'appli sous forme de fichiers JSON dans docs/data/ (servis par GitHub Pages), pour que
 * l'appli les télécharge au démarrage sans qu'il faille la recompiler ni toucher au Codespace.
 *
 *   node scripts/publier-donnees.mjs            (veille)
 *
 * Lit les fichiers générés src/data/*.generated.ts (écrits par build-veille-data.mjs, etc.) et en extrait les tableaux.
 * Ajouter un autre jeu de données = ajouter une ligne dans JEUX.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RACINE = path.join(__dirname, '..');
const SORTIE = path.join(RACINE, 'docs', 'data');

/** fichier publié → fichier généré source et noms des tableaux exportés qu'il contient */
export const JEUX = [
  { fichier: 'veille.json', source: path.join('src', 'data', 'veille.generated.ts'), tableaux: ['CONTENUS_VEILLE', 'DERNIERS_AJOUTS', 'PLUS_CONSULTES'] },
];

/** Extrait les `export const NOM: Type[] = [ … ];` d'un fichier généré (contenu JSON). */
export function extraireTableaux(texte) {
  const tableaux = {};
  const re = /export const ([A-Z][A-Z0-9_]*)\s*(?::[^=]+)?=\s*(\[[\s\S]*?\n\]);/g;
  for (const m of texte.matchAll(re)) tableaux[m[1]] = JSON.parse(m[2]);
  return tableaux;
}

export function publier(jeux = JEUX, racine = RACINE) {
  const sortie = path.join(racine, 'docs', 'data');
  fs.mkdirSync(sortie, { recursive: true });
  const rapport = [];
  for (const jeu of jeux) {
    const chemin = path.join(racine, jeu.source);
    if (fs.existsSync(chemin) === false) { rapport.push(`⚠ ${jeu.source} absent : ${jeu.fichier} non publié`); continue; }
    const tous = extraireTableaux(fs.readFileSync(chemin, 'utf-8'));
    const contenu = { version: 1, genereLe: new Date().toISOString() };
    for (const nom of jeu.tableaux) {
      if (Array.isArray(tous[nom]) === false) throw new Error(`${jeu.source} : tableau ${nom} introuvable`);
      contenu[nom] = tous[nom];
    }
    fs.writeFileSync(path.join(sortie, jeu.fichier), JSON.stringify(contenu), 'utf-8');
    rapport.push(`✓ docs/data/${jeu.fichier} : ${jeu.tableaux.map((n) => `${n} ${contenu[n].length}`).join(', ')}`);
  }
  return rapport;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(publier().join('\n'));
}
