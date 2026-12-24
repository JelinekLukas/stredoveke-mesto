// Hledání cest (A*) na mřížce 2×2 m. Cesty jsou levnější než tráva, stavby a voda neprůchozí.
import { HALF } from './world.js';
export const NC = 2, NN = HALF * 2 / NC;
const ix = v => Math.max(0, Math.min(NN - 1, Math.floor((v + HALF) / NC)));
export class Nav {
  constructor(world) { this.w = world; this.cost = new Float32Array(NN * NN); this.g = new Float32Array(NN * NN); this.from = new Int32Array(NN * NN); this.mark = new Uint32Array(NN * NN); this.stamp = 0; this.heap = []; }
  /** solids: [{x,z,ry,w,d}] ve světě, gates: průchody, které mají přednost */
  rebuild(solids, gates) {
    const c = this.cost, w = this.w;
    for (let j = 0; j < NN; j++) for (let i = 0; i < NN; i++) { const x = (i + .5) * NC - HALF, z = (j + .5) * NC - HALF, h = w.H(x, z), r = w.roadAt(x, z), s = w.slope(x, z, 1); c[j * NN + i] = h < .55 ? 0 : s > .95 ? 0 : 1.7 / (1 + 1.55 * w.fast(x, z) + .55 * Math.min(1, r * 1.3)) + s * 3; }
    const fill = (s, val, m) => { const co = Math.cos(s.ry), si = Math.sin(s.ry), R = Math.hypot(s.w, s.d) / 2 + 2; for (let j = ix(s.z - R); j <= ix(s.z + R); j++) for (let i = ix(s.x - R); i <= ix(s.x + R); i++) { const dx = (i + .5) * NC - HALF - s.x, dz = (j + .5) * NC - HALF - s.z; if (Math.abs(dx * co - dz * si) < s.w / 2 + m && Math.abs(dx * si + dz * co) < s.d / 2 + m) c[j * NN + i] = val; } };
    for (const s of solids) fill(s, 0, .75); for (const g of gates) fill(g, .8, .3); this.ver = (this.ver || 0) + 1; this.label();
  }
  /** označí souvislé oblasti, aby šlo hned poznat, že na druhý břeh nevede most; uzavřené kouty (třeba za plotem) zahodí */
  label() { const c = this.cost, L = this.lab ||= new Int32Array(NN * NN), Q = this.que ||= new Int32Array(NN * NN); L.fill(0); let n = 0; for (let s = 0; s < c.length; s++) { if (L[s] || !c[s]) continue; let a = 0, b = 0; Q[b++] = s; L[s] = ++n; while (a < b) { const k = Q[a++], i = k % NN; for (const q of [i ? k - 1 : -1, i < NN - 1 ? k + 1 : -1, k - NN, k + NN]) if (q >= 0 && q < c.length && c[q] && !L[q]) { L[q] = n; Q[b++] = q; } } if (b < 40) for (a = 0; a < b; a++) c[Q[a]] = 0; } }
  /** dá se dojít z jednoho místa na druhé? */
  link(a, b) { const s = this.near(a.x, a.z), t = this.near(b.x, b.z); return s >= 0 && t >= 0 && this.lab[s] === this.lab[t]; }
  free(x, z) { return this.cost[ix(z) * NN + ix(x)] > 0; }
  near(x, z) { let i = ix(x), j = ix(z); if (this.cost[j * NN + i] > 0) return j * NN + i; for (let r = 1; r < 13; r++) { let b = -1, bd = 1e9; for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue; const a = i + di, q = j + dj; if (a < 0 || q < 0 || a >= NN || q >= NN || !this.cost[q * NN + a]) continue; const d = di * di + dj * dj; if (d < bd) { bd = d; b = q * NN + a; } } if (b >= 0) return b; } return -1; }
  path(x0, z0, x1, z1) {
    const s = this.near(x0, z0), t = this.near(x1, z1); if (s < 0 || t < 0) return null; const st = ++this.stamp, { g, from, mark, cost } = this, H = this.heap; H.length = 0; const tx = t % NN, tz = (t / NN) | 0, h = k => { const a = Math.abs(k % NN - tx), b = Math.abs(((k / NN) | 0) - tz); return (Math.max(a, b) + .414 * Math.min(a, b)) * .72; };
    const push = (k, f) => { let i = H.length; H.push([f, k]); while (i) { const p = (i - 1) >> 1; if (H[p][0] <= f) break; H[i] = H[p]; i = p; } H[i] = [f, k]; }, pop = () => { const r = H[0], l = H.pop(); if (H.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[c][0] >= l[0]) break; H[i] = H[c]; i = c; } H[i] = l; } return r; };
    mark[s] = st; g[s] = 0; from[s] = -1; push(s, h(s)); let n = 0; while (H.length && n++ < 40000) { const [f, k] = pop(); if (k === t) { const o = [[x1, z1]]; let c = from[k]; while (c >= 0 && c !== s) { o.push([(c % NN + .5) * NC - HALF, (((c / NN) | 0) + .5) * NC - HALF]); c = from[c]; } o.push([x0, z0]); o.reverse(); return smooth(o); } if (f > g[k] + h(k) + 1e-3) continue; const i = k % NN, j = (k / NN) | 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= NN || b >= NN) continue; const q = b * NN + a, cq = cost[q]; if (!cq) continue; if (di && dj && (!cost[j * NN + a] || !cost[b * NN + i])) continue; const ng = g[k] + cq * (di && dj ? 1.414 : 1); if (mark[q] === st && g[q] <= ng) continue; mark[q] = st; g[q] = ng; from[q] = k; push(q, ng + h(q)); } } return null;
  }
}
function smooth(p) { for (let k = 0; k < 2; k++) { const o = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const [a, b] = p[i], [c, d] = p[i + 1]; if (i) o.push([a * .75 + c * .25, b * .75 + d * .25]); if (i < p.length - 2) o.push([a * .25 + c * .75, b * .25 + d * .75]); } o.push(p[p.length - 1]); p = o; } return p; }
