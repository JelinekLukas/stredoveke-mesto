// Jízda: koně pod jezdci, sedla, čabraky v barvách majitele, dřevce a prapory sousedních pánů.
import * as THREE from 'three';
import { Geo } from './kit.js';
import { herec, krok, postav, NB, TW } from './stado.js';
import { PANI } from './sousede.js';
import { nahledPole } from './erb.js';
import { clamp, lerp, TAU } from './util.js';

const hyp = Math.hypot, V3 = (x, y, z) => new THREE.Vector3(x, y, z), OSA = V3(1, 0, 0), NAHORU = V3(0, 1, 0);
const SRST = [['#4e3626', '#d8d0c2', '#15100d'], ['#64462f', '#d8d0c2', '#1c1410'], ['#33241b', '#d8d0c2', '#100c0a'], ['#8d857a', '#cfc8bc', '#3a3531'], ['#7a5a3e', '#dcd2be', '#b89a6c'], ['#1d1714', '#d8d0c2', '#0b0908'], ['#b9b2a6', '#d8d2c6', '#6a645c']];
/** výška, ve které jezdec sedí */
export const SEDLO = .64;

/** řez trupem koně v místě z: [výška hřbetu, šířka v 1,2, v 1,0 a v 0,8] podle modelu */
const REZ = [[-.92, 1.22, .16, .16, .16], [-.8, 1.36, .24, .23, .2], [-.65, 1.4, .30, .30, .26], [-.5, 1.43, .32, .33, .30], [-.3, 1.41, .28, .30, .27], [-.05, 1.40, .25, .26, .22], [.25, 1.45, .25, .27, .23], [.4, 1.48, .27, .30, .27], [.55, 1.5, .26, .30, .27]];
const rez = z => { z = clamp(z, -.92, .55); let i = 0; while (i < REZ.length - 2 && REZ[i + 1][0] < z) i++; const A = REZ[i], B = REZ[i + 1], t = (z - A[0]) / (B[0] - A[0]); return A.map((v, k) => lerp(v, B[k], t)); };
/** látka přes hřbet: řezy od z0 do z1, dolů do výšky y0, o kolik odstává */
function pres(g, z0, z1, n, y0, o, t, L = 'cloth') {
  const P = [], C = [], F = [], Y = [y0, lerp(y0, 1, .5), 1, 1.2, 1.33, 1.4], m = Y.length * 2 + 1; for (let i = 0; i <= n; i++) { const z = lerp(z0, z1, i / n), [, h, a, b, c] = rez(z), w = y => (y > 1.2 ? a * .8 : y > 1 ? lerp(b, a, (y - 1) / .2) : y > .8 ? lerp(c, b, (y - .8) / .2) : c + (.8 - y) * .12) + o + Math.max(0, 1 - y) * .05, R = Y.map(y => [w(y) * (y > 1.39 ? .78 : y > 1.3 ? 1.06 : 1), Math.min(y, h - (y > 1.39 ? .012 : .055)), z]); for (const q of R) { P.push(q); C.push(1); } P.push([0, h + o, z]); C.push(1); for (const q of [...R].reverse()) { P.push([-q[0], q[1], q[2]]); C.push(1); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + 1, c = a + m, d = c + 1; F.push([a, b, d], [a, d, c], [a, d, b], [a, c, d]); } const lem = P.map((p, i) => { const j = i % m, r = Math.min(j, m - 1 - j); return r === 0 || i < m || i >= n * m ? .52 : 1; }), c = typeof t === 'string' ? new THREE.Color(t) : { r: t, g: t, b: t }; g.mesh(P, F.filter((f, i) => i % 4 < 2), L, lem.map(v => [v * c.r, v * c.g, v * c.b]), { crease: .2 });
}
/** dlouhá čabraka kolem celého koně, dole s laloky */
function cabraka(g) {
  const O = [[0, -1.02], [.2, -.98], [.33, -.82], [.37, -.6], [.37, -.35], [.34, -.05], [.34, .22], [.36, .45], [.33, .64], [.22, .78], [0, .84]], S = [...O, ...O.slice(1, -1).reverse().map(([x, z]) => [-x, z])], N = S.length, Q = []; for (let i = 0; i < N; i++) { const a = S[i], b = S[(i + 1) % N]; Q.push(a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); }
  const M = Q.length, ROWS = [[.60, 1.08], [.67, 1.06], [.82, 1.02], [1.0, .98], [1.16, .93], [1.3, .80], [1.42, .52], [1.5, 0]], P = [], T = [], F = []; ROWS.forEach(([y, k], r) => Q.forEach(([x, z], i) => { const zz = lerp(z, clamp(z, -.72, .4), r / (ROWS.length - 1)), h = rez(zz)[1] + .035, zvl = r < 3 ? Math.sin(i * 1.9) * .018 * (3 - r) : 0; P.push([x * k * (1 + zvl), Math.min(r === 0 ? y + (i % 2) * .07 : y, h + (r === 7 ? .012 : r === 6 ? -.025 : -.1)), zz * (r < 4 ? 1 : 1) + zvl * z]); const t = r < 2 ? .5 : 1.02; T.push([t, t, t]); }));
  for (let r = 0; r < ROWS.length - 1; r++) for (let i = 0; i < M; i++) { const a = r * M + i, b = r * M + (i + 1) % M, c = a + M, d = b + M; F.push([a, d, b], [a, c, d]); } const n = P.length; // rub, aby byla látka vidět i zespodu
  g.mesh([...P, ...P.map(([x, y, z]) => [x * .985, y, z * .985])], [...F, ...F.map(([a, b, c]) => [a + n, c + n, b + n])], 'cloth', [...T, ...T.map(t => t.map(v => v * .45))], { crease: .1 });
}
function sedlo(g) {
  const K = '#4a2c18', T = '#33200f'; pres(g, -.36, .27, 5, 1.0, .045, '#6b4a30'); const S = []; for (const [z, h, w, u] of [[-.34, 1.66, .17, .10], [-.27, 1.60, .19, .06], [-.16, 1.49, .19, .03], [0, 1.46, .17, .02], [.13, 1.49, .15, .03], [.22, 1.59, .11, .06], [.27, 1.62, .08, .05]]) S.push([[-w, h - .06 - u, z], [-w * .7, h - .01, z], [0, h, z], [w * .7, h - .01, z], [w, h - .06 - u, z], [w * .9, h - .13 - u, z], [0, h - .1 - u, z], [-w * .9, h - .13 - u, z]]); g.loft(S, 'plain', K, { crease: .3 });
  for (const s of [-1, 1]) { g.beam([s * .27, 1.36, -.02], [s * .325, .80, .13], .035, .012, 'plain', T); g.at(s * .33, .66, .15, 0, () => { g.box(0, 0, 0, .11, .018, .07, 'iron', 1.2, { skip: '' }); for (const x of [-.055, .055]) g.beam([x, .01, 0], [x * .35, .15, 0], .014, .02, 'iron', 1.2); }); g.box(s * .275, 1.08, -.03, .02, .28, .28, 'plain', K, { skip: '' }); }
  pres(g, -.02, .05, 1, .8, .052, '#33200f', 'plain'); g.beam([-.24, .79, .02], [.24, .79, .02], .08, .02, 'plain', T); for (const s of [-1, 1]) g.tube([[s * .27, 1.2, .26], [s * .32, 1.1, .48], [s * .22, 1.03, .68], [0, 1.0, .76]], [.02, .008], 5, 'plain', T, { n: 8 });
}
/** uzdečka v ose hlavy: hlava míří z kloubu dopředu a dolů */
function uzda(g) { const T = '#33200f', kr = (q, r) => g.loft([0, 1].map(j => Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU, c = q; return [Math.cos(a) * r[0], c[0] + Math.sin(a) * r[1] * c[2] + j * .035 * c[3], c[1] + Math.sin(a) * r[1] * c[3] - j * .035 * c[2]]; })), 'plain', T, { caps: false, flip: true }); kr([1.52, 1.29, .82, .57], [.082, .115]); kr([1.66, 1.10, .75, .66], [.108, .15]); for (const s of [-1, 1]) { g.beam([s * .108, 1.63, 1.12], [s * .082, 1.49, 1.31], .012, .022, 'plain', T); g.at(s * .085, 1.46, 1.33, 0, () => g.torus(.025, .006, 'iron', 1.3, 10), 0, Math.PI / 2); } }
/** dřevec s pruhy, hrot dopředu */
function drevec(g) { const N = 12; for (let i = 0; i < N; i++) { const a = -.9 + i * .3, r = q => .034 - .0016 * q; g.at(0, 0, a, 0, () => g.cyl(r(i), r(i + 1), .3, 8, 'plain', i % 2 ? '#e6dfd0' : '#9c2f28'), Math.PI / 2); } g.at(0, 0, .16, 0, () => g.lathe([[.036, 0], [.12, .03], [.05, .2], [.034, .22]], 12, 'iron', 1.2), Math.PI / 2); g.at(0, 0, 2.7, 0, () => { for (const [x, y] of [[0, .05], [.045, -.03], [-.045, -.03]]) g.beam([x * .3, y * .3, 0], [x, y, .09], .02, .02, 'iron', 1.3); }, Math.PI / 2 * 0); }

