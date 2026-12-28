// Krajina: výškové pole, řeka, hory, cesty (splat mapa) a voda.
import * as THREE from 'three';
import { G, patch, LAYER, NOISE } from './mats.js';
import { carve } from './most.js';
import { HALF, PUV, TYPY, kraj } from './kraje.js';
import { ridged2, noise2, sstep, clamp, lerp } from './util.js';

export { HALF };
export const CELL = 2, NI = HALF * 2 / CELL, OUT = 80, N = NI + 1 + OUT * 2, SPL = 1536;
const ax = new Float32Array(N);
for (let i = 0; i < N; i++) { const k = i - OUT; if (k >= 0 && k <= NI) ax[i] = -HALF + k * CELL; else { const q = k < 0 ? -k : k - NI, d = 2 * q + .385 * q * q; ax[i] = k < 0 ? -HALF - d : HALF + d; } }
export const EDGE = ax[N - 1];
/** tempo chůze: tráva, polní cesta, dlažba */
export const PACE = [.85, 1.275, 1.7];

const cell = v => clamp(Math.round((v + HALF) / CELL), 0, NI) + OUT;
/** krajina rozehrané hry */
let KR = kraj('udoli', 0);
export const nyni = () => KR, nastav = k => { KR = k; G.uTon.value.set(...TYPY[k.typ].ton); G.uTok.value.set(...k.tok); };
export const baseHeight = (x, z) => KR.vyska(x, z), fertility = (x, z) => KR.puda(x, z);
const FN = 192;
/** dál než tohle už stavba s terénem nic nedělá */
const SKIRT = 13, padR = p => p.r.reduce((m, [x, z, w, d]) => Math.max(m, Math.hypot(Math.abs(x) + w / 2, Math.abs(z) + d / 2)), 0) + SKIRT;
export class World {
  constructor(scene) {
    this.raw = new Float32Array(N * N); this.base = new Float32Array(N * N); this.h = new Float32Array(N * N); this.pads = new Map();
    const pos = new Float32Array(N * N * 3), nor = new Float32Array(N * N * 3), idx = new Uint32Array((N - 1) * (N - 1) * 6);
    for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k += 3) { pos[k] = ax[i]; pos[k + 2] = ax[j]; }
    for (let j = 0, k = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const a = j * N + i, b = a + 1, c = a + N, d = c + 1; if ((i + j) & 1) idx.set([a, c, b, b, c, d], k); else idx.set([a, c, d, a, d, b], k); k += 6; }
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    // splat: R hlína, G dlažba, B udusaná zem / půda, A lesní hrabanka
    this.splat = new Uint8Array(SPL * SPL * 4); const t = this.splatTex = new THREE.DataTexture(this.splat, SPL, SPL); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; G.tSplat.value = t;
    this.hTex = new THREE.DataTexture(new Uint16Array((NI + 1) * (NI + 1)), NI + 1, NI + 1, THREE.RedFormat, THREE.HalfFloatType); this.hTex.minFilter = this.hTex.magFilter = THREE.LinearFilter; G.tHeight.value = this.hTex;
    this.mesh = new THREE.Mesh(g, terrainMaterial()); this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; scene.add(this.mesh);
    { const n = FN, t = this.fTex = new THREE.DataTexture(new Uint8Array(n * n), n, n, THREE.RedFormat); t.magFilter = t.minFilter = THREE.LinearFilter; G.tFert.value = t; } this.bridges = [];
    const wg = new THREE.PlaneGeometry(EDGE * 2, EDGE * 2, 1, 1).rotateX(-Math.PI / 2); this.water = new THREE.Mesh(wg, waterMaterial()); this.water.receiveShadow = true; this.water.renderOrder = 2; scene.add(this.water); this.vytvor(KR);
  }
  /** postaví krajinu od základu: výšky, normály, úrodnost */
  vytvor(k) {
    nastav(k); this.pads.clear(); this.bridges = []; const R = this.raw, P = this.geo.attributes.position.array; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = j * N + i; P[q * 3 + 1] = R[q] = k.vyska(ax[i], ax[j]); } this.base.set(R); this.h.set(R); this.editS = ''; this.normals(0, 0, N - 1, N - 1);
    for (const a of ['position', 'normal']) { this.geo.attributes[a].clearUpdateRanges(); this.geo.attributes[a].addUpdateRange(0, N * N * 3); this.geo.attributes[a].needsUpdate = true; } this.syncHeight();
    const d = this.fTex.image.data; for (let j = 0; j < FN; j++) for (let i = 0; i < FN; i++) d[j * FN + i] = 255 * k.puda((i + .5) / FN * HALF * 2 - HALF, (j + .5) / FN * HALF * 2 - HALF); this.fTex.needsUpdate = true;
  }
  syncHeight() { const d = this.hTex.image.data, f = THREE.DataUtils.toHalfFloat; for (let j = 0; j <= NI; j++) for (let i = 0; i <= NI; i++) d[j * (NI + 1) + i] = f(this.h[(j + OUT) * N + i + OUT]); this.hTex.needsUpdate = true; }
  normals(i0, j0, i1, j1) {
    const n = this.geo.attributes.normal.array, h = this.h;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1), c = Math.max(0, j - 1), d = Math.min(N - 1, j + 1);
      const dx = (h[j * N + b] - h[j * N + a]) / (ax[b] - ax[a]), dz = (h[d * N + i] - h[c * N + i]) / (ax[d] - ax[c]), l = 1 / Math.hypot(dx, 1, dz), k = (j * N + i) * 3; n[k] = -dx * l; n[k + 1] = l; n[k + 2] = -dz * l;
    }
  }
  /** výška terénu ve vnitřní (stavební) oblasti */
  H(x, z) {
    if (Math.abs(x) >= HALF - .01 || Math.abs(z) >= HALF - .01) return baseHeight(x, z);
    const u = (x + HALF) / CELL, v = (z + HALF) / CELL, i = Math.floor(u), j = Math.floor(v), fx = u - i, fz = v - j, k = (j + OUT) * N + i + OUT, h = this.h;
    return lerp(lerp(h[k], h[k + 1], fx), lerp(h[k + N], h[k + N + 1], fx), fz);
  }
  /** most pod bodem, nebo null */
  bridge(x, z, m = 0) { for (const b of this.bridges) { const dx = x - b.x, dz = z - b.z; if (Math.abs(dx * b.c - dz * b.s) <= b.L / 2 + m && Math.abs(dx * b.s + dz * b.c) <= b.hw + .45 + m) return b; } return null; }
  /** výška, po které se chodí: terén, nebo mostovka */
  W(x, z) { const h = this.H(x, z), b = this.bridges.length && this.bridge(x, z); if (!b) return h; const l = (x - b.x) * b.c - (z - b.z) * b.s; return Math.max(h, b.y + b.dy * l + b.a * (1 - (2 * l / b.L) ** 2) + b.t); }
  /** jak rychle se tudy jde po rovině: tráva .85, les míň, polní cesta 1.5× a dlažba 2× tolik co tráva */
  pace(x, z) { const b = this.bridges.length && this.bridge(x, z); if (b) return b.k; const q = this.px(x, z); if (q < 0) return PACE[0]; const S = this.splat; return Math.max(PACE[0] * (1 - .22 * S[q + 3] / 255), lerp(PACE[0], PACE[1], S[q] / 255), lerp(PACE[0], PACE[2], S[q + 1] / 255)); }
  /** výška krajiny bez zarovnání pod stavbami */
  B(x, z) { const h = this.h; this.h = this.base; const y = this.H(x, z); this.h = h; return y; }
  slope(x, z, r = 3) { const a = this.H(x - r, z), b = this.H(x + r, z), c = this.H(x, z - r), d = this.H(x, z + r); return Math.max(Math.abs(a - b), Math.abs(c - d)) / (2 * r); }
  /**
   * Srovná terén pod stavbou. pad = {x, z, ry, y, r: [[x, z, w, d], …]}, obdélníky v souřadnicích stavby.
   * Rovné je jen místo přímo pod ní. Kousek od zdi už krajina zůstává, jaká je, jen svah směrem ke zdi nesmí být moc prudký.
   */
  setPad(id, pad) { const old = this.pads.get(id); if (pad) this.pads.set(id, pad); else this.pads.delete(id); for (const p of [old, pad]) if (p) this.rebuild(p); this.dirtyH = true; }
  rebuild(p) { const R = padR(p) + 4; this.region(p.x - R, p.z - R, p.x + R, p.z + R); }
  /** přepočítá výsledný terén v obdélníku: krajina + zarovnané plochy pod stavbami */
  region(x0, z0, x1, z1) {
    const i0 = cell(x0), i1 = cell(x1), j0 = cell(z0), j1 = cell(z1), near = []; for (const q of this.pads.values()) { const r = padR(q); if (q.x + r > x0 && q.x - r < x1 && q.z + r > z0 && q.z - r < z1) near.push({ x: q.x, z: q.z, y: q.y, m: q.m, r2: r * r, q: q.r, co: Math.cos(q.ry), si: Math.sin(q.ry) }); }
    const pos = this.geo.attributes.position.array;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = ax[i], z = ax[j], b = this.base[j * N + i]; let sw = 0, sh = 0;
      for (const q of near) {
        const dx = x - q.x, dz = z - q.z; if (dx * dx + dz * dz > q.r2) continue; const lx = dx * q.co - dz * q.si, lz = dx * q.si + dz * q.co; let d = 1e9;
        for (const [px, pz, w, l] of q.q) d = Math.min(d, Math.hypot(Math.max(0, Math.abs(lx - px) - w / 2), Math.max(0, Math.abs(lz - pz) - l / 2))); if (d >= SKIRT) continue;
        const e = Math.max(0, d - 1.1), k = e / (1 - (e / (SKIRT - 1.1)) ** 2), f = b - q.y, t = clamp(f, -.75 * k, .62 * k), w = 1 / (d + .12) ** 4; sw += w; sh += w * (q.y + t);
      }
      let h = sw > 0 ? sh / sw : b; for (const q of near) if (q.m) { const dx = x - q.x, dz = z - q.z, k = carve(dx * q.co - dz * q.si, dx * q.si + dz * q.co); if (k > 0) h = Math.min(h, lerp(h, q.y - 2.1, k)); } this.h[j * N + i] = h; pos[(j * N + i) * 3 + 1] = h;
    }
    const a = Math.max(0, j0 - 1), b = Math.min(N - 1, j1 + 1); this.normals(Math.max(0, i0 - 1), a, Math.min(N - 1, i1 + 1), b);
    for (const k of ['position', 'normal']) this.geo.attributes[k].addUpdateRange(a * N * 3, (b - a + 1) * N * 3); this.dirtyR = true;
  }
  /** celý terén znovu, po načtení města nebo kroku zpět */
  rebuildAll() { this.region(-HALF, -HALF, HALF, HALF); }
  /** Jeden tah štětcem. k = nástroj, dt = doba držení, lv = výška pro zarovnání. keep = stavby, pod kterými se zem nemění. Vrací dotčený obdélník. */
  sculpt(k, x, z, r, dt, lv, keep = []) {
    const old = keep.length && this.base.slice(), B = this.base, water = k === 'water', R = water ? r * .72 + 13 : r, i0 = cell(x - R - 4), i1 = cell(x + R + 4), j0 = cell(z - R - 4), j1 = cell(z + R + 4), v = 3 + r * .26, e = 1 - Math.exp(-dt * 5);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const q = j * N + i; let d = Math.hypot(ax[i] - x, ax[j] - z); if (d >= R) continue; const t = 1 - d * d / (r * r), w = Math.max(0, t) ** 2;
      if (k === 'up') B[q] += v * w * dt; else if (k === 'down') B[q] -= v * w * dt;
      else if (k === 'mount') B[q] += v * Math.max(0, t) ** 1.6 * (.1 + 2.2 * ridged2(ax[i] / 70 + 11.3, ax[j] / 70 + 2.9, 5) + .9 * ridged2(ax[i] / 23 + 3.1, ax[j] / 23 + 8.7, 3)) * dt;
      else if (k === 'flat') B[q] += (lv - B[q]) * e * (1 - sstep(.7, 1, d / r));
      else if (k === 'smooth') { const m = (B[q - 1] + B[q + 1] + B[q - N] + B[q + N]) / 4; B[q] += (m - B[q]) * Math.min(1, dt * 14) * (1 - sstep(.7, 1, d / r)); }
      else if (k === 'reset') B[q] += (this.raw[q] - B[q]) * e * (1 - sstep(.75, 1, d / r));
      else if (water) { if (r > 7) d += noise2(ax[i] / 7, ax[j] / 7) * r * .09; const T = -2.1 + Math.max(0, d - r * .72) * .85; if (B[q] > T) B[q] += (T - B[q]) * e; }
    }
    // příliš strmé svahy se sesypou, aby nevznikaly jehly a svislé stěny
    if (k !== 'smooth' && k !== 'reset') { const rocky = k === 'mount', ed = R + 3; for (let n = 0; n < 2; n++) for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) { if (Math.hypot(ax[i] - x, ax[j] - z) > ed) continue; const q = j * N + i, mx = CELL * (rocky ? .55 + 3.3 * ridged2(ax[i] / 30 + 6.1, ax[j] / 30 + 1.3, 3) : 1.35); for (const p of [q + 1, q + N]) { const f = B[q] - B[p], o = Math.abs(f) - mx; if (o > 0) { const m = Math.sign(f) * o * .5; B[q] -= m; B[p] += m; } } } }
    // na kraji mapy musí krajina navázat na okolí
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = j * N + i, m = Math.max(0, HALF - 4 - Math.max(Math.abs(ax[i]), Math.abs(ax[j]))) * 1.1; B[q] = clamp(clamp(B[q], this.raw[q] - m, this.raw[q] + m), Math.min(-7, this.raw[q]), Math.max(150, this.raw[q])); }
    // pod stavbami, vedle kterých se pracuje, zůstane zem, jak byla: dům se nehne, ať se vedle něj kope sebevíc
    for (const q of keep) { const c = Math.cos(q.ry), s = Math.sin(q.ry), m = Math.hypot(q.w, q.d) / 2 + 2; for (let j = cell(q.z - m); j <= cell(q.z + m); j++) for (let i = cell(q.x - m); i <= cell(q.x + m); i++) { const dx = ax[i] - q.x, dz = ax[j] - q.z; if (Math.abs(dx * c - dz * s) <= q.w / 2 + .5 && Math.abs(dx * s + dz * c) <= q.d / 2 + .5) B[j * N + i] = old[j * N + i]; } }
    this.editS = null; return [x - R - 4, z - R - 4, x + R + 4, z + R + 4];
  }
  /** Úpravy terénu jako krátký text: rozdíly proti původní krajině po 5 cm, nuly sbalené. */
  code() {
    if (this.editS != null) return this.editS; const o = [], put = v => { while (v > 127) { o.push(v & 127 | 128); v >>>= 7; } o.push(v); }; let run = 0, any = 0, last = 0;
    for (let j = 0; j <= NI; j++) { last = 0; for (let i = 0; i <= NI; i++) { const q = (j + OUT) * N + i + OUT, v = Math.round((this.base[q] - this.raw[q]) * 20), d = v - last; last = v; if (v) any = 1; if (!d) run++; else { if (run) { o.push(0); put(run); run = 0; } put(d > 0 ? d * 2 : -d * 2 - 1); } } }
    if (!any) return this.editS = ''; let s = ''; for (let i = 0; i < o.length; i += 8192) s += String.fromCharCode(...o.slice(i, i + 8192)); return this.editS = '~' + btoa(s); // ~ = nová velikost mapy; starší uložení ji nemá
  }
  setCode(t) {
    t = typeof t === 'string' ? t : ''; if (t === this.editS && t) return; this.base.set(this.raw); this.editS = ''; if (!t) return; const old = t[0] !== '~', W = old ? PUV * 2 / CELL + 1 : NI + 1, O = OUT + (NI + 1 - W) / 2; let s; try { s = atob(old ? t : t.slice(1)); } catch { return; }
    let k = 0, c = 0, last = 0; const get = () => { let v = 0, sh = 0, b; do { b = s.charCodeAt(k++) || 0; v |= (b & 127) << sh; sh += 7; } while (b & 128 && sh < 28); return v; };
    const lim = q => clamp(this.raw[q] + last / 20, -10, 160);
    while (k < s.length && c < W * W) { let n = get(), rep = 1; if (n === 0) rep = Math.min(get(), W * W - c); else { if (c % W === 0) last = 0; last += n & 1 ? -(n + 1) / 2 : n / 2; } for (; rep > 0; rep--, c++) { if (n === 0 && c % W === 0) last = 0; if (last) { const q = (((c / W) | 0) + O) * N + c % W + O; this.base[q] = lim(q); } } }
    this.editS = old ? null : t; // starší zápis se při dalším uložení převede
  }
  flush() {
    if (this.dirtyR || this.dirtyH) { this.dirtyR = this.dirtyH = false; this.syncHeight(); this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true; }
    if (this.dirtyS) { this.dirtyS = false; this.splatTex.needsUpdate = true; }
  }
  /** Hrabanka pod stromy. Má vlastní vrstvu, do které se malují jen stromy, co přibyly nebo zmizely; malovat pokaždé celý les hru znatelně brzdilo. */
  lesniPuda(trees) {
    const L = this.lesV ||= new Uint8Array(SPL * SPL), k = SPL / (HALF * 2), P = v => (v + HALF) * k, T = trees.filter(t => t.sp !== 3 || t.s > .9), old = this.lesT || new Set(), now = new Set(T);
    const dot = t => { const R = 6.4 * t.s * k, cx = P(t.x), cz = P(t.z), a = Math.ceil(R), i0 = Math.max(0, Math.floor(cx - a)), i1 = Math.min(SPL - 1, cx + a); for (let j = Math.max(0, Math.floor(cz - a)); j <= Math.min(SPL - 1, cz + a); j++) for (let i = i0; i <= i1; i++) { const u = i - cx, w = j - cz, e = u * u + w * w; if (e >= R * R) continue; const v = 1 - Math.sqrt(e) / R, c = 225 * v * v * (3 - 2 * v), q = j * SPL + i; if (L[q] < c) L[q] = c; } };
    const pryc = [...old].filter(t => !now.has(t)), nove = T.filter(t => !old.has(t)); if (pryc.length + nove.length > 400) { L.fill(0); T.forEach(dot); }
    else {
      for (const t of pryc) { const a = 6.4 * t.s * k + 1, i0 = Math.max(0, Math.floor(P(t.x) - a)), i1 = Math.min(SPL, Math.ceil(P(t.x) + a) + 1); for (let j = Math.max(0, Math.floor(P(t.z) - a)); j <= Math.min(SPL - 1, P(t.z) + a); j++) L.fill(0, j * SPL + i0, j * SPL + i1); }
      if (pryc.length) for (const t of T) for (const q of pryc) { const m = 6.4 * (t.s + q.s) + 3; if (Math.abs(t.x - q.x) < m && Math.abs(t.z - q.z) < m) { dot(t); break; } } nove.forEach(dot);
    }
    this.lesT = now; const S = this.splat32 ||= new Uint32Array(this.splat.buffer); for (let i = 0; i < S.length; i++) S[i] = L[i] << 24; // čtvrtý kanál, ostatní se vynulují
  }
  /** Překreslí celou splat mapu ze seznamu cest, dvorků a lesa. */
  paintAll(roads, yards, trees) {
    const S = this.splat, k = SPL / (HALF * 2), P = v => (v + HALF) * k;
    const dot = (x, z, r, ch, val, soft = .5) => { const R = r * k, cx = P(x), cz = P(z), a = Math.ceil(R); for (let j = Math.max(0, Math.floor(cz - a)); j <= Math.min(SPL - 1, cz + a); j++) for (let i = Math.max(0, Math.floor(cx - a)); i <= Math.min(SPL - 1, cx + a); i++) { const d = Math.hypot(i - cx, j - cz) / R; if (d >= 1) continue; const v = val * sstep(1, soft, d), q = (j * SPL + i) * 4 + ch; if (S[q] < v) S[q] = v; } };
    this.lesniPuda(trees);
    for (const y of yards) {
      const co = Math.cos(y.ry), si = Math.sin(y.ry), R = Math.hypot(y.w, y.d) / 2 + 1.6;
      for (let j = Math.max(0, Math.floor(P(y.z - R))); j <= Math.min(SPL - 1, P(y.z + R)); j++) for (let i = Math.max(0, Math.floor(P(y.x - R))); i <= Math.min(SPL - 1, P(y.x + R)); i++) {
        const dx = i / k - HALF - y.x, dz = j / k - HALF - y.z, lx = Math.abs(dx * co - dz * si) - y.w / 2, lz = Math.abs(dx * si + dz * co) - y.d / 2;
        let e = Math.max(lx, lz), a = 1.3, c = -.6; if (y.ch == null && (y.v ?? 200) < 240) { const X = i / k - HALF, Z = j / k - HALF, r = Math.min(y.w, y.d) * .26; e = Math.hypot(Math.max(lx + r, 0), Math.max(lz + r, 0)) - r + Math.min(0, Math.max(lx, lz) + r) + .55 * Math.sin(X * 1.1 + 1.7 * Math.sin(Z * .7)) + .45 * Math.sin(Z * 1.35 + 1.3 * Math.sin(X * 1.9)); a = 1.5; c = -1.3; } /* zaoblený a nerovný okraj vyšlapané hlíny */
        const v = (y.v ?? 200) * sstep(a, c, e), q = (j * SPL + i) * 4 + (y.ch ?? 0); if (S[q] < v) S[q] = v;
      }
    }
    for (const r of roads) {
      const ch = r.t === 'cobble' ? 1 : 0;
      for (let q = 0; q < r.p.length - 1; q++) { const [ax_, az] = r.p[q], [bx, bz] = r.p[q + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax_, bz - az) / .8)); for (let s = 0; s <= n; s++) dot(lerp(ax_, bx, s / n), lerp(az, bz, s / n), r.w * .62, ch, 255, .62); }
    }
    this.dirtyS = true;
  }
  px(x, z) { const i = Math.floor((x + HALF) / (HALF * 2) * SPL), j = Math.floor((z + HALF) / (HALF * 2) * SPL); return i < 0 || j < 0 || i >= SPL || j >= SPL ? -1 : (j * SPL + i) * 4; }
  roadAt(x, z) { const q = this.px(x, z); return q < 0 ? 0 : Math.max(this.splat[q], this.splat[q + 1]) / 255; }
  pick(ray, out) {
    const o = ray.origin, d = ray.direction; let t = 0, pt = 0; if (d.y > .2) return null;
    for (let i = 0; i < 400; i++) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t, h = Math.max(this.H(x, z), 0); if (y < h) { let a = pt, b = t; for (let k = 0; k < 18; k++) { const m = (a + b) / 2; if (o.y + d.y * m < this.H(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; } return out.set(o.x + d.x * b, o.y + d.y * b, o.z + d.z * b); } pt = t; t += Math.max(.4, (y - h) * .4); if (t > 3000) break; } return null;
  }
}

function terrainMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }), A = LAYER;
  return patch(m, {
    key: 'terrain', vPars: 'varying vec3 vNW;', vBegin: 'vNW=normal;',
    fPars: `uniform highp sampler2DArray tCol,tNrm; uniform sampler2D tSplat,tFert; uniform float uFert; uniform vec3 uTon; varying vec3 vNW; vec2 gX,gY; vec3 tN; 
vec4 TC(float l,vec2 uv,float s){ return textureGrad(tCol,vec3(uv/s,l),gX/s,gY/s); }
vec3 TN(float l,vec2 uv,float s){ return textureGrad(tNrm,vec3(uv/s,l),gX/s,gY/s).rgb; }`,
    fMap: `vec2 P=vWPos.xz; gX=dFdx(P); gY=dFdy(P); vec3 nW=normalize(vNW); float slope=1.-nW.y; float dist=length(vWPos-cameraPosition);
 float n1=fbm(P/38.), n2=fbm(P/4.3+31.), n3=vn(P*1.7);
 vec2 su=(P+${HALF}.)/${HALF * 2}.; vec4 sp=(su.x>0.&&su.y>0.&&su.x<1.&&su.y<1.)?texture2D(tSplat,su):vec4(0.); float inn=smoothstep(0.,.03,min(min(su.x,su.y),min(1.-su.x,1.-su.y)));
 vec3 g1=TC(${A.grass}.,P,2.4).rgb, g2=TC(${A.grass}.,mat2(.8,.6,-.6,.8)*P,13.).rgb; vec3 col=mix(g1,g2,.38+.3*smoothstep(20.,120.,dist));
 col*=mix(vec3(.86,.82,.62),vec3(1.34,1.12,.84),smoothstep(.25,.72,n1)); col=mix(col,col*vec3(1.32,1.16,.72),smoothstep(.55,.8,n2)*.6);
 tN=TN(${A.grass}.,P,2.4); float str=.8;
 col=mix(vec3(dot(col,vec3(.3,.6,.1))),col,.88)*uTon;
 float wL=max(smoothstep(.3,.75,sp.a+(n2-.5)*.7), (1.-inn)*smoothstep(.27,.37,fbm(P/75.+4.)+(n2-.5)*.12+.10*smoothstep(400.,900.,dist))*(1.-smoothstep(150.,215.,vWPos.y+(n1-.5)*70.))*smoothstep(3.,8.,vWPos.y)*.95);
 if(wL>.01){ vec3 c=TC(${A.litter}.,P,2.2).rgb*.9; { float cn=mix(fbm(P/7.),fbm(P/24.),smoothstep(300.,700.,dist)); cn=smoothstep(.30,.62,cn); c=mix(c,mix(vec3(.020,.034,.014),vec3(.088,.112,.042),cn)*(.6+.9*fbm(P/60.+9.)),max(smoothstep(260.,520.,dist),1.-inn)); } col=mix(col,c,wL); tN=mix(tN,TN(${A.litter}.,P,2.2),wL); }
 float wS=1.-smoothstep(.15,1.25,vWPos.y+(n2-.5)*1.4); if(wS>.01){ vec3 c=TC(${A.gravel}.,P,2.).rgb; c=mix(c,TC(${A.dirt}.,P,3.).rgb,smoothstep(.4,1.1,vWPos.y)); c*=mix(.5,1.,smoothstep(-.1,.5,vWPos.y)); col=mix(col,c,wS); tN=mix(tN,TN(${A.gravel}.,P,2.),wS); }
 float wR=smoothstep(.20,.36,slope+(n2-.5)*.16+(n1-.5)*.05+(fbm(P/17.)-.5)*.28*(1.-inn))*smoothstep(1.5,5.,vWPos.y); if(wR>.01){ vec2 q=abs(nW.x)>abs(nW.z)?vWPos.zy:vWPos.xy; vec2 ox=gX,oy=gY; vec2 qq=mix(P,q,.0); gX=dFdx(q); gY=dFdy(q); vec3 c=TC(${A.rock}.,q,6.).rgb; vec3 c2=TC(${A.rock}.,q,41.).rgb; c=mix(c,c2,.55)*1.1; vec3 rn=mix(TN(${A.rock}.,q,6.),TN(${A.rock}.,q,41.),smoothstep(60.,400.,dist)); str=mix(str,1.9,wR); gX=ox; gY=oy; col=mix(col,c,wR); tN=mix(tN,rn,wR); }
 float wD=smoothstep(.30,.62,sp.r+(n2-.5)*.42+(n3-.5)*.16); if(wD>.01){ vec3 c=TC(${A.dirt}.,P,3.).rgb*(.80+.45*n1); col=mix(col,c,wD); tN=mix(tN,TN(${A.dirt}.,P,3.),wD); }
 float wC=smoothstep(.34,.56,sp.g+(n3-.5)*.22+(n2-.5)*.2); if(wC>.01){ vec3 c=TC(${A.cobble}.,P,2.6).rgb*(.72+.5*n2); col=mix(col,c,wC); tN=mix(tN,TN(${A.cobble}.,P,2.6),wC); str=mix(str,1.2,wC); }
 float wB=smoothstep(.3,.6,sp.b+(n2-.5)*.3); if(wB>.01){ col=mix(col,TC(${A.soil}.,P,3.).rgb,wB*.9); }
 float wW=smoothstep(235.,262.,vWPos.y+(n1-.5)*90.+(n2-.5)*40.-(slope-.3)*160.); wW*=1.-smoothstep(.42,.55,slope+(n3-.5)*.1); col=mix(col,vec3(.80,.84,.90),wW); str*=1.-wW*.8;
 if(uSnow>.01){ float path=max(wD,wC); float sn=smoothstep(.45,.8,nW.y+(n2-.5)*.22)*smoothstep(.0,.8,uSnow*1.25+(n2-.5)*.5-path*.62)*smoothstep(.25,.75,vWPos.y); vec3 sc=mix(vec3(.47,.52,.62),vec3(.60,.64,.71),clamp(n1*.75+(n2-.5)*.7+.1,0.,1.)); col=mix(col,sc,sn*.95); str*=1.-sn*.75; wW=max(wW,sn); }
 if(uFert>.01){ float f=texture2D(tFert,su).r, lu=dot(col,vec3(.3,.6,.1)); vec3 oc=f<.42?mix(vec3(.50,.09,.05),vec3(.62,.40,.06),smoothstep(.12,.42,f)):mix(vec3(.62,.40,.06),vec3(.08,.42,.09),smoothstep(.42,.72,f)); col=mix(col,oc*(.55+lu*2.2),uFert*.8*inn*step(.35,vWPos.y)); }
 diffuseColor.rgb=col;`,
    fRough: 'roughnessFactor=mix(tN.b,.75,wW);',
    fLight: '{ float lk=max(max(wC,wW),max(wR,wS))*.75+.25; reflectedLight.directSpecular*=lk; reflectedLight.indirectSpecular*=lk; reflectedLight.indirectDiffuse*=1.55-.55*wW; }', // tráva a hlína se neleskne oblohou, jinak šedla vedle trsů
    fNormal: `{ vec2 k=(tN.xy*2.-1.)*str*mix(1.,mix(.35,1.,wR),smoothstep(40.,260.,dist)); vec3 w=normalize(nW+vec3(k.x,0.,-k.y)); normal=normalize((viewMatrix*vec4(w,0.)).xyz); }`,
  });
}

function waterMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: .07, metalness: 0, transparent: true, depthWrite: false, color: 0xffffff });
  return patch(m, {
    key: 'water', fPars: `uniform sampler2D tHeight; uniform vec2 uTok;
float wh(vec2 p){ float t=uTime; vec2 fl=uTok*t; return vn(p*.55-fl*.35)*.55+vn(p*1.5+vec2(t*.2,0.)-fl*.6)*.28+vn(p*3.9-vec2(t*.35,0.)-fl*.9)*.13; }`,
    fMap: `vec2 P=vWPos.xz; vec2 hu=((P+${HALF}.)/${CELL}.+.5)/${NI + 1}.; float bed=(hu.x>0.&&hu.y>0.&&hu.x<1.&&hu.y<1.)?texture2D(tHeight,hu).r:-2.2; float dep=clamp(-bed,0.,3.);
 float ds=length(vWPos-cameraPosition); diffuseColor.rgb=mix(vec3(.105,.125,.075),vec3(.018,.045,.040),smoothstep(.1,1.9,dep));
 float a_=mix(.35,.93,smoothstep(0.,1.5,dep)); float foam=smoothstep(.30,.02,dep)*smoothstep(.45,.7,vn(P*2.3+vec2(0.,uTime*.5))+.25*vn(P*7.-uTime*.4)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.66,.62),foam*.55);
 diffuseColor.a=max(a_,foam*.8)*smoothstep(0.,.10,dep);`,
    fNormal: `{ float e=.09; float h0=wh(P); vec2 g=vec2(wh(P+vec2(e,0.))-h0,wh(P+vec2(0.,e))-h0)/e*.16*smoothstep(500.,20.,ds); normal=normalize((viewMatrix*vec4(normalize(vec3(-g.x,1.,-g.y)),0.)).xyz); }`,
    fEnd: `gl_FragColor.a=max(gl_FragColor.a, min(1.,dot(gl_FragColor.rgb,vec3(.33))*.5)*step(.01,diffuseColor.a));`,
  });
}
