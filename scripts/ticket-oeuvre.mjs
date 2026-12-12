#!/usr/bin/env node
/**
 * Utilisé par l'action GitHub « Ajouter des œuvres » (.github/workflows/oeuvre.yml).
 * Reçoit le titre et le texte d'un ticket (TITRE, CORPS) : des codes Wikidata (Q…), un par ligne, exportés par la page
 * « Nouvelle œuvre ». Pour chacun : lit Wikidata, crée la fiche dans scripts/catalog/artworks/ (statut « brouillon »,
 * curation à faire : mouvement, thèmes… via la page de qualification), régénère les données de l'appli et les publie.
 * Le musée de l'œuvre n'a pas besoin d'être déjà dans le catalogue : sinon ville et pays restent « À compléter ».
 *
 * OEUVRE_BINDINGS (essais seulement) : fichier JSON { "bindings": [...] } qui remplace la requête Wikidata.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { fusionnerOeuvres, lireExportOeuvres, requeteOeuvres } from './lib-oeuvre-saisie.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RACINE = path.join(__dirname, '..');
const DOSSIER_OEUVRES = path.join(__dirname, 'catalog', 'artworks');
const WORKSPACE = path.join(RACINE, '0_workspace');
const rapport = process.env.RAPPORT || path.join(__dirname, 'output', 'rapport-oeuvre.txt');
const sortie = process.env.GITHUB_OUTPUT;

const fin = (texte, ok) => {
  fs.mkdirSync(path.dirname(rapport), { recursive: true });
  fs.writeFileSync(rapport, texte + '\n', 'utf-8');
  if (sortie) fs.appendFileSync(sortie, `ok=${ok ? 1 : 0}\n`);
  console.log(texte);
  process.exit(0);
};
const fichiersJson = (dossier) => (fs.existsSync(dossier) ? fs.readdirSync(dossier).filter((f) => f.endsWith('.json')) : []);

async function interroger(qids) {
  if (process.env.OEUVRE_BINDINGS) return JSON.parse(fs.readFileSync(process.env.OEUVRE_BINDINGS, 'utf-8')).bindings;
  const url = 'https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(requeteOeuvres(qids));
  let derniere = null;
  for (let essai = 1; essai <= 3; essai += 1) {
    try {
      const ctrl = new AbortController();
      const minuteur = setTimeout(() => ctrl.abort(), 60000);
      try {
        const res = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': 'CarnetDArtApp/0.1 (catalogue artistique personnel)', Accept: 'application/sparql-results+json' } });
        if (!res.ok) throw new Error(`Wikidata a répondu ${res.status}`);
        return (await res.json()).results.bindings;
      } finally {
        clearTimeout(minuteur);
      }
    } catch (e) {
      derniere = e;
      await new Promise((r) => setTimeout(r, 3000 * essai));
    }
  }
  throw derniere;
}

const { qids, ignorees } = lireExportOeuvres(process.env.CORPS ?? '');
if (qids.length === 0) fin('✕ Aucun code Wikidata lisible dans le ticket (une œuvre par ligne, du type Q3589090). Rien n\'a été ajouté.' + (ignorees.length ? '\nLignes ignorées : ' + ignorees.join(' | ') : ''), false);

const dejaLa = new Set([...fichiersJson(DOSSIER_OEUVRES), ...fichiersJson(WORKSPACE)].map((f) => f.slice(0, -5)));
const nouvelles = qids.filter((q) => !dejaLa.has(q));
const lignes = qids.filter((q) => dejaLa.has(q)).map((q) => `⚠ ${q} : déjà dans le catalogue, non modifiée`);
let ajoutees = 0;

if (nouvelles.length > 0) {
  let bindings = [];
  try {
    for (let i = 0; i < nouvelles.length; i += 40) bindings = bindings.concat(await interroger(nouvelles.slice(i, i + 40)));
  } catch (e) {
    fin(`✕ Wikidata n'a pas répondu (${e.message}). Rien n'a été ajouté : renvoie le ticket dans quelques minutes.`, false);
  }
  const fichesMusees = fichiersJson(path.join(__dirname, 'catalog', 'musees')).flatMap((f) => {
    try { return [JSON.parse(fs.readFileSync(path.join(__dirname, 'catalog', 'musees', f), 'utf-8'))]; } catch { return []; }
  });
  const { brutes, refusees } = fusionnerOeuvres(bindings, nouvelles, fichesMusees);
  for (const r of refusees) lignes.push(`✕ ${r.qid} : ${r.raison}`);
  if (brutes.length > 0) {
    // generate-fiches.mjs lit ce fichier : on n'y met que les nouvelles œuvres.
    fs.mkdirSync(path.join(__dirname, 'output'), { recursive: true });
    fs.writeFileSync(path.join(__dirname, 'output', 'wikidata-artworks.json'), JSON.stringify(brutes, null, 2), 'utf-8');
    execFileSync(process.execPath, [path.join(__dirname, 'generate-fiches.mjs')], { stdio: 'inherit', cwd: RACINE });
    fs.mkdirSync(DOSSIER_OEUVRES, { recursive: true });
    for (const o of brutes) {
      const source = path.join(WORKSPACE, `${o.wikidataId}.json`);
      if (fs.existsSync(source) === false) { lignes.push(`✕ ${o.wikidataId} : fiche non créée`); continue; }
      fs.renameSync(source, path.join(DOSSIER_OEUVRES, `${o.wikidataId}.json`)); // seulement ces œuvres : le reste de 0_workspace n'est pas touché
      ajoutees += 1;
      const notes = [];
      if (o.artiste === 'Artiste inconnu') notes.push('artiste inconnu sur Wikidata');
      if (o.ville === 'À compléter') notes.push(`musée « ${o.lieuConservation} » pas dans le catalogue : ville et pays à compléter`);
      lignes.push(`✓ ${o.titre} (${o.artiste}${o.annee ? ', ' + o.annee : ''})${notes.length ? '\n   - ' + notes.join('\n   - ') : ''}`);
    }
  }
}
if (ignorees.length) lignes.push('Lignes ignorées : ' + ignorees.join(' | '));

let texte = `${qids.length} code(s) lu(s) dans le ticket : ${ajoutees} œuvre(s) ajoutée(s).\n\n` + lignes.join('\n');
if (ajoutees > 0) {
  const lancer = (script) => spawnSync(process.execPath, [path.join(__dirname, script)], { encoding: 'utf-8', cwd: RACINE });
  const b = lancer('build-app-data.mjs');
  texte += b.status === 0 ? '\n\n✓ Données de l\'appli régénérées.' : '\n\n⚠ Les fiches sont créées, mais build-app-data a échoué :\n' + (b.stdout + b.stderr).trim().split('\n').slice(-8).join('\n');
  if (b.status === 0) {
    const p = lancer('publier-donnees.mjs');
    texte += p.status === 0 ? '\n✓ Données publiées pour l\'appli (docs/data).' : '\n⚠ Publication des données impossible :\n' + (p.stdout + p.stderr).trim().split('\n').slice(-4).join('\n');
    texte += '\n\nProchaine étape : la nouvelle œuvre est à qualifier (mouvement, thèmes, caractéristiques) dans un prochain lot de qualification.';
  }
}
fin(texte, ajoutees > 0);
