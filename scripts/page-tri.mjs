// Génère la page de tri (un seul fichier HTML, sans dépendance) : on y garde ou écarte chaque œuvre candidate,
// puis on exporte la liste des identifiants Wikidata gardés. Prévue pour le téléphone.

const SEP_LIGNE = String.fromCharCode(0x2028);
const SEP_PARAGRAPHE = String.fromCharCode(0x2029);
const echapperJson = (valeur) =>
  JSON.stringify(valeur).replaceAll('<', '\\u003c').replaceAll(SEP_LIGNE, '\\u2028').replaceAll(SEP_PARAGRAPHE, '\\u2029');

const ECHAPPE_HTML = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const echapperHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ECHAPPE_HTML[c]);

/**
 * @param {{musee: string, qid: string, repo: string, date: string, candidats: object[]}} p
 * @returns {string} le document HTML complet
 */
export function genererPageTri({ musee, qid, repo, date, candidats }) {
  const donnees = {
    musee,
    qid,
    repo,
    date,
    candidats: candidats.map((c, i) => ({
      id: c.wikidataId,
      rang: i + 1,
      titre: c.titre,
      artiste: c.artiste,
      annee: c.annee,
      type: c.type,
      image: c.image,
      score: c.score,
      sitelinks: c.sitelinks,
      sensible: Boolean(c.sensible),
      suspect: Boolean(c.localisationSuspecte),
    })),
  };
  return PAGE.replace('__TITRE__', echapperHtml(`Tri — ${musee}`)).replace('__DONNEES__', () => echapperJson(donnees));
}

