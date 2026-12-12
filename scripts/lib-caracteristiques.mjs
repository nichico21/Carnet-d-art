/**
 * Caractéristiques d'une œuvre (température, luminosité, palette, densité, composition, facture,
 * figuration, émotions) : contrôle des valeurs et propositions automatiques tirées de l'analyse d'image.
 *
 * La liste des valeurs autorisées vit dans scripts/catalog/registres/caracteristiques.json.
 * Une fiche les porte dans le champ « caracteristiques » :
 *   { temperature, luminosite, palette: [], densite, composition, facture, figuration,
 *     emotions: { valence, intensite, types: [] } }
 *
 * Seules trois caractéristiques se déduisent des pixels : température, luminosité et palette.
 * Ce sont des PROPOSITIONS à valider par un humain, jamais des vérités.
 */

/** À plat : [{ chemin: ['emotions','valence'], libelle, choix, max?, valeurs }] */
export function champsAPlat(definition) {
  return definition.champs.flatMap((c) =>
    c.sousChamps ? c.sousChamps.map((s) => ({ ...s, chemin: [c.cle, s.cle], libelle: `${c.libelle} › ${s.libelle}` })) : [{ ...c, chemin: [c.cle] }]);
}

const lire = (obj, chemin) => chemin.reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), obj);

/** Contrôle une valeur « caracteristiques » de fiche. Renvoie la liste des problèmes (vide = conforme). Les champs absents sont permis. */
export function verifierCaracteristiques(caracteristiques, definition) {
  if (caracteristiques === undefined || caracteristiques === null) return [];
  if (typeof caracteristiques !== 'object' || Array.isArray(caracteristiques)) return ['« caracteristiques » doit être un objet'];
  const problemes = [];
  const connus = new Set();
  for (const champ of champsAPlat(definition)) {
    const nom = champ.chemin.join('.');
    connus.add(champ.chemin[0]);
    const v = lire(caracteristiques, champ.chemin);
    if (v === undefined || v === null) continue;
    if (champ.choix === 'unique') {
      if (typeof v !== 'string') problemes.push(`${nom} : une seule valeur attendue (texte)`);
      else if (!champ.valeurs.includes(v)) problemes.push(`${nom} : « ${v} » n'est pas dans la liste`);
    } else {
      if (!Array.isArray(v)) { problemes.push(`${nom} : une liste attendue`); continue; }
      for (const x of v) if (!champ.valeurs.includes(x)) problemes.push(`${nom} : « ${x} » n'est pas dans la liste`);
      if (new Set(v).size !== v.length) problemes.push(`${nom} : valeur en double`);
      if (champ.max && v.length > champ.max) problemes.push(`${nom} : ${v.length} valeurs, ${champ.max} au plus`);
    }
  }
  for (const k of Object.keys(caracteristiques)) if (!connus.has(k)) problemes.push(`champ inconnu : « ${k} »`);
  return problemes;
}

// --- Propositions automatiques --------------------------------------------------------------

export const PALETTE_DEPUIS_ANALYSE = {
  rouge: 'Rouge', orange: 'Orange', jaune: 'Jaune / Or', vert: 'Vert', bleu: 'Bleu', violet: 'Violet',
  rose: 'Rose', marron: 'Brun / Terre', noir: 'Noir', blanc: 'Blanc', gris: 'Gris',
};
const CHAUDES = ['rouge', 'orange', 'jaune', 'marron', 'rose'];
const FROIDES = ['vert', 'bleu', 'violet'];
const NEUTRES = ['noir', 'gris', 'blanc'];

/** Seuils modifiables : on les ajuste en comparant les propositions à tes propres jugements. */
export const SEUILS = {
  paletteMin: 0.12,       // poids minimal d'une couleur pour entrer dans la palette proposée
  neutreMin: 0.25,        // noir, gris et blanc n'entrent dans la palette que s'ils couvrent au moins ce poids
  temperatureChaude: 0.62, // part de teintes chaudes (parmi les teintes chaudes + froides) à partir de laquelle l'œuvre est « Chaude »
  temperatureFroide: 0.38,
  chromatiqueMin: 0.15,    // en dessous, l'image est presque sans couleur : « Équilibrée »
  sombre: 32,              // luminosité moyenne (0-100) sous laquelle l'œuvre est « Sombre »
  nocturne: 30,
  claire: 62,
  contraste: 30,           // contraste (0-100) à partir duquel l'œuvre est « Contrastée »
};

const MOTS_NUIT = /\b(nuit|nocturne|clair de lune|lune|étoilée?s?)\b/i;

/**
 * @param analyse le champ « analyse » d'une fiche (voir analyser-images.mjs, version 2)
 * @param titre   titre de l'œuvre, utilisé seulement pour repérer une scène de nuit
 * @returns {{temperature?:string, luminosite?:string[], palette?:string[]}} uniquement les propositions possibles
 */
export function proposer(analyse, titre = '') {
  if (!analyse || !Array.isArray(analyse.couleurs) || typeof analyse.luminosite !== 'number') return {};
  const poids = (noms) => analyse.couleurs.filter((c) => noms.includes(c.nom)).reduce((s, c) => s + c.poids, 0);
  const chaud = poids(CHAUDES), froid = poids(FROIDES);
  const out = {};

  if (chaud + froid < SEUILS.chromatiqueMin) out.temperature = 'Équilibrée';
  else {
    const part = chaud / (chaud + froid);
    out.temperature = part >= SEUILS.temperatureChaude ? 'Chaude' : part <= SEUILS.temperatureFroide ? 'Froide' : 'Équilibrée';
  }

  const L = analyse.luminosite;
  const C = typeof analyse.contraste === 'number' ? analyse.contraste : 0;
  const bleutee = chaud + froid >= SEUILS.chromatiqueMin && froid / (chaud + froid) >= 0.6;
  // Jusqu'à deux valeurs : la luminosité d'ensemble, puis « Contrastée » si les écarts clair/sombre sont forts.
  let base = null;
  if (L < SEUILS.nocturne && (bleutee || MOTS_NUIT.test(titre))) base = 'Nocturne';
  else if (L < SEUILS.sombre) base = 'Sombre';
  else if (L >= SEUILS.claire) base = 'Claire / Plein jour';
  const lum = base ? [base] : [];
  if (C >= SEUILS.contraste && base !== 'Nocturne') lum.push('Contrastée');
  out.luminosite = lum.length ? lum : ['Moyenne / Diffuse'];

  out.palette = analyse.couleurs
    .filter((c) => PALETTE_DEPUIS_ANALYSE[c.nom] && c.poids >= (NEUTRES.includes(c.nom) ? SEUILS.neutreMin : SEUILS.paletteMin))
    .slice(0, 3)
    .map((c) => PALETTE_DEPUIS_ANALYSE[c.nom]);
  if (out.palette.length === 0 && analyse.couleurs[0]) out.palette = [PALETTE_DEPUIS_ANALYSE[analyse.couleurs[0].nom]];
  return out;
}
