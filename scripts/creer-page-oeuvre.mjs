#!/usr/bin/env node
/**
 * Crée la page « Nouvelle œuvre » : docs/oeuvre/nouvelle.html (à ouvrir sur le téléphone via GitHub Pages).
 *
 *   node scripts/creer-page-oeuvre.mjs [--repo nichico21/Carnet-d-art]
 *
 * La page embarque seulement la liste des œuvres déjà au catalogue (pour signaler les doublons) :
 * relance cette commande (puis commit/push) de temps en temps.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { genererPageOeuvre } from './page-oeuvre.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const i = args.indexOf('--repo');
const repo = i >= 0 ? args[i + 1] : 'nichico21/Carnet-d-art';

const dossier = path.join(__dirname, 'catalog', 'artworks');
const deja = fs.existsSync(dossier) ? fs.readdirSync(dossier).filter((f) => /^Q\d+\.json$/.test(f)).map((f) => f.slice(0, -5)) : [];
const sortie = path.join(__dirname, '..', 'docs', 'oeuvre', 'nouvelle.html');
fs.mkdirSync(path.dirname(sortie), { recursive: true });
fs.writeFileSync(sortie, genererPageOeuvre({ repo, date: new Date().toISOString().slice(0, 10), deja }), 'utf-8');
console.log(`${deja.length} œuvres déjà au catalogue (signalées dans la page).`);
console.log(`Page créée : docs/oeuvre/nouvelle.html  (${Math.round(fs.statSync(sortie).size / 1024)} Ko)`);
console.log(`Adresse : https://${repo.split('/')[0]}.github.io/${repo.split('/')[1]}/oeuvre/nouvelle.html`);
