#!/usr/bin/env node
/**
 * Utilisé par l'action GitHub « Nouveau lot de qualification » (.github/workflows/lot.yml).
 * Reçoit le titre d'un ticket (TITRE) du type « Lot 100 » : choisit N œuvres pas encore qualifiées et jamais proposées
 * dans un lot précédent, analyse leurs images, propose les mouvements, crée la page docs/qualif/<lotN>.html.
 * Écrit un compte rendu dans RAPPORT, et « ok=1 » dans GITHUB_OUTPUT si une page a été créée.
 * Le titre est lu comme donnée : seul un nombre en est extrait.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { choisirLot, lireLot, prochainNomLot } from './lib-qualif.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RACINE = path.join(__dirname, '..');
const rapport = process.env.RAPPORT || path.join(__dirname, 'output', 'rapport-lot.txt');
const sortie = process.env.GITHUB_OUTPUT;
const depot = process.env.GITHUB_REPOSITORY || 'nichico21/Carnet-d-art';

const fin = (texte, ok) => {
  fs.mkdirSync(path.dirname(rapport), { recursive: true });
  fs.writeFileSync(rapport, texte + '\n', 'utf-8');
  if (sortie) fs.appendFileSync(sortie, `ok=${ok ? 1 : 0}\n`);
  console.log(texte);
  process.exit(0);
};

const m = /^\s*Lot\s*(\d+)?\s*$/i.exec(process.env.TITRE ?? '');
if (!m) fin('✕ Le titre du ticket doit être « Lot 100 » (ou « Lot » seul). Rien n\'a été fait.', false);
const nombre = Math.min(300, Math.max(1, Number(m[1] ?? 100)));

const dossierLots = path.join(__dirname, 'qualif');
fs.mkdirSync(dossierLots, { recursive: true });
const lots = fs.readdirSync(dossierLots).filter((n) => n.endsWith('.lot.txt'));
const dejaPris = new Set(lots.flatMap((f) => lireLot(fs.readFileSync(path.join(dossierLots, f), 'utf-8'))));
const nom = prochainNomLot(lots.map((f) => f.replace(/\.lot\.txt$/, '')));

const dossierFiches = path.join(__dirname, 'catalog', 'artworks');
const fiches = [];
for (const f of fs.readdirSync(dossierFiches).filter((n) => /^Q\d+\.json$/.test(n))) {
  try { fiches.push(JSON.parse(fs.readFileSync(path.join(dossierFiches, f), 'utf-8'))); } catch { /* fiche illisible : ignorée */ }
}
const ids = choisirLot(fiches, nombre, nom, dejaPris);
if (ids.length === 0) fin('Plus aucune œuvre à proposer : toutes celles qui ont une image sont déjà qualifiées ou dans un lot précédent.', false);
fs.writeFileSync(path.join(dossierLots, `${nom}.lot.txt`), `# Lot « ${nom} » — ${ids.length} œuvres\n${ids.join('\n')}\n`, 'utf-8');

const lancer = (script, args = []) => spawnSync(process.execPath, [path.join(__dirname, script), ...args], { encoding: 'utf-8', cwd: RACINE, env: process.env });
const queue = (r, n) => (r.stdout + r.stderr).trim().split('\n').slice(-n).join('\n');
const notes = [];
const a = lancer('analyser-images.mjs', ['--lot', nom]);
if (a.status !== 0) notes.push('⚠ Analyse des images incomplète (la page s\'ouvre avec moins de propositions de couleurs) :\n' + queue(a, 4));
const p = lancer('proposer-mouvements.mjs', ['--lot', nom]);
if (p.status !== 0) notes.push('⚠ Propositions de mouvement impossibles :\n' + queue(p, 4));
const c = lancer('creer-page-qualification.mjs', ['--lot', nom, '--repo', depot]);
if (c.status !== 0) fin(`✕ La page n'a pas pu être créée :\n${queue(c, 8)}`, false);

const [proprietaire, nomDepot] = depot.split('/');
const url = `https://${proprietaire}.github.io/${nomDepot}/qualif/${nom}.html`;
fin(`✓ Lot « ${nom} » prêt : ${ids.length} œuvres à qualifier.\n\nPage à ouvrir sur ton téléphone (compte une à deux minutes après ce message) :\n${url}\n` + (notes.length ? '\n' + notes.join('\n\n') : ''), true);
