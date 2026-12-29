// Génère la page de qualification (un seul fichier HTML, sans dépendance), prévue pour le téléphone :
// pour chaque œuvre, on confirme ou corrige le mouvement, les thèmes et les caractéristiques,
// puis on exporte les œuvres validées.

const SEP_LIGNE = String.fromCharCode(0x2028);
const SEP_PARAGRAPHE = String.fromCharCode(0x2029);
const echapperJson = (valeur) =>
  JSON.stringify(valeur).replaceAll('<', '\\u003c').replaceAll(SEP_LIGNE, '\\u2028').replaceAll(SEP_PARAGRAPHE, '\\u2029');
const ECHAPPE_HTML = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const echapperHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ECHAPPE_HTML[c]);

/** @param donnees résultat de construireDonnees (lib-qualif.mjs) */
export function genererPageQualification(donnees) {
  return PAGE.replace('__TITRE__', () => echapperHtml(`Qualifier — ${donnees.nom}`)).replace('__DONNEES__', () => echapperJson(donnees));
}

const PAGE = String.raw`<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>__TITRE__</title>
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
</style>
</head>
<body>
<header>
  <button id="prec" type="button" aria-label="Œuvre précédente">‹</button>
  <div class="t"><h1 id="titre-page"></h1><div class="sous" id="progression"></div></div>
  <button id="suiv" type="button" aria-label="Œuvre suivante">›</button>
</header>
<main id="app"><div id="haut"></div><div id="corps"></div></main>
<footer>
  <button id="exporter" type="button">Exporter</button>
  <button id="passer" type="button">Passer</button>
  <button class="valider" id="valider" type="button">Valider ✓</button>
</footer>
<div class="toast" id="toast"></div>
<div class="voile" id="voile" role="dialog" aria-modal="true" aria-labelledby="titre-export">
  <div class="feuille">
    <h2 id="titre-export">Export des œuvres validées</h2>
    <p id="explication"></p>
    <textarea id="texte" readonly></textarea>
    <div class="boutons">
      <button class="principal" id="copier" type="button">Copier le texte</button>
      <a id="ticket" target="_blank" rel="noopener">Ouvrir un ticket GitHub (coller le texte dedans)</a>
      <a id="lotsuivant" target="_blank" rel="noopener">Charger 100 œuvres de plus (nouveau lot)</a>
      <button id="fermer" type="button">Fermer</button>
      <button id="raz" type="button">Tout remettre à zéro</button>
    </div>
  </div>
</div>
<script>
(function () {
  var D = __DONNEES__;
  var CLE = 'qualif:' + D.nom;
  var MAX_MOUVEMENTS = 3;
  var COULEURS = { 'Rouge':'#c0392b', 'Orange':'#e67e22', 'Jaune / Or':'#e0b100', 'Vert':'#3a8d4f', 'Bleu':'#2f6fb5', 'Violet':'#7a4fa0', 'Rose':'#e68fb0', 'Brun / Terre':'#7a5230', 'Noir':'#151515', 'Blanc':'#f5f5f5', 'Gris':'#8a8a8a' };
  var GROUPES = [
    ['Lumière et couleur', ['temperature', 'luminosite', 'palette']],
    ['Style', ['densite', 'composition', 'facture', 'figuration']],
    ['Émotions', ['emotions.valence', 'emotions.intensite', 'emotions.types']]
  ];
  var SOURCES = { oeuvre: "indiqué sur l'œuvre (Wikidata)", artiste: "déduit de l'artiste (Wikidata)" };
  var S = {};
  var ouvert = { panneau: false };
  var idx = 0;
  var grand = false;
  var champs = {};
  D.champs.forEach(function (c) { champs[c.cle] = c; });
  var chemin = {};
  var sousTheme = {};
  var parTheme = {};
  D.themes.forEach(function (t) {
    parTheme[t.theme] = t;
    t.sousThemes.forEach(function (s) {
      sousTheme[s.nom] = s;
      chemin[s.nom] = { theme: t.theme, ss: s.nom, tag: null };
      s.tags.forEach(function (g) { chemin[g] = { theme: t.theme, ss: s.nom, tag: g }; });
    });
  });

  function lire() { try { var b = localStorage.getItem(CLE); if (b) S = JSON.parse(b) || {}; } catch (e) { S = {}; } }
  function sauver() { try { localStorage.setItem(CLE, JSON.stringify(S)); } catch (e) { /* navigation privée : on garde en mémoire */ } }
  function el(tag, classe, texte) { var e = document.createElement(tag); if (classe) e.className = classe; if (texte != null) e.textContent = texte; return e; }
  function copie(x) { return JSON.parse(JSON.stringify(x)); }
  function prevenir(msg) {
    var t = document.getElementById('toast'); t.textContent = msg; t.style.display = 'block';
    clearTimeout(prevenir.h); prevenir.h = setTimeout(function () { t.style.display = 'none'; }, 2200);
  }
  function etat(o) {
    var s = S[o.id];
    if (!s) s = S[o.id] = { m: copie(o.init.mouvements), t: copie(o.init.themes), c: copie(o.init.c), st: '', th: '', ss: '' };
    if (typeof s.m === 'string') s.m = s.m ? [s.m] : []; // anciennes données enregistrées avec un seul mouvement
    return s;
  }
  function nbValidees() { return D.oeuvres.filter(function (o) { return S[o.id] && S[o.id].st === 'v'; }).length; }

  function puce(texte, actif, onclick, marque, couleur) {
    var b = el('button', 'chip' + (actif ? ' on' : ''));
    b.type = 'button'; b.setAttribute('aria-pressed', actif ? 'true' : 'false');
    if (couleur) { var p = el('span', 'pt'); p.style.background = couleur; b.appendChild(p); }
    b.appendChild(document.createTextNode(texte));
    if (marque) b.appendChild(el('span', 'auto', '✦'));
    b.onclick = onclick;
    return b;
  }

  // --- Mise à jour sans faire sauter la page : on garde la position de défilement ---
  function majCorps() {
    var y = window.scrollY;
    dessinerCorps();
    window.scrollTo(0, y);
  }

  // --- Mouvements (plusieurs possibles ; le premier est le principal) ---
  function blocMouvement(o, s) {
    var sec = el('section'); sec.appendChild(el('h2', null, 'Mouvement(s)'));
    var ch = el('div', 'choisis');
    if (!s.m.length) ch.appendChild(el('span', 'petit', 'Aucun mouvement choisi'));
    s.m.forEach(function (m, i) {
      var e = el('div', 'choisi'); var c = el('div', 'chemin'); c.appendChild(el('b', null, m));
      if (i === 0 && s.m.length > 1) c.appendChild(el('span', 'pr', 'principal'));
      e.appendChild(c);
      var x = el('button', null, '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Retirer ' + m);
      x.onclick = function () { s.m = s.m.filter(function (v) { return v !== m; }); sauver(); majCorps(); };
      e.appendChild(x); ch.appendChild(e);
    });
    sec.appendChild(ch);
    function ajouter(m) {
      if (s.m.indexOf(m) !== -1) return;
      if (s.m.length >= MAX_MOUVEMENTS) { prevenir(MAX_MOUVEMENTS + ' mouvements au plus'); return; }
      s.m.push(m); sauver(); majCorps();
    }
    var sel = document.createElement('select'); sel.setAttribute('aria-label', 'Ajouter un mouvement');
    var vide = el('option', null, s.m.length ? 'Ajouter un autre mouvement…' : 'Choisir un mouvement…'); vide.value = ''; sel.appendChild(vide);
    D.mouvements.forEach(function (m) { if (s.m.indexOf(m) !== -1) return; var op = el('option', null, m); op.value = m; sel.appendChild(op); });
    sel.onchange = function () { if (sel.value) ajouter(sel.value); };
    sec.appendChild(sel);
    if (o.mv.propose) {
      var b = el('span', 'badge ' + (o.mv.confiance || ''), 'Proposé : ' + o.mv.propose + ' — confiance ' + (o.mv.confiance || '?'));
      b.style.marginTop = '8px'; sec.appendChild(b);
      if (o.mv.source) sec.appendChild(el('div', 'petit', SOURCES[o.mv.source]));
    }
    var sugg = [];
    if (o.mv.propose) sugg.push(o.mv.propose);
    (o.mv.autres || []).forEach(function (a) { sugg.push(a); });
    sugg = sugg.filter(function (a) { return s.m.indexOf(a) === -1; });
    if (sugg.length) {
      var p = el('div', 'petit', 'Suggestions : ');
      sugg.forEach(function (a, i) {
        var l = el('button', null, a); l.type = 'button'; l.onclick = function () { ajouter(a); };
        if (i) p.appendChild(document.createTextNode(' · ')); p.appendChild(l);
      });
      sec.appendChild(p);
    }
    sec.appendChild(el('p', 'aide', 'Jusqu’à ' + MAX_MOUVEMENTS + ' mouvements ; le premier est le principal.'));
    return sec;
  }

  // --- Thèmes : thème › sous-thème › tag, toujours affichés en entier ---
  function retirerTheme(s, v) { s.t = s.t.filter(function (x) { return x !== v; }); }

  function blocThemes(o, s) {
    var sec = el('section'); sec.appendChild(el('h2', null, 'Thèmes'));
    var ch = el('div', 'choisis');
    if (!s.t.length) ch.appendChild(el('span', 'petit', 'Aucun thème choisi'));
    s.t.forEach(function (v) {
      var c = chemin[v];
      var e = el('div', 'choisi'); var z = el('div', 'chemin');
      if (c) {
        z.appendChild(el('span', 'nv', c.theme + ' › '));
        if (c.tag) { z.appendChild(el('span', 'nv', c.ss + ' › ')); z.appendChild(el('b', null, c.tag)); }
        else z.appendChild(el('b', null, c.ss));
      } else z.appendChild(el('b', null, v));
      e.appendChild(z);
      var x = el('button', null, '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Retirer ' + v);
      x.onclick = function () { retirerTheme(s, v); sauver(); majCorps(); };
      e.appendChild(x); ch.appendChild(e);
    });
    sec.appendChild(ch);

    var bt = el('button', 'chip' + (ouvert.panneau ? ' on' : ''), ouvert.panneau ? 'Fermer la liste des thèmes ▴' : 'Ajouter des thèmes ▾');
    bt.type = 'button'; bt.setAttribute('aria-expanded', ouvert.panneau ? 'true' : 'false');
    bt.onclick = function () { ouvert.panneau = !ouvert.panneau; majCorps(); };
    sec.appendChild(bt);
    if (ouvert.panneau) {
      var arbre = el('div', 'arbre');
      D.themes.forEach(function (th) {
        var nbTh = s.t.filter(function (v) { return chemin[v] && chemin[v].theme === th.theme; }).length;
        var ouvTh = !!ouvert['t:' + th.theme];
        var lt = el('button', 'noeud n1' + (ouvTh ? ' ouv' : ''));
        lt.type = 'button'; lt.setAttribute('aria-expanded', ouvTh ? 'true' : 'false');
        lt.appendChild(el('span', 'fl', ouvTh ? '▾' : '▸'));
        lt.appendChild(el('span', 'nom', th.theme));
        if (nbTh) lt.appendChild(el('span', 'cpt', String(nbTh)));
        lt.onclick = function () { ouvert['t:' + th.theme] = !ouvTh; majCorps(); };
        arbre.appendChild(lt);
        if (!ouvTh) return;
        th.sousThemes.forEach(function (st) {
          var coche = s.t.indexOf(st.nom) !== -1;
          var nbTags = st.tags.filter(function (g) { return s.t.indexOf(g) !== -1; }).length;
          var ouvSs = !!ouvert['s:' + st.nom];
          var ligne = el('div', 'ligne');
          var cb = el('button', 'case' + (coche ? ' on' : ''), coche ? '✓' : ''); cb.type = 'button';
          cb.setAttribute('role', 'checkbox'); cb.setAttribute('aria-checked', coche ? 'true' : 'false'); cb.setAttribute('aria-label', st.nom);
          cb.onclick = function () { if (coche) retirerTheme(s, st.nom); else s.t.push(st.nom); sauver(); majCorps(); };
          ligne.appendChild(cb);
          var nom = el('button', 'noeud n2' + (ouvSs ? ' ouv' : ''));
          nom.type = 'button';
          if (st.tags.length) { nom.appendChild(el('span', 'fl', ouvSs ? '▾' : '▸')); nom.setAttribute('aria-expanded', ouvSs ? 'true' : 'false'); }
          nom.appendChild(el('span', 'nom', st.nom));
          if (nbTags) nom.appendChild(el('span', 'cpt', String(nbTags)));
          nom.onclick = function () {
            if (st.tags.length) { ouvert['s:' + st.nom] = !ouvSs; majCorps(); }
            else { if (coche) retirerTheme(s, st.nom); else s.t.push(st.nom); sauver(); majCorps(); }
          };
          ligne.appendChild(nom);
          arbre.appendChild(ligne);
          if (ouvSs) st.tags.forEach(function (g) {
            var cg = s.t.indexOf(g) !== -1;
            var l3 = el('div', 'ligne l3');
            var c3 = el('button', 'case' + (cg ? ' on' : ''), cg ? '✓' : ''); c3.type = 'button';
            c3.setAttribute('role', 'checkbox'); c3.setAttribute('aria-checked', cg ? 'true' : 'false'); c3.setAttribute('aria-label', g);
            var bascule = function () {
              if (cg) retirerTheme(s, g); else { retirerTheme(s, st.nom); s.t.push(g); }
              sauver(); majCorps();
            };
            c3.onclick = bascule;
            var n3 = el('button', 'noeud n3', g); n3.type = 'button'; n3.onclick = bascule;
            l3.appendChild(c3); l3.appendChild(n3);
            arbre.appendChild(l3);
          });
        });
      });
      sec.appendChild(arbre);
    }
    sec.appendChild(el('p', 'aide', 'Ouvre la liste, déplie un thème puis un sous-thème, et coche autant d’éléments que tu veux : la liste reste ouverte. Un tag précis suffit, le sous-thème et le thème s’en déduisent.'));
    return sec;
  }

  function blocChamp(o, s, cle) {
    var champ = champs[cle]; var wrap = document.createDocumentFragment();
    wrap.appendChild(el('h3', null, champ.libelle.replace('Émotions › ', '') + (champ.choix === 'multiple' ? ' (' + (champ.max || 'plusieurs') + ' au plus)' : '')));
    var zone = el('div', 'chips');
    var val = s.c[cle];
    var auto = o.auto[cle] ? [].concat(o.auto[cle]) : [];
    champ.valeurs.forEach(function (v) {
      var actif = champ.choix === 'multiple' ? (val || []).indexOf(v) !== -1 : val === v;
      zone.appendChild(puce(v, actif, function () {
        if (champ.choix === 'multiple') {
          var l = (s.c[cle] || []).slice();
          var i = l.indexOf(v);
          if (i !== -1) l.splice(i, 1);
          else { if (champ.max && l.length >= champ.max) { prevenir(champ.max + ' au plus pour « ' + champ.libelle + ' »'); return; } l.push(v); }
          s.c[cle] = l;
        } else {
          s.c[cle] = s.c[cle] === v ? '' : v;
        }
        sauver(); majCorps();
      }, auto.indexOf(v) !== -1, cle === 'palette' ? COULEURS[v] : null));
    });
    wrap.appendChild(zone);
    return wrap;
  }

  function blocsCaracteristiques(o, s) {
    var frag = document.createDocumentFragment();
    GROUPES.forEach(function (g) {
      var sec = el('section'); sec.appendChild(el('h2', null, g[0]));
      g[1].forEach(function (cle) { if (champs[cle]) sec.appendChild(blocChamp(o, s, cle)); });
      if (g[0] === 'Lumière et couleur') sec.appendChild(el('p', 'aide', '✦ = proposé d’après l’analyse de l’image.'));
      frag.appendChild(sec);
    });
    return frag;
  }

  // --- Partie fixe en haut : l'œuvre, réduite, qui reste visible pendant qu'on remplit ---
  function dessinerHaut() {
    var haut = document.getElementById('haut'); haut.textContent = '';
    var o = D.oeuvres[idx]; if (!o) return;
    var v = el('div', 'vignette' + (grand ? ' grand' : ''));
    var b = el('button', 'zoom'); b.type = 'button'; b.setAttribute('aria-label', grand ? 'Réduire l’image' : 'Agrandir l’image');
    var img = document.createElement('img'); img.alt = o.titre; img.decoding = 'async'; img.src = o.image;
    b.appendChild(img);
    b.onclick = function () { grand = !grand; dessinerHaut(); };
    v.appendChild(b);
    var a = el('a', 'ext', '↗'); a.href = o.image; a.target = '_blank'; a.rel = 'noopener'; a.setAttribute('aria-label', 'Ouvrir l’image dans un nouvel onglet');
    v.appendChild(a);
    haut.appendChild(v);
    haut.appendChild(el('div', 'titre', o.titre));
    haut.appendChild(el('div', 'meta', [o.artiste || 'Artiste inconnu', o.annee, o.lieu].filter(Boolean).join(' · ')));
  }

  function majEntete() {
    document.getElementById('titre-page').textContent = 'Qualifier — ' + D.nom;
    document.getElementById('progression').textContent = 'Œuvre ' + (idx + 1) + ' / ' + D.oeuvres.length + ' · ' + nbValidees() + ' validée(s)';
    document.getElementById('exporter').textContent = 'Exporter (' + nbValidees() + ')';
    var o = D.oeuvres[idx];
    var s = o && S[o.id];
    document.getElementById('valider').textContent = s && s.st === 'v' ? 'Validée ✓ (modifier)' : 'Valider ✓';
  }

  function dessinerCorps() {
    var corps = document.getElementById('corps'); corps.textContent = '';
    var o = D.oeuvres[idx];
    if (!o) { corps.appendChild(el('div', 'fin', 'Aucune œuvre dans ce lot.')); return; }
    var s = etat(o);
    corps.appendChild(el('span', 'etat' + (s.st === 'v' ? ' v' : ''), s.st === 'v' ? 'Validée' : (s.st === 'p' ? 'Passée' : 'À qualifier')));
    corps.appendChild(blocMouvement(o, s));
    corps.appendChild(blocThemes(o, s));
    corps.appendChild(blocsCaracteristiques(o, s));
    majEntete();
  }

  function dessiner() { dessinerHaut(); dessinerCorps(); window.scrollTo(0, 0); }

  function suivantNonValidee(depuis) {
    for (var k = 1; k <= D.oeuvres.length; k++) {
      var i = (depuis + k) % D.oeuvres.length;
      if (!S[D.oeuvres[i].id] || S[D.oeuvres[i].id].st !== 'v') return i;
    }
    return -1;
  }
  function aller(i) { idx = (i + D.oeuvres.length) % D.oeuvres.length; dessiner(); }

  document.getElementById('prec').onclick = function () { aller(idx - 1); };
  document.getElementById('suiv').onclick = function () { aller(idx + 1); };
  document.getElementById('valider').onclick = function () {
    var o = D.oeuvres[idx]; var s = etat(o);
    if (!s.m.length) { prevenir('Choisis d’abord un mouvement'); return; }
    s.st = 'v'; sauver();
    var n = suivantNonValidee(idx);
    if (n === -1) { majCorps(); prevenir('Toutes les œuvres sont validées'); } else aller(n);
  };
  document.getElementById('passer').onclick = function () {
    var o = D.oeuvres[idx]; var s = etat(o);
    if (s.st !== 'v') s.st = 'p';
    sauver(); aller(idx + 1);
  };

  function sortie() {
    var lignes = ['# Qualifications — ' + D.nom + ' (' + D.date + ')'];
    D.oeuvres.forEach(function (o) {
      var s = S[o.id]; if (!s || s.st !== 'v') return;
      var m = typeof s.m === 'string' ? (s.m ? [s.m] : []) : s.m;
      var c = {};
      Object.keys(s.c).forEach(function (cle) {
        var v = s.c[cle];
        if (v === '' || v == null || (Array.isArray(v) && !v.length)) return;
        var parts = cle.split('.'); var cur = c;
        for (var i = 0; i < parts.length - 1; i++) { cur[parts[i]] = cur[parts[i]] || {}; cur = cur[parts[i]]; }
        cur[parts[parts.length - 1]] = v;
      });
      lignes.push(JSON.stringify({ id: o.id, mouvements: m, themes: s.t, caracteristiques: c }));
    });
    return lignes.join('\n');
  }
  document.getElementById('exporter').onclick = function () {
    var n = nbValidees();
    document.getElementById('explication').textContent = n
      ? n + ' œuvre(s) validée(s). Copie ce texte, puis colle-le dans le ticket GitHub (ou dans scripts/qualif/' + D.nom + '.export.txt).'
      : 'Aucune œuvre validée pour l’instant.';
    document.getElementById('texte').value = sortie();
    document.getElementById('ticket').href = 'https://github.com/' + D.repo + '/issues/new?title=' + encodeURIComponent('Qualifications ' + D.nom);
    document.getElementById('lotsuivant').href = 'https://github.com/' + D.repo + '/issues/new?title=' + encodeURIComponent('Lot 100') + '&body=' + encodeURIComponent('Valide simplement ce ticket : un nouveau lot de 100 œuvres à qualifier va être préparé. Le lien de la page sera donné en réponse.');
    document.getElementById('voile').classList.add('ouvert');
  };
  document.getElementById('fermer').onclick = function () { document.getElementById('voile').classList.remove('ouvert'); };
  document.getElementById('copier').onclick = function () {
    var t = document.getElementById('texte');
    function repli() { t.focus(); t.select(); try { document.execCommand('copy'); prevenir('Texte copié'); } catch (e) { prevenir('Sélectionne le texte et copie-le à la main'); } }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t.value).then(function () { prevenir('Texte copié'); }, repli); else repli();
  };
  document.getElementById('raz').onclick = function () {
    if (!window.confirm('Tout effacer sur ce téléphone ? Exporte d’abord tes œuvres validées.')) return;
    S = {}; sauver(); document.getElementById('voile').classList.remove('ouvert'); aller(0);
  };

  lire();
  var premier = D.oeuvres.findIndex(function (o) { return !S[o.id] || S[o.id].st !== 'v'; });
  idx = premier === -1 ? 0 : premier;
  dessiner();
})();
</script>
</body>
</html>
`;
