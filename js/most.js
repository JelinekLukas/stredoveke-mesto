// Padací most ke kamenné bráně: příkop s vodou, zvedací mostovka na řetězech a práce nepřátel, kteří musí příkop zasypat.
import * as THREE from 'three';
import { Geo, V } from './kit.js';
const barred = b => !!b.shut && !b.br && !(b.pr < 1);

/** kolik práce dá zasypat příkop, než se dá dojít k vratům */
export const FILL = 360;
/** příkop v souřadnicích brány: střed, šířka a hloubka půdorysu */
export const DITCH = { z: 6.1, w: 18, d: 6.4 };
const Z0 = 2.95, LEN = 5.6;
/** má brána hotový padací most? */
export const hasMoat = b => b?.id === 'brana' && (b.lv || 0) > 0;
/** příkop jako samostatný obdélník, aby se dalo hlídat, co v něm stojí */
export const moat = b => hasMoat(b) ? rect(b) : null;
export const rect = b => ({ x: b.x + Math.sin(b.ry) * DITCH.z, z: b.z + Math.cos(b.ry) * DITCH.z, ry: b.ry, sx: 1, def: { w: DITCH.w, d: DITCH.d } });
/** pruh přes příkop, kudy vede most, pro mřížku cest */
export const strip = b => ({ b, x: b.x + Math.sin(b.ry) * 5.6, z: b.z + Math.cos(b.ry) * 5.6, ry: b.ry, w: 1.9, d: 8.4 });
/** spuštěný nebo zasypaný most, po kterém se chodí */
export const span = b => { if (!hasMoat(b) || (barred(b) && !b.fil)) return null; const a = b.ry + Math.PI / 2, z = 5.8; return { gate: b, x: b.x + Math.sin(b.ry) * z, z: b.z + Math.cos(b.ry) * z, c: Math.cos(a), s: Math.sin(a), L: 6.6, y: b.y, dy: 0, a: 0, t: barred(b) ? -.12 : .1, hw: 1.6, k: barred(b) ? .7 : 1.275 }; };
/** o kolik je tu příkop hlubší než okolí, 0–1; x, z v souřadnicích brány */
export const carve = (x, z) => { const f = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }; return (1 - f(7.3, 9.6, Math.abs(x))) * f(2.2, 4.0, z) * (1 - f(7.6, 9.4, z)); };

/** pevné části u brány: voda, opěra na druhém břehu, držáky řetězů */
export function moatParts(b) {
  const g = b.g.base, A = 'ashlar', W = 'timber'; g.quad(V(-9.2, -.95, 9.3), V(9.2, -.95, 9.3), V(9.2, -.95, 2.6), V(-9.2, -.95, 2.6), 'glass', '#4f6f66');
  g.box(0, -3, 9.1, 4.2, 3.03, 1.5, A, .98); for (const e of [-1, 1]) { g.box(e * 2.0, 0, 9.0, .42, .95, 1.1, A, 1.06); g.box(e * 2.0, .95, 9.0, .54, .14, 1.22, A, 1.18); g.box(e * 1.75, -3, 2.95, .5, 3.02, .5, A, .95); }
  g.box(0, -.16, 2.92, 3.3, .18, .3, W, .8); const u = b.g.up1; for (const e of [-1, 1]) { u.box(e * 1.33, 5.0, 2.86, .42, .62, .22, A, 1.16); u.box(e * 1.33, 5.12, 2.98, .16, .38, .04, 'iron', .35); }
  b.solid.push([-5.4, 6, 7.4, 5.4], [5.4, 6, 7.4, 5.4]); b.spots.length = 0; b.spot(-2.4, 0, -4.1, 0, 'guard', { out: 1 }); b.spot(2.4, 0, -4.1, 0, 'guard', { out: 1 }); b.door = [0, -3.2, 0, -4.6]; b.deck = 1;
}
function deck() {
  const g = new Geo(21), W = 'timber', n = 15; for (const x of [-1.25, 0, 1.25]) g.box(x, -.2, LEN / 2, .2, .2, LEN - .1, W, .8); for (let i = 0; i < n; i++) g.box(0, 0, (i + .5) * LEN / n, 3.05, .1, LEN / n - .03, 'planks', g.r.range(.78, 1.05), { grain: 'x', skip: '-' });
  for (const z of [.7, 2.7, 4.8]) g.box(0, -.26, z, 3.0, .07, .16, 'iron', .9); for (const e of [-1, 1]) { g.box(e * 1.44, .1, LEN / 2, .14, .16, LEN - .2, W, .95); g.box(e * 1.33, .06, 4.95, .2, .1, .26, 'iron', 1); } g.box(0, -.16, LEN - .03, 3.05, .26, .08, 'iron', .85); return g.build();
}
function chain() { const g = new Geo(22), n = 22; for (let i = 0; i < n; i++) { const o = i & 1; g.box(0, i / n, 0, o ? .035 : .1, .9 / n, o ? .1 : .035, 'iron', o ? .8 : 1.15, { skip: '-' }); } return g.build(); }
/** proutí a hlína, kterými nepřátelé příkop zasypali */
function heap() { const g = new Geo(23), r = g.r; for (let i = 0; i < 9; i++) g.blob(r.range(-1.3, 1.3), -1.9, 3.7 + i * .55, r.range(.9, 1.3), r.range(1.5, 1.75), r.range(.7, .95), 'dirt', r.range(.8, 1.1), 9); for (let i = 0; i < 34; i++) { const x = r.range(-1.5, 1.5), z = r.range(3.3, 8.6), a = r.range(-.5, .5); g.at(x, -.3 + r.range(-.1, .1), z, a, () => g.cyl(.07, .09, r.range(1.4, 2.4), 6, 'bark', r.range(.7, 1.1)), Math.PI / 2); } return g.build(); }

