/**
 * Saisie d'un contenu de veille depuis le téléphone : lecture de l'export de la page « Nouvelle veille »,
 * contrôle contre les listes du catalogue, lecture de la page du lien (titre, image, description) et
 * fabrication de la fiche.
 *
 * Format d'export (une ligne par contenu) :
 *   {"url":"https://…","nature":"podcast","source":"France Inter","rubrique":"Artistes","artistes":["Claude Monet"],
 *    "oeuvres":["Q123"],"mouvements":["Impressionnisme"],"musees":["musee-d-orsay"],"themes":["Paysage"],
 *    "pays":["France"],"lieux":["Le Havre"],"titre":"(facultatif)","description":"(facultatif)"}
 */

import { normaliser } from './verifier-liens-veille.mjs';

export const CHAMPS_LISTES = ['artistes', 'oeuvres', 'mouvements', 'musees', 'themes', 'pays', 'lieux'];

const ENTITES = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ', laquo: '«', raquo: '»', rsquo: '’', lsquo: '‘', hellip: '…', ndash: '–', mdash: '—', eacute: 'é', egrave: 'è', agrave: 'à', ecirc: 'ê', ccedil: 'ç', ocirc: 'ô', icirc: 'î', ucirc: 'û', euml: 'ë', oelig: 'œ' };

export function decoderEntites(texte) {
  if (texte == null) return null;
  return String(texte)
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, nom) => (nom.toLowerCase() in ENTITES ? ENTITES[nom.toLowerCase()] : m))
    .replace(/\s+/g, ' ')
    .trim();
}

function meta(html, attribut, valeur) {
  const balises = html.match(/<meta\b[^>]*>/gi) ?? [];
  for (const b of balises) {
    const cle = new RegExp(`\\b${attribut}\\s*=\\s*["']${valeur}["']`, 'i');
    if (!cle.test(b)) continue;
    const m = b.match(/\bcontent\s*=\s*("([^"]*)"|'([^']*)')/i);
    if (m) return m[2] ?? m[3];
  }
  return null;
}

/** Titre, image, description et date de publication d'une page, d'après ses balises meta. */
export function extraireMeta(html) {
  const texte = String(html ?? '');
  const titreBalise = texte.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? null;
  const date = meta(texte, 'property', 'article:published_time') ?? meta(texte, 'name', 'date') ?? null;
  return {
    titre: decoderEntites(meta(texte, 'property', 'og:title') ?? meta(texte, 'name', 'twitter:title') ?? titreBalise) || null,
    imageUrl: decoderEntites(meta(texte, 'property', 'og:image') ?? meta(texte, 'name', 'twitter:image')) || null,
    description: decoderEntites(meta(texte, 'property', 'og:description') ?? meta(texte, 'name', 'description')) || null,
    datePublication: date && /^\d{4}-\d{2}-\d{2}/.test(date) ? date.slice(0, 10) : null,
  };
}

export function slugifier(titre) {
  return String(titre)
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');
}

/** Nature et source probables d'un lien, d'après la table des sites (registres/veille_sites.json). */
export function deviner(url, sites) {
  let hote = '';
  let chemin = '';
  try {
    const u = new URL(url);
    hote = u.hostname.toLowerCase().replace(/^www\./, '');
    chemin = u.pathname.split('/').filter(Boolean)[0] ?? '';
  } catch {
    return { nature: null, source: null };
  }
  const site = (sites ?? []).find((s) => hote === s.domaine || hote.endsWith('.' + s.domaine));
  if (!site) return { nature: null, source: hote || null };
  const source = site.parChemin?.[chemin.toLowerCase()] ?? site.source;
  return { nature: site.nature ?? null, source };
}

/** Lit l'export de la page : une qualification JSON par ligne commençant par {. */
export function lireExportVeille(texte) {
  const parUrl = new Map();
  const erreurs = [];
  String(texte ?? '').split(/\r?\n/).forEach((ligne, i) => {
    const l = ligne.trim();
    if (!l.startsWith('{')) return;
    try {
      const s = JSON.parse(l);
      if (s && typeof s === 'object' && typeof s.url === 'string') parUrl.set(s.url.trim(), { ...s, url: s.url.trim() });
      else erreurs.push(`ligne ${i + 1} : pas d'adresse (url)`);
    } catch {
      erreurs.push(`ligne ${i + 1} : JSON illisible`);
    }
  });
  return { saisies: [...parUrl.values()], erreurs };
}

