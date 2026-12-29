// Télécharge des objets 3D libres de droits (CC0, Poly Haven) dans docs/musee/assets
// Usage : node assets-musee.mjs
import fs from 'node:fs';
import path from 'node:path';
const DOSSIER = 'docs/musee/assets';
const OBJETS = [
  { id: 'marble_bust_01', role: 'buste', hauteur: 0.55 },
];
fs.mkdirSync(DOSSIER, { recursive: true });
async function tel(url, dest) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(r.status + ' ' + url);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, Buffer.from(await r.arrayBuffer()));
}
const manifest = [];
for (const o of OBJETS) {
  try {
    const f = await (await fetch('https://api.polyhaven.com/files/' + o.id)).json();
    const g = f.gltf['1k'].gltf;
    const dir = path.join(DOSSIER, o.id);
    await tel(g.url, path.join(dir, o.id + '.gltf'));
    for (const [rel, info] of Object.entries(g.include || {})) await tel(info.url, path.join(dir, rel));
    manifest.push({ id: o.id, role: o.role, hauteur: o.hauteur, fichier: o.id + '/' + o.id + '.gltf' });
    console.log('OK  ' + o.id);
  } catch (e) { console.log('ÉCHEC ' + o.id + ' : ' + e.message); }
}
fs.writeFileSync(path.join(DOSSIER, 'manifest.json'), JSON.stringify(manifest, null, 1));
console.log(manifest.length + ' objet(s) prêt(s).');
