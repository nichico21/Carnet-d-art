#!/usr/bin/env node
/**
 * Crée la page « Nouvelle veille » : docs/veille/nouveau.html (à ouvrir sur le téléphone via GitHub Pages).
 *
 *   node scripts/creer-page-veille.mjs [--repo nichico21/Carnet-d-art]
 *
 * La page embarque les listes du catalogue (artistes, œuvres, musées, mouvements, thèmes, pays) :
 * relance cette commande (puis commit/push) quand le catalogue a beaucoup changé.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { genererPageVeille } from './page-veille.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const option = (nom, defaut) => { const i = args.indexOf(nom); return i >= 0 ? args[i + 1] : defaut; };
const repo = option('--repo', 'nichico21/Carnet-d-art');

const lireJson = (...p) => JSON.parse(fs.readFileSync(path.join(__dirname, ...p), 'utf-8'));
const manque = (fichier, conseil) => { console.error(`Fichier absent : ${fichier}. ${conseil}`); process.exit(1); };
for (const f of ['rubriques', 'pays', 'types_contenu', 'mouvements']) {
  if (!fs.existsSync(path.join(__dirname, 'catalog', 'vocabularies', `${f}.json`))) manque(`catalog/vocabularies/${f}.json`, f === 'rubriques' || f === 'pays' ? 'Dézippe veille.zip à la racine du projet.' : '');
}
const arbre = path.join(__dirname, 'catalog', 'registres', 'themes_arbre.json');
if (!fs.existsSync(arbre)) manque('catalog/registres/themes_arbre.json', 'Lance d\'abord  node scripts/construire-themes.mjs');

const dossierJson = (...p) => {
  const d = path.join(__dirname, ...p);
  if (!fs.existsSync(d)) return [];
  return fs.readdirSync(d).filter((f) => f.endsWith('.json')).sort().flatMap((f) => { try { return [JSON.parse(fs.readFileSync(path.join(d, f), 'utf-8'))]; } catch { return []; } });
};
const oeuvres = dossierJson('catalog', 'artworks').filter((f) => typeof f.id === 'string' && f.titre).map((f) => [f.id, String(f.titre), f.artiste ? String(f.artiste).trim() : '']);
const artistes = [...new Set(oeuvres.map((o) => o[2]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
oeuvres.sort((a, b) => a[1].localeCompare(b[1], 'fr'));
const fichesMusees = dossierJson('catalog', 'musees').filter((m) => m.id && m.nom);
const musees = fichesMusees.map((m) => [m.id, String(m.nom), m.ville ? String(m.ville) : '']).sort((a, b) => a[1].localeCompare(b[1], 'fr'));
const villes = [...new Set([...fichesMusees.map((m) => m.ville), ...dossierJson('catalog', 'artworks').map((f) => f.ville)].filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
const lieuxDejaUtilises = dossierJson('catalog', 'veille').flatMap((f) => (Array.isArray(f.lieux) ? f.lieux : []));

const donnees = {
  repo,
  date: new Date().toISOString().slice(0, 10),
  natures: lireJson('catalog', 'vocabularies', 'types_contenu.json'),
  rubriques: lireJson('catalog', 'vocabularies', 'rubriques.json'),
  mouvements: lireJson('catalog', 'vocabularies', 'mouvements.json'),
  pays: lireJson('catalog', 'vocabularies', 'pays.json'),
  themes: lireJson('catalog', 'registres', 'themes_arbre.json'),
  sites: fs.existsSync(path.join(__dirname, 'catalog', 'registres', 'veille_sites.json')) ? lireJson('catalog', 'registres', 'veille_sites.json') : [],
  artistes, oeuvres, musees,
  lieux: [...new Set([...lieuxDejaUtilises, ...villes])].sort((a, b) => a.localeCompare(b, 'fr')),
};

const sortie = path.join(__dirname, '..', 'docs', 'veille', 'nouveau.html');
fs.mkdirSync(path.dirname(sortie), { recursive: true });
fs.writeFileSync(sortie, genererPageVeille(donnees), 'utf-8');
console.log(`${artistes.length} artistes, ${oeuvres.length} œuvres, ${musees.length} musées dans la page.`);
console.log(`Page créée : docs/veille/nouveau.html  (${Math.round(fs.statSync(sortie).size / 1024)} Ko)`);
console.log(`Adresse : https://${repo.split('/')[0]}.github.io/${repo.split('/')[1]}/veille/nouveau.html`);