const liste = (v) => (Array.isArray(v) ? v : v == null || v === '' ? [] : [v]);

/**
 * Contrôle une saisie. ctx : { natures, rubriques, mouvements, pays, themes (Set de valeurs),
 * artistes (Map nom normalisé → nom exact), oeuvresIds, museesIds }.
 * Retourne { erreurs, avertissements }.
 */
export function verifierSaisie(s, ctx) {
  const erreurs = [];
  const avertissements = [];
  try {
    const u = new URL(s.url);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') erreurs.push('adresse : http ou https attendu');
  } catch {
    erreurs.push(`adresse invalide : ${s.url}`);
  }
  if (!ctx.natures.has(s.nature)) erreurs.push(`nature hors liste : « ${s.nature ?? ''} »`);
  if (!ctx.rubriques.has(s.rubrique)) erreurs.push(`rubrique hors liste : « ${s.rubrique ?? ''} »`);
  for (const champ of CHAMPS_LISTES) {
    if (s[champ] !== undefined && Array.isArray(s[champ]) === false) erreurs.push(`${champ} : une liste attendue`);
  }
  const hors = (valeurs, permis, nom) => {
    for (const v of liste(valeurs)) if (permis.has(v) === false) erreurs.push(`${nom} hors liste : « ${v} »`);
  };
  hors(s.mouvements, ctx.mouvements, 'mouvement');
  hors(s.pays, ctx.pays, 'pays');
  hors(s.themes, ctx.themes, 'thème');
  hors(s.oeuvres, ctx.oeuvresIds, 'œuvre');
  hors(s.musees, ctx.museesIds, 'musée');
  for (const a of liste(s.artistes)) if (ctx.artistes.has(normaliser(a)) === false) avertissements.push(`artiste « ${a} » absent du catalogue (conservé tel quel)`);
  return { erreurs, avertissements };
}

/** Les artistes avec l'orthographe exacte du catalogue, sans doublon. */
export function artistesExacts(noms, artistes) {
  return [...new Set(liste(noms).map((n) => artistes.get(normaliser(n)) ?? String(n).trim()).filter(Boolean))];
}

/**
 * La fiche d'un contenu : tous les champs du fichier de champs (veille.fields.json), les champs de curation
 * remplis d'après la saisie, statut « valide ». meta = ce qu'a donné la page du lien.
 */
export function ficheDepuisSaisie(s, metaPage, id, champs, artistes, jour) {
  const brut = {
    id,
    titre: s.titre?.trim() || metaPage.titre,
    type: s.nature,
    source: s.source?.trim() || null,
    url: s.url,
    imageUrl: metaPage.imageUrl ?? null,
    duree: null,
    datePublication: metaPage.datePublication ?? null,
  };
  const fiche = {};
  for (const champ of champs) {
    if (champ.source === 'systeme') fiche[champ.nom] = null;
    else fiche[champ.nom] = champ.type === 'vocabulaire_liste' || champ.type === 'liste_libre' ? [] : null;
  }
  Object.assign(fiche, brut);
  fiche.dateAjout = jour;
  fiche.compteurConsultations = 0;
  fiche.statut = 'valide';
  fiche.etiquetagePar = 'manuel';
  fiche.rubrique = s.rubrique;
  fiche.description = s.description?.trim() || metaPage.description || null;
  fiche.themesLies = liste(s.themes);
  fiche.mouvements = liste(s.mouvements);
  fiche.artistes = artistesExacts(s.artistes, artistes);
  fiche.oeuvresLiees = liste(s.oeuvres);
  fiche.museesIds = liste(s.musees);
  fiche.pays = liste(s.pays);
  fiche.lieux = liste(s.lieux);
  // Ordre : champs du fichier de champs d'abord, puis les éventuels champs en plus.
  const ordre = champs.map((c) => c.nom);
  const resultat = {};
  for (const n of ordre) resultat[n] = fiche[n];
  for (const [k, v] of Object.entries(fiche)) if (!(k in resultat)) resultat[k] = v;
  return resultat;
}
