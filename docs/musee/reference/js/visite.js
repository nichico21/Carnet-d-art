// Visite : manette tactile, glissé pour regarder, clavier, obstacles. Mêmes gestes que le musée d'origine.
export function creerVisite(salle, $, { surTape, prise }) {
  const v = { x: salle.depart.x, z: salle.depart.z, yaw: salle.depart.cap * Math.PI / 180, pitch: 0.02, fige: false };
  let tenue = false; // un tableau suit le doigt (éditeur)
  let jx = 0, jy = 0, jid = null, lid = null, lx = 0, ly = 0, bouge = 0, dir = 1, vx = 0, vz = 0, ty = v.yaw, tp = v.pitch;
  const joy = $('joy'), knob = $('knob'), toile = $('c'), touches = {};
  try { if (localStorage.getItem('dir') === '-1') dir = -1; } catch (e) { /* stockage indisponible */ }
  const jmove = (e) => {
    const r = joy.getBoundingClientRect(), R = r.width * 0.36; let dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2;
    const n = Math.hypot(dx, dy); if (n > R) { dx *= R / n; dy *= R / n; } jx = dx / R; jy = -dy / R; knob.style.transform = `translate(${dx}px,${dy}px)`;
  };
  joy.addEventListener('pointerdown', (e) => { jid = e.pointerId; joy.setPointerCapture(jid); jmove(e); e.preventDefault(); });
  joy.addEventListener('pointermove', (e) => { if (e.pointerId === jid) jmove(e); });
  const jfin = (e) => { if (e.pointerId === jid) { jid = null; jx = jy = 0; knob.style.transform = ''; } };
  joy.addEventListener('pointerup', jfin); joy.addEventListener('pointercancel', jfin);
  toile.addEventListener('pointerdown', (e) => { lid = e.pointerId; lx = e.clientX; ly = e.clientY; bouge = 0; toile.setPointerCapture(lid); tenue = !!prise && !v.fige && prise.prendre(lx, ly); });
  toile.addEventListener('pointermove', (e) => {
    if (e.pointerId !== lid) return; if (tenue) { prise.glisser(e.clientX, e.clientY); return; } const dx = e.clientX - lx, dy = e.clientY - ly; bouge += Math.abs(dx) + Math.abs(dy);
    ty += dir * dx * 0.0045; tp = Math.max(-1, Math.min(1, tp + dir * dy * 0.0045)); lx = e.clientX; ly = e.clientY;
  });
  toile.addEventListener('pointerup', (e) => { if (e.pointerId !== lid) return; lid = null; if (tenue) { tenue = false; prise.lacher(); return; } if (bouge < 8 && !v.fige) surTape(e.clientX, e.clientY); });
  toile.addEventListener('pointercancel', (e) => { if (e.pointerId !== lid) return; lid = null; if (tenue) { tenue = false; prise.lacher(); } });
  addEventListener('keydown', (e) => { touches[e.key.toLowerCase()] = 1; }); addEventListener('keyup', (e) => { touches[e.key.toLowerCase()] = 0; });
  addEventListener('blur', () => { for (const k in touches) touches[k] = 0; });

  const M = 0.42; // distance gardée avec les murs
  const libre = (x, z) => {
    for (const [x0, z0, x1, z1] of salle.obstacles) if (x > x0 - 0.28 && x < x1 + 0.28 && z > z0 - 0.28 && z < z1 + 0.28) return false;
    // le passage est un couloir ouvert aux deux bouts : on ne garde de marge que sur ses côtés
    return salle.zones.some((q) => { const mx = q.passage ? 0 : M, mz = q.passage ? 0.3 : M; return x >= q.x[0] + mx && x <= q.x[1] - mx && z >= q.z[0] + mz && z <= q.z[1] - mz; });
  };
  const passages = salle.zones.filter((q) => q.passage);
  v.pas = (dt) => {
    const k = touches; let ax = jx + (k.d || k.arrowright ? 1 : 0) - (k.q || k.a || k.arrowleft ? 1 : 0), ay = jy + (k.z || k.w || k.arrowup ? 1 : 0) - (k.s || k.arrowdown ? 1 : 0);
    const n = Math.hypot(ax, ay); if (n > 1) { ax /= n; ay /= n; } if (v.fige) ax = ay = 0;
    const l = 1 - Math.exp(-dt * 9), r = 1 - Math.exp(-dt * 22);
    v.yaw += (ty - v.yaw) * r; v.pitch += (tp - v.pitch) * r;
    const s = Math.sin(v.yaw), c = Math.cos(v.yaw);
    vx += ((-s * ay + c * ax) * 1.7 - vx) * l; vz += ((-c * ay - s * ax) * 1.7 - vz) * l;
    const px = v.x + vx * dt, porte = passages.find((q) => v.x > q.x[0] - 0.6 && v.x < q.x[1] + 0.6);
    if (libre(px, v.z)) v.x = px;
    else if (porte && Math.abs(vx) > 0.3 && Math.abs(v.z) < porte.z[1] + 0.5) { // contre l'arche : on glisse vers l'ouverture
      const z = v.z - Math.sign(v.z) * Math.abs(vx) * 0.7 * dt; if (libre(v.x, z)) v.z = z;
    } else vx = 0;
    if (libre(v.x, v.z + vz * dt)) v.z += vz * dt; else vz = 0;
  };
  v.aller = (x, z, yaw, pitch = 0) => { v.x = x; v.z = z; v.yaw = ty = yaw; v.pitch = tp = pitch; vx = vz = 0; };
  v.tourner = (a) => { ty += a; };
  v.libre = libre;
  v.inverser = () => { dir = -dir; try { localStorage.setItem('dir', String(dir)); } catch (e) { /* idem */ } return dir; };
  /** Œuvre regardée de près, sinon null. */
  v.proche = (liste) => {
    let best = null, bd = 99;
    for (const t of liste) {
      const dx = t.centre.x - v.x, dz = t.centre.z - v.z, d = Math.hypot(dx, dz); if (d > 2.4 + Math.max(t.scene.largeur, t.scene.hauteur) * 0.6 || d >= bd) continue;
      if ((v.x - t.centre.x) * t.normale.x + (v.z - t.centre.z) * t.normale.z <= 0) continue;
      const a = Math.atan2(-dx, -dz), e = Math.atan2(Math.sin(a - v.yaw), Math.cos(a - v.yaw)); if (Math.abs(e) < 0.6) { bd = d; best = t; }
    }
    return best;
  };
  return v;
}