export class Jizda {
  constructor(scene, mat, game) {
    this.g = game; this.scene = scene; this.K = new Map(); this.volni = []; this.L = []; this.I = new THREE.Matrix4(); this.n = 0; const M = (f, c, cap, barva) => { const g = new Geo(51); f(g); const m = new THREE.InstancedMesh(g.build(), mat, cap); m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; if (barva) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); scene.add(m); return m; };
    this.M = { sedlo: M(sedlo, 0, 32), uzda: M(uzda, 0, 32), deka: M(g => pres(g, -.62, .34, 6, .86, .03, 1), 0, 32, 1), cabraka: M(cabraka, 0, 32, 1), drevec: M(drevec, 0, 12), oprat: M(g => g.beam([0, 0, 0], [0, 0, 1], .012, .02, 'plain', '#33200f'), 0, 64) };
    this.o = new THREE.Object3D(); this.m = new THREE.Matrix4(); this.b = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.c = new THREE.Color(); this.P = [];
  }
  clear() { this.K.clear(); this.volni = []; this.L = []; }
  /** nový kůň pod jezdcem p */
  novy(p) { const a = herec('kun', SRST[(p.id * 7 + (p.pan ? 5 : 0)) % SRST.length], p.id); Object.assign(a, { x: p.x, z: p.z, y: p.y, ry: p.a, lx: p.x, lz: p.z, lr: p.a, G: { b: { m: this.I }, m: this.I }, m0: new THREE.Matrix4(), sklon: 0, vv: 0, p }); a.G.b.m = a.m0; postav(a); return a; }
  /** jezdec spadl nebo sesedl: kůň jde sám domů do stájí, cizí uteče */
  sam(a, p) { a.p = null; if (p.kam) { a.cesta = p.kam.L; a.drz = p.kam.drz; delete p.kam; a.staj = null; a.t = 0; a.ci = 0; a.rych = 3.4; this.volni.push(a); return; } const C = this.g.camp, st = !p.foe && !p.spo && p.gear?.k && C?.stajP?.(p); a.staj = st || null; a.t = 0; const e = st ? this.g.people.exit(st) : null; let P = e && this.g.nav.path(a.x, a.z, e.x, e.z); if (!P) { const h = p.foe ? Math.atan2(p.x0 - a.x, p.z0 - a.z) : a.ry; a.staj = null; const L = []; let x = a.x, z = a.z; for (let i = 0; i < 14; i++) { const X = x + Math.sin(h) * 3, Z = z + Math.cos(h) * 3; if (!this.g.nav.free(X, Z)) break; L.push([X, Z]); x = X; z = Z; } P = L; } a.cesta = P.map(q => [q[0], q[1]]); a.ci = 0; a.rych = p.down ? 3.4 : 1.5; this.volni.push(a); }
  jdi(a, dt) { a.t += dt; if (a.t > 60 && !a.drz) return true; if (a.drz && !a.drz()) return true; const q = a.cesta[a.ci]; if (!q) return a.drz ? false : !!a.staj || a.t > 14; const dx = q[0] - a.x, dz = q[1] - a.z, d = hyp(dx, dz); if (d < .5) { a.ci++; return false; } const s = Math.min(d, a.rych * dt), h = Math.atan2(dx, dz); let e = h - a.ry; e -= TAU * Math.round(e / TAU); a.ry += e * Math.min(1, dt * 5); a.x += dx / d * s; a.z += dz / d * s; return false; }
  /** srovná koně s jezdcem, posune nohy; dt je čas hry */
  hyb(a, dt) {
    if (dt <= 0) return; const W = this.g.world, d = hyp(a.x - a.lx, a.z - a.lz); if (d > 6) { a.lx = a.x; a.lz = a.z; a.lr = a.ry; postav(a); a.vv = 0; return; } let w = a.ry - a.lr; w -= TAU * Math.round(w / TAU); const v = Math.min(9, d / dt); a.vv += (v - a.vv) * Math.min(1, dt * 7); const cval = a.vv > 3.3; if (!!a.cv !== cval) { a.cv = cval; a.S = cval ? CVAL : a.S0; }
    a.beh = clamp((a.vv - 1.2) / 2.4); a.pas = Math.max(0, a.pas - dt); a.hl += ((cval ? -.12 : a.vv > .3 ? .04 : .1) - a.hl) * Math.min(1, dt * 3); a.dech += dt * 2; a.ocT = (a.ocT || 0) + dt; a.ocas = Math.sin(a.ocT * 1.7) * .22; a.mz = (a.mz || 0) + dt; for (const i of [0, 1]) a.ucho[i] = .12 * Math.sin(a.mz * (.8 + i * .3) + a.sd * 9); const n = Math.max(1, Math.ceil(dt / .05)), x0 = a.lx, z0 = a.lz, r0 = a.lr, X = a.x, Z = a.z, R = a.ry; for (let i = 1; i <= n; i++) { const t = i / n; a.x = lerp(x0, X, t); a.z = lerp(z0, Z, t); a.ry = r0 + w * t; krok(a, v, w / dt, dt / n); } a.x = X; a.z = Z; a.ry = R; a.lx = X; a.lz = Z; a.lr = R;
    const s = Math.sin(R), c = Math.cos(R), A = W.W(X + s * .5, Z + c * .5), B = W.W(X - s * .6, Z - c * .6), k = Math.min(1, dt * 8); a.y += ((A + B) / 2 - a.y) * k; a.sklon += (clamp(Math.atan2(A - B, 1.1), -.45, .45) + (cval ? Math.sin(TAU * a.ph) * .055 : 0) - a.sklon) * Math.min(1, dt * 14);
  }
  update(sd, L, V, cam) {
    const T = new Set(); for (const p of L) { if (!p.jk || p.gone || p.down) continue; T.add(p); let a = this.K.get(p); if (!a) { a = this.novy(p); this.K.set(p, a); } a.x = p.x; a.z = p.z; a.ry = p.a; this.hyb(a, sd); p.y = a.y; { const kr = Math.floor(a.ph * 3); if (kr !== a.kr) { if (a.kr != null && a.jde > .3) this.g.snd?.at('kopyto', a.x, a.z, a.cv ? .5 : .3); a.kr = kr; } } const c4 = Math.cos(4 * Math.PI * a.ph) * a.jde; p.jy = -a.S.houpe * (.5 * a.jde + .6 * c4) + (a.cv ? .05 * Math.sin(TAU * a.ph + 1) : 0); p.js = a.sklon; p.jv = a.vv; }
    for (const [p, a] of this.K) if (!T.has(p)) { this.K.delete(p); if (!p.gone) this.sam(a, p); } if (this.volni.length) this.volni = this.volni.filter(a => { if (sd <= 0) return true; const k = this.jdi(a, sd); this.hyb(a, sd); return !k; });
    this.L.length = 0; const vid = a => { if (!V.sees(a.x, a.y + 1, a.z, 3, 2.5)) return; this.o.position.set(0, 0, 0); a.m0.makeTranslation(a.x, a.y, a.z).multiply(this.m.makeRotationAxis(OSA.clone().applyAxisAngle(NAHORU, a.ry), -a.sklon)).multiply(this.m.makeTranslation(-a.x, -a.y, -a.z)); a.dd = hyp(a.x - cam.x, a.y - cam.y, a.z - cam.z); this.L.push(a); }; for (const a of this.K.values()) vid(a); for (const a of this.volni) vid(a); return this.L;
  }
  /** kolik koní ze stáje b je právě venku */
  pryc(b) { let n = 0; for (const p of this.K.keys()) if (!p.foe && p.gear?.k && this.g.camp?.stajP(p) === b) n++; for (const a of this.volni) if (a.staj === b) n++; return n; }
  /** sedla a látky podle hotové kostry koní; volá se po Stado.update */
  vystroj(O) {
    const N = { sedlo: 0, uzda: 0, deka: 0, cabraka: 0, drevec: 0, oprat: 0 }, dej = (k, m, col) => { const M = this.M[k]; if (N[k] >= M.instanceMatrix.count) return; if (col) M.setColorAt(N[k], col); M.setMatrixAt(N[k]++, m); }, kost = (a, i) => { const o = a.radek * TW * 4 + i * 12, e = this.b.elements; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) e[c * 4 + r] = O[o + r * 4 + c]; e[3] = e[7] = e[11] = 0; e[15] = 1; return this.b; }, sv = new THREE.Matrix4(), bod = V3(0, 0, 0), ruka = V3(0, 0, 0);
    for (const a of this.L) { if (a.radek == null || a.dd > 150) continue; const w = this.m.fromArray(a.mat).clone(); sv.multiplyMatrices(w, kost(a, 0)); const p = a.p, B = p ? this.barva(p) : this.c.set(a.lat || '#6a4a34'); if (p) a.lat = '#' + B.getHexString(); const velka = p && (p.pan || p.rytir || (p.gear?.b && !p.foe && p.gear?.h)); if (p) a.vel = velka; dej('sedlo', sv); dej(a.vel ? 'cabraka' : 'deka', sv, B); if (a.dd > 70) continue; sv.multiplyMatrices(w, kost(a, 4)); dej('uzda', sv);
      for (const s of [-1, 1]) { bod.set(s * .085, 1.45, 1.33).applyMatrix4(sv); ruka.set(s * .07, p ? 1.50 : 1.44, p ? .36 : .28).applyMatrix4(w); const d = bod.distanceTo(ruka); this.o.position.copy(ruka); this.o.lookAt(bod); this.o.scale.set(1, 1, d); this.o.updateMatrix(); dej('oprat', this.o.matrix); this.o.scale.setScalar(1); }
      if (p?.drevec) { const k = p.drevec, e = 1 - k; this.o.position.set(-.30, SEDLO + 1.02 + (p.jy || 0), .22); this.o.rotation.set(-e * 1.15 - .02, .13 * k, 0, 'YXZ'); this.o.scale.set(1, 1, p.zlom ? .5 : 1); this.o.updateMatrix(); this.o.scale.setScalar(1); this.b.multiplyMatrices(w, this.o.matrix); dej('drevec', this.b); this.o.rotation.set(0, 0, 0); } }
    for (const k in N) { const M = this.M[k]; M.count = N[k]; M.visible = N[k] > 0; if (N[k]) { M.instanceMatrix.needsUpdate = true; if (M.instanceColor) M.instanceColor.needsUpdate = true; } }
  }
  /** barva látky: páni a jejich lidé mají svou, vojáci hráče barvu ze znaku */
  barva(p) { const k = p.pan || p.spo || p.rytir; return this.c.set(k && PANI[k] ? PANI[k].ca : p.foe ? ['#5a4636', '#4a4a3e', '#6a4a34'][p.id % 3] : this.g.barvaZnaku?.() || '#8f2f28'); }
}
let CVAL; { const a = herec('kun', SRST[0], 1); CVAL = { ...a.S, f: .74, st: .35, houpe: .05, zv: .2, nohy: a.S.nohy.map((n, i) => ({ ...n, od: [.62, .5, .1, 0][i] })) }; }

