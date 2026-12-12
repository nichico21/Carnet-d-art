import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { aplatir, cheminDe, etendre, lireArbre, verifierArbre } from '../lib-themes.mjs';

const ici = path.dirname(fileURLToPath(import.meta.url));
const PETIT = `Religion
Scène religieuse
-
Biblique
Judith
Moïse
/
Nature
Paysage
-
Marine
`;

test('lireArbre : thème, sous-thèmes sans tag, sous-thème avec tags', () => {
  assert.deepEqual(lireArbre(PETIT), [
    { theme: 'Religion', sousThemes: [{ nom: 'Scène religieuse', tags: [] }, { nom: 'Biblique', tags: ['Judith', 'Moïse'] }] },
    { theme: 'Nature', sousThemes: [{ nom: 'Paysage', tags: [] }, { nom: 'Marine', tags: [] }] },
  ]);
});
test('lireArbre : tolère espaces, lignes vides, fins de ligne Windows', () => {
  const a = lireArbre('  A  \r\n\r\nB1\r\n-\r\nB2\r\nt1\r\n');
  assert.deepEqual(a, [{ theme: 'A', sousThemes: [{ nom: 'B1', tags: [] }, { nom: 'B2', tags: ['t1'] }] }]);
});
test('lireArbre : erreurs claires', () => {
  assert.throws(() => lireArbre('A\nB\n/\n/\nC\nD'), /Bloc 2 vide/);
  assert.throws(() => lireArbre('A\nB\n/\n'), /Bloc 2 vide/);
  assert.throws(() => lireArbre('A\n-\nB'), /sous-thème n° 1 est vide/);
  assert.throws(() => lireArbre('A\nB\n-\n-\nC'), /sous-thème n° 2 est vide/);
  assert.throws(() => lireArbre('A'), /sous-thème n° 1 est vide/);
  assert.throws(() => lireArbre('-\nB'), /commence par « - »/);
  assert.throws(() => lireArbre(''), /Bloc 1 vide/);
});
test('verifierArbre : doublons entre niveaux, insensible aux accents et à la casse', () => {
  assert.deepEqual(verifierArbre(lireArbre(PETIT)), []);
  const p = verifierArbre(lireArbre('A\nMarine\n-\nB\nmarine\n/\nC\nD'));
  assert.equal(p.length, 1);
  assert.match(p[0], /« marine » apparaît deux fois/);
  assert.equal(verifierArbre(lireArbre('A\nÉté\n-\nB\nete')).length, 1);
});
test('aplatir, cheminDe, etendre', () => {
  const a = lireArbre(PETIT);
  assert.deepEqual(aplatir(a), ['Scène religieuse', 'Biblique', 'Judith', 'Moïse', 'Paysage', 'Marine']);
  assert.deepEqual(cheminDe('Judith', a), { theme: 'Religion', sousTheme: 'Biblique', tag: 'Judith' });
  assert.deepEqual(cheminDe('Marine', a), { theme: 'Nature', sousTheme: 'Marine', tag: null });
  assert.equal(cheminDe('Religion', a), null); // un thème seul n'est pas une valeur de fiche
  assert.equal(cheminDe('Inconnu', a), null);
  assert.deepEqual(etendre(['Judith', 'Marine', 'Inconnu'], a).sort(), ['Biblique', 'Inconnu', 'Judith', 'Marine', 'Nature', 'Religion'].sort());
  assert.deepEqual(etendre(undefined, a), []);
  assert.deepEqual(etendre(['Judith', 'Moïse'], a).sort(), ['Biblique', 'Judith', 'Moïse', 'Religion']);
});
test('le vrai fichier source est bien formé, sans doublon, et conserve le nombre attendu d\'éléments', () => {
  const arbre = lireArbre(fs.readFileSync(path.join(ici, '..', 'catalog', 'sources', 'themes_arbre.txt'), 'utf-8'));
  assert.deepEqual(verifierArbre(arbre), []);
  assert.equal(arbre.length, 9);
  const t = (nom) => arbre.find((x) => x.theme === nom);
  assert.equal(t('Religion et spiritualité').sousThemes.length, 6);
  assert.equal(t('Religion et spiritualité').sousThemes[1].tags.length, 14);
  const myth = t('Mythologie et imaginaire').sousThemes;
  assert.deepEqual(myth.map((s) => s.nom), ['Mythologie', 'Divinités de l\'Olympe', 'Héros', 'Allégorie', 'Littérature et contes', 'Rêve et fantastique']);
  assert.equal(myth[1].tags.length, 13);
  assert.equal(myth[2].tags.length, 29);
  const hist = t('Histoire').sousThemes;
  assert.equal(hist[0].tags.length, 21);
  assert.equal(hist[1].tags.length, 49);
  assert.equal(t('Nature et paysages').sousThemes.length, 16);
  // les 16 thèmes de l'ancien vocabulaire existent encore, après renommage de deux d'entre eux
  const valeurs = new Set(aplatir(arbre));
  for (const v of ['Femmes puissantes', 'Baisers', 'Larmes', 'Natures mortes et vanités', 'Mythologie', 'Portraits', 'Paysage', 'Scène religieuse', 'Scène de vie quotidienne', 'Guerres et batailles', 'Autoportraits d\'artistes', 'Scène historique', 'Abstraction', 'Architecture', 'Marine']) assert.ok(valeurs.has(v), v);
  assert.ok(!valeurs.has('Animaux dans l\'art'), 'devenu un thème : plus une valeur de fiche');
});
