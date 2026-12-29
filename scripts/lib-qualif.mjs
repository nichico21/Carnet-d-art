/**
 * Qualification des œuvres sur téléphone : choix d'un lot, données de la page, lecture de l'export, application aux fiches.
 * Module « pur » : aucun accès réseau ni fichier.
 *
 * Format de l'export (une œuvre par ligne, les lignes commençant par # sont des commentaires) :
 *   {"id":"Q1044742","mouvements":["Pointillisme","Néo-impressionnisme"],"themes":["Paysage"],"caracteristiques":{"temperature":"Froide","palette":["Vert","Bleu"]}}
 *
 * Une œuvre peut avoir plusieurs mouvements (3 au plus) : le premier est le principal ; il est aussi recopié dans le champ « mouvement »
 * de la fiche, que le reste de l'appli lit encore. L'ancien format « "mouvement":"X" » reste accepté.
 */

import { champsAPlat, proposer, verifierCaracteristiques } from './lib-caracteristiques.mjs';
import { aplatir } from './lib-themes.mjs';
import { urlMiniature } from './lib-analyse.mjs';

/** Générateur pseudo-aléatoire reproductible (mulberry32) : même graine, même tirage. */
function aleatoire(graine) {
  let h = 1779033703;
  for (const c of String(graine)) { h = Math.imul(h ^ c.charCodeAt(0), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Choisit au hasard (mais de façon reproductible) `nombre` œuvres pas encore qualifiées et dotées d'une image.
 * `exclus` : identifiants déjà proposés dans un autre lot (on ne les reprend pas).
 */
export function choisirLot(fiches, nombre, graine = 'lot', exclus = new Set()) {
  const candidates = fiches.filter((f) => /^Q\d+$/.test(f?.id ?? '') && f.image && !f.qualifieLe && !exclus.has(f.id)).map((f) => f.id).sort();
  const rnd = aleatoire(graine);
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  return candidates.slice(0, nombre);
}

/** Nom du prochain lot : « lot » suivi du plus grand numéro déjà utilisé + 1 (au minimum lot2). test1 → lot2 ; lot2, lot7 → lot8. */
export function prochainNomLot(noms) {
  let max = 1;
  for (const n of noms) { const m = /(\d+)$/.exec(String(n)); if (m) max = Math.max(max, Number(m[1])); }
  return `lot${max + 1}`;
}

/** Lit un fichier de lot : un identifiant par ligne (commentaires # et lignes vides ignorés). */
export function lireLot(texte) {
  return [...new Set(String(texte ?? '').split(/\r?\n/).map((l) => l.replace(/#.*/, '').trim()).filter((l) => /^Q\d+$/.test(l)))];
}

const MOUVEMENT_VIDE = (m) => !m || m === 'Non déterminé';
export const MAX_MOUVEMENTS = 3;

/** Liste de mouvements d'une fiche : « mouvements » si présent, sinon l'ancien champ « mouvement ». */
export function mouvementsDeFiche(f) {
  if (Array.isArray(f?.mouvements) && f.mouvements.length) return f.mouvements.filter((m) => !MOUVEMENT_VIDE(m));
  return MOUVEMENT_VIDE(f?.mouvement) ? [] : [f.mouvement];
}

/** Liste de mouvements d'une qualification, ancien format compris. */
export function mouvementsDeQualification(q) {
  if (Array.isArray(q?.mouvements)) return q.mouvements;
  return q?.mouvement ? [q.mouvement] : [];
}

/** Remplit un objet « c » plat (clés « temperature », « emotions.valence »…) depuis un objet imbriqué. */
export function aplatirCaracteristiques(imbrique, definition) {
  const c = {};
  for (const champ of champsAPlat(definition)) {
    const v = champ.chemin.reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), imbrique);
    if (v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)) continue;
    c[champ.chemin.join('.')] = champ.choix === 'multiple' ? [].concat(v) : v;
  }
  return c;
}

/** Inverse : objet plat -> objet imbriqué, sans valeur vide. */
export function imbriquerCaracteristiques(plat) {
  const out = {};
  for (const [cle, v] of Object.entries(plat ?? {})) {
    if (v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)) continue;
    const chemin = cle.split('.');
    let o = out;
    chemin.slice(0, -1).forEach((k) => { o = o[k] ??= {}; });
    o[chemin.at(-1)] = v;
  }
  return out;
}

/**
 * Données embarquées dans la page.
 * propositionsMouvements : contenu de scripts/output/propositions-mouvements.json (peut être vide).
 */
export function construireDonnees({ nom, repo, date, fiches, propositionsMouvements = {}, vocabMouvements, arbreThemes, definition }) {
  const oeuvres = fiches.map((f) => {
    const pm = propositionsMouvements[f.id] ?? {};
    const proposees = proposer(f.analyse, f.titre);
    const courantes = aplatirCaracteristiques(f.caracteristiques, definition);
    const auto = aplatirCaracteristiques(proposees, definition);
    const c = { ...auto, ...courantes };
    return {
      id: f.id,
      titre: f.titre ?? f.id,
      artiste: f.artiste ?? null,
      annee: f.annee ?? null,
      lieu: f.lieuConservation ?? null,
      image: urlMiniature(f.image, 900),
      mv: { courants: mouvementsDeFiche(f), propose: pm.propose ?? null, source: pm.source ?? null, confiance: pm.confiance ?? null, autres: pm.autres ?? [] },
      auto,
      init: {
        mouvements: mouvementsDeFiche(f).length ? mouvementsDeFiche(f) : (pm.propose ? [pm.propose] : []),
        themes: Array.isArray(f.themes) ? f.themes : [],
        c,
      },
    };
  });
  return {
    nom, repo, date,
    mouvements: vocabMouvements,
    themes: arbreThemes,
    champs: champsAPlat(definition).map((c) => ({ cle: c.chemin.join('.'), libelle: c.libelle, choix: c.choix, max: c.max ?? null, valeurs: c.valeurs })),
    oeuvres,
  };
}

/** Lit le texte exporté par la page. Retourne { qualifications: [...], erreurs: [...] } (la dernière ligne gagne en cas de doublon). */
export function lireExportQualif(texte) {
  const parId = new Map();
  const erreurs = [];
  String(texte ?? '').split(/\r?\n/).forEach((ligne, i) => {
    const l = ligne.trim();
    if (l === '' || l.startsWith('#')) return;
    if (l.startsWith('{') === false) return;
    try {
      const q = JSON.parse(l);
      if (q && typeof q === 'object' && typeof q.id === 'string') parId.set(q.id, q);
      else erreurs.push(`ligne ${i + 1} : pas d'identifiant`);
    } catch {
      erreurs.push(`ligne ${i + 1} : JSON illisible`);
    }
  });
  return { qualifications: [...parId.values()], erreurs };
}

/** Contrôle une qualification. Retourne la liste des problèmes (vide = conforme). */
export function verifierQualification(q, { vocabMouvements, arbreThemes, definition }) {
  const p = [];
  if (/^Q\d+$/.test(q.id ?? '') === false) p.push(`identifiant invalide : ${q.id}`);
  const mouvements = mouvementsDeQualification(q);
  for (const m of mouvements) if (vocabMouvements.includes(m) === false) p.push(`mouvement hors liste : « ${m} »`);
  if (new Set(mouvements).size !== mouvements.length) p.push('mouvements : valeur en double');
  if (mouvements.length > MAX_MOUVEMENTS) p.push(`mouvements : ${mouvements.length} valeurs, ${MAX_MOUVEMENTS} au plus`);
  if (q.themes !== undefined) {
    if (Array.isArray(q.themes) === false) p.push('themes : une liste attendue');
    else {
      const permis = new Set(aplatir(arbreThemes));
      for (const t of q.themes) if (permis.has(t) === false) p.push(`thème hors liste : « ${t} »`);
    }
  }
  for (const m of verifierCaracteristiques(q.caracteristiques, definition)) p.push(`caractéristiques : ${m}`);
  return p;
}

/** Applique une qualification à une fiche (renvoie une nouvelle fiche). Ne touche ni au statut ni aux textes. */
export function appliquerQualification(fiche, q, date) {
  const out = { ...fiche };
  const mouvements = mouvementsDeQualification(q);
  if (mouvements.length) { out.mouvements = mouvements; out.mouvement = mouvements[0]; }
  if (Array.isArray(q.themes)) out.themes = q.themes;
  const c = q.caracteristiques && Object.keys(q.caracteristiques).length ? q.caracteristiques : null;
  if (c) out.caracteristiques = c; else delete out.caracteristiques;
  out.qualifieLe = date;
  return out;
}
