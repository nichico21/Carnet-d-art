/**
 * Vocabulaire des thèmes en trois niveaux : thème > sous-thème > tag.
 *
 * Source de vérité : scripts/catalog/sources/themes_arbre.txt, que l'on édite à la main :
 *   - un thème par bloc, les blocs sont séparés par une ligne « / » ;
 *   - dans un bloc, la 1re ligne est le thème, puis les sous-thèmes séparés par une ligne « - » ;
 *   - dans un sous-thème, la 1re ligne est son nom, les lignes suivantes sont ses tags.
 *
 * Une fiche porte des valeurs de sous-thème ou de tag (jamais le thème seul). Le tag précis
 * suffit : ses parents s'en déduisent (voir etendre).
 */

const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** Lit le texte source et renvoie l'arbre [{ theme, sousThemes: [{ nom, tags: [] }] }]. Lève une erreur claire si le texte est mal formé. */
export function lireArbre(texte) {
  const lignes = String(texte ?? '').split(/\r?\n/).map((l) => l.trim()).filter((l) => l !== '');
  const blocs = [[]];
  for (const l of lignes) {
    if (l === '/') blocs.push([]);
    else blocs[blocs.length - 1].push(l);
  }
  const arbre = [];
  blocs.forEach((bloc, i) => {
    if (bloc.length === 0) throw new Error(`Bloc ${i + 1} vide (deux « / » de suite, ou « / » au début ou à la fin).`);
    const [theme, ...reste] = bloc;
    if (theme === '-') throw new Error(`Le bloc ${i + 1} commence par « - » : il manque le nom du thème.`);
    const groupes = [[]];
    for (const l of reste) {
      if (l === '-') groupes.push([]);
      else groupes[groupes.length - 1].push(l);
    }
    const sousThemes = groupes.map((g, j) => {
      if (g.length === 0) throw new Error(`Thème « ${theme} » : le sous-thème n° ${j + 1} est vide (ligne « - » en trop, ou thème sans sous-thème).`);
      return { nom: g[0], tags: g.slice(1) };
    });
    arbre.push({ theme, sousThemes });
  });
  return arbre;
}

/** Liste les problèmes de l'arbre (doublons de noms entre niveaux, etc.). Tableau vide = tout va bien. */
export function verifierArbre(arbre) {
  const problemes = [];
  const vus = new Map();
  const noter = (nom, lieu) => {
    const cle = norm(nom);
    if (vus.has(cle)) problemes.push(`« ${nom} » apparaît deux fois : ${vus.get(cle)} et ${lieu}`);
    else vus.set(cle, lieu);
  };
  for (const t of arbre) {
    // Les noms de thèmes peuvent coïncider avec rien d'autre : on les contrôle aussi pour éviter toute ambiguïté.
    noter(t.theme, `thème « ${t.theme} »`);
    for (const s of t.sousThemes) {
      noter(s.nom, `sous-thème « ${s.nom} » (${t.theme})`);
      for (const tag of s.tags) noter(tag, `tag « ${tag} » (${t.theme} > ${s.nom})`);
    }
  }
  return problemes;
}

/** Valeurs qu'une fiche peut porter : tous les sous-thèmes et tous les tags (les thèmes servent seulement à regrouper). */
export function aplatir(arbre) {
  return arbre.flatMap((t) => t.sousThemes.flatMap((s) => [s.nom, ...s.tags]));
}

/** Pour une valeur de fiche : { theme, sousTheme, tag|null }, ou null si inconnue. */
export function cheminDe(valeur, arbre) {
  for (const t of arbre) {
    for (const s of t.sousThemes) {
      if (s.nom === valeur) return { theme: t.theme, sousTheme: s.nom, tag: null };
      if (s.tags.includes(valeur)) return { theme: t.theme, sousTheme: s.nom, tag: valeur };
    }
  }
  return null;
}

/**
 * Ajoute à une liste de valeurs leurs parents (sous-thème et thème), sans doublon.
 * Sert aux filtres : une œuvre taguée « Judith » est aussi trouvée par « Biblique » et par « Religion et spiritualité ».
 */
export function etendre(valeurs, arbre) {
  const sortie = new Set();
  for (const v of valeurs ?? []) {
    sortie.add(v);
    const c = cheminDe(v, arbre);
    if (c) { sortie.add(c.sousTheme); sortie.add(c.theme); }
  }
  return [...sortie];
}
