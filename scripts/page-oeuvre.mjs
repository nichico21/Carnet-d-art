// Génère la page « Nouvelle œuvre » (un seul fichier HTML, sans dépendance), prévue pour le téléphone :
// on cherche une œuvre sur Wikidata (par titre, artiste ou code Q), on vérifie qu'on a la bonne grâce à l'image,
// puis on exporte la liste vers un ticket GitHub, qui crée les fiches.

const SEP_LIGNE = String.fromCharCode(0x2028);
const SEP_PARAGRAPHE = String.fromCharCode(0x2029);
const echapperJson = (valeur) =>
  JSON.stringify(valeur).replaceAll('<', '\\u003c').replaceAll(SEP_LIGNE, '\\u2028').replaceAll(SEP_PARAGRAPHE, '\\u2029');

/** @param donnees { repo, date, deja: codes des œuvres déjà au catalogue } */
export function genererPageOeuvre(donnees) {
  return PAGE.replace('__DONNEES__', () => echapperJson(donnees));
}

const PAGE = String.raw`<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Nouvelle œuvre</title>
<style>
:root { --fond:#f7f4ee; --carte:#fffdf9; --texte:#1c1a17; --doux:#6d675d; --trait:#e3ddd1; --accent:#a8324f; --ok:#2e7d4f; --media:#ebe5d8; --alerte:#b4651a; --haut:65px; }
@media (prefers-color-scheme: dark) { :root { --fond:#141210; --carte:#1d1a17; --texte:#f1ece3; --doux:#a79f92; --trait:#2e2a25; --accent:#e58aa3; --ok:#5fbf86; --media:#26221e; --alerte:#e0a35c; } }
* { box-sizing:border-box; }
html { scroll-padding-top:calc(var(--haut) + 230px); }
body { margin:0; background:var(--fond); color:var(--texte); font:16px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif; padding-bottom:92px; overflow-anchor:none; }
header { position:sticky; top:0; z-index:6; background:var(--fond); border-bottom:1px solid var(--trait); padding:10px 16px; height:var(--haut); display:flex; align-items:center; gap:10px; }
header .t { flex:1; min-width:0; }
header h1 { margin:0; font-size:17px; font-weight:650; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
header .sous { color:var(--doux); font-size:13px; }
header button { width:44px; height:44px; border-radius:12px; border:1.5px solid var(--trait); background:var(--carte); color:var(--texte); font-size:20px; cursor:pointer; }
main { max-width:720px; margin:0 auto; padding:0 16px 12px; }
#haut { position:sticky; top:var(--haut); z-index:5; background:var(--fond); padding:8px 0 8px; border-bottom:1px solid var(--trait); }
.vignette { position:relative; background:var(--media); border-radius:12px; height:clamp(130px, 21vh, 190px); overflow:hidden; transition:height .2s ease; }
.vignette.grand { height:52vh; }
.vignette button.zoom { position:absolute; inset:0; width:100%; height:100%; border:0; background:none; padding:0; cursor:zoom-in; display:flex; align-items:center; justify-content:center; }
.vignette.grand button.zoom { cursor:zoom-out; }
.vignette img { max-width:100%; max-height:100%; object-fit:contain; display:block; }
.vignette a.ext { position:absolute; right:6px; top:6px; background:rgba(0,0,0,.55); color:#fff; border-radius:8px; padding:3px 9px; font-size:13px; text-decoration:none; }
.titre { font-size:15px; font-weight:650; margin:6px 0 0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.meta { color:var(--doux); font-size:12.5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.etat { display:inline-block; margin-top:12px; font-size:12px; font-weight:650; border-radius:999px; padding:3px 10px; background:var(--media); color:var(--doux); }
.etat.v { background:var(--ok); color:#fff; }
section { background:var(--carte); border:1px solid var(--trait); border-radius:14px; padding:12px 14px; margin-top:12px; }
section h2 { margin:0 0 8px; font-size:15px; font-weight:700; }
h3 { margin:12px 0 6px; font-size:13.5px; font-weight:650; color:var(--doux); }
h3:first-of-type { margin-top:0; }
.aide { color:var(--doux); font-size:12.5px; margin:4px 0 0; }
.chips { display:flex; flex-wrap:wrap; gap:8px; }
.chip { min-height:40px; padding:6px 13px; border-radius:999px; border:1.5px solid var(--trait); background:var(--carte); color:var(--texte); font:inherit; font-size:14.5px; cursor:pointer; display:inline-flex; align-items:center; gap:7px; }
.chip.on { background:var(--accent); border-color:var(--accent); color:#fff; font-weight:650; }
.chip .pt { width:11px; height:11px; border-radius:50%; border:1px solid rgba(0,0,0,.35); display:inline-block; }
.chip .auto { font-size:11px; opacity:.75; }
select, input[type=search] { width:100%; min-height:46px; border-radius:12px; border:1.5px solid var(--trait); background:var(--carte); color:var(--texte); font:inherit; padding:0 12px; margin-top:8px; }
select:disabled { opacity:.5; }
.badge { display:inline-block; font-size:12px; font-weight:650; border-radius:999px; padding:3px 10px; margin:0 6px 6px 0; background:var(--media); color:var(--doux); }
.badge.haute { background:var(--ok); color:#fff; }
.badge.moyenne { background:#e2b447; color:#3b2c00; }
.badge.faible { background:var(--alerte); color:#fff; }
.petit { font-size:13px; color:var(--doux); margin:6px 0 0; }
.petit button { border:0; background:none; color:var(--accent); font:inherit; font-weight:650; text-decoration:underline; padding:4px 2px; cursor:pointer; }
.choisis { display:flex; flex-direction:column; gap:8px; margin-bottom:6px; }
.choisi { display:flex; align-items:center; gap:8px; background:var(--accent); color:#fff; border-radius:14px; padding:6px 6px 6px 12px; font-size:14px; line-height:1.3; }
.choisi .chemin { flex:1; min-width:0; }
.choisi .chemin .nv { opacity:.8; font-size:12.5px; }
.choisi .chemin b { font-weight:700; }
.choisi .pr { font-size:11px; font-weight:700; background:rgba(255,255,255,.25); border-radius:999px; padding:1px 8px; margin-left:6px; }
.choisi button { flex:0 0 auto; width:30px; height:30px; border-radius:50%; border:0; background:rgba(255,255,255,.25); color:#fff; font-size:15px; cursor:pointer; }
.arbre { margin-top:10px; border:1px solid var(--trait); border-radius:12px; background:var(--fond); overflow:hidden; }
.noeud { display:flex; align-items:center; gap:8px; width:100%; min-height:46px; padding:6px 12px; border:0; background:none; color:var(--texte); font:inherit; text-align:left; cursor:pointer; }
.noeud .fl { width:14px; color:var(--doux); }
.noeud .nom { flex:1; }
.noeud .cpt { background:var(--accent); color:#fff; border-radius:999px; font-size:12px; font-weight:700; padding:1px 9px; }
.n1 { font-weight:700; border-top:1px solid var(--trait); }
.n1:first-child { border-top:0; }
.n1.ouv { background:var(--media); }
.ligne { display:flex; align-items:center; padding-left:14px; }
.ligne.l3 { padding-left:34px; }
.ligne .noeud { min-height:44px; }
.n2 { font-weight:550; }
.n3 { font-size:14.5px; }
.case { flex:0 0 auto; width:28px; height:28px; border-radius:8px; border:1.5px solid var(--doux); background:var(--carte); color:#fff; font-size:16px; font-weight:800; cursor:pointer; padding:0; }
.case.on { background:var(--accent); border-color:var(--accent); }
.tags { margin-top:10px; padding-top:10px; border-top:1px dashed var(--trait); }
footer { position:fixed; left:0; right:0; bottom:0; z-index:6; background:var(--fond); border-top:1px solid var(--trait); padding:10px 16px calc(10px + env(safe-area-inset-bottom)); display:flex; gap:8px; }
footer button { min-height:50px; border-radius:12px; border:1.5px solid var(--trait); background:var(--carte); color:var(--texte); font:inherit; font-weight:650; padding:0 14px; cursor:pointer; }
footer .valider { flex:1; background:var(--ok); border-color:var(--ok); color:#fff; }
.toast { position:fixed; left:50%; bottom:90px; transform:translateX(-50%); background:#222; color:#fff; padding:10px 16px; border-radius:12px; font-size:14px; z-index:20; display:none; max-width:90vw; text-align:center; }
.voile { position:fixed; inset:0; background:rgba(10,8,6,.6); z-index:10; display:none; align-items:flex-end; justify-content:center; }
.voile.ouvert { display:flex; }
.feuille { background:var(--fond); width:100%; max-width:640px; max-height:88vh; overflow:auto; border-radius:18px 18px 0 0; padding:16px; }
.feuille h2 { margin:0 0 4px; font-size:18px; }
.feuille p { margin:0 0 10px; color:var(--doux); font-size:14px; }
textarea { width:100%; height:200px; font:12.5px/1.4 ui-monospace, Menlo, Consolas, monospace; background:var(--carte); color:var(--texte); border:1px solid var(--trait); border-radius:10px; padding:10px; }
.boutons { display:flex; flex-direction:column; gap:8px; margin-top:10px; }
.boutons button, .boutons a { min-height:48px; display:flex; align-items:center; justify-content:center; border-radius:12px; border:1.5px solid var(--trait); background:var(--carte); color:var(--texte); font:inherit; font-weight:650; text-decoration:none; cursor:pointer; }
.boutons .principal { background:var(--accent); border-color:var(--accent); color:#fff; }
.fin { text-align:center; padding:40px 16px; color:var(--doux); }

main { padding-top:12px; }
.recherche { display:flex; gap:8px; }
.recherche input { flex:1 1 0; width:0; min-width:0; min-height:48px; border-radius:12px; border:1.5px solid var(--trait); background:var(--carte); color:var(--texte); font:inherit; padding:8px 12px; margin:0; }
.recherche button { flex:0 0 auto; min-height:48px; border-radius:12px; border:0; background:var(--accent); color:#fff; font:inherit; font-weight:650; padding:0 16px; cursor:pointer; }
.carte { display:flex; gap:12px; border:1px solid var(--trait); border-radius:14px; background:var(--carte); padding:10px; margin-top:10px; }
.carte .vign { flex:0 0 84px; height:84px; border-radius:10px; background:var(--media); overflow:hidden; display:flex; align-items:center; justify-content:center; color:var(--doux); font-size:12px; text-align:center; }
.carte .vign img { width:100%; height:100%; object-fit:cover; display:block; }
.carte .corps { flex:1; min-width:0; }
.carte .titre { font-weight:650; font-size:15px; }
.carte .desc { color:var(--doux); font-size:13px; margin-top:2px; }
.carte .qid { color:var(--doux); font-size:12px; margin-top:2px; }
.carte .note { font-size:12.5px; margin-top:4px; color:var(--alerte); font-weight:600; }
.carte .note.ok { color:var(--ok); }
.carte button.act { margin-top:8px; min-height:42px; border-radius:10px; border:1.5px solid var(--accent); background:var(--accent); color:#fff; font:inherit; font-weight:650; padding:0 14px; cursor:pointer; }
.carte button.act[disabled] { background:var(--media); border-color:var(--trait); color:var(--doux); cursor:default; }
.elt { display:flex; align-items:center; gap:8px; border:1px solid var(--trait); border-radius:12px; background:var(--carte); padding:8px 8px 8px 12px; margin-top:8px; }
.elt .txt { flex:1; min-width:0; font-size:14px; }
.elt .txt b { display:block; }
.elt .txt span { color:var(--doux); font-size:12.5px; }
.elt button { width:40px; height:40px; border-radius:10px; border:1.5px solid var(--trait); background:var(--carte); color:var(--texte); font-size:16px; cursor:pointer; }
footer .valider { flex:1; }
.barre { display:flex; flex-wrap:wrap; gap:8px; margin-top:10px; }
.barre button { min-height:44px; border-radius:12px; border:1.5px solid var(--trait); background:var(--carte); color:var(--texte); font:inherit; font-weight:650; padding:0 14px; cursor:pointer; }
.barre button.pri { background:var(--accent); border-color:var(--accent); color:#fff; }
.barre button[disabled] { opacity:.5; cursor:default; }
.bilan { font-size:14px; margin-top:6px; }
</style>
</head>
<body>
<header>
  <div class="t"><h1>Nouvelle œuvre</h1><div class="sous" id="progression"></div></div>
</header>
<main id="app">
  <section>
    <h2>Chercher sur Wikidata</h2>
    <div class="chips" style="margin-bottom:10px"><button class="chip on" id="mode-oeuvre" type="button" aria-pressed="true">Une œuvre</button><button class="chip" id="mode-artiste" type="button" aria-pressed="false">Les œuvres d’un artiste</button></div>
    <div class="recherche">
      <input id="terme" type="search" placeholder="Titre, artiste ou code Q…" aria-label="Rechercher une œuvre" autocomplete="off">
      <button id="chercher" type="button">Chercher</button>
    </div>
    <div class="chips" style="margin-top:10px"><button class="chip on" id="type-peinture" type="button" aria-pressed="true">Peintures</button><button class="chip" id="type-sculpture" type="button" aria-pressed="false">Sculptures</button><button class="chip" id="type-tout" type="button" aria-pressed="false">Tous types</button></div>
    <p class="aide" id="aide-recherche"></p>
    <div id="resultats"></div>
  </section>
  <section id="liste"></section>
</main>
<footer>
  <button class="valider" id="exporter" type="button">Exporter</button>
</footer>
<div class="toast" id="toast"></div>
<div class="voile" id="voile" role="dialog" aria-modal="true" aria-labelledby="titre-export">
  <div class="feuille">
    <h2 id="titre-export">Export des œuvres</h2>
    <p id="explication"></p>
    <textarea id="texte" readonly></textarea>
    <div class="boutons">
      <button class="principal" id="copier" type="button">Copier le texte</button>
      <a id="ticket" target="_blank" rel="noopener">Ouvrir un ticket GitHub (coller le texte dedans)</a>
      <button id="fermer" type="button">Fermer</button>
      <button id="raz" type="button">Vider la liste</button>
    </div>
  </div>
</div>
<script>
(function () {
  var D = __DONNEES__;
  var CLE = 'oeuvre:liste';
  var API = 'https://www.wikidata.org/w/api.php';
  var S = { liste: [], type: 'peinture', mode: 'oeuvre' };
  var CLASSES = { peinture: ['Q3305213'], sculpture: ['Q860861', 'Q179700'], tout: [] };
  var NOMS_TYPE = { peinture: 'peinture(s)', sculpture: 'sculpture(s)', tout: 'œuvre(s)' };
  var enCours = 0;
  var deja = {}; D.deja.forEach(function (q) { deja[q] = true; });
  function lire() { try { var t = localStorage.getItem(CLE); if (t) S = JSON.parse(t) || S; } catch (e) { /* mémoire seulement */ } if (!S.liste) S.liste = []; if (!S.mode) S.mode = 'oeuvre'; if (!S.type) S.type = (S.peintures === false ? 'tout' : 'peinture'); }
  function sauver() { try { localStorage.setItem(CLE, JSON.stringify(S)); } catch (e) { /* ignoré */ } }
  function el(tag, classe, texte) { var e = document.createElement(tag); if (classe) e.className = classe; if (texte != null) e.textContent = texte; return e; }
  function prevenir(msg) {
    var t = document.getElementById('toast'); t.textContent = msg; t.style.display = 'block';
    clearTimeout(prevenir.h); prevenir.h = setTimeout(function () { t.style.display = 'none'; }, 2600);
  }
  function appeler(params) {
    var url = API + '?format=json&origin=*&' + Object.keys(params).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(params[k]); }).join('&');
    return fetch(url).then(function (r) { if (!r.ok) throw new Error('Wikidata : réponse ' + r.status); return r.json(); });
  }
  function codeSaisi(texte) {
    var m = /(?:wikidata\.org\/(?:wiki|entity)\/)?\b(Q\d+)\b/i.exec(texte.trim());
    return m && (texte.trim().length === m[0].length || /wikidata/i.test(texte)) ? m[1].toUpperCase() : null;
  }
  function chercherCodes(texte) {
    var q = codeSaisi(texte);
    if (q) return Promise.resolve([q]);
    var classes = CLASSES[S.type] || [];
    var variantes = classes.length ? classes.map(function (c) { return texte.trim() + ' haswbstatement:P31=' + c; }) : [texte.trim()];
    return Promise.all(variantes.map(function (terme) {
      return appeler({ action: 'query', list: 'search', srsearch: terme, srnamespace: '0', srlimit: '12' }).then(function (r) {
        return ((r.query && r.query.search) || []).map(function (x) { return x.title; }).filter(function (s) { return /^Q\d+$/.test(s); });
      });
    })).then(function (groupes) {
      var vus = {}, out = [];
      groupes.forEach(function (g) { g.forEach(function (q) { if (!vus[q]) { vus[q] = true; out.push(q); } }); });
      return out;
    });
  }
  function details(codes) {
    if (!codes.length) return Promise.resolve([]);
    return appeler({ action: 'wbgetentities', ids: codes.join('|'), props: 'claims|labels|descriptions', languages: 'fr|en' }).then(function (r) {
      return codes.map(function (q) {
        var e = r.entities && r.entities[q]; if (!e || e.missing !== undefined) return null;
        var lab = (e.labels && ((e.labels.fr && e.labels.fr.value) || (e.labels.en && e.labels.en.value))) || q;
        var des = (e.descriptions && ((e.descriptions.fr && e.descriptions.fr.value) || (e.descriptions.en && e.descriptions.en.value))) || '';
        var p18 = e.claims && e.claims.P18 && e.claims.P18[0] && e.claims.P18[0].mainsnak && e.claims.P18[0].mainsnak.datavalue;
        var fichier = p18 && p18.value ? String(p18.value) : null;
        return { q: q, titre: lab, desc: des, image: fichier ? 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(fichier) + '?width=240' : null };
      }).filter(Boolean);
    });
  }

  function dansListe(q) { return S.liste.some(function (o) { return o.q === q; }); }
  function carte(o) {
    var c = el('div', 'carte'); var v = el('div', 'vign');
    if (o.image) { var img = document.createElement('img'); img.alt = o.titre; img.loading = 'lazy'; img.src = o.image; v.appendChild(img); } else v.textContent = 'pas d’image';
    c.appendChild(v);
    var b = el('div', 'corps'); b.appendChild(el('div', 'titre', o.titre));
    if (o.desc) b.appendChild(el('div', 'desc', o.desc));
    b.appendChild(el('div', 'qid', o.q));
    var bouton = el('button', 'act'); bouton.type = 'button';
    if (deja[o.q]) { b.appendChild(el('div', 'note ok', '✓ Déjà dans ton catalogue')); bouton.textContent = 'Déjà présente'; bouton.disabled = true; }
    else if (!o.image) { b.appendChild(el('div', 'note', 'Pas d’image sur Wikidata : elle serait refusée')); bouton.textContent = 'Impossible'; bouton.disabled = true; }
    else if (dansListe(o.q)) { bouton.textContent = 'Dans la liste ✓'; bouton.disabled = true; }
    else { bouton.textContent = 'Ajouter à la liste'; bouton.onclick = function () { S.liste.push({ q: o.q, titre: o.titre, desc: o.desc }); sauver(); dessinerListe(); bouton.textContent = 'Dans la liste ✓'; bouton.disabled = true; prevenir('Ajoutée à la liste'); }; }
    b.appendChild(bouton); c.appendChild(b);
    return c;
  }

  function lancer() { if (S.mode === 'artiste') lancerArtiste(); else lancerOeuvre(); }

  function lancerOeuvre() {
    var champ = document.getElementById('terme'); var texte = champ.value.trim();
    var zone = document.getElementById('resultats'); zone.textContent = '';
    if (!texte) { prevenir('Tape un titre, un artiste ou un code Q…'); return; }
    var mon = ++enCours; zone.appendChild(el('p', 'aide', 'Recherche sur Wikidata…'));
    chercherCodes(texte).then(details).then(function (liste) {
      if (mon !== enCours) return; zone.textContent = '';
      if (!liste.length) { zone.appendChild(el('p', 'aide', 'Aucun résultat.' + (S.type !== 'tout' ? ' Essaie avec « Tous types », ou avec le code Q.' : ''))); return; }
      liste.forEach(function (o) { zone.appendChild(carte(o)); });
    }).catch(function (e) { if (mon !== enCours) return; zone.textContent = ''; zone.appendChild(el('p', 'aide', 'Wikidata ne répond pas (' + e.message + '). Réessaie dans un instant.')); });
  }


  // ---- Mode « les œuvres d'un artiste » : peintures avec image, des plus célèbres aux moins célèbres ----
  var PAGE_TAILLE = 20;
  var peintures = []; var affiche = PAGE_TAILLE; var artisteCourant = null;

  function lancerArtiste() {
    var texte = document.getElementById('terme').value.trim();
    var zone = document.getElementById('resultats'); zone.textContent = '';
    if (!texte) { prevenir('Tape le nom d’un artiste (ex. Caillebotte)'); return; }
    var q = codeSaisi(texte);
    if (q) { voirPeintures(q, q); return; }
    var mon = ++enCours; zone.appendChild(el('p', 'aide', 'Recherche de l’artiste…'));
    appeler({ action: 'wbsearchentities', search: texte, language: 'fr', uselang: 'fr', type: 'item', limit: '8' }).then(function (r) {
      if (mon !== enCours) return; zone.textContent = '';
      var liste = r.search || [];
      if (!liste.length) { zone.appendChild(el('p', 'aide', 'Aucun artiste trouvé.')); return; }
      zone.appendChild(el('p', 'aide', 'Choisis l’artiste :'));
      liste.forEach(function (a) {
        var c = el('div', 'carte'); var b = el('div', 'corps');
        b.appendChild(el('div', 'titre', a.label || a.id));
        if (a.description) b.appendChild(el('div', 'desc', a.description));
        b.appendChild(el('div', 'qid', a.id));
        var bt = el('button', 'act', 'Voir ses œuvres'); bt.type = 'button';
        bt.onclick = function () { voirPeintures(a.id, a.label || a.id); };
        b.appendChild(bt); c.appendChild(b); zone.appendChild(c);
      });
    }).catch(function (e) { if (mon !== enCours) return; zone.textContent = ''; zone.appendChild(el('p', 'aide', 'Wikidata ne répond pas (' + e.message + '). Réessaie dans un instant.')); });
  }

  function lot(ids) {
    return appeler({ action: 'wbgetentities', ids: ids.join('|'), props: 'claims|labels|sitelinks', languages: 'fr|en' }).then(function (r) {
      var out = [];
      ids.forEach(function (q) {
        var e = r.entities && r.entities[q]; if (!e || e.missing !== undefined) return;
        var lab = (e.labels && ((e.labels.fr && e.labels.fr.value) || (e.labels.en && e.labels.en.value))) || '';
        if (!lab) return;
        var p18 = e.claims && e.claims.P18 && e.claims.P18[0] && e.claims.P18[0].mainsnak && e.claims.P18[0].mainsnak.datavalue;
        if (!p18 || !p18.value) return;
        var p571 = e.claims.P571 && e.claims.P571[0] && e.claims.P571[0].mainsnak && e.claims.P571[0].mainsnak.datavalue;
        var an = p571 && p571.value && p571.value.time && /^\+?(\d{1,4})/.exec(p571.value.time);
        out.push({ q: q, titre: lab, desc: an ? String(Number(an[1])) : '', image: 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(String(p18.value)) + '?width=240', score: e.sitelinks ? Object.keys(e.sitelinks).length : 0 });
      });
      return out;
    });
  }

  function voirPeintures(qid, nom) {
    var zone = document.getElementById('resultats'); zone.textContent = '';
    var mon = ++enCours; zone.appendChild(el('p', 'aide', 'Recherche des œuvres de ' + nom + '…'));
    var classes = CLASSES[S.type] || [];
    var variantes = classes.length ? classes.map(function (c) { return 'haswbstatement:P170=' + qid + ' haswbstatement:P31=' + c + ' haswbstatement:P18'; }) : ['haswbstatement:P170=' + qid + ' haswbstatement:P18'];
    Promise.all(variantes.map(function (terme) {
      return appeler({ action: 'query', list: 'search', srsearch: terme, srnamespace: '0', srlimit: '300' }).then(function (r) {
        return ((r.query && r.query.search) || []).map(function (x) { return x.title; }).filter(function (s) { return /^Q\d+$/.test(s); });
      });
    })).then(function (groupes) {
      var vus = {}, ids = [];
      groupes.forEach(function (g) { g.forEach(function (q) { if (!vus[q]) { vus[q] = true; ids.push(q); } }); });
      var lots = []; for (var k = 0; k < ids.length; k += 50) lots.push(ids.slice(k, k + 50));
      var tout = []; var suite = Promise.resolve();
      lots.forEach(function (l) { suite = suite.then(function () { if (mon !== enCours) return; return lot(l).then(function (x) { tout = tout.concat(x); }); }); });
      return suite.then(function () { return tout; });
    }).then(function (liste) {
      if (mon !== enCours) return;
      liste.sort(function (x, y) { return y.score - x.score; });
      peintures = liste; affiche = PAGE_TAILLE; artisteCourant = nom;
      dessinerPeintures();
    }).catch(function (e) { if (mon !== enCours) return; zone.textContent = ''; zone.appendChild(el('p', 'aide', 'Wikidata ne répond pas (' + e.message + '). Réessaie dans un instant.')); });
  }

  function dessinerPeintures() {
    var zone = document.getElementById('resultats'); zone.textContent = '';
    var nouvelles = peintures.filter(function (o) { return !deja[o.q]; });
    zone.appendChild(el('p', 'bilan', artisteCourant + ' : ' + peintures.length + ' ' + NOMS_TYPE[S.type] + ' avec image sur Wikidata, ' + (peintures.length - nouvelles.length) + ' déjà dans ton catalogue.'));
    if (!peintures.length) { zone.appendChild(el('p', 'aide', 'Aucune œuvre avec une image libre. Si l’artiste est mort il y a moins de 70 ans (Picasso, Matisse…), ses œuvres sont protégées par le droit d’auteur : Wikidata n’a pas d’image libre et elles ne peuvent pas être ajoutées. Essaie un autre type (Sculptures, Tous types) si l’artiste en a aussi.')); return; }
    var montrees = peintures.slice(0, affiche);
    var ajoutables = montrees.filter(function (o) { return !deja[o.q] && !dansListe(o.q); });
    var barre = el('div', 'barre');
    var tout = el('button', 'pri', ajoutables.length ? 'Ajouter les ' + ajoutables.length + ' affichées' : 'Tout est déjà ajouté'); tout.type = 'button'; tout.disabled = !ajoutables.length;
    tout.onclick = function () { ajoutables.forEach(function (o) { S.liste.push({ q: o.q, titre: o.titre, desc: o.desc }); }); sauver(); dessinerListe(); dessinerPeintures(); prevenir(ajoutables.length + ' œuvre(s) ajoutée(s)'); };
    barre.appendChild(tout); zone.appendChild(barre);
    montrees.forEach(function (o) { zone.appendChild(carte(o)); });
    if (affiche < peintures.length) {
      var suite = el('div', 'barre'); var plus = el('button', null, 'Voir les ' + Math.min(PAGE_TAILLE, peintures.length - affiche) + ' suivantes'); plus.type = 'button';
      plus.onclick = function () { affiche += PAGE_TAILLE; dessinerPeintures(); };
      suite.appendChild(plus); zone.appendChild(suite);
    }
  }

  function majMode() {
    var ar = S.mode === 'artiste';
    var mo = document.getElementById('mode-oeuvre'); var ma = document.getElementById('mode-artiste');
    mo.className = 'chip' + (ar ? '' : ' on'); mo.setAttribute('aria-pressed', ar ? 'false' : 'true');
    ma.className = 'chip' + (ar ? ' on' : ''); ma.setAttribute('aria-pressed', ar ? 'true' : 'false');
        document.getElementById('terme').placeholder = ar ? 'Nom de l’artiste…' : 'Titre, artiste ou code Q…';
    document.getElementById('aide-recherche').textContent = ar
      ? 'Ex. « Caillebotte » ou « Rodin ». Choisis d’abord le type (peintures, sculptures…). Tu vois ses œuvres qui ont une image, des plus célèbres aux moins célèbres, et tu les ajoutes d’un coup ou une par une.'
      : 'Ex. « Pont de l’Europe Caillebotte », ou directement le code (Q3589090) ou l’adresse de la page Wikidata.';
  }
  document.getElementById('mode-oeuvre').onclick = function () { S.mode = 'oeuvre'; sauver(); majMode(); document.getElementById('resultats').textContent = ''; };
  document.getElementById('mode-artiste').onclick = function () { S.mode = 'artiste'; sauver(); majMode(); document.getElementById('resultats').textContent = ''; };

  function dessinerListe() {
    var sec = document.getElementById('liste'); sec.textContent = '';
    sec.appendChild(el('h2', null, 'Prêtes à envoyer (' + S.liste.length + ')'));
    if (!S.liste.length) sec.appendChild(el('p', 'aide', 'Recherche une œuvre ci-dessus, puis « Ajouter à la liste ». Tu peux en préparer plusieurs avant d’exporter.'));
    S.liste.forEach(function (o, i) {
      var e = el('div', 'elt'); var t = el('div', 'txt'); t.appendChild(el('b', null, o.titre)); t.appendChild(el('span', null, o.q + (o.desc ? ' · ' + o.desc : ''))); e.appendChild(t);
      var x = el('button', null, '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Retirer ' + o.titre);
      x.onclick = function () { S.liste.splice(i, 1); sauver(); dessinerListe(); lancerSiRecherche(); };
      e.appendChild(x); sec.appendChild(e);
    });
    document.getElementById('progression').textContent = S.liste.length + ' œuvre(s) prête(s)';
    document.getElementById('exporter').textContent = 'Exporter (' + S.liste.length + ')';
  }
  function lancerSiRecherche() { var z = document.getElementById('resultats'); if (!z.children.length) return; if (S.mode === 'artiste') { if (peintures.length) dessinerPeintures(); } else lancer(); }

  document.getElementById('chercher').onclick = lancer;
  document.getElementById('terme').onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); lancer(); } };
  ['peinture', 'sculpture', 'tout'].forEach(function (k) {
    document.getElementById('type-' + k).onclick = function () { S.type = k; sauver(); majType(); if (S.mode === 'artiste' && artisteCourant) { document.getElementById('resultats').textContent = ''; } };
  });
  function majType() {
    ['peinture', 'sculpture', 'tout'].forEach(function (k) {
      var b = document.getElementById('type-' + k); b.className = 'chip' + (S.type === k ? ' on' : ''); b.setAttribute('aria-pressed', S.type === k ? 'true' : 'false');
    });
  }

  function sortie() {
    var l = ['# Œuvres (' + D.date + ')'];
    S.liste.forEach(function (o) { l.push(o.q + ' # ' + o.titre + (o.desc ? ' — ' + o.desc : '')); });
    return l.join('\n');
  }
  document.getElementById('exporter').onclick = function () {
    var n = S.liste.length;
    document.getElementById('explication').textContent = n ? n + ' œuvre(s). Copie ce texte, puis colle-le dans le ticket GitHub : les fiches sont créées automatiquement.' : 'Aucune œuvre dans la liste pour l’instant.';
    document.getElementById('texte').value = sortie();
    document.getElementById('ticket').href = 'https://github.com/' + D.repo + '/issues/new?title=' + encodeURIComponent('Oeuvre ' + D.date);
    document.getElementById('voile').classList.add('ouvert');
  };
  document.getElementById('fermer').onclick = function () { document.getElementById('voile').classList.remove('ouvert'); };
  document.getElementById('copier').onclick = function () {
    var t = document.getElementById('texte');
    function repli() { t.focus(); t.select(); try { document.execCommand('copy'); prevenir('Texte copié'); } catch (e) { prevenir('Sélectionne le texte et copie-le à la main'); } }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t.value).then(function () { prevenir('Texte copié'); }, repli); else repli();
  };
  document.getElementById('raz').onclick = function () {
    if (!window.confirm('Vider la liste de ce téléphone ? À faire une fois le ticket envoyé.')) return;
    S.liste = []; sauver(); document.getElementById('voile').classList.remove('ouvert'); dessinerListe(); lancerSiRecherche();
  };

  lire(); majType(); majMode(); dessinerListe();
})();
</script>
</body>
</html>
`;