/** Pohyblivé části všech padacích mostů. */
export class Bridges {
  constructor(scene, mat) { const M = (g, n) => { const m = new THREE.InstancedMesh(g, mat, n); m.count = 0; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.visible = false; scene.add(m); return m; }; this.make = () => { this.d = M(this.dg = deck(), 24); this.c = M(chain(), 48); this.h = M(heap(), 24); }; this.L = []; this.o = new THREE.Object3D(); this.m = new THREE.Matrix4(); this.a = V(0, 0, 0); this.b = V(0, 0, 0); this.up = V(0, 1, 0); this.dirty = 1; }
  /** mostovka pro náhled při přesouvání */
  get geo() { if (!this.d) this.make(); return this.dg; }
  sync(blds) { this.L = blds.filter(b => hasMoat(b) && !(b.pr < .34)).slice(0, 24); if (this.L.length && !this.d) this.make(); for (const b of this.L) b.ba ??= barred(b) ? 1 : 0; this.dirty = 1; }
  /** zvedá a spouští; vrací true, dokud se něco hýbe */
  update(dt) {
    let mv = false; for (const b of this.L) { const t = barred(b) ? 1 : 0; if (b.ba !== t) { mv = true; const v = t ? .42 : b.br ? 1.7 : .55; b.ba = t ? Math.min(1, b.ba + dt * v) : Math.max(0, b.ba - dt * v); } } if ((!mv && !this.dirty) || !this.d) return mv; this.dirty = 0; const { o, m } = this; let i = 0, k = 0, f = 0;
    for (const b of this.L) { const e = b.ba * b.ba * (3 - 2 * b.ba), r = -e * 1.535, c = Math.cos(r), s = -Math.sin(r); o.position.set(0, .02, Z0); o.scale.set(1, 1, 1); o.quaternion.identity(); o.rotation.set(r, 0, 0); o.updateMatrix(); this.d.setMatrixAt(i++, m.multiplyMatrices(b.m, o.matrix));
      for (const x of [-1.33, 1.33]) { this.a.set(x, 5.3, 3.02); this.b.set(x, .1 + 4.95 * s, Z0 + 4.95 * c + .1 * s); const l = this.b.distanceTo(this.a); this.b.sub(this.a).divideScalar(l || 1); o.position.copy(this.a); o.quaternion.setFromUnitVectors(this.up, this.b); o.scale.set(1, Math.max(.05, l), 1); o.updateMatrix(); this.c.setMatrixAt(k++, m.multiplyMatrices(b.m, o.matrix)); }
      if (b.fil) this.h.setMatrixAt(f++, b.m); }
    for (const [q, n] of [[this.d, i], [this.c, k], [this.h, f]]) { q.count = n; q.visible = n > 0; q.instanceMatrix.needsUpdate = true; } return mv;
  }
}
