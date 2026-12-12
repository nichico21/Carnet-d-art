#!/usr/bin/env node
/**
 * Utilisé par l'action GitHub « Appliquer les qualifications » (.github/workflows/qualifications.yml).
 * Reçoit le titre et le texte d'un ticket (variables TITRE et CORPS), range le texte dans
 * scripts/qualif/<lot>.export.txt, applique les qualifications puis régénère les données de l'appli.
 * Écrit un compte rendu lisible dans le fichier indiqué par RAPPORT, et « OK=1 » dans GITHUB_OUTPUT si des fiches ont changé.
 * Le texte du ticket n'est jamais exécuté : il est seulement lu comme données, ligne par ligne.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { lireExportQualif } from './lib-qualif.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const titre = process.env.TITRE ?? '';
const corps = process.env.CORPS ?? '';
const rapport = process.env.RAPPORT || path.join(__dirname, 'output', 'rapport-qualifications.txt');
const sortie = process.env.GITHUB_OUTPUT;

const fin = (texte, ok) => {
  fs.mkdirSync(path.dirname(rapport), { recursive: true });
  fs.writeFileSync(rapport, texte + '\n', 'utf-8');
  if (sortie) fs.appendFileSync(sortie, `ok=${ok ? 1 : 0}\n`);
  console.log(texte);
  process.exit(0);
};

// Nom du lot : ce qui suit « Qualifications » dans le titre, réduit à des caractères sûrs.
const lot = titre.replace(/^\s*Qualifications\s*/i, '').trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
if (!lot) fin('✕ Le titre du ticket doit être de la forme « Qualifications <nom du lot> », par exemple « Qualifications test1 ». Rien n\'a été appliqué.', false);

const { qualifications, erreurs } = lireExportQualif(corps);
if (qualifications.length === 0) fin('✕ Aucune qualification lisible dans le ticket (chaque ligne doit commencer par {). Rien n\'a été appliqué.' + (erreurs.length ? '\n' + erreurs.join('\n') : ''), false);

const dossier = path.join(__dirname, 'qualif');
fs.mkdirSync(dossier, { recursive: true });
// On ne garde que les lignes de données : un export est cumulatif et remplace le précédent du même lot.
const lignes = corps.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.startsWith('{') || l.startsWith('#'));
fs.writeFileSync(path.join(dossier, `${lot}.export.txt`), lignes.join('\n') + '\n', 'utf-8');

const lancer = (script) => spawnSync(process.execPath, [path.join(__dirname, script)], { encoding: 'utf-8', cwd: path.join(__dirname, '..') });
const a = lancer('appliquer-qualifications.mjs');
let texte = `Lot « ${lot} » : ${qualifications.length} œuvre(s) lue(s) dans le ticket.\n\n` + (a.stdout + a.stderr).trim();
if (erreurs.length) texte += '\n\nLignes illisibles :\n' + erreurs.join('\n');
const m = /(\d+) écrite\(s\)/.exec(a.stdout);
const ecrites = m ? Number(m[1]) : 0;
if (a.status !== 0) fin(texte + '\n\n✕ L\'application a échoué, rien n\'est enregistré.', false);

if (ecrites > 0) {
  const b = lancer('build-app-data.mjs');
  if (b.status !== 0) texte += '\n\n⚠ Les fiches sont à jour, mais build-app-data a échoué :\n' + (b.stdout + b.stderr).trim().split('\n').slice(-8).join('\n');
  else {
    texte += '\n\n✓ Données de l\'appli régénérées.';
    const p = lancer('publier-donnees.mjs');
    texte += p.status === 0 ? '\n✓ Données publiées pour l\'appli (docs/data).' : '\n⚠ Publication des données impossible :\n' + (p.stdout + p.stderr).trim().split('\n').slice(-4).join('\n');
  }
}
fin(texte, true);
