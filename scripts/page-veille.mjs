// Génère la page « Nouvelle veille » (un seul fichier HTML, sans dépendance), prévue pour le téléphone :
// on colle le lien d'un contenu, on choisit nature, rubrique, artistes, œuvres, mouvements, musées, thèmes, pays, lieux,
// puis on exporte vers un ticket GitHub, qui crée les fiches.

const SEP_LIGNE = String.fromCharCode(0x2028);
const SEP_PARAGRAPHE = String.fromCharCode(0x2029);
const echapperJson = (valeur) =>
  JSON.stringify(valeur).replaceAll('<', '\\u003c').replaceAll(SEP_LIGNE, '\\u2028').replaceAll(SEP_PARAGRAPHE, '\\u2029');

/** @param donnees { repo, date, natures, rubriques, mouvements, pays, themes (arbre), artistes, oeuvres, musees, lieux, sites } */
export function genererPageVeille(donnees) {
  return PAGE.replace('__DONNEES__', () => echapperJson(donnees));
}

const PAGE = String.raw`<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Nouvelle veille</title>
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
.champ { margin-top:10px; }
.champ > label, .etiq { display:block; font-size:13.5px; font-weight:650; color:var(--doux); margin:0 0 6px; }
input[type=url], input[type=text], textarea.libre { width:100%; min-height:46px; border-radius:12px; border:1.5px solid var(--trait); background:var(--carte); color:var(--texte); font:inherit; padding:8px 12px; }
textarea.libre { height:110px; font-size:15px; }
.ligne-url { display:flex; gap:8px; }
.ligne-url button { flex:0 0 auto; min-height:46px; border-radius:12px; border:1.5px solid var(--trait); background:var(--carte); color:var(--texte); font:inherit; font-weight:650; padding:0 14px; cursor:pointer; }
.deplie { margin-top:8px; border:1px solid var(--trait); border-radius:12px; background:var(--fond); padding:8px; }
.deplie input[type=search] { margin-top:0; margin-bottom:8px; }
.deplie select { margin-top:0; margin-bottom:8px; }
.liste-coche { max-height:42vh; overflow:auto; border-radius:8px; }
.rang { display:flex; align-items:center; gap:10px; width:100%; min-height:44px; padding:4px 6px; border:0; background:none; color:var(--texte); font:inherit; text-align:left; cursor:pointer; border-radius:8px; }
.rang .sub { color:var(--doux); font-size:12.5px; }
.rang .nom { flex:1; min-width:0; }
.rang:active { background:var(--media); }
.rien { color:var(--doux); font-size:13px; padding:8px 6px; }
.elt { display:flex; align-items:center; gap:8px; border:1px solid var(--trait); border-radius:12px; background:var(--carte); padding:8px 8px 8px 12px; margin-top:8px; }
.elt .txt { flex:1; min-width:0; font-size:14px; }
.elt .txt b { display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.elt .txt span { color:var(--doux); font-size:12.5px; }
.elt button { width:40px; height:40px; border-radius:10px; border:1.5px solid var(--trait); background:var(--carte); color:var(--texte); font-size:16px; cursor:pointer; }
.pastille { display:inline-flex; align-items:center; gap:6px; background:var(--accent); color:#fff; border-radius:999px; padding:5px 6px 5px 12px; font-size:14px; margin:0 6px 6px 0; }
.pastille button { width:26px; height:26px; border-radius:50%; border:0; background:rgba(255,255,255,.25); color:#fff; cursor:pointer; font-size:13px; }
.ajout-lieu { display:flex; gap:8px; }
.ajout-lieu input { flex:1; }
.ajout-lieu button { flex:0 0 auto; min-height:46px; border-radius:12px; border:1.5px solid var(--trait); background:var(--carte); color:var(--texte); font:inherit; font-weight:650; padding:0 14px; cursor:pointer; }
footer .valider { flex:1; }
</style>
</head>
<body>
<header>
  <div class="t"><h1>Nouvelle veille</h1><div class="sous" id="progression"></div></div>
</header>
<main id="app"><div id="corps"></div></main>
<footer>
  <button id="exporter" type="button">Exporter</button>
  <button class="valider" id="ajouter" type="button">Ajouter à la liste</button>
</footer>
<div class="toast" id="toast"></div>
<div class="voile" id="voile" role="dialog" aria-modal="true" aria-labelledby="titre-export">
  <div class="feuille">
    <h2 id="titre-export">Export de la veille</h2>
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
  var CLE = 'veille:nouveau';
  var S = { items: [], b: null };
  var COCHE = '✓';
  function vide() { return { url: '', nature: '', source: '', rubrique: '', titre: '', description: '', artistes: [], oeuvres: [], mouvements: [], musees: [], themes: [], pays: [], lieux: [], devine: true }; }
  function lire() {
    try { var t = localStorage.getItem(CLE); if (t) S = JSON.parse(t) || S; } catch (e) { /* mémoire seulement */ }
    if (!S.items) S.items = [];
    if (!S.b) S.b = vide();
    var v = vide(); Object.keys(v).forEach(function (k) { if (S.b[k] === undefined) S.b[k] = v[k]; });
  }
  function sauver() { try { localStorage.setItem(CLE, JSON.stringify(S)); } catch (e) { /* ignoré */ } }
  function el(tag, classe, texte) { var e = document.createElement(tag); if (classe) e.className = classe; if (texte != null) e.textContent = texte; return e; }
  function prevenir(msg) {
    var t = document.getElementById('toast'); t.textContent = msg; t.style.display = 'block';
    clearTimeout(prevenir.h); prevenir.h = setTimeout(function () { t.style.display = 'none'; }, 2400);
  }
  function norme(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function sans(liste, v) { return liste.filter(function (x) { return x !== v; }); }
  var parId = {}; D.oeuvres.forEach(function (o) { parId[o[0]] = o; });
  var museeParId = {}; D.musees.forEach(function (m) { museeParId[m[0]] = m; });

  function deviner(url) {
    var hote = '', chemin = '';
    try { var u = new URL(url); hote = u.hostname.toLowerCase().replace(/^www\./, ''); chemin = (u.pathname.split('/').filter(Boolean)[0] || '').toLowerCase(); } catch (e) { return { nature: '', source: '' }; }
    for (var i = 0; i < D.sites.length; i++) {
      var s = D.sites[i];
      if (hote === s.domaine || hote.slice(-(s.domaine.length + 1)) === '.' + s.domaine) {
        return { nature: s.nature || '', source: (s.parChemin && s.parChemin[chemin]) || s.source };
      }
    }
    return { nature: '', source: hote };
  }

  // ---- Boutons à choix unique (nature, rubrique) ----
  function choixUnique(titre, valeurs, cle, apres) {
    var champ = el('div', 'champ'); champ.appendChild(el('span', 'etiq', titre));
    var zone = el('div', 'chips'); champ.appendChild(zone);
    function dessiner() {
      zone.textContent = '';
      valeurs.forEach(function (v) {
        var b = el('button', 'chip' + (S.b[cle] === v ? ' on' : ''), v); b.type = 'button';
        b.setAttribute('aria-pressed', S.b[cle] === v ? 'true' : 'false');
        b.onclick = function () { S.b[cle] = S.b[cle] === v ? '' : v; if (cle === 'nature') S.b.devine = false; sauver(); dessiner(); if (apres) apres(); };
        zone.appendChild(b);
      });
    }
    champ.rafraichir = dessiner; dessiner();
    return champ;
  }

  // ---- Sélecteur à cocher qui reste ouvert (artistes, œuvres, mouvements, musées, pays) ----
  // opts : { titre, cle, options() ou chercher(filtre), etiquette(v), extra(rafraichirListe), invite }
  function selecteur(opts) {
    var champ = el('div', 'champ'); champ.appendChild(el('span', 'etiq', opts.titre));
    var pastilles = el('div'); var bouton = el('button', 'chip'); bouton.type = 'button';
    var panneau = el('div', 'deplie'); var ouvert = false; var filtre = ''; var zoneListe = el('div', 'liste-coche');
    champ.appendChild(pastilles); champ.appendChild(bouton); champ.appendChild(panneau);
    function libelle(v) { return opts.etiquette ? opts.etiquette(v) : v; }
    function dessinerPastilles() {
      pastilles.textContent = '';
      S.b[opts.cle].forEach(function (v) {
        var p = el('span', 'pastille'); p.appendChild(document.createTextNode(libelle(v)));
        var x = el('button', null, '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Retirer ' + libelle(v));
        x.onclick = function () { S.b[opts.cle] = sans(S.b[opts.cle], v); sauver(); dessinerPastilles(); dessinerListe(); };
        p.appendChild(x); pastilles.appendChild(p);
      });
      bouton.textContent = (ouvert ? 'Fermer ▴' : (opts.invite || 'Ajouter') + ' ▾');
      bouton.className = 'chip' + (ouvert ? ' on' : '');
    }
    function dessinerListe() {
      zoneListe.textContent = '';
      var options = opts.chercher ? opts.chercher(filtre) : opts.options().filter(function (o) { return !filtre || norme(o.l).indexOf(norme(filtre)) !== -1; });
      if (!options.length) { zoneListe.appendChild(el('div', 'rien', opts.chercher && !filtre && !(opts.extra) ? 'Tape quelques lettres pour chercher' : 'Aucun résultat')); return; }
      options.slice(0, 80).forEach(function (o) {
        var coche = S.b[opts.cle].indexOf(o.v) !== -1;
        var r = el('button', 'rang'); r.type = 'button'; r.setAttribute('role', 'checkbox'); r.setAttribute('aria-checked', coche ? 'true' : 'false');
        var c = el('span', 'case' + (coche ? ' on' : ''), coche ? COCHE : ''); r.appendChild(c);
        var n = el('span', 'nom'); n.appendChild(document.createTextNode(o.l));
        if (o.sous) { n.appendChild(document.createElement('br')); n.appendChild(el('span', 'sub', o.sous)); }
        r.appendChild(n);
        r.onclick = function () {
          var l = S.b[opts.cle]; S.b[opts.cle] = coche ? sans(l, o.v) : l.concat([o.v]);
          sauver(); dessinerPastilles(); dessinerListe();
        };
        zoneListe.appendChild(r);
      });
      if (options.length > 80) zoneListe.appendChild(el('div', 'rien', options.length - 80 + ' autres : affine la recherche'));
    }
    function dessinerPanneau() {
      panneau.textContent = '';
      panneau.style.display = ouvert ? 'block' : 'none';
      if (!ouvert) return;
      if (opts.extra) panneau.appendChild(opts.extra(dessinerListe));
      var f = document.createElement('input'); f.type = 'search'; f.placeholder = opts.recherche || 'Filtrer…'; f.value = filtre; f.setAttribute('aria-label', opts.titre + ' : rechercher');
      f.oninput = function () { filtre = f.value; dessinerListe(); };
      panneau.appendChild(f); panneau.appendChild(zoneListe); dessinerListe();
    }
    bouton.onclick = function () { ouvert = !ouvert; dessinerPastilles(); dessinerPanneau(); };
    dessinerPastilles(); dessinerPanneau();
    champ.rafraichir = function () { dessinerPastilles(); if (ouvert) dessinerListe(); };
    return champ;
  }

  // ---- Œuvres : recherche texte + filtre par artiste ----
  function selecteurOeuvres() {
    var artisteFiltre = '';
    return selecteur({
      titre: 'Œuvres', cle: 'oeuvres', invite: 'Chercher des œuvres', recherche: 'Titre de l’œuvre…',
      etiquette: function (id) { var o = parId[id]; return o ? o[1] + (o[2] ? ' (' + o[2] + ')' : '') : id; },
      chercher: function (filtre) {
        var f = norme(filtre);
        if (!f && !artisteFiltre) return [];
        return D.oeuvres.filter(function (o) { return (!artisteFiltre || o[2] === artisteFiltre) && (!f || norme(o[1]).indexOf(f) !== -1); })
          .map(function (o) { return { v: o[0], l: o[1], sous: o[2] || '' }; });
      },
      extra: function (rafraichirListe) {
        var sel = document.createElement('select'); sel.setAttribute('aria-label', 'Filtrer par artiste');
        var v0 = el('option', null, 'Tous les artistes'); v0.value = ''; sel.appendChild(v0);
        D.artistes.forEach(function (a) { var op = el('option', null, a); op.value = a; if (a === artisteFiltre) op.selected = true; sel.appendChild(op); });
        sel.onchange = function () { artisteFiltre = sel.value; rafraichirListe(); };
        return sel;
      }
    });
  }

  // ---- Thèmes : arbre thème > sous-thème > tag, à cocher, reste ouvert ----
  var chemin = {};
  D.themes.forEach(function (t) { t.sousThemes.forEach(function (s) { chemin[s.nom] = { theme: t.theme, ss: s.nom, tag: null }; s.tags.forEach(function (g) { chemin[g] = { theme: t.theme, ss: s.nom, tag: g }; }); }); });
  function blocThemes() {
    var champ = el('div', 'champ'); champ.appendChild(el('span', 'etiq', 'Thèmes et sous-thèmes'));
    var choisis = el('div', 'choisis'); var bouton = el('button', 'chip'); bouton.type = 'button'; var zone = el('div');
    var ouv = { panneau: false };
    champ.appendChild(choisis); champ.appendChild(bouton); champ.appendChild(zone);
    function retirer(v) { S.b.themes = sans(S.b.themes, v); }
    function dessiner() {
      choisis.textContent = '';
      S.b.themes.forEach(function (v) {
        var c = chemin[v]; var e = el('div', 'choisi'); var z = el('div', 'chemin');
        if (c) { z.appendChild(el('span', 'nv', c.theme + ' › ')); if (c.tag) { z.appendChild(el('span', 'nv', c.ss + ' › ')); z.appendChild(el('b', null, c.tag)); } else z.appendChild(el('b', null, c.ss)); }
        else z.appendChild(el('b', null, v));
        e.appendChild(z);
        var x = el('button', null, '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Retirer ' + v);
        x.onclick = function () { retirer(v); sauver(); dessiner(); };
        e.appendChild(x); choisis.appendChild(e);
      });
      bouton.textContent = ouv.panneau ? 'Fermer la liste des thèmes ▴' : 'Ajouter des thèmes ▾';
      bouton.className = 'chip' + (ouv.panneau ? ' on' : '');
      zone.textContent = '';
      if (!ouv.panneau) return;
      var arbre = el('div', 'arbre');
      D.themes.forEach(function (th) {
        var nbTh = S.b.themes.filter(function (v) { return chemin[v] && chemin[v].theme === th.theme; }).length;
        var ouvTh = !!ouv['t:' + th.theme];
        var lt = el('button', 'noeud n1' + (ouvTh ? ' ouv' : '')); lt.type = 'button'; lt.setAttribute('aria-expanded', ouvTh ? 'true' : 'false');
        lt.appendChild(el('span', 'fl', ouvTh ? '▾' : '▸')); lt.appendChild(el('span', 'nom', th.theme));
        if (nbTh) lt.appendChild(el('span', 'cpt', String(nbTh)));
        lt.onclick = function () { ouv['t:' + th.theme] = !ouvTh; dessiner(); };
        arbre.appendChild(lt);
        if (!ouvTh) return;
        th.sousThemes.forEach(function (st) {
          var coche = S.b.themes.indexOf(st.nom) !== -1;
          var nbTags = st.tags.filter(function (g) { return S.b.themes.indexOf(g) !== -1; }).length;
          var ouvSs = !!ouv['s:' + st.nom];
          var ligne = el('div', 'ligne');
          var cb = el('button', 'case' + (coche ? ' on' : ''), coche ? COCHE : ''); cb.type = 'button'; cb.setAttribute('role', 'checkbox'); cb.setAttribute('aria-checked', coche ? 'true' : 'false'); cb.setAttribute('aria-label', st.nom);
          cb.onclick = function () { if (coche) retirer(st.nom); else S.b.themes.push(st.nom); sauver(); dessiner(); };
          ligne.appendChild(cb);
          var nom = el('button', 'noeud n2' + (ouvSs ? ' ouv' : '')); nom.type = 'button';
          if (st.tags.length) { nom.appendChild(el('span', 'fl', ouvSs ? '▾' : '▸')); nom.setAttribute('aria-expanded', ouvSs ? 'true' : 'false'); }
          nom.appendChild(el('span', 'nom', st.nom));
          if (nbTags) nom.appendChild(el('span', 'cpt', String(nbTags)));
          nom.onclick = function () { if (st.tags.length) { ouv['s:' + st.nom] = !ouvSs; dessiner(); } else { if (coche) retirer(st.nom); else S.b.themes.push(st.nom); sauver(); dessiner(); } };
          ligne.appendChild(nom); arbre.appendChild(ligne);
          if (ouvSs) st.tags.forEach(function (g) {
            var cg = S.b.themes.indexOf(g) !== -1; var l3 = el('div', 'ligne l3');
            var c3 = el('button', 'case' + (cg ? ' on' : ''), cg ? COCHE : ''); c3.type = 'button'; c3.setAttribute('role', 'checkbox'); c3.setAttribute('aria-checked', cg ? 'true' : 'false'); c3.setAttribute('aria-label', g);
            var bascule = function () { if (cg) retirer(g); else { retirer(st.nom); S.b.themes.push(g); } sauver(); dessiner(); };
            c3.onclick = bascule; var n3 = el('button', 'noeud n3', g); n3.type = 'button'; n3.onclick = bascule;
            l3.appendChild(c3); l3.appendChild(n3); arbre.appendChild(l3);
          });
        });
      });
      zone.appendChild(arbre);
    }
    bouton.onclick = function () { ouv.panneau = !ouv.panneau; dessiner(); };
    dessiner();
    return champ;
  }

  // ---- Lieux : texte libre, avec suggestions ----
  function blocLieux() {
    var champ = el('div', 'champ'); champ.appendChild(el('span', 'etiq', 'Lieux'));
    var pastilles = el('div'); champ.appendChild(pastilles);
    var rang = el('div', 'ajout-lieu'); var f = document.createElement('input'); f.type = 'text'; f.placeholder = 'Ville, site… (ex. Le Havre)'; f.setAttribute('list', 'lieux-connus'); f.setAttribute('aria-label', 'Ajouter un lieu');
    var ok = el('button', null, 'Ajouter'); ok.type = 'button';
    var dl = document.createElement('datalist'); dl.id = 'lieux-connus'; D.lieux.forEach(function (l) { var op = document.createElement('option'); op.value = l; dl.appendChild(op); });
    rang.appendChild(f); rang.appendChild(ok); champ.appendChild(rang); champ.appendChild(dl);
    function dessiner() {
      pastilles.textContent = '';
      S.b.lieux.forEach(function (v) {
        var p = el('span', 'pastille'); p.appendChild(document.createTextNode(v));
        var x = el('button', null, '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Retirer ' + v);
        x.onclick = function () { S.b.lieux = sans(S.b.lieux, v); sauver(); dessiner(); };
        p.appendChild(x); pastilles.appendChild(p);
      });
    }
    function ajouter() { var v = f.value.trim(); if (!v) return; if (S.b.lieux.indexOf(v) === -1) S.b.lieux.push(v); f.value = ''; sauver(); dessiner(); }
    ok.onclick = ajouter; f.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); ajouter(); } };
    dessiner();
    return champ;
  }

  // ---- Formulaire ----
  var refs = {};
  function texte(titre, cle, type, aide, grand) {
    var champ = el('div', 'champ'); var l = el('label', null, titre); champ.appendChild(l);
    var f = document.createElement(grand ? 'textarea' : 'input'); if (!grand) f.type = type || 'text'; if (grand) f.className = 'libre';
    f.value = S.b[cle]; if (aide) f.placeholder = aide; f.setAttribute('aria-label', titre);
    f.oninput = function () { S.b[cle] = f.value; sauver(); if (cle === 'url') appliquerDevine(); };
    champ.appendChild(f); refs[cle] = f; return champ;
  }
  function appliquerDevine() {
    var g = deviner(S.b.url.trim());
    if (S.b.devine && g.nature && S.b.nature !== g.nature) { S.b.nature = g.nature; if (refs.nature) refs.nature.rafraichir(); }
    if (g.source && (!S.b.source || S.b.sourceAuto)) { S.b.source = g.source; S.b.sourceAuto = true; if (refs.source) refs.source.value = g.source; }
    sauver();
  }
  function dessinerFormulaire() {
    var corps = document.getElementById('corps'); corps.textContent = ''; refs = {};
    corps.appendChild(blocListe());
    var s1 = el('section'); s1.appendChild(el('h2', null, S.editionDe ? 'Modifier le contenu' : 'Nouveau contenu'));
    var l = el('div', 'champ'); l.appendChild(el('label', null, 'Lien'));
    var rang = el('div', 'ligne-url'); var f = document.createElement('input'); f.type = 'url'; f.setAttribute('inputmode', 'url'); f.placeholder = 'https://…'; f.value = S.b.url; f.setAttribute('aria-label', 'Lien');
    f.oninput = function () { S.b.url = f.value; sauver(); appliquerDevine(); };
    var coller = el('button', null, 'Coller'); coller.type = 'button';
    coller.onclick = function () {
      if (navigator.clipboard && navigator.clipboard.readText) navigator.clipboard.readText().then(function (t) { f.value = t.trim(); S.b.url = f.value; sauver(); appliquerDevine(); }, function () { prevenir('Colle le lien à la main dans le champ'); });
      else prevenir('Colle le lien à la main dans le champ');
    };
    rang.appendChild(f); rang.appendChild(coller); l.appendChild(rang); s1.appendChild(l); refs.url = f;
    refs.nature = choixUnique('Nature', D.natures, 'nature'); s1.appendChild(refs.nature);
    var src = texte('Source', 'source', 'text', 'Ex. France Inter'); refs.source = src.querySelector('input'); refs.source.oninput = function () { S.b.source = refs.source.value; S.b.sourceAuto = false; sauver(); }; s1.appendChild(src);
    s1.appendChild(choixUnique('Rubrique', D.rubriques, 'rubrique'));
    corps.appendChild(s1);
    var s2 = el('section'); s2.appendChild(el('h2', null, 'Ce dont il parle'));
    s2.appendChild(selecteur({ titre: 'Artistes', cle: 'artistes', invite: 'Choisir des artistes', recherche: 'Nom de l’artiste…', options: function () { return D.artistes.map(function (a) { return { v: a, l: a }; }); } }));
    s2.appendChild(selecteurOeuvres());
    s2.appendChild(selecteur({ titre: 'Mouvements', cle: 'mouvements', invite: 'Choisir des mouvements', options: function () { return D.mouvements.map(function (m) { return { v: m, l: m }; }); } }));
    s2.appendChild(selecteur({ titre: 'Musées', cle: 'musees', invite: 'Choisir des musées', recherche: 'Nom du musée…', etiquette: function (id) { return museeParId[id] ? museeParId[id][1] : id; }, options: function () { return D.musees.map(function (m) { return { v: m[0], l: m[1], sous: m[2] || '' }; }); } }));
    s2.appendChild(blocThemes());
    corps.appendChild(s2);
    var s3 = el('section'); s3.appendChild(el('h2', null, 'Où'));
    s3.appendChild(selecteur({ titre: 'Pays', cle: 'pays', invite: 'Choisir des pays', options: function () { return D.pays.map(function (p) { return { v: p, l: p }; }); } }));
    s3.appendChild(blocLieux());
    corps.appendChild(s3);
    var s4 = el('section'); s4.appendChild(el('h2', null, 'Facultatif'));
    s4.appendChild(texte('Titre (sinon repris de la page)', 'titre', 'text', 'À remplir si la page du lien n’a pas de titre lisible'));
    s4.appendChild(texte('Description (sinon reprise de la page)', 'description', 'text', 'Quelques lignes', true));
    corps.appendChild(s4);
    majEntete();
  }

  // ---- Liste des contenus prêts à envoyer ----
  function resume(it) { return [it.nature, it.rubrique].filter(Boolean).join(' · '); }
  function blocListe() {
    var sec = el('section'); sec.appendChild(el('h2', null, 'Prêts à envoyer (' + S.items.length + ')'));
    if (!S.items.length) { sec.appendChild(el('p', 'aide', 'Remplis le formulaire ci-dessous, puis « Ajouter à la liste ». Tu peux en préparer plusieurs avant d’exporter.')); return sec; }
    S.items.forEach(function (it, i) {
      var e = el('div', 'elt'); var t = el('div', 'txt'); t.appendChild(el('b', null, it.titre || it.url)); t.appendChild(el('span', null, resume(it)));
      e.appendChild(t);
      var m = el('button', null, '✎'); m.type = 'button'; m.setAttribute('aria-label', 'Modifier');
      m.onclick = function () {
        if (S.b.url.trim()) { prevenir('Ajoute d’abord (ou vide) le contenu en cours'); return; }
        S.b = JSON.parse(JSON.stringify(it)); S.items.splice(i, 1); S.editionDe = true; sauver(); dessinerFormulaire(); window.scrollTo(0, 0);
      };
      var x = el('button', null, '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Supprimer');
      x.onclick = function () { S.items.splice(i, 1); sauver(); dessinerFormulaire(); };
      e.appendChild(m); e.appendChild(x); sec.appendChild(e);
    });
    return sec;
  }
  function majEntete() {
    document.getElementById('progression').textContent = S.items.length + ' contenu(s) prêt(s)';
    document.getElementById('exporter').textContent = 'Exporter (' + S.items.length + ')';
  }

  document.getElementById('ajouter').onclick = function () {
    var b = S.b; b.url = b.url.trim();
    try { var u = new URL(b.url); if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('x'); } catch (e) { prevenir('Le lien est vide ou invalide'); return; }
    if (!b.nature) { prevenir('Choisis la nature (podcast, vidéo…)'); return; }
    if (!b.rubrique) { prevenir('Choisis la rubrique'); return; }
    S.items = S.items.filter(function (x) { return x.url !== b.url; });
    S.items.push(JSON.parse(JSON.stringify(b)));
    S.b = vide(); S.editionDe = false; sauver(); dessinerFormulaire(); window.scrollTo(0, 0); prevenir('Ajouté à la liste');
  };

  function sortie() {
    var lignes = ['# Veille (' + D.date + ')'];
    S.items.forEach(function (it) {
      var o = { url: it.url, nature: it.nature, rubrique: it.rubrique };
      if (it.source) o.source = it.source;
      if (it.titre && it.titre.trim()) o.titre = it.titre.trim();
      if (it.description && it.description.trim()) o.description = it.description.trim();
      ['artistes', 'oeuvres', 'mouvements', 'musees', 'themes', 'pays', 'lieux'].forEach(function (k) { if (it[k] && it[k].length) o[k] = it[k]; });
      lignes.push(JSON.stringify(o));
    });
    return lignes.join('\n');
  }
  document.getElementById('exporter').onclick = function () {
    var n = S.items.length;
    document.getElementById('explication').textContent = n
      ? n + ' contenu(s). Copie ce texte, puis colle-le dans le ticket GitHub : les fiches sont créées automatiquement.'
      : 'Aucun contenu dans la liste pour l’instant.';
    document.getElementById('texte').value = sortie();
    document.getElementById('ticket').href = 'https://github.com/' + D.repo + '/issues/new?title=' + encodeURIComponent('Veille ' + D.date);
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
    S = { items: [], b: vide() }; sauver(); document.getElementById('voile').classList.remove('ouvert'); dessinerFormulaire(); window.scrollTo(0, 0);
  };

  lire();
  dessinerFormulaire();
})();
</script>
</body>
</html>
`;
