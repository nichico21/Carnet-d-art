// Adresses des images de Wikimedia Commons.
//
// L'adresse du catalogue (Special:FilePath) passe par une redirection qui n'autorise pas la lecture par une salle en 3D :
// elle convient à une balise <img>, jamais à une texture. On demande donc l'adresse finale à l'API de Commons, par lots.

const API = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*&redirects=1&prop=imageinfo&iiprop=url&iiurlwidth=1280&titles=';
export const LOT = 40; // fichiers par demande (l'API en accepte 50)

/** Nom du fichier dans une adresse Special:FilePath, sinon null. */
export function fichierCommons(url) {
  const m = /Special:FilePath\/([^?#]+)/.exec(url || ''); if (!m) return null;
  try { return decodeURIComponent(m[1]).replace(/_/g, ' '); } catch (e) { return null; }
}

/** Fichier demandé → adresse, en suivant les noms corrigés et les fichiers renommés. */
export function lireReponse(fichiers, j) {
  const q = j.query || {}, vers = (l) => Object.fromEntries((l || []).map((x) => [x.from, x.to])), norme = vers(q.normalized), renvoi = vers(q.redirects), url = {};
  for (const p of q.pages || []) if (p.imageinfo) url[p.title] = p.imageinfo[0].thumburl || p.imageinfo[0].url;
  return Object.fromEntries(fichiers.map((f) => { let t = `File:${f}`; t = norme[t] || t; t = renvoi[t] || t; return [f, url[t] || null]; }));
}

/** Renvoie adresse(url) → Promise : l'adresse utilisable en texture. Les demandes du même instant partent ensemble. */
export function creerAdresses(chercher = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })) {
  const connues = {}; let attente = [], prevu = null;
  async function envoyer() {
    const tout = attente; attente = []; prevu = null;
    for (let i = 0; i < tout.length; i += LOT) {
      const lot = tout.slice(i, i + LOT), noms = [...new Set(lot.map((d) => d.nom))];
      try { Object.assign(connues, lireReponse(noms, await chercher(API + encodeURIComponent(noms.map((n) => `File:${n}`).join('|'))))); } catch (e) { /* non retenu : une nouvelle demande réessaiera */ }
      for (const d of lot) d.ok(connues[d.nom] || null);
    }
  }
  return (url) => {
    const nom = fichierCommons(url); if (!nom) return Promise.resolve(url || null);
    if (connues[nom]) return Promise.resolve(connues[nom]);
    return new Promise((ok) => { attente.push({ nom, ok }); prevu ||= setTimeout(envoyer, 20); });
  };
}
