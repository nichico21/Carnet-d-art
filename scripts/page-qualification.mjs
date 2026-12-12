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
:root { --fond:#f7f4ee; --carte:#fffdf9; --texte:#1c1a17; --doux:#6d675d; --trait:#e3ddd1; --accent:#a8324f; --ok:#2e7d4f; --media:#ebe5d8; --alerte:#b4651a; }
@media (prefers-color-scheme: dark) { :root { --fond:#141210; --carte:#1d1a17; --texte:#f1ece3; --doux:#a79f92; --trait:#2e2a25; --accent:#e58aa3; --ok:#5fbf86; --media:#26221e; --alerte:#e0a35c; } }
* { box-sizing:border-box; }
body { margin:0; background:var(--fond); color:var(--texte); font:16px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif; padding-bottom:92px; }
header { position:sticky; top:0; z-index:5; background:var(--fond); border-bottom:1px solid var(--trait); padding:10px 16px; display:flex; align-items:center; gap:10px; }
header .t { flex:1; min-width:0; }
header h1 { margin:0; font-size:17px; font-weight:650; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
header .sous { color:var(--doux); font-size:13px; }
header button { width:44px; height:44px; border-radius:12px; border:1.5px solid var(--trait); background:var(--carte); color:var(--texte); font-size:20px; cursor:pointer; }
main { max-width:720px; margin:0 auto; padding:12px 16px; }
.vignette { background:var(--media); border-radius:14px; height:min(52vh, 420px); display:flex; align-items:center; justify-content:center; overflow:hidden; }
.vignette img { max-width:100%; max-height:100%; object-fit:contain; display:block; }
.titre { font-size:20px; font-weight:650; margin:12px 0 2px; }
.meta { color:var(--doux); font-size:14px; }
.etat { display:inline-block; margin-top:6px; font-size:12px; font-weight:650; border-radius:999px; padding:3px 10px; background:var(--media); color:var(--doux); }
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
select, input[type=search] { width:100%; min-height:46px; border-radius:12px; border:1.5px solid var(--trait); background:var(--carte); color:var(--texte); font:inherit; padding:0 12px; }
.badge { display:inline-block; font-size:12px; font-weight:650; border-radius:999px; padding:3px 10px; margin:0 6px 6px 0; background:var(--media); color:var(--doux); }
.badge.haute { background:var(--ok); color:#fff; }
.badge.moyenne { background:#e2b447; color:#3b2c00; }
.badge.faible { background:var(--alerte); color:#fff; }
.petit { font-size:13px; color:var(--doux); margin:6px 0 0; }
.petit button { border:0; background:none; color:var(--accent); font:inherit; font-weight:650; text-decoration:underline; padding:4px 2px; cursor:pointer; }
.choisis { display:flex; flex-wrap:wrap; gap:8px; margin-bottom:10px; }
.choisi { display:inline-flex; align-items:center; gap:6px; background:var(--accent); color:#fff; border-radius:999px; padding:4px 6px 4px 12px; font-size:14px; }
.choisi small { opacity:.8; font-size:11.5px; }
.choisi button { width:28px; height:28px; border-radius:50%; border:0; background:rgba(255,255,255,.25); color:#fff; font-size:15px; cursor:pointer; }
.tags { margin-top:10px; padding-top:10px; border-top:1px dashed var(--trait); }
footer { position:fixed; left:0; right:0; bottom:0; background:var(--fond); border-top:1px solid var(--trait); padding:10px 16px calc(10px + env(safe-area-inset-bottom)); display:flex; gap:8px; }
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
<main id="app"></main>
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
      <button id="fermer" type="button">Fermer</button>
      <button id="raz" type="button">Tout remettre à zéro</button>
    </div>
  </div>
</div>
<script>
(function () {
  var D = __DONNEES__;
  var CLE = 'qualif:' + D.nom;
  var COULEURS = { 'Rouge':'#c0392b', 'Orange':'#e67e22', 'Jaune / Or':'#e0b100', 'Vert':'#3a8d4f', 'Bleu':'#2f6fb5', 'Violet':'#7a4fa0', 'Rose':'#e68fb0', 'Brun / Terre':'#7a5230', 'Noir':'#151515', 'Blanc':'#f5f5f5', 'Gris':'#8a8a8a' };
  var GROUPES = [
    ['Lumière et couleur', ['temperature', 'luminosite', 'palette']],
    ['Style', ['densite', 'composition', 'facture', 'figuration']],
    ['Émotions', ['emotions.valence', 'emotions.intensite', 'emotions.types']]
  ];
  var SOURCES = { oeuvre: "indiqué sur l'œuvre (Wikidata)", artiste: "déduit de l'artiste (Wikidata)" };
  var S = {};
  var idx = 0;
  var champs = {};
  D.champs.forEach(function (c) { champs[c.cle] = c; });
  var chemin = {};
  D.themes.forEach(function (t) { t.sousThemes.forEach(function (s) {
    chemin[s.nom] = { theme: t.theme, ss: s.nom, tag: null };
    s.tags.forEach(function (g) { chemin[g] = { theme: t.theme, ss: s.nom, tag: g }; });
  }); });
  var sousTheme = {};
  D.themes.forEach(function (t) { t.sousThemes.forEach(function (s) { sousTheme[s.nom] = s; }); });

  function lire() { try { var b = localStorage.getItem(CLE); if (b) S = JSON.parse(b) || {}; } catch (e) { S = {}; } }
  function sauver() { try { localStorage.setItem(CLE, JSON.stringify(S)); } catch (e) { /* navigation privée : on garde en mémoire */ } }
  function el(tag, classe, texte) { var e = document.createElement(tag); if (classe) e.className = classe; if (texte != null) e.textContent = texte; return e; }
  function copie(x) { return JSON.parse(JSON.stringify(x)); }
  function prevenir(msg) {
    var t = document.getElementById('toast'); t.textContent = msg; t.style.display = 'block';
    clearTimeout(prevenir.h); prevenir.h = setTimeout(function () { t.style.display = 'none'; }, 2200);
  }
  function etat(o) {
    if (!S[o.id]) S[o.id] = { m: o.init.mouvement || '', t: copie(o.init.themes), c: copie(o.init.c), st: '', ss: '' };
    return S[o.id];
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

  function blocMouvement(o, s) {
    var sec = el('section'); sec.appendChild(el('h2', null, 'Mouvement'));
    if (o.mv.propose) {
      var src = o.mv.source ? SOURCES[o.mv.source] : '';
      var b = el('span', 'badge ' + (o.mv.confiance || ''), 'Proposé : ' + o.mv.propose + ' — confiance ' + (o.mv.confiance || '?'));
      sec.appendChild(b);
      if (src) sec.appendChild(el('div', 'petit', src));
    } else {
      sec.appendChild(el('span', 'badge', 'Aucune proposition : à choisir'));
    }
    var sel = document.createElement('select');
    sel.setAttribute('aria-label', 'Mouvement');
    var vide = el('option', null, 'Choisir un mouvement…'); vide.value = ''; sel.appendChild(vide);
    D.mouvements.forEach(function (m) { var op = el('option', null, m); op.value = m; if (m === s.m) op.selected = true; sel.appendChild(op); });
    sel.onchange = function () { s.m = sel.value; sauver(); };
    sec.appendChild(sel);
    if (o.mv.autres && o.mv.autres.length) {
      var p = el('div', 'petit', 'Autres possibilités : ');
      o.mv.autres.forEach(function (a, i) {
        var l = el('button', null, a); l.type = 'button'; l.onclick = function () { s.m = a; sauver(); dessiner(); };
        if (i) p.appendChild(document.createTextNode(' · ')); p.appendChild(l);
      });
      sec.appendChild(p);
    }
    if (o.mv.courant && o.mv.courant !== o.mv.propose) sec.appendChild(el('div', 'petit', 'Valeur actuelle de la fiche : ' + o.mv.courant));
    return sec;
  }

  function retirerTheme(s, v) { s.t = s.t.filter(function (x) { return x !== v; }); }

  function blocThemes(o, s) {
    var sec = el('section'); sec.appendChild(el('h2', null, 'Thèmes'));
    var ch = el('div', 'choisis');
    if (!s.t.length) ch.appendChild(el('span', 'petit', 'Aucun thème choisi'));
    s.t.forEach(function (v) {
      var c = chemin[v];
      var e = el('span', 'choisi', v);
      if (c) { var pth = c.tag ? c.theme + ' › ' + c.ss : c.theme; e.appendChild(el('small', null, pth)); }
      var x = el('button', null, '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Retirer ' + v);
      x.onclick = function () { retirerTheme(s, v); sauver(); dessiner(); };
      e.appendChild(x); ch.appendChild(e);
    });
    sec.appendChild(ch);
    var sel = document.createElement('select'); sel.setAttribute('aria-label', 'Sous-thème');
    var vide = el('option', null, 'Ajouter un sous-thème…'); vide.value = ''; sel.appendChild(vide);
    D.themes.forEach(function (t) {
      var g = document.createElement('optgroup'); g.label = t.theme;
      t.sousThemes.forEach(function (st) { var op = el('option', null, st.nom + (st.tags.length ? '  ›' : '')); op.value = st.nom; if (st.nom === s.ss) op.selected = true; g.appendChild(op); });
      sel.appendChild(g);
    });
    sel.onchange = function () {
      var v = sel.value; s.ss = v;
      if (v) {
        var st = sousTheme[v];
        var aDesTags = st.tags.some(function (g) { return s.t.indexOf(g) !== -1; });
        if (!aDesTags && s.t.indexOf(v) === -1) s.t.push(v);
      }
      sauver(); dessiner();
    };
    sec.appendChild(sel);
    var cur = s.ss && sousTheme[s.ss];
    if (cur && cur.tags.length) {
      var z = el('div', 'tags');
      z.appendChild(el('h3', null, 'Préciser dans « ' + cur.nom + ' » (facultatif)'));
      var zone = el('div', 'chips');
      function remplir(filtre) {
        zone.textContent = '';
        cur.tags.forEach(function (g) {
          if (filtre && g.toLowerCase().indexOf(filtre) === -1) return;
          var actif = s.t.indexOf(g) !== -1;
          zone.appendChild(puce(g, actif, function () {
            if (actif) retirerTheme(s, g); else { retirerTheme(s, cur.nom); s.t.push(g); }
            sauver(); dessiner();
          }));
        });
      }
      if (cur.tags.length > 12) {
        var f = document.createElement('input'); f.type = 'search'; f.placeholder = 'Filtrer…'; f.setAttribute('aria-label', 'Filtrer les tags'); f.style.marginBottom = '8px';
        f.oninput = function () { remplir(f.value.trim().toLowerCase()); };
        z.appendChild(f);
      }
      remplir('');
      z.appendChild(zone);
      z.appendChild(el('p', 'aide', 'Un tag précis suffit : le sous-thème et le thème s’en déduisent pour les filtres.'));
      sec.appendChild(z);
    }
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
        sauver(); dessiner();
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

  function dessiner() {
    var app = document.getElementById('app'); app.textContent = '';
    document.getElementById('titre-page').textContent = 'Qualifier — ' + D.nom;
    document.getElementById('progression').textContent = 'Œuvre ' + (idx + 1) + ' / ' + D.oeuvres.length + ' · ' + nbValidees() + ' validée(s)';
    document.getElementById('exporter').textContent = 'Exporter (' + nbValidees() + ')';
    var o = D.oeuvres[idx];
    if (!o) { app.appendChild(el('div', 'fin', 'Aucune œuvre dans ce lot.')); return; }
    var s = etat(o);
    var v = el('div', 'vignette');
    var lien = document.createElement('a'); lien.href = o.image; lien.target = '_blank'; lien.rel = 'noopener';
    lien.style.cssText = 'display:flex;width:100%;height:100%;align-items:center;justify-content:center';
    var img = document.createElement('img'); img.alt = o.titre; img.decoding = 'async'; img.src = o.image;
    lien.appendChild(img); v.appendChild(lien); app.appendChild(v);
    app.appendChild(el('div', 'titre', o.titre));
    app.appendChild(el('div', 'meta', [o.artiste || 'Artiste inconnu', o.annee, o.lieu].filter(Boolean).join(' · ')));
    app.appendChild(el('span', 'etat' + (s.st === 'v' ? ' v' : ''), s.st === 'v' ? 'Validée' : (s.st === 'p' ? 'Passée' : 'À qualifier')));
    app.appendChild(blocMouvement(o, s));
    app.appendChild(blocThemes(o, s));
    app.appendChild(blocsCaracteristiques(o, s));
    var val = document.getElementById('valider');
    val.textContent = s.st === 'v' ? 'Validée ✓ (modifier)' : 'Valider ✓';
    window.scrollTo(0, 0);
  }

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
    if (!s.m) { prevenir('Choisis d’abord un mouvement'); return; }
    s.st = 'v'; sauver();
    var n = suivantNonValidee(idx);
    if (n === -1) { dessiner(); prevenir('Toutes les œuvres sont validées'); } else aller(n);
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
      var c = {};
      Object.keys(s.c).forEach(function (cle) {
        var v = s.c[cle];
        if (v === '' || v == null || (Array.isArray(v) && !v.length)) return;
        var parts = cle.split('.'); var cur = c;
        for (var i = 0; i < parts.length - 1; i++) { cur[parts[i]] = cur[parts[i]] || {}; cur = cur[parts[i]]; }
        cur[parts[parts.length - 1]] = v;
      });
      lignes.push(JSON.stringify({ id: o.id, mouvement: s.m, themes: s.t, caracteristiques: c }));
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
