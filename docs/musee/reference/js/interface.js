// Interface : fiche, réglages, musique, messages.
import { NIVEAUX } from './qualite.js';
import { exporter, importer, nouveau, transferer } from './collection.js';
import { dansApplication, envoyer } from './application.js';
import { choisirAmbiance, creerLecteur, mention } from './musique.js';
import { MAX_PIECES, PRET, STYLES, TAILLES, composer as assembler, nouveauBatiment } from './pieces.js';

export function creerInterface($, { visite, qualite, visites, salle, cadres, ambiances, boite, mien, json, editer }) {
  let minuteur, affichee = null, retour = null;
  const dire = (t, d = 2600) => { $('msg').textContent = t; $('msg').classList.add('vu'); clearTimeout(minuteur); minuteur = setTimeout(() => $('msg').classList.remove('vu'), d); };
  const cm = (m) => String(Math.round(m * 1000) / 10).replace('.', ',');

  function ouvrir(t, a) {
    if (!a) { dire('La fiche arrive, encore un instant.'); return; }
    visite.fige = true; affichee = a; retour = document.activeElement;
    $('fimg').src = t.image || a.imageUrl; $('fimg').alt = a.titre; $('ft').textContent = a.titre; $('fa').textContent = a.artiste;
    const L = [['Date', a.annee], ['Technique', a.technique], ['Dimensions', `${cm(t.scene.hauteur)} × ${cm(t.scene.largeur)} cm`], ['Mouvement', a.mouvement], ['Conservée à', [a.lieuConservation, a.ville].filter(Boolean).join(', ')]];
    $('fl').replaceChildren(...L.filter((l) => l[1]).flatMap(([k, v]) => { const d = document.createElement('dt'), e = document.createElement('dd'); d.textContent = k; e.textContent = v; return [d, e]; }));
    $('fc').hidden = !dansApplication(); $('fiche').classList.add('vu'); $('fx').focus({ preventScroll: true });
  }
  function fermer() { for (const i of ['fiche', 'reg', 'neuf']) $(i).classList.remove('vu'); visite.fige = false; affichee = null; if (retour) retour.focus({ preventScroll: true }); }
  $('fx').addEventListener('click', fermer); $('rx').addEventListener('click', fermer);
  for (const i of ['fiche', 'reg', 'neuf']) $(i).addEventListener('click', (e) => { if (e.target === $(i)) fermer(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') fermer(); });
  $('fc').addEventListener('click', () => { if (affichee) envoyer({ type: 'fiche-oeuvre', id: affichee.id }); });

  const lecteur = creerLecteur(ambiances.morceaux);
  let mus = true; try { mus = localStorage.getItem('mus') !== '0'; } catch (e) { /* stockage indisponible */ }
  if (mien?.musique !== undefined) mus = mien.musique !== false;
  const etatMus = () => { $('mus').classList.toggle('off', !mus); $('mus').setAttribute('aria-pressed', String(mus)); lecteur.marche(mus); };
  const accorderMusique = (m) => { const n = choisirAmbiance(ambiances, salle.id, m), x = ambiances.morceaux[n]; lecteur.choisir(n); const [o, l] = mention(x).map(([t, lien]) => { if (!lien) return t; const a = document.createElement('a'); a.href = lien; a.target = '_blank'; a.rel = 'noopener'; a.textContent = t; return a; }); $('cmus').replaceChildren('Musique : ', o, ' (', l, x.source ? '), volume ajusté.' : ').'); };
  // dans nos visites, chacun peut préférer un autre morceau : son choix est retenu salle par salle
  let preferes = {}; try { preferes = JSON.parse(localStorage.getItem('musee.musiques')) || {}; } catch (e) { /* idem */ }
  const prefere = () => mien || { musique: preferes[salle.id] };
  const boutonsMusique = () => { $('rmu').hidden = !!mien; $('rmc').replaceChildren(...Object.entries(ambiances.morceaux).map(([k, m]) => { const b = document.createElement('button'), on = choisirAmbiance(ambiances, salle.id, prefere()) === k; b.textContent = m.nom; b.className = on ? 'on' : ''; b.setAttribute('aria-pressed', String(on)); b.addEventListener('click', () => { preferes[salle.id] = k; try { localStorage.setItem('musee.musiques', JSON.stringify(preferes)); } catch (e) { /* idem */ } mus = true; accorderMusique(prefere()); etatMus(); boutonsMusique(); }); return b; })); };
  accorderMusique(prefere());
  $('mus').addEventListener('click', () => { mus = !mus; try { localStorage.setItem('mus', mus ? '1' : '0'); } catch (e) { /* idem */ } etatMus(); }); etatMus();

  $('rs').replaceChildren(...visites.map((v) => {
    const a = document.createElement('a'), p = new URLSearchParams(location.search); p.delete('scenographie'); p.delete('locale'); p.delete('mien'); p.delete('editer'); p.set('salle', v.salle);
    a.href = `?${p}`; a.textContent = v.nom; if (!mien && v.salle === salle.id) { a.className = 'on'; a.setAttribute('aria-current', 'page'); } return a;
  }));
  // --- mes musées
  const adresse = (id, edite) => { const p = new URLSearchParams(location.search); for (const k of ['scenographie', 'locale', 'salle', 'mien', 'editer']) p.delete(k); p.set('mien', id); if (edite) p.set('editer', ''); return `?${p}`; };
  function miens() {
    const L = boite.liste(); $('rmt').hidden = $('rm').hidden = !L.length; $('rmo').hidden = !mien;
    $('rm').replaceChildren(...L.map((m) => { const a = document.createElement('a'); a.href = adresse(m.id); a.textContent = m.nom; if (mien?.id === m.id) { a.className = 'on'; a.setAttribute('aria-current', 'page'); } return a; }));
    $('rsup').textContent = 'Supprimer'; $('rsup').dataset.sur = '';
  }
  for (const i of ['rmod', 'modif']) $(i).addEventListener('click', () => { fermer(); editer(); }); $('modif').hidden = !mien;
  $('rsup').addEventListener('click', () => { // deux touches : la suppression est définitive
    if (!$('rsup').dataset.sur) { $('rsup').dataset.sur = '1'; $('rsup').textContent = 'Supprimer pour de bon ?'; return; }
    boite.supprimer(mien.id); const p = new URLSearchParams(location.search); p.delete('mien'); p.delete('editer'); p.set('salle', salle.batie ? visites[0].salle : salle.id); location.search = p;
  });
  let change = false, piece = PRET ? 'classique' : salle.id, tailles = ['moyenne', 'petite'], depart = 'propose';
  const choix = (id, liste, on, f) => $(id).replaceChildren(...liste.map(([k, t]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.className = k === on ? 'on' : ''; b.setAttribute('aria-pressed', String(k === on)); b.addEventListener('click', () => f(k)); return b; }));
  function composer() {
    $('nt').textContent = change ? 'Nom et salle' : 'Mon musée'; $('nok').textContent = change ? 'Appliquer' : 'Commencer l’accrochage'; $('ndt').hidden = $('nd').hidden = change;
    const aMoi = !!STYLES[piece]; $('nmt').hidden = $('nst').hidden = !PRET; if (PRET) $('nsh').textContent = 'Ou l’une de nos salles'; choix('nst', Object.entries(STYLES), piece, (k) => { piece = k; composer(); }); choix('ns', visites.map((v) => [v.salle, v.nom]), piece, (k) => { piece = k; composer(); });
    $('npt').hidden = $('np').hidden = !aMoi || (change && !!mien.batiment); if (aMoi) $('ndt').hidden = $('nd').hidden = true;
    const bouton = (t, f, on) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; if (on !== undefined) { b.className = on ? 'on' : ''; b.setAttribute('aria-pressed', String(on)); } b.addEventListener('click', () => { f(); composer(); }); return b; };
    $('np').replaceChildren(...tailles.map((t, i) => {
      const l = document.createElement('div'), n = document.createElement('span'); l.className = 'choix piece'; n.textContent = i + 1; l.append(n, ...Object.entries(TAILLES).map(([k, nom]) => bouton(nom, () => { tailles[i] = k; }, t === k)));
      if (tailles.length > 1) { const x = bouton('×', () => tailles.splice(i, 1)); x.className = 'oter'; x.setAttribute('aria-label', `Retirer la pièce ${i + 1}`); l.append(x); } return l;
    }), ...(tailles.length < MAX_PIECES ? [bouton('Ajouter une pièce', () => tailles.push('moyenne'))] : []));
    choix('nd', [['propose', 'L’accrochage proposé'], ['vide', 'Des murs vides']], depart, (k) => { depart = k; composer(); });
  }
  const ouvrirNeuf = (m) => { change = m; piece = m ? (mien.batiment?.style || salle.id) : PRET ? 'classique' : salle.id; $('ni').textContent = ''; $('nn').value = m ? mien.nom : ''; composer(); $('reg').classList.remove('vu'); visite.fige = true; $('neuf').classList.add('vu'); };
  $('rnew').addEventListener('click', () => ouvrirNeuf(false)); $('rren').addEventListener('click', () => ouvrirNeuf(true)); $('nx').addEventListener('click', fermer);
  $('nf').addEventListener('submit', async (e) => {
    e.preventDefault(); const nom = $('nn').value.trim() || (change ? mien.nom : 'Mon musée'); $('nok').disabled = true;
    try {
      let m;
      if (change) {
        m = Object.assign(mien, { nom, titre: nom });
        if (piece !== (mien.batiment?.style || salle.id)) {
          const batiment = STYLES[piece] ? (mien.batiment ? { ...mien.batiment, style: piece } : nouveauBatiment(piece, tailles)) : undefined;
          const r = transferer(mien.oeuvres, batiment ? assembler(batiment, await json('pieces/pieces.json')) : await json(`salles/${piece}/salle.json`), cadres); m = { ...mien, salle: batiment ? 'compose' : piece, batiment, teintes: { murs: {} }, oeuvres: r.oeuvres }; if (r.perdues) { $('ni').textContent = `${r.perdues} œuvre${r.perdues > 1 ? 's' : ''} ne tien${r.perdues > 1 ? 'nent' : 't'} pas dans cette salle. Choisis-en une plus grande, ou retire d’abord des tableaux.`; return; } }
      } else if (STYLES[piece]) m = { ...nouveau('compose', nom), batiment: nouveauBatiment(piece, tailles) };
      else m = nouveau(piece, nom, depart === 'vide' ? [] : (await json(`scenographies/${visites.find((v) => v.salle === piece).scenographie}.json`)).oeuvres);
      if (!boite.enregistrer(m)) { $('ni').textContent = 'Ce navigateur refuse d’enregistrer. Quitte la navigation privée, puis réessaie.'; return; }
      location.search = adresse(m.id, true);
    } catch (x) { $('ni').textContent = 'La salle n’a pas pu être préparée. Vérifie ta connexion, puis réessaie.'; } finally { $('nok').disabled = false; }
  });
  // --- passer ses musées d'un appareil à l'autre : un texte à copier ici, à coller là-bas
  $('trt').textContent = dansApplication() ? 'Tu as créé un musée dans ton navigateur ? Copie-le là-bas, dans ces mêmes réglages, puis colle-le ici.' : 'Tes musées sont enregistrés dans ce navigateur. Pour les retrouver dans l’application, copie-les ici, puis colle-les dans ces mêmes réglages, là-bas.';
  const transfert = () => { const n = boite.liste().length; $('trc').hidden = !n; $('trc').textContent = n > 1 ? `Copier mes ${n} musées` : 'Copier mon musée'; $('trz').value = ''; $('trm').textContent = ''; };
  $('trc').addEventListener('click', async () => {
    const t = exporter(boite.liste());
    try { await navigator.clipboard.writeText(t); $('trm').textContent = 'Copié. Il ne reste plus qu’à coller.'; } catch (e) { $('trz').value = t; $('trz').select(); $('trm').textContent = 'Copie le texte sélectionné.'; }
  });
  $('tri').addEventListener('click', () => {
    try { const r = importer($('trz').value.trim(), boite); miens(); transfert(); $('trm').textContent = r.ajoutes ? (r.ajoutes > 1 ? `${r.ajoutes} musées ajoutés. Ils sont en haut des réglages.` : 'Musée ajouté. Il est en haut des réglages.') : r.connus ? 'Tes musées sont déjà ici.' : 'Ce texte ne contient aucun musée.'; } catch (e) { $('trm').textContent = 'Ce texte n’est pas un musée copié. Recommence la copie, puis colle le texte en entier.'; }
  });
  const boutonsQualite = () => $('rq').replaceChildren(...[['auto', 'Automatique'], ...Object.entries(NIVEAUX).map(([k, n]) => [k, n.nom])].map(([k, nom]) => {
    const b = document.createElement('button'); b.textContent = nom; b.className = qualite.choix === k ? 'on' : ''; b.addEventListener('click', () => { qualite.choisir(k); boutonsQualite(); }); return b;
  }));
  $('rg').addEventListener('click', () => { boutonsQualite(); boutonsMusique(); miens(); transfert(); visite.fige = true; retour = $('rg'); $('reg').classList.add('vu'); });
  $('sens').addEventListener('click', () => { const d = visite.inverser(); $('sens').textContent = d === 1 ? 'Regard : le doigt tire la salle' : 'Regard : le doigt montre où regarder'; });
  const musique = (m) => { mus = m.musique !== false; accorderMusique(m); etatMus(); }; // m : musée en cours d'édition
  /** Ferme le volet ouvert ; faux s'il n'y en avait pas. */
  const retourner = () => { const vu = ['fiche', 'reg', 'neuf'].some((i) => $(i).classList.contains('vu')); if (vu) fermer(); return vu; };
  const creer = () => ouvrirNeuf(false);
  return { dire, ouvrir, fermer, musique, retourner, creer };
}