const PAGE = String.raw`<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>__TITRE__</title>
<style>
:root { --fond:#f7f4ee; --carte:#fffdf9; --texte:#1c1a17; --doux:#6d675d; --trait:#e3ddd1; --accent:#a8324f; --ok:#2e7d4f; --ko:#8a8176; --media:#ebe5d8; }
@media (prefers-color-scheme: dark) { :root { --fond:#141210; --carte:#1d1a17; --texte:#f1ece3; --doux:#a79f92; --trait:#2e2a25; --accent:#e58aa3; --ok:#5fbf86; --ko:#8d857a; --media:#26221e; } }
* { box-sizing: border-box; }
body { margin:0; background:var(--fond); color:var(--texte); font:16px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif; padding-bottom:84px; }
header { position:sticky; top:0; z-index:5; background:var(--fond); border-bottom:1px solid var(--trait); padding:12px 16px 0; }
h1 { margin:0; font-size:20px; font-weight:650; }
.sous { color:var(--doux); font-size:13px; margin:2px 0 8px; }
nav { display:flex; gap:6px; }
nav button { flex:1; border:0; background:none; color:var(--doux); font:inherit; font-size:14px; font-weight:600; padding:10px 4px; border-bottom:3px solid transparent; cursor:pointer; }
nav button[aria-selected="true"] { color:var(--accent); border-bottom-color:var(--accent); }
main { display:grid; grid-template-columns:repeat(auto-fill, minmax(280px, 1fr)); gap:14px; padding:14px 16px; max-width:1100px; margin:0 auto; }
.carte { background:var(--carte); border:1px solid var(--trait); border-radius:14px; overflow:hidden; display:flex; flex-direction:column; }
.vignette { background:var(--media); height:240px; display:flex; align-items:center; justify-content:center; }
.vignette img { max-width:100%; max-height:100%; object-fit:contain; display:block; }
.corps { padding:12px 14px 4px; }
.titre { font-weight:650; font-size:17px; margin:0 0 2px; }
.meta { color:var(--doux); font-size:14px; }
.pastilles { display:flex; flex-wrap:wrap; gap:6px; margin-top:8px; }
.pastille { font-size:12px; border-radius:999px; padding:3px 9px; background:var(--media); color:var(--doux); }
.pastille.score { color:var(--accent); font-weight:700; }
.pastille.alerte { background:#f6dfd8; color:#8a3b25; }
@media (prefers-color-scheme: dark) { .pastille.alerte { background:#4a2a22; color:#f0b8a6; } }
.actions { display:flex; gap:10px; padding:12px 14px 14px; }
.actions button { flex:1; min-height:48px; border-radius:12px; border:1.5px solid var(--trait); background:var(--carte); color:var(--texte); font:inherit; font-weight:650; cursor:pointer; }
.actions .garder[aria-pressed="true"] { background:var(--ok); border-color:var(--ok); color:#fff; }
.actions .ecarter[aria-pressed="true"] { background:var(--ko); border-color:var(--ko); color:#fff; }
.vide { grid-column:1/-1; text-align:center; color:var(--doux); padding:48px 16px; }
footer { position:fixed; left:0; right:0; bottom:0; background:var(--fond); border-top:1px solid var(--trait); padding:10px 16px calc(10px + env(safe-area-inset-bottom)); display:flex; gap:10px; }
footer button { flex:1; min-height:48px; border-radius:12px; border:0; background:var(--accent); color:#fff; font:inherit; font-weight:700; cursor:pointer; }
footer button.second { background:var(--carte); color:var(--texte); border:1.5px solid var(--trait); flex:0 0 auto; padding:0 16px; }
.voile { position:fixed; inset:0; background:rgba(10,8,6,.6); z-index:10; display:none; align-items:flex-end; justify-content:center; }
.voile.ouvert { display:flex; }
.feuille { background:var(--fond); width:100%; max-width:640px; max-height:88vh; overflow:auto; border-radius:18px 18px 0 0; padding:16px; }
.feuille h2 { margin:0 0 4px; font-size:18px; }
.feuille p { margin:0 0 10px; color:var(--doux); font-size:14px; }
textarea { width:100%; height:200px; font:13px/1.4 ui-monospace, Menlo, Consolas, monospace; background:var(--carte); color:var(--texte); border:1px solid var(--trait); border-radius:10px; padding:10px; }
.boutons { display:flex; flex-direction:column; gap:8px; margin-top:10px; }
.boutons button, .boutons a { min-height:48px; display:flex; align-items:center; justify-content:center; border-radius:12px; border:1.5px solid var(--trait); background:var(--carte); color:var(--texte); font:inherit; font-weight:650; text-decoration:none; cursor:pointer; }
.boutons .principal { background:var(--accent); border-color:var(--accent); color:#fff; }
.note { font-size:12.5px; color:var(--doux); margin-top:10px; }
</style>
</head>
<body>
<header>
  <h1 id="titre"></h1>
  <div class="sous" id="compteurs"></div>
  <nav role="tablist" id="onglets"></nav>
</header>
<main id="liste"></main>
<footer>
  <button class="second" id="raz" type="button">Remettre à zéro</button>
  <button id="exporter" type="button"></button>
</footer>
<div class="voile" id="voile" role="dialog" aria-modal="true" aria-labelledby="titre-export">
  <div class="feuille">
    <h2 id="titre-export">Liste à enregistrer</h2>
    <p>Les œuvres gardées, avec leur identifiant Wikidata. Les écartées sont listées à part pour ne plus être proposées.</p>
    <textarea id="texte" readonly></textarea>
    <div class="boutons">
      <button class="principal" id="copier" type="button">Copier la liste</button>
      <a id="ticket" target="_blank" rel="noopener">Créer un ticket GitHub avec cette liste</a>
      <button id="fermer" type="button">Fermer</button>
    </div>
    <div class="note" id="note"></div>
  </div>
</div>
<script>
(function () {
  var D = __DONNEES__;
  var CLE = 'tri:' + D.qid;
  var ONGLETS = [['tri', 'À trier'], ['gardees', 'Gardées'], ['ecartees', 'Écartées']];
  var choix = {};
  var onglet = 'tri';

  function lire() { try { var b = localStorage.getItem(CLE); if (b) choix = JSON.parse(b) || {}; } catch (e) { choix = {}; } }
  function sauver() { try { localStorage.setItem(CLE, JSON.stringify(choix)); } catch (e) { /* navigation privée : on garde en mémoire */ } }
  function el(tag, classe, texte) { var e = document.createElement(tag); if (classe) e.className = classe; if (texte != null) e.textContent = texte; return e; }
  function vignette(url) { return url + (url.indexOf('?') === -1 ? '?' : '&') + 'width=640'; }
  function nb(etat) { return D.candidats.filter(function (c) { return (choix[c.id] || '') === etat; }).length; }
  function etatDe(c) { return choix[c.id] || ''; }

  function carte(c) {
    var a = el('article', 'carte');
    var v = el('div', 'vignette');
    var img = document.createElement('img');
    img.loading = 'lazy'; img.decoding = 'async'; img.alt = c.titre; img.src = vignette(c.image);
    v.appendChild(img); a.appendChild(v);
    var corps = el('div', 'corps');
    corps.appendChild(el('p', 'titre', c.titre));
    var meta = [c.artiste || 'Artiste inconnu', c.annee, c.type].filter(Boolean).join(' · ');
    corps.appendChild(el('div', 'meta', meta));
    var p = el('div', 'pastilles');
    p.appendChild(el('span', 'pastille score', 'Score ' + c.score));
    p.appendChild(el('span', 'pastille', '#' + c.rang));
    p.appendChild(el('span', 'pastille', c.sitelinks + ' page' + (c.sitelinks > 1 ? 's' : '') + ' Wikipédia'));
    if (c.sensible) p.appendChild(el('span', 'pastille alerte', 'Contenu sensible'));
    if (c.suspect) p.appendChild(el('span', 'pastille alerte', 'Lieu à vérifier'));
    var lien = document.createElement('a'); lien.className = 'pastille'; lien.href = 'https://www.wikidata.org/wiki/' + c.id; lien.target = '_blank'; lien.rel = 'noopener'; lien.textContent = c.id;
    p.appendChild(lien);
    corps.appendChild(p); a.appendChild(corps);
    var act = el('div', 'actions');
    var g = el('button', 'garder', 'Garder'); g.type = 'button'; g.setAttribute('aria-pressed', etatDe(c) === 'k');
    var x = el('button', 'ecarter', 'Écarter'); x.type = 'button'; x.setAttribute('aria-pressed', etatDe(c) === 'x');
    g.onclick = function () { decider(c, 'k'); };
    x.onclick = function () { decider(c, 'x'); };
    act.appendChild(g); act.appendChild(x); a.appendChild(act);
    return a;
  }

  function decider(c, valeur) {
    if (choix[c.id] === valeur) delete choix[c.id]; else choix[c.id] = valeur;
    sauver(); dessiner();
  }

  function dessiner() {
    document.getElementById('titre').textContent = 'Tri — ' + D.musee;
    document.getElementById('compteurs').textContent = D.candidats.length + ' œuvres proposées, classées par score';
    var nav = document.getElementById('onglets'); nav.textContent = '';
    ONGLETS.forEach(function (o) {
      var n = o[0] === 'tri' ? D.candidats.length - nb('k') - nb('x') : nb(o[0] === 'gardees' ? 'k' : 'x');
      var b = el('button', null, o[1] + ' (' + n + ')'); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', onglet === o[0]);
      b.onclick = function () { onglet = o[0]; dessiner(); window.scrollTo(0, 0); };
      nav.appendChild(b);
    });
    var cible = onglet === 'tri' ? '' : onglet === 'gardees' ? 'k' : 'x';
    var liste = D.candidats.filter(function (c) { return etatDe(c) === cible; });
    var main = document.getElementById('liste'); main.textContent = '';
    if (!liste.length) main.appendChild(el('div', 'vide', onglet === 'tri' ? 'Tout est trié. Ouvrez « Exporter » pour récupérer la liste.' : 'Rien ici pour le moment.'));
    liste.forEach(function (c) { main.appendChild(carte(c)); });
    var k = nb('k'); document.getElementById('exporter').textContent = 'Exporter (' + k + (k > 1 ? ' gardées)' : ' gardée)');
  }

  function texteExport() {
    var k = D.candidats.filter(function (c) { return etatDe(c) === 'k'; });
    var x = D.candidats.filter(function (c) { return etatDe(c) === 'x'; });
    var l = ['# Validées — ' + D.musee + ' (' + D.date + ')'];
    k.forEach(function (c) { l.push(c.id + ' # ' + c.titre + (c.artiste ? ' — ' + c.artiste : '')); });
    l.push('', '# Écartées');
    x.forEach(function (c) { l.push(c.id + ' # ' + c.titre); });
    return l.join('\n');
  }

  function ouvrirExport() {
    var t = texteExport();
    document.getElementById('texte').value = t;
    var corps = '~~~text\n' + t + '\n~~~';
    var url = 'https://github.com/' + D.repo + '/issues/new?title=' + encodeURIComponent('Tri ' + D.musee + ' : ' + nb('k') + (nb('k') > 1 ? ' œuvres validées' : ' œuvre validée')) + '&body=' + encodeURIComponent(corps);
    var a = document.getElementById('ticket');
    var note = document.getElementById('note');
    if (url.length > 7500) { a.style.display = 'none'; note.textContent = 'La liste est trop longue pour un ticket : utilisez « Copier la liste ».'; }
    else { a.style.display = ''; a.href = url; note.textContent = 'Le ticket garde la liste dans GitHub. Vous le validez vous-même en l’envoyant.'; }
    document.getElementById('voile').classList.add('ouvert');
  }

  document.getElementById('exporter').onclick = ouvrirExport;
  document.getElementById('fermer').onclick = function () { document.getElementById('voile').classList.remove('ouvert'); };
  document.getElementById('copier').onclick = function () {
    var zone = document.getElementById('texte'); var b = document.getElementById('copier');
    function ok() { b.textContent = 'Copié !'; setTimeout(function () { b.textContent = 'Copier la liste'; }, 1800); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(zone.value).then(ok, function () { zone.select(); document.execCommand('copy'); ok(); });
    else { zone.select(); document.execCommand('copy'); ok(); }
  };
  document.getElementById('raz').onclick = function () { if (confirm('Effacer tous les choix de cette page ?')) { choix = {}; sauver(); dessiner(); } };

  lire(); dessiner();
})();
</script>
</body>
</html>
`;