/** Prapory sousedních pánů: látka s jejich znakem na žerdi, kterou drží posel nebo stojí ve stanu. */
export class Prapory {
  constructor(scene) { this.s = scene; this.M = {}; this.L = []; const g = this.g = new THREE.PlaneGeometry(.78, 1.05, 10, 6); g.translate(.39, 0, 0); this.p0 = g.attributes.position.array.slice(); this.t = 0; }
  mat(k) { return this.M[k] ||= (() => { const c = document.createElement('canvas'); c.width = 192; c.height = 256; const x = c.getContext('2d'); nahledPole(x, { y: 'stribrna', ...PANI[k].znak }, 192, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.MeshStandardMaterial({ map: t, roughness: .9, side: THREE.DoubleSide }); })(); }
  /** L = [[znak, x, y, z, natočení, měřítko]] */
  update(dt, L) {
    this.t += dt; const P = this.g.attributes.position, A = P.array, B = this.p0; if (L.length) { for (let i = 0; i < A.length; i += 3) { const u = B[i] / .78; A[i] = B[i] * .97; A[i + 1] = B[i + 1] - .05 * u * u; A[i + 2] = Math.sin(u * 5.2 - this.t * 4.2 + B[i + 1] * .8) * .075 * u; } P.needsUpdate = true; this.g.computeVertexNormals(); }
    while (this.L.length < L.length) { const m = new THREE.Mesh(this.g); m.castShadow = true; m.frustumCulled = false; this.s.add(m); this.L.push(m); } this.L.forEach((m, i) => { const q = L[i]; m.visible = !!q; if (q) { m.material = this.mat(q[0]); m.position.set(q[1], q[2], q[3]); m.rotation.y = q[4]; m.scale.setScalar(q[5] || 1); } });
  }
}
