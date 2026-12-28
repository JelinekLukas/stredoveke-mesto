// Hledání cest (A*) na mřížce 2×2 m. Cena políčka je skutečný čas chůze, takže si lidé vyberou cestu,
// jen když tudy budou dřív; jinak jdou rovnou. Stavby, voda a prudké svahy jsou neprůchozí.
import { HALF, SPL, PACE } from './world.js';
export const NC = 2, NN = HALF * 2 / NC;
const ix = v => Math.max(0, Math.min(NN - 1, Math.floor((v + HALF) / NC))), mid = i => (i + .5) * NC - HALF, HILL = 1.5;
/** políčko mřížky pod bodem */
export const cellOf = (x, z) => ix(z) * NN + ix(x);
/** brány, které jde zavřít */
export const GATE = new Set(['brana', 'pbrana']);
/** zavřená, stojící a neproražená brána */
export const barred = b => !!b.shut && !b.br && !(b.pr < 1);
/** pruh, který zavřená brána zahradí */
export const barRect = b => ({ b, x: b.x, z: b.z, ry: b.ry, w: b.proto.gate[0], d: 1.6 });
export class Nav {
  constructor(world) { const a = () => new Float32Array(NN * NN); this.w = world; this.cost = a(); this.spd = a(); this.g = a(); this.ox = a(); this.oz = a(); this.from = new Int32Array(NN * NN); this.mark = new Uint32Array(NN * NN); this.stamp = 0; this.heap = []; }
  /** solids: [{x,z,ry,w,d}] ve světě, gates: průchody, které mají přednost (k = tempo na mostě) */
  rebuild(solids, gates) {
    this.sol = solids; const { cost: c, spd, ox, oz, w } = this, S = w.splat, m = SPL / NN; let top = PACE[0];
    for (let j = 0; j < NN; j++) for (let i = 0; i < NN; i++) {
      // úzká cesta políčko jen protíná: vezme se její nejlepší místo a jeho střed, aby lidé šli po ní, a ne vedle
      const k = j * NN + i, x = mid(i), z = mid(j); let r = 0, sw = 0, sx = 0, sz = 0, f = 0; for (let b = 0; b < m; b++) for (let a = 0; a < m; a++) { const q = ((j * m + b) * SPL + i * m + a) * 4, u = S[q], v = S[q + 1], e = Math.max(PACE[0] + (PACE[1] - PACE[0]) * u / 255, PACE[0] + (PACE[2] - PACE[0]) * v / 255), h = Math.max(u, v); f += S[q + 3]; if (e > r) r = e; if (h > 120) { sw += h; sx += a * h; sz += b * h; } }
      const p = Math.max(r > PACE[0] * 1.06 ? r : 0, PACE[0] * (1 - .22 * f / (m * m * 255))); ox[k] = sw ? (sx / sw + .5) / m * NC - NC / 2 : 0; oz[k] = sw ? (sz / sw + .5) / m * NC - NC / 2 : 0;
      const h = w.H(x, z), s = w.slope(x, z, 1); spd[k] = p / (1 + HILL * s); if (p > top) top = p; c[k] = h < .55 || s > .95 ? 0 : 1 / spd[k];
    }
    const fill = this.fill;
    for (const s of solids) fill(s, .75, k => { c[k] = 0; });
    for (const g of gates) fill(g, .3, k => { spd[k] = g.k || Math.max(spd[k], PACE[0]); c[k] = 1 / spd[k]; ox[k] = oz[k] = 0; if (g.k > top) top = g.k; });
    this.low = 1 / top; this.ver = (this.ver || 0) + 1; this.label();
  }
  /** projde políčka pod natočeným obdélníkem */
  fill(s, m, f) { const co = Math.cos(s.ry), si = Math.sin(s.ry), R = Math.hypot(s.w, s.d) / 2 + 2; for (let j = ix(s.z - R); j <= ix(s.z + R); j++) for (let i = ix(s.x - R); i <= ix(s.x + R); i++) { const dx = mid(i) - s.x, dz = mid(j) - s.z; if (Math.abs(dx * co - dz * si) < s.w / 2 + m && Math.abs(dx * si + dz * co) < s.d / 2 + m) f(j * NN + i); } }
  /** střed políčka */
  at(k) { return [mid(k % NN), mid((k / NN) | 0)]; }
  /** tempo chůze v daném místě */
  pace(x, z) { return this.spd[ix(z) * NN + ix(x)] || PACE[0]; }
  /** označí souvislé oblasti, aby šlo hned poznat, že na druhý břeh nevede most; uzavřené kouty (třeba za plotem) zahodí */
  label() { const c = this.cost, L = this.lab ||= new Int32Array(NN * NN), Q = this.que ||= new Int32Array(NN * NN); L.fill(0); let n = 0; const Z = this.siz = [0]; for (let s = 0; s < c.length; s++) { if (L[s] || !c[s]) continue; let a = 0, b = 0; Q[b++] = s; L[s] = ++n; while (a < b) { const k = Q[a++], i = k % NN; for (const q of [i ? k - 1 : -1, i < NN - 1 ? k + 1 : -1, k - NN, k + NN]) if (q >= 0 && q < c.length && c[q] && !L[q]) { L[q] = n; Q[b++] = q; } } Z[n] = b; if (b < 40) for (a = 0; a < b; a++) c[Q[a]] = 0; } }
  /** dá se dojít z jednoho místa na druhé? */
  link(a, b) { const s = this.near(a.x, a.z), t = this.near(b.x, b.z); return s >= 0 && t >= 0 && this.lab[s] === this.lab[t]; }
  free(x, z) { return this.cost[ix(z) * NN + ix(x)] > 0; }
  near(x, z) { let i = ix(x), j = ix(z); if (this.cost[j * NN + i] > 0) return j * NN + i; for (let r = 1; r < 13; r++) { let b = -1, bd = 1e9; for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue; const a = i + di, q = j + dj; if (a < 0 || q < 0 || a >= NN || q >= NN || !this.cost[q * NN + a]) continue; const d = di * di + dj * dj; if (d < bd) { bd = d; b = q * NN + a; } } if (b >= 0) return b; } return -1; }
  /** doba chůze po úsečce, v metrech trávy tempem 1; neprůchozí = nekonečno */
  time(x0, z0, x1, z1) { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(l)), c = this.cost; let t = 0; for (let i = 0; i < n; i++) { const u = (i + .5) / n, k = c[ix(z0 + (z1 - z0) * u) * NN + ix(x0 + (x1 - x0) * u)]; if (!k) return Infinity; t += k; } return t * l / n; }
  /** any = nehlídat oddělené oblasti (lapkové umí prosekat palisádu); this.tot = doba cesty */
  path(x0, z0, x1, z1, any) {
    const s = this.near(x0, z0), t = this.near(x1, z1); if (s < 0 || t < 0 || (!any && this.lab[s] !== this.lab[t])) return null; const st = ++this.stamp, { g, from, mark, cost } = this, H = this.heap; H.length = 0; const tx = t % NN, tz = (t / NN) | 0, h = k => { const a = Math.abs(k % NN - tx), b = Math.abs(((k / NN) | 0) - tz); return (Math.max(a, b) + .414 * Math.min(a, b)) * this.low; };
    const push = (k, f) => { let i = H.length; H.push([f, k]); while (i) { const p = (i - 1) >> 1; if (H[p][0] <= f) break; H[i] = H[p]; i = p; } H[i] = [f, k]; }, pop = () => { const r = H[0], l = H.pop(); if (H.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[c][0] >= l[0]) break; H[i] = H[c]; i = c; } H[i] = l; } return r; };
    mark[s] = st; g[s] = 0; from[s] = -1; push(s, h(s));
    while (H.length) {
      const [f, k] = pop(); if (k === t) { this.tot = g[k] * NC; const o = [[x1, z1]], q = [t]; let c = from[k]; while (c >= 0 && c !== s) { o.push([mid(c % NN) + this.ox[c], mid((c / NN) | 0) + this.oz[c]]); q.push(c); c = from[c]; } o.push([x0, z0]); q.push(s); return smooth(this.pull(o.reverse(), q.reverse())); }
      if (f > g[k] + h(k) + 1e-3) continue; const i = k % NN, j = (k / NN) | 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= NN || b >= NN) continue; const q = b * NN + a, cq = cost[q]; if (!cq) continue; if (di && dj && (!cost[j * NN + a] || !cost[b * NN + i])) continue; const ng = g[k] + (cost[k] + cq) / 2 * (di && dj ? 1.414 : 1); if (mark[q] === st && g[q] <= ng) continue; mark[q] = st; g[q] = ng; from[q] = k; push(q, ng + h(q)); }
    } return null;
  }
  /** narovná schody mřížky: kde je přímá čára aspoň stejně rychlá, jde se rovně */
  pull(p, q) { const g = this.g, o = [p[0]]; let a = 0; for (let k = 2; k < p.length; k++) if (this.time(...p[a], ...p[k]) > (g[q[k]] - g[q[a]]) * NC * 1.002 + .01) { a = k - 1; o.push(p[a]); } o.push(p[p.length - 1]); const r = [o[0]]; for (let i = 1; i < o.length; i++) { const [x, z] = o[i - 1], [u, v] = o[i], n = Math.max(1, Math.ceil(Math.hypot(u - x, v - z) / 3)); for (let e = 1; e <= n; e++) r.push([x + (u - x) * e / n, z + (v - z) * e / n]); } return r; }
}
function smooth(p) { for (let k = 0; k < 2; k++) { const o = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const [a, b] = p[i], [c, d] = p[i + 1]; if (i) o.push([a * .75 + c * .25, b * .75 + d * .25]); if (i < p.length - 2) o.push([a * .25 + c * .75, b * .25 + d * .75]); } o.push(p[p.length - 1]); p = o; } return p; }
