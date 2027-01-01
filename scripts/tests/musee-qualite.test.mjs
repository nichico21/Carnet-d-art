import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.location = { search: '' }; globalThis.matchMedia = () => ({ matches: false });
Object.defineProperty(globalThis, 'localStorage', { value: { getItem: () => null, setItem() {} }, configurable: true });
const { creerQualite } = await import('../../docs/musee/reference/js/qualite.js');
const jouer = (q, ips, s) => { for (let i = 0; i < ips * s; i++) q.image(1 / ips); };
const neuve = () => { const q = creerQualite(() => {}); q.demarrer(); return q; };

test('un démarrage saccadé ne fait pas baisser la qualité', () => { const q = neuve(); jouer(q, 12, 3.5); jouer(q, 60, 10); assert.equal(q.niveau, 'haute'); });
test('un appareil lent descend', () => { const q = neuve(); jouer(q, 15, 25); assert.equal(q.niveau, 'legere'); });
test('après un ralentissement passager, la qualité remonte', () => { const q = neuve(); jouer(q, 15, 25); jouer(q, 60, 15); assert.equal(q.niveau, 'haute'); });
test('un appareil qui ne tient que la qualité légère finit par s’y fixer', () => {
  const q = neuve(); let changements = 0, avant = q.niveau;
  for (let i = 0; i < 400; i++) { jouer(q, q.niveau === 'legere' ? 60 : 20, 1); if (i > 200 && q.niveau !== avant) changements++; avant = q.niveau; }
  assert.equal(q.niveau, 'legere'); assert.equal(changements, 0);
});
