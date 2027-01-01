// Stavebnice geometrie: kvádry, trámy, zdi s otvory, střechy po řadách tašek.
import * as THREE from 'three';
import { LAYER, SIZE } from './mats.js';
import { rng, TAU, lerp, clamp } from './util.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), WOOD = new Set(['timber', 'planks', 'bark']);
const _c = new THREE.Color();
/** odstín: '#rrggbb' (vůči světlé textuře), číslo (jas) nebo pole */
export const tintOf = t => { if (t == null) return [1, 1, 1]; if (typeof t === 'number') return [t, t, t]; if (typeof t === 'string') { _c.set(t); return [_c.r * 1.38, _c.g * 1.38, _c.b * 1.38]; } return t; };

export class Geo {
  constructor(seed = 1) { this.p = []; this.n = []; this.u = []; this.t = []; this.m = []; this.i = []; this.M = new THREE.Matrix4(); this.st = []; this.r = rng(seed); this.fl = 0; }
  push(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) { this.st.push(this.M.clone()); this.M.multiply(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(s, s, s))); return this; }
  pop() { this.M = this.st.pop(); return this; }
  at(x, y, z, ry, f, rx = 0, rz = 0, s = 1) { this.push(x, y, z, ry, rx, rz, s); f(this); this.pop(); return this; }
  vert(v, n, u, w, L, t, gl = 0, fl = 0, id = 0) {
    if (this.kov && L === 'iron') { const q = t[0] < 1.35 ? .07 * t[0] : .09 + Math.min(.42, (t[0] - 1.35) * .75); L = 'forged'; t = [q, q, q * 1.02]; } // železo ve stavbách je kované: tmavé, nebo leštěné
    const p = v.clone().applyMatrix4(this.M), q = n.clone().transformDirection(this.M); this.p.push(p.x, p.y, p.z); this.n.push(q.x, q.y, q.z); this.u.push(u, w);
    this.t.push(clamp(t[0] / 2), clamp(t[1] / 2), clamp(t[2] / 2)); this.m.push(LAYER[L], this.omi && L === 'plaster' ? 1 : gl /* omítka z návrháře: stejný odstín na všech stavbách, skvrny běží přes spáry dílů */, fl || this.fl, id); return this.p.length / 3 - 1;
  }
  /** čtyřúhelník proti směru hodin; uv = [[u,v]×4] v metrech */
  quad(a, b, c, d, L, t, o = {}) {
    const n = o.n || new THREE.Vector3().crossVectors(b.clone().sub(a), d.clone().sub(a)).normalize(); if (!n.lengthSq()) return; const s = SIZE[LAYER[L]], T = tintOf(t);
    let uv = o.uv; if (!uv) { const w = a.distanceTo(b), h = a.distanceTo(d), ou = o.ou ?? this.r() * 9, ov = o.ov ?? this.r() * 9; uv = o.swap ? [[ou, ov], [ou, ov - w], [ou + h, ov - w], [ou + h, ov]] : [[ou, ov], [ou + w, ov], [ou + w, ov - h], [ou, ov - h]]; }
    const q = [a, b, c, d].map((v, i) => this.vert(v, o.ns ? o.ns[i] : n, uv[i][0] / s, uv[i][1] / s, L, T, o.glow || 0, o.flag || 0, o.ids ? o.ids[i] : o.id || 0)); this.i.push(q[0], q[1], q[2], q[0], q[2], q[3]);
  }
  poly(pts, L, t, o = {}) { // konvexní mnohoúhelník, uv z os roviny
    const n = new THREE.Vector3().crossVectors(pts[1].clone().sub(pts[0]), pts[2].clone().sub(pts[0])).normalize(), s = SIZE[LAYER[L]], T = tintOf(t);
    const ux = Math.abs(n.y) > .9 ? V(1, 0, 0) : V(0, 1, 0).cross(n).normalize(), uy = Math.abs(n.y) > .9 ? V(0, 0, 1) : V(0, 1, 0);
    const q = pts.map(v => this.vert(v, n, v.dot(ux) / s, -v.dot(uy) / s, L, T, o.glow || 0, o.flag || 0)); for (let i = 1; i < q.length - 1; i++) this.i.push(q[0], q[i], q[i + 1]);
  }
  /** kvádr: x,z střed, y spodek. skip = znaky stěn 'btlrfk' (bottom, top, left, right, front, back) */
  box(x, y, z, w, h, d, L = 'timber', t, o = {}) {
    const a = x - w / 2, b = x + w / 2, c = z - d / 2, e = z + d / 2, f = y + h, k = o.skip || 'b', wd = WOOD.has(L), ax = o.grain || (h >= w && h >= d ? 'y' : w >= d ? 'x' : 'z');
    const F = (ch, p, sw) => { if (!k.includes(ch)) this.quad(...p, L, t, { swap: wd && sw, glow: o.glow, flag: o.flag }); };
    F('f', [V(a, y, e), V(b, y, e), V(b, f, e), V(a, f, e)], ax === 'x'); F('k', [V(b, y, c), V(a, y, c), V(a, f, c), V(b, f, c)], ax === 'x');
    F('r', [V(b, y, e), V(b, y, c), V(b, f, c), V(b, f, e)], ax === 'z'); F('l', [V(a, y, c), V(a, y, e), V(a, f, e), V(a, f, c)], ax === 'z');
    F('t', [V(a, f, e), V(b, f, e), V(b, f, c), V(a, f, c)], ax === 'x'); F('b', [V(a, y, c), V(b, y, c), V(b, y, e), V(a, y, e)], ax === 'x'); return this;
  }
  /** trám mezi dvěma body */
  beam(p, q, w = .18, d = .18, L = 'timber', t, o = {}) {
    const A = V(...p), B = V(...q), dir = B.clone().sub(A), len = dir.length(); this.st.push(this.M.clone()); const up = Math.abs(dir.y / len) > .99 ? V(0, 0, 1) : V(0, 1, 0);
    const y = dir.normalize(), x = new THREE.Vector3().crossVectors(up, y).normalize(), z = new THREE.Vector3().crossVectors(x, y); this.M.multiply(new THREE.Matrix4().makeBasis(x, y, z).setPosition(A)); this.box(0, 0, 0, w, len, d, L, t, { grain: 'y', skip: '-', ...o }); return this.pop();
  }
  /** rotační plocha: prof = [[r,y],...] odspodu nahoru */
  lathe(prof, seg = 12, L = 'plain', t, o = {}) {
    const s = SIZE[LAYER[L]], T = tintOf(t), a0 = o.a0 || 0, a1 = o.a1 ?? TAU, R = Math.max(...prof.map(p => p[0])), circ = Math.max(1, Math.round(R * (a1 - a0) / s)) || 1; let v = 0; const flat = o.flat, rows = [];
    for (let j = 0; j < prof.length; j++) {
      if (j) v -= Math.hypot(prof[j][0] - prof[j - 1][0], prof[j][1] - prof[j - 1][1]) / s;
      const nrm = (q, w) => { const dr = prof[w][0] - prof[q][0], dy = prof[w][1] - prof[q][1], l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l]; };
      const sets = !flat && j && j < prof.length - 1 ? (() => { const a = nrm(j - 1, j), b = nrm(j, j + 1); if (a[0] * b[0] + a[1] * b[1] < .5) return [a, b]; const l = Math.hypot(a[0] + b[0], a[1] + b[1]); const m = [(a[0] + b[0]) / l, (a[1] + b[1]) / l]; return [m, m]; })() : [nrm(Math.max(0, j - 1), Math.max(1, j)), nrm(Math.min(j, prof.length - 2), Math.min(j + 1, prof.length - 1))];
      rows.push(sets.map(k => { const r = []; for (let i = 0; i <= seg; i++) { const a = lerp(a0, a1, i / seg), sx = Math.sin(a), cz = Math.cos(a); r.push(this.vert(V(sx * prof[j][0], prof[j][1], cz * prof[j][0]), V(sx * k[0], k[1], cz * k[0]), i / seg * (o.ur ?? circ), v, L, T, o.glow || 0, o.flag || 0)); } return r; }));
    }
    for (let j = 0; j < prof.length - 1; j++) { const a = rows[j][1], b = rows[j + 1][0]; for (let i = 0; i < seg; i++) { if (prof[j][0] > 1e-4) this.i.push(a[i], a[i + 1], b[i + 1]); if (prof[j + 1][0] > 1e-4) this.i.push(a[i], b[i + 1], b[i]); } } return this;
  }
  cyl(r0, r1, h, seg = 10, L = 'timber', t, o = {}) { this.lathe([[r0, 0], [r1, h]], seg, L, t, o); if (o.cap !== null) this.disc(r1, h, seg, o.cap || L, o.capT ?? t); return this; }
  disc(r, y, seg = 12, L = 'rings', t, o = {}) { const T = tintOf(t), s = SIZE[LAYER[L]], n = V(0, 1, 0), k = L === 'rings' ? .5 / r * .96 : 1 / s, c = this.vert(V(0, y, 0), n, .5, .5, L, T, o.glow || 0, o.flag || 0), q = []; for (let i = 0; i <= seg; i++) { const a = i / seg * TAU; q.push(this.vert(V(Math.sin(a) * r, y, Math.cos(a) * r), n, .5 + Math.sin(a) * r * k, .5 + Math.cos(a) * r * k, L, T, o.glow || 0, o.flag || 0)); } for (let i = 0; i < seg; i++) this.i.push(c, q[i], q[i + 1]); return this; }
  /** ležící kláda podél osy x */
  log(x, y, z, len, r = .12, ry = 0, L = 'bark') { return this.at(x, y, z, ry, () => { this.push(-len / 2, 0, 0, 0, 0, -Math.PI / 2); this.cyl(r, r * .94, len, 8, L, null, { cap: 'rings', capT: 1 }); this.pop(); this.push(-len / 2, 0, 0, 0, 0, Math.PI / 2); this.disc(r, 0, 8, 'rings', 1); this.pop(); }); }
  blob(x, y, z, rx, ry, rz, L = 'plain', t, seg = 10, o = {}) { const pr = []; const n = Math.max(4, seg >> 1); for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + i / n * Math.PI; pr.push([Math.cos(a), Math.sin(a)]); } this.st.push(this.M.clone()); this.M.multiply(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion(), V(rx, ry, rz))); this.lathe(pr, seg, L, t, o); return this.pop(); }

  /** Zeď: lokálně x=0..len, vnější líc +z. holes: {x (střed), y, w, h} */
  wall(len, h, th, holes, Lo, Li, o = {}) {
    const hs = [...(holes || [])].sort((a, b) => a.x - b.x), y0 = o.y0 || 0, u0 = o.u0 || 0, to = o.t, ti = o.ti, f = th / 2;
    const face = (x0, x1, a, b) => {
      if (x1 - x0 < 1e-3 || b - a < 1e-3) return; const uv = [[u0 + x0, -a], [u0 + x1, -a], [u0 + x1, -b], [u0 + x0, -b]];
      this.quad(V(x0, a, f), V(x1, a, f), V(x1, b, f), V(x0, b, f), Lo, to, { uv }); this.quad(V(x1, a, -f), V(x0, a, -f), V(x0, b, -f), V(x1, b, -f), Li, ti, { uv: [uv[1], uv[0], uv[3], uv[2]] });
    };
    let x = 0; for (const q of hs) { const a = q.x - q.w / 2, b = q.x + q.w / 2; face(x, a, y0, h); face(a, b, y0, q.y); face(a, b, q.y + q.h, h); x = b;
      const R = o.rev || Lo, c = q.y, d = q.y + q.h; this.quad(V(a, c, f), V(a, c, -f), V(a, d, -f), V(a, d, f), R, to, { n: V(1, 0, 0) }); this.quad(V(b, c, -f), V(b, c, f), V(b, d, f), V(b, d, -f), R, to, { n: V(-1, 0, 0) }); this.quad(V(a, c, f), V(b, c, f), V(b, c, -f), V(a, c, -f), R, to, { n: V(0, 1, 0) }); this.quad(V(a, d, -f), V(b, d, -f), V(b, d, f), V(a, d, f), R, to, { n: V(0, -1, 0) }); }
    face(x, len, y0, h); this.quad(V(0, h, f), V(len, h, f), V(len, h, -f), V(0, h, -f), o.top || Lo, to); return this;
  }
  /** hrázdění na líci zdi (stejné souřadnice jako wall) */
  frame(len, h, z, holes, o = {}) {
    const w = o.w || .17, y0 = o.y0 || 0, t = o.t, D = .1, bz = z + D / 2 - .045, r = this.r, B = (x0, a, x1, b, k = w) => this.beam([x0, a, bz + r.range(-.006, .006)], [x1, b, bz], k, D, 'timber', t);
    B(0, y0 + w / 2, len, y0 + w / 2, w * 1.15); B(0, h - w / 2, len, h - w / 2, w * 1.15); const hs = [...(holes || [])].sort((a, b) => a.x - b.x), xs = new Set([w / 2, len - w / 2]);
    for (const q of hs) { xs.add(q.x - q.w / 2 - w / 2); xs.add(q.x + q.w / 2 + w / 2); B(q.x - q.w / 2, q.y + q.h + w / 2, q.x + q.w / 2, q.y + q.h + w / 2); if (q.y > y0 + .3) B(q.x - q.w / 2, q.y - w / 2, q.x + q.w / 2, q.y - w / 2); }
    let a = [...xs].sort((p, q) => p - q); const all = []; a.forEach((x, i) => { if (i) { const g = x - a[i - 1], inH = hs.some(q => q.x > a[i - 1] && q.x < x); if (!inH) { const n = Math.floor(g / (o.bay || 1.25)); for (let k = 1; k <= n; k++) all.push(a[i - 1] + g * k / (n + 1)); } } all.push(x); });
    a = all.sort((p, q) => p - q); a.forEach(x => B(x, y0 + w, x, h - w)); const mid = o.mid ?? (y0 + h) / 2 + .05;
    a.forEach((x, i) => { if (!i) return; const p = a[i - 1] + w / 2, q = x - w / 2; if (q - p < .12 || hs.some(k => k.x > p && k.x < q)) return; const s = (i & 1) ? 1 : -1, br = o.brace ?? 1; if (br && (i === 1 || i === a.length - 1) && q - p > .5) { i === 1 ? B(p, h - w, q, y0 + w, w * .85) : B(q, h - w, p, y0 + w, w * .85); } else { B(p, mid, q, mid, w * .85); if (br > 1 && q - p > .4) s > 0 ? B(p, y0 + w, q, mid - w / 2, w * .7) : B(q, y0 + w, p, mid - w / 2, w * .7); } }); return this;
  }
  /** okno do otvoru zdi (líc v z=f) */
  window(q, f, o = {}) {
    const { x, y, w, h } = q, z = f - .10; this.quad(V(x - w / 2, y, z), V(x + w / 2, y, z), V(x + w / 2, y + h, z), V(x - w / 2, y + h, z), 'glass', 1, { glow: 255, flag: 2, id: this.r.int(0, 250) });
    const k = .055; this.box(x - w / 2 + k / 2, y, z + .03, k, h, .08, 'timber', .8); this.box(x + w / 2 - k / 2, y, z + .03, k, h, .08, 'timber', .8); this.box(x, y, z + .03, w, k, .08, 'timber', .8); this.box(x, y + h - k, z + .03, w, k, .08, 'timber', .8); if (w > .6) this.box(x, y, z + .03, k, h, .08, 'timber', .8);
    this.box(x, y - .06, f + .05, w + .24, .06, .2, o.stone ? 'ashlar' : 'timber', 1.05, { skip: '-' });
    if (o.shut) for (const s of [-1, 1]) this.at(x + s * (w / 2 + .02), y, f + .06, s * -.28, () => { this.box(s * w / 4, .0, 0, w / 2, h, .045, 'planks', o.shut, { grain: 'y', skip: '-' }); this.box(s * w / 4, h * .16, .03, w / 2 - .04, .07, .03, 'timber', .85); this.box(s * w / 4, h * .76, .03, w / 2 - .04, .07, .03, 'timber', .85); });
    if (o.box) { this.box(x, y - .3, f + .17, w + .1, .2, .22, 'planks', .9, { skip: '-' }); for (let i = 0; i < 7; i++) this.blob(x + (i / 6 - .5) * w, y - .06 + this.r() * .05, f + .17 + this.r.range(-.04, .06), .085, .08, .085, 'grass', 1.2, 6); for (let i = 0; i < 9; i++) this.blob(x + (this.r() - .5) * w, y + .02 + this.r() * .07, f + .2 + this.r.range(-.06, .08), .03, .03, .03, 'plain', this.r.pick(['#c23b2e', '#d9c04a', '#e8e4da', '#b04a7a']), 5); } return this;
  }
  /** pootevřené dveře se závěsy */
  door(q, f, o = {}) {
    const { x, w, h } = q, y = q.y, t = o.t ?? .95, k = .11; if (o.frame !== 0) { const L = o.stone ? 'ashlar' : 'timber'; this.box(x - w / 2 - k / 2, y, f + .02, k, h + k, .2, L, 1); this.box(x + w / 2 + k / 2, y, f + .02, k, h + k, .2, L, 1); this.box(x, y + h, f + .02, w, k, .2, L, 1, { skip: '-' }); }
    this.at(x - w / 2, y, f - .12, o.open ?? .5, () => { this.box(w / 2, .02, 0, w - .02, h - .04, .06, 'planks', t, { grain: 'y', skip: '-' }); for (const a of [.18, .78]) for (const s of [.035, -.035]) this.box(w * .44, h * a, s, w * .8, .06, .015, 'iron', 1, { skip: '-' }); this.at(w * .86, h * .48, .05, 0, () => this.torus(.05, .012, 'iron')); });
    this.box(x, y - .09, f + .22, w + .3, .11, .5, 'ashlar', 1); return this;
  }
  torus(R, r, L, t, seg = 12, a1 = TAU) { const T = tintOf(t), rows = []; for (let i = 0; i <= seg; i++) { const a = i / seg * a1, c = V(Math.sin(a) * R, Math.cos(a) * R, 0), row = []; for (let j = 0; j <= 6; j++) { const b = j / 6 * TAU, n = V(Math.sin(a) * Math.cos(b), Math.cos(a) * Math.cos(b), Math.sin(b)); row.push(this.vert(c.clone().addScaledVector(n, r), n, i / seg * 3, j / 6 * .3, L, T)); } rows.push(row); } for (let i = 0; i < seg; i++) for (let j = 0; j < 6; j++) { const a = rows[i][j], b = rows[i + 1][j], c = rows[i + 1][j + 1], d = rows[i][j + 1]; this.i.push(a, c, b, a, d, c); } return this; }

  /** sklon střechy z hřebene (y=h) k okapu; sg=+1/-1 strana z, x0..x1, d polovina šířky */
  slope(x0, x1, d, h, over, L, t, sg) {
    const S = Math.hypot(d, h), dy = h / d, len = S * (d + over) / d, th = { tiles: .055, shingles: .05, thatch: .085 }[L], base = { tiles: .05, shingles: .04, thatch: .26 }[L], step = { tiles: 1.6 / 8, shingles: 1.5 / 6, thatch: 3 / 5 }[L];
    const nv = V(0, d / S, sg * h / S), dn = V(0, -h / S, sg * d / S), rows = Math.max(2, Math.round(len / step)), k = len / rows, seg = Math.max(2, Math.round((x1 - x0) / (L === 'thatch' ? .7 : 1.4))), r = this.r, T = t, s = SIZE[LAYER[L]], cols = [];
    const sag = i => { const q = i / seg; return -Math.sin(q * Math.PI) * .045 * (L === 'thatch' ? 1.6 : 1); }; const jit = Array.from({ length: seg + 1 }, () => r.range(-1, 1) * (L === 'thatch' ? .035 : .012)), P = (i, a, e) => V(lerp(x0, x1, i / seg), h + sag(i) + jit[i], 0).addScaledVector(dn, a).addScaledVector(nv, e), ou = r.int(0, 7) * s;
    for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) {
      const e0 = base, e1 = base + th, a = j * k, b = (j + 1) * k + (L === 'thatch' ? .05 : .015), xa = lerp(x0, x1, i / seg), xb = lerp(x0, x1, (i + 1) / seg), v0 = j * step, v1 = (j + 1) * step - .002; let q = [P(i, b, e1), P(i + 1, b, e1), P(i + 1, a, e0), P(i, a, e0)], uv = [[xa + ou, v1], [xb + ou, v1], [xb + ou, v0], [xa + ou, v0]];
      if (sg < 0) { q = [q[1], q[0], q[3], q[2]]; uv = [uv[1], uv[0], uv[3], uv[2]]; } this.quad(...q, L, T, { uv });
      const z = j === rows - 1 ? 0 : base * .6; let f = [P(i, b, z), P(i + 1, b, z), P(i + 1, b, e1), P(i, b, e1)]; if (sg < 0) f = [f[1], f[0], f[3], f[2]]; this.quad(...f, L, L === 'thatch' ? .62 : .55);
    }
    const A = V(x0, h, 0), B = V(x1, h, 0), C = B.clone().addScaledVector(dn, len), D = A.clone().addScaledVector(dn, len); sg > 0 ? this.quad(A, B, C, D, 'planks', .62, { swap: true }) : this.quad(B, A, D, C, 'planks', .62, { swap: true });
    for (const [x, m] of [[x0, -1], [x1, 1]]) { const lo = 0, hi = base + th * .8, p = [V(x, h, 0).addScaledVector(dn, len).addScaledVector(nv, lo), V(x, h, 0).addScaledVector(nv, lo), V(x, h, 0).addScaledVector(nv, hi), V(x, h, 0).addScaledVector(dn, len).addScaledVector(nv, hi)]; (sg * m > 0 ? this.quad(...p, L === 'thatch' ? 'straw' : L, .7) : this.quad(p[1], p[0], p[3], p[2], L === 'thatch' ? 'straw' : L, .7)); if (L !== 'thatch') { const u = V(x + m * .03, h - .08, 0), w2 = u.clone().addScaledVector(dn, len); this.beam([u.x, u.y, u.z], [w2.x, w2.y, w2.z], .06, .2, 'timber', .85); } }
  }
  /** sedlová střecha s hřebenem podél x, okapy v ±d/2 na výšce 0 */
  gable(w, d, h, L, o = {}) {
    const ox = o.ox ?? .35, oz = o.oz ?? .45, x0 = -w / 2 - ox, x1 = w / 2 + ox, t = o.t; this.slope(x0, x1, d / 2, h, oz, L, t, 1); this.slope(x0, x1, d / 2, h, oz, L, t, -1); const r = this.r;
    if (L === 'thatch') { const n = Math.round((x1 - x0) / .5); for (let i = 0; i < n; i++) this.at(lerp(x0, x1, i / n), h + .18 - Math.sin(i / n * Math.PI) * .07 + r.range(-.015, .015), 0, 0, () => this.cyl(.27, .27, (x1 - x0) / n + .03, 9, 'thatch', .92, { cap: 'straw', capT: .7 }), 0, -Math.PI / 2); for (const s of [-1, 1]) this.beam([x0 + .1, h + .02, s * .43], [x1 - .1, h + .02, s * .43], .045, .045, 'bark'); }
    else if (L === 'tiles') { const n = Math.round((x1 - x0) / .36); for (let i = 0; i < n; i++) this.at(lerp(x0, x1, i / n), h + .035 - Math.sin(i / n * Math.PI) * .045, 0, 0, () => this.lathe([[.115, 0], [.135, (x1 - x0) / n + .04]], 8, 'brick', [.98, .86, .8], { a0: Math.PI, a1: TAU }), 0, -Math.PI / 2, 1); }
    else { this.beam([x0, h + .1, .09], [x1, h + .1, .09], .24, .035, 'planks', .85); this.beam([x0, h + .12, -.08], [x1, h + .12, -.08], .24, .035, 'planks', .85); }
    if (o.gable !== null) for (const s of [-1, 1]) { const g = o.gable || 'plaster', x = s * (w / 2 - .02), a = V(x, 0, s * d / 2), b = V(x, 0, -s * d / 2), c = V(x, h, 0); this.poly([a, b, c], g, o.gt); const i = V(-s * .12, 0, 0); this.poly([b.clone().add(i), a.clone().add(i), c.clone().add(i)], g === 'planks' ? 'planks' : 'plaster', .9);
      if (g !== 'planks' && o.bt !== null) { const X = x + s * .02, B = (z0, y0, z1, y1, k = .16) => this.beam([X, y0, z0], [X, y1, z1], .09, k, 'timber', o.bt); B(-d / 2, .08, d / 2, .08, .18); B(0, .1, 0, h - .1); B(-d / 2 + .1, .05, 0, h - .08); B(d / 2 - .1, .05, 0, h - .08); const m = h * .46, q = d / 2 * (1 - .46); B(-q, m, q, m); B(-q * .62, .1, -q * .62, m); B(q * .62, .1, q * .62, m); }
      if (o.hatch) { this.box(x + s * .04, h * .2, 0, .06, h * .22 + .2, .6, 'planks', .7, { grain: 'y', skip: '-' }); } }
    return this;
  }
  cone(r, h, L, o = {}) { // kuželová střecha po řadách
    const S = Math.hypot(r, h), step = L === 'tiles' ? .2 : .25, rows = Math.round(S / step), seg = o.seg || 24, s = SIZE[LAYER[L]], T = tintOf(o.t), fl = o.flare || 0;
    const prof = q => { const a = q / rows; return [r * a + fl * Math.pow(a, 5), h * (1 - a) - fl * .35 * Math.pow(a, 5)]; };
    for (let j = 0; j < rows; j++) { const [ra, ya] = prof(j), [rb, yb] = prof(j + 1), c = Math.max(1, Math.round(rb * TAU / s)); for (let i = 0; i < seg; i++) { const a = i / seg * TAU, b = (i + 1) / seg * TAU, p = (R, y, q, e) => V(Math.sin(q) * (R + e), y + e * .4, Math.cos(q) * (R + e)), k = V(Math.sin((a + b) / 2) * h, r, Math.cos((a + b) / 2) * h).normalize(), nn = q => V(Math.sin(q) * h, r, Math.cos(q) * h).normalize(); this.quad(p(rb, yb, a, .05), p(rb, yb, b, .05), p(ra, ya, b, 0), p(ra, ya, a, 0), L, T, { n: k, ns: o.flat ? null : [nn(a), nn(b), nn(b), nn(a)], uv: [[i / seg * c * s, (j + 1) * step], [(i + 1) / seg * c * s, (j + 1) * step], [(i + 1) / seg * c * s, j * step], [i / seg * c * s, j * step]] }); this.quad(p(rb, yb - .03, a, 0), p(rb, yb - .03, b, 0), p(rb, yb, b, .05), p(rb, yb, a, .05), L, .5); } }
    this.lathe([[r + fl, -fl * .35 - .02], [r * .3, h * .55]].reverse().map(q => q), seg, 'planks', .55); this.at(0, h - .1, 0, 0, () => this.lathe([[.12, 0], [.05, .35], [.09, .45], [.02, .9], [0, .95]], 8, 'iron', 1.1), 0, 0, Math.min(1, .1 + r * .6)); return this;
  }
  /** síť z bodů a trojúhelníků; hrany ostřejší než o.crease (kosinus) zůstanou ostré. uv = pole [u,v] na roh trojúhelníku, t odstín nebo pole odstínů bodů */
  mesh(P, F, L, t, o = {}) {
    const s = SIZE[LAYER[L]], per = Array.isArray(t) && Array.isArray(t[0]), T0 = per ? null : tintOf(t), cr = o.crease ?? .5, N = [], W = P.map(() => []), a = V(), b = V(), v = P.map(p => p.isVector3 ? p : V(...p));
    F.forEach((f, i) => { a.subVectors(v[f[1]], v[f[0]]); b.subVectors(v[f[2]], v[f[0]]); const n = a.clone().cross(b), l = n.length(); N.push(l > 1e-12 ? n.divideScalar(l) : null); if (l > 1e-12) for (const q of f) W[q].push([i, l]); });
    const seen = new Map(); F.forEach((f, i) => { if (!N[i]) return; const id = f.map((q, c) => { const n = V(); for (const [j, l] of W[q]) if (N[j].dot(N[i]) > cr) n.addScaledVector(N[j], l); n.normalize(); const uv = o.uv ? o.uv[i * 3 + c] : [v[q].x + v[q].z * .5, v[q].y + v[q].z * .5]; const key = q + '|' + n.x.toFixed(2) + n.y.toFixed(2) + n.z.toFixed(2) + '|' + uv[0].toFixed(4) + ',' + uv[1].toFixed(4); let r = seen.get(key); if (r == null) seen.set(key, r = this.vert(v[q], n, uv[0] / s, uv[1] / s, L, per ? t[q] : T0, o.glow || 0, o.flag || 0)); return r; }); this.i.push(...id); }); return this;
  }
  /** plášť přes průřezy: S = pole smyček se stejným počtem bodů [x,y,z]; t odstín, nebo pole odstínů průřezů */
  loft(S, L, t, o = {}) {
    const m = S[0].length, P = [], F = [], uv = [], C = [], per = Array.isArray(t) && t.length === S.length && (typeof t[0] !== 'number' || t.length > 3), T = per ? t.map(tintOf) : tintOf(t), D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); let len = 0;
    const cen = S.map(q => q.reduce((a, p) => [a[0] + p[0] / m, a[1] + p[1] / m, a[2] + p[2] / m], [0, 0, 0])), mid = S.reduce((a, q) => { const l = q.reduce((s, p, i) => s + D(p, q[(i + 1) % m]), 0); return l > a[0] ? [l, q] : a; }, [0, S[0]])[1], U = [0]; for (let i = 0; i < m; i++) U.push(U[i] + D(mid[i], mid[(i + 1) % m]));
    S.forEach((q, j) => { q.forEach(p => { P.push(p); C.push(per ? T[j] : T); }); if (!j) return; const l0 = len; len += Math.max(D(cen[j], cen[j - 1]), D(q[0], S[j - 1][0])); for (let i = 0; i < m; i++) { const k = (i + 1) % m, A = (j - 1) * m + i, B = (j - 1) * m + k, c = j * m + k, d = j * m + i; F.push([A, B, c], [A, c, d]); uv.push([U[i], l0], [U[i + 1], l0], [U[i + 1], len], [U[i], l0], [U[i + 1], len], [U[i], len]); } });
    const cap = (j, r) => { const c = P.length; P.push(cen[j]); C.push(per ? T[j] : T); for (let i = 0; i < m; i++) { const a = j * m + i, b = j * m + (i + 1) % m; F.push(r ? [c, b, a] : [c, a, b]); const q = i => [S[j][i % m][0] + S[j][i % m][1], S[j][i % m][2]]; uv.push([cen[j][0] + cen[j][1], cen[j][2]], ...(r ? [q(i + 1), q(i)] : [q(i), q(i + 1)])); } }; if (o.caps !== false) { cap(0, 1); cap(S.length - 1, 0); }
    let vol = 0; if (o.flip == null) { const c = cen.reduce((a, p) => [a[0] + p[0] / cen.length, a[1] + p[1] / cen.length, a[2] + p[2] / cen.length], [0, 0, 0]); for (const [i, j, k] of F) { const [a, b, d] = [P[i], P[j], P[k]].map(p => [p[0] - c[0], p[1] - c[1], p[2] - c[2]]); vol += a[0] * (b[1] * d[2] - b[2] * d[1]) + a[1] * (b[2] * d[0] - b[0] * d[2]) + a[2] * (b[0] * d[1] - b[1] * d[0]); } } // obejde se bez hlídání směru bodů
    if (o.flip ?? vol < 0) { F.forEach((f, i) => { [f[1], f[2]] = [f[2], f[1]]; [uv[i * 3 + 1], uv[i * 3 + 2]] = [uv[i * 3 + 2], uv[i * 3 + 1]]; }); } return this.mesh(P, F, L, C, { ...o, uv });
  }
  /** oblý prut po křivce: path body, R = poloměr, [a,b] nebo pole pro každý bod; o.n dělení křivky, o.up směr „nahoru“ průřezu, o.sq 1 kulatý … 0 hranatý */
  tube(path, R, seg, L, t, o = {}) {
    const n = o.n || 0, C = new THREE.CatmullRomCurve3(path.map(p => V(...p)), false, 'centripetal'), N = n || path.length - 1, up = V(...(o.up || [0, 1, 0])), S = [], tt = [], per = Array.isArray(R) && Array.isArray(R[0]) || Array.isArray(R) && R.length === path.length && R.length !== 2, r = q => { if (!per) return Array.isArray(R) ? R : [R, R]; const x = q * (R.length - 1), i = Math.min(R.length - 2, Math.floor(x)), f = x - i, A = R[i], B = R[i + 1], g = (v, k) => Array.isArray(v) ? v[k] : v; return [lerp(g(A, 0), g(B, 0), f), lerp(g(A, 1), g(B, 1), f)]; };
    for (let j = 0; j <= N; j++) { const q = j / N, c = n ? C.getPoint(q) : V(...path[j]), d = n ? C.getTangent(q) : V(...path[Math.min(j + 1, N)]).sub(V(...path[Math.max(0, j - 1)])).normalize(), x = V().crossVectors(up, d); if (x.lengthSq() < 1e-6) x.crossVectors(V(1, 0, .01), d); x.normalize(); const y = V().crossVectors(d, x), [a, b] = r(q), e = o.sq ?? 1, ring = [];
      for (let i = 0; i < seg; i++) { const w = (i + .5) / seg * TAU, cx = Math.cos(w), sy = Math.sin(w), p = s => Math.sign(s) * Math.pow(Math.abs(s), e); const k = c.clone().addScaledVector(x, p(cx) * a).addScaledVector(y, p(sy) * b); ring.push([k.x, k.y, k.z]); } S.push(ring); if (o.ts) tt.push(o.ts(q)); }
    return this.loft(S, L, o.ts ? tt : t, { crease: seg < 6 || o.sq < .6 ? .75 : .3, ...o });
  }
  empty() { return !this.p.length; }
  build() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('tuv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('tint', new THREE.BufferAttribute(new Uint16Array(this.t.map(v => v * 65535)), 3, true)); g.setAttribute('mat', new THREE.BufferAttribute(new Uint8Array(this.m), 4)); g.setIndex(this.i); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}
export { V };
