// Stavebnice hradeb a bran: stejný princip jako u věží (js/stavebnice.js). Zapíše se do STAV, zbytek hry pak pracuje s receptem bez ohledu na druh.
import * as THREE from 'three';
import { TAU, lerp, clamp } from './util.js';
import * as F from './props.js';
import { SIZE, LAYER } from './mats.js';
import { moatParts } from './most.js';
import { hranol, narozi, krytina, valba, kuzel, makovice, prapor, okno, naKruhu, relief, podsebiti, hrazdeni, krakorce, cimburi, CIH, TMA } from './dily.js';
import { STAV, VOLBY as VV, ZDIVO, KRYTINA, OK, zub, postav, recept, podoba, tvar, stena, pas, kod, cisti as ocisti, jde as jdeVez, cena as cenaVeze } from './stavebnice.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), HP = Math.PI / 2, W = 'timber', P = 'planks', Q = 'kvadry';
const Z = VV.d[1], KR = VV.k, ANO = (n, a, b) => [n, [['ne', a], ['ano', b]]];
const cistic = (VOLBY, ZAKLAD, id, srovnej) => o => { const R = { ...ZAKLAD, id }; for (const f in VOLBY) if (o && VOLBY[f][1].some(q => q[0] === o[f])) R[f] = o[f]; return srovnej(R); };
/** břečťan na rovné zdi: líc v rovině z */
function zelen(g, x0, x1, z, h, n) { const r = g.r; for (let i = 0; i < n; i++) { const x = r.range(x0, x1), m = h * (.5 + .5 * Math.sin(x * 2.1 + h) ** 2), y = Math.pow(r(), 1.5) * m, s = r.range(.1, .2); g.at(x, y, z(y) + .03 + r() * .09, r.range(-.6, .6), () => { const t = r.range(.55, 1.25); g.poly([V(0, -s, 0), V(s * .8, -s * .2, .03), V(s * .55, s * .7, 0), V(-s * .55, s * .7, 0), V(-s * .8, -s * .2, .03)], 'grass', [t * .72, t * .95, t * .6]); }, r.range(-.75, .1)); } }

// ================================================================ HRADBA (díl dlouhý 4 m, líc k +z)
export const HRADBA = {
  v: ['Výška ochozu', [[6, '6 m'], [4.5, '4,5 m'], [7.5, '7,5 m'], [9, '9 m']]],
  s: ['Tloušťka', [[2.1, '2,1 m'], [1.6, '1,6 m'], [2.8, '2,8 m']]],
  p: ['Pata zdi', [['sik', 'Šikmá'], ['rov', 'Rovná'], ['mas', 'Mohutná']]],
  d: ['Zdivo', Z], q: ['Zdivo dole', [['stej', 'Stejné'], ...Z]],
  r: ['Římsa', [['bez', 'Žádná'], ['ano', 'Pás ve zdi']]],
  h: ['Vršek', [['cim', 'Cimbuří'], ['stri', 'Cimbuří se stříškami'], ['vlas', 'Vlaštovčí ocasy'], ['hla', 'Zeď se střílnami'], ['kry', 'Krytý ochoz'], ['pod', 'Prkenné podsebití'], ['kor', 'Jen stříška']]],
  x: ['Vyložení', [['rov', 'Rovně se zdí'], ['kra', 'Na krakorcích'], ['obl', 'Na obloučcích']]],
  k: KR,
  o: ['Střílny', [['ne', 'Žádné'], ['str', 'Úzké'], ['kli', 'Klíčové']]],
  a: ANO('Opěráky', 'Bez opěráků', 'Opěráky'),
  w: ['Na zdi', [['nic', 'Nic'], ['pra', 'Prapor'], ['zna', 'Kamenný znak'], ['pre', 'Prevét'], ['vez', 'Strážní věžička']]],
  i: ['Uvnitř', [['ne', 'Nic'], ['sch', 'Schody na ochoz']]],
  b: ANO('Břečťan', 'Bez břečťanu', 'Břečťan'),
};
const ZH = { v: 6, s: 2.1, p: 'sik', d: 'lom', q: 'stej', r: 'bez', h: 'cim', x: 'kra', k: 'tas', o: 'ne', a: 'ne', w: 'nic', i: 'ne', b: 'ne' };
const strecha = h => h === 'kry' || h === 'pod' || h === 'kor', bezOchozu = h => h === 'pod' || h === 'kor';
const jdeH = (R, f, k) => f === 'x' ? k === 'rov' || !bezOchozu(R.h) : f === 'k' ? strecha(R.h) : f === 'i' ? k === 'ne' || R.h !== 'kor' : f === 'w' ? !['pre', 'vez'].includes(k) || !bezOchozu(R.h) : true;
const cistiH = cistic(HRADBA, ZH, 'hradba', R => { if (bezOchozu(R.h)) R.x = 'rov'; if (R.h === 'kor') R.i = 'ne'; if (!jdeH(R, 'w', R.w)) R.w = 'nic'; return R; });
/** ozdoba a schody se při stavbě celé čáry dávají jen na každý třetí díl */
export const prosty = R => cistiH({ ...R, w: 'nic', i: 'ne' });
const ozdobny = (i, n) => n < 3 ? i === 0 : n < 6 ? i === n >> 1 : i % 3 === 1;
/** podoby dílů v čáře o n dílech */
export const rozdel = (v, n) => { const R = recept(v); if (R?.id !== 'hradba' || n < 2 || (R.w === 'nic' && R.i === 'ne')) return Array(n).fill(v); const o = podoba(prosty(R)); return Array.from({ length: n }, (_, i) => ozdobny(i, n) ? v : o); };

const X0 = -2.006, X1 = 2.006; // o chlup delší, aby mezi díly neprosvítala spára
/** pás líce po celé délce dílu od [z, y] k [z, y]; vzor na sebe u sousedních dílů navazuje */
function lic(g, a, b, L, t, zad) { const s = SIZE[LAYER[L]], k = Math.max(1, Math.round(4 / s)) * s / 4, u = (x, y) => [x * k * (zad ? -1 : 1), -y * k], p = [V(X0, a[1], a[0]), V(X1, a[1], a[0]), V(X1, b[1], b[0]), V(X0, b[1], b[0])], q = p.map(v => u(v.x, v.y)), r = zad ? [1, 0, 3, 2] : [0, 1, 2, 3]; g.quad(...r.map(i => p[i]), L, t, { uv: r.map(i => q[i]) }); }
/** šikmá střecha přes celý díl: hřeben [z, y], okap [z, y] */
function sklon(g, h, o, L, t) { const s = SIZE[LAYER[L]], k = Math.max(1, Math.round(4 / s)) * s / 4, step = { tiles: .2, bridlice: 1 / 3, shingles: .25 }[L] || .3, D = Math.hypot(h[0] - o[0], h[1] - o[1]), m = Math.max(3, Math.round(D / step)), sg = Math.sign(o[0] - h[0]), nz = (h[1] - o[1]) / D * sg * .055, ny = Math.abs(h[0] - o[0]) / D * .055, r = sg > 0 ? [0, 1, 2, 3] : [1, 0, 3, 2]; for (let j = 0; j < m; j++) { const A = [lerp(h[0], o[0], j / m), lerp(h[1], o[1], j / m)], B = [lerp(h[0], o[0], (j + 1) / m), lerp(h[1], o[1], (j + 1) / m)], p = [V(X0, B[1] + ny, B[0] + nz), V(X1, B[1] + ny, B[0] + nz), V(X1, A[1], A[0]), V(X0, A[1], A[0])], u = [[X0 * k, (j + 1) * step - .003], [X1 * k, (j + 1) * step - .003], [X1 * k, j * step], [X0 * k, j * step]]; g.quad(...r.map(i => p[i]), L, t, { uv: r.map(i => u[i]) }); const w = [V(X0, B[1], B[0]), V(X1, B[1], B[0]), p[1], p[0]]; g.quad(...r.map(i => w[i]), L, .42); } const d = [V(X0, h[1] - .02, h[0]), V(X1, h[1] - .02, h[0]), V(X1, o[1] - .02, o[0]), V(X0, o[1] - .02, o[0])]; g.quad(...r.map(i => d[i]), P, .6); }
/** sedlová střecha podél zdi a prkenné štíty na koncích dílu */
function sedlo(g, zp, zz, y, R, o = {}) { const [, L, t] = KRYTINA[R.k], m = (zp + zz) / 2, h = (zp - zz) / 2 * (o.s || 1.05), ov = o.ov ?? .38, q = ov * h / ((zp - zz) / 2); sklon(g, [m, y + h], [zp + ov, y - q], L, t); sklon(g, [m, y + h], [zz - ov, y - q], L, t); g.box(0, y + h - .02, m, 4, .12, .24, L === 'tiles' ? 'tiles' : L === 'bridlice' ? 'iron' : L === 'plain' ? L : P, L === 'tiles' ? .85 : L === 'plain' ? t : .6, { skip: 'b' }); for (const e of [-1, 1]) { const p = [V(e * 1.99, y, zp), V(e * 1.99, y, zz), V(e * 1.99, y + h - .04, m)]; g.poly(e > 0 ? p : p.reverse(), o.stit || P, o.ts ?? .75); } return y + h; }
/** obloučky na krakorcích; krakorec je uprostřed pole, takže díly na sebe navazují */
function obloucky(g, y, e, L, t) { const n = 4, k = 4 / n, r = k / 2 - .13, m = 4; for (let i = 0; i < n; i++) { const c = X0 + (i + .5) * k; g.at(c, y, 0, 0, () => { for (let j = 0; j < 3; j++) { const z = e * (j + 1) / 3; g.box(0, -(3 - j) * .3, z / 2 - .05, .28, .29, z + .1, Q, g.r.range(.88, 1), { skip: '-' }); } }); const u = (x, yy) => [x, -yy]; for (const s of [-1, 1]) for (let j = 0; j < m; j++) { const a = HP * j / m, b = HP * (j + 1) / m, x = q => c + s * (k / 2 - Math.sin(q) * r), h = q => y + Math.cos(q) * r * .9, A = [V(x(a), h(a), e), V(x(b), h(b), e), V(x(b), y + 1.1, e), V(x(a), y + 1.1, e)], rr = s < 0 ? [0, 1, 2, 3] : [1, 0, 3, 2]; g.quad(...rr.map(q => A[q]), L, t, { uv: rr.map(q => u(A[q].x, A[q].y)) }); const B = [V(x(b), h(b), e), V(x(a), h(a), e), V(x(a), h(a), 0), V(x(b), h(b), 0)]; g.quad(...rr.map(q => B[q]), L, .55); } g.quad(V(c - .13, y, e), V(c + .13, y, e), V(c + .13, y + 1.1, e), V(c - .13, y + 1.1, e), L, t); } }
/** dřevěné schody na ochoz: ramena tam a zpátky podél zdi */
function schody(g, zl, H) { const n = Math.ceil(H / 2.5), v = H / n, l = 2.5; for (let i = 0; i < n; i++) { const s = i % 2 ? -1 : 1, z = zl - .5 - (i % 2 ? 0 : .95), y = i * v, m = 8; for (let j = 0; j < m; j++) { const q = (j + .5) / m; g.box(s * lerp(-l / 2, l / 2, q), y + v * (j + 1) / m - .05, z, l / m + .06, .05, .84, P, g.r.range(.85, 1.05), { skip: '-', grain: 'z' }); } for (const e of [-.42, .42]) g.beam([-s * l / 2, y - .02, z + e], [s * l / 2, y + v - .05, z + e], .06, .2, W, .9); g.beam([-s * l / 2, y + .95, z - .44], [s * l / 2, y + v + .9, z - .44], .05, .07, W, 1); for (const q of [0, .5, 1]) g.beam([s * lerp(-l / 2, l / 2, q), y + v * q, z - .44], [s * lerp(-l / 2, l / 2, q), y + v * q + .95, z - .44], .06, .06, W, .95);
  g.box(s * (l / 2 + .32), y + v - .08, zl - .98, .7, .08, 1.95, P, .95, { skip: '-', grain: 'x' }); for (const e of [-.1, -1.85]) g.box(s * (l / 2 + .58), -2, zl + e, .13, 2 + y + v - .08, .13, W, .9); } }

export function postavHradbu(b, R) {
  const g = b.g.base, v = b.g.up1; g.omi = v.omi = 1; const H = R.v, f = R.s / 2, [, L, t] = ZDIVO[R.d], [, Lq, tq] = ZDIVO[R.q] || ZDIVO[R.d], yp = R.p === 'mas' ? Math.min(3.2, H - 1.8) : R.p === 'sik' || R.q !== 'stej' ? 1.5 : 0, ep = R.p === 'mas' ? 1.05 : R.p === 'sik' ? .6 : 0, e = { rov: 0, kra: .5, obl: .6 }[R.x], zp = y => f + ep * clamp((yp - y) / (yp + 4)), kor = R.h === 'kor', zl = f + e;
  // těleso: líc s patou, rub a konce
  if (yp) { lic(g, [f + ep, -4], [f, yp], Lq, tq); g.box(0, yp - .07, f + .01, 4, .15, .15, Q, 1.04, { skip: '-' }); } else lic(g, [f, -4], [f, 0], L, t); lic(g, [f, yp], [f, H], L, t); lic(g, [-f, -4], [-f, yp], Lq, tq, 1); lic(g, [-f, yp], [-f, H], L, t, 1);
  for (const s of [-1, 1]) { const o = a => s > 0 ? a : a.reverse(); g.poly(o([V(s * 2, -4, f + ep), V(s * 2, -4, -f), V(s * 2, yp, -f), V(s * 2, yp, f)]), Lq, tq); g.poly(o([V(s * 2, yp, f), V(s * 2, yp, -f), V(s * 2, H, -f), V(s * 2, H, f)]), L, t); }
  if (R.r === 'ano') g.box(0, lerp(yp, H, .52), f + .01, 4, .16, .14, Q, 1.05, { skip: '-' });
  // vyložení a ochoz
  if (R.x === 'kra') g.at(X0, H - .02, f, 0, () => krakorce(g, 4, 0, e, { n: 5 })); if (R.x === 'obl') g.at(0, H - 1.05, f, 0, () => obloucky(g, 0, e, L, t));
  if (!kor) { g.box(0, H - .2, e / 2, 4, .24, 2 * f + (e || .1), Q, .98, { skip: '-' }); g.box(0, H + .04, e / 2 - .1, 4, .03, 2 * f + e - .5, 'cobble', 1); }
  const [, KL, kt] = KRYTINA[R.k], y = H + .04; let vrch = H;
  if (['cim', 'stri', 'vlas'].includes(R.h)) { const z = zl - .225, n = R.h === 'vlas' ? 2 : 3; v.box(0, y, z, 4, .78, .45, L, t); if (R.h !== 'vlas') v.box(0, y + .76, z, 4, .08, .55, Q, 1.02, { skip: '-' }); for (let i = 0; i < n; i++) v.at(X0 + (i + .5) * 4 / n, y + .8, z, 0, () => zub(v, 4 / n * .57, .95 * v.r.range(.98, 1.02), .45, R.h, L, t, i === 1)); vrch = H + 2; }
  else if (R.h === 'hla') { const z = zl - .225, h = 2; v.push(X0, y, z); v.wall(4, h, .45, [-1, 1].map(x => ({ x: x + 2, y: .75, w: .16, h: .9 })), L, L, { t, ti: .9, rev: Q }); v.pop(); for (const s of [-1, 1]) { v.quad(...(s > 0 ? [V(2, y, z + .225), V(2, y, z - .225), V(2, y + h, z - .225), V(2, y + h, z + .225)] : [V(-2, y, z - .225), V(-2, y, z + .225), V(-2, y + h, z + .225), V(-2, y + h, z - .225)]), L, t); v.box(s, y + 1.66, zl + .01, .5, .16, .1, Q, 1.06, { skip: '-' }); v.box(s, y + .6, zl + .01, .5, .14, .1, Q, 1.06, { skip: '-' }); } v.box(0, y + h, z, 4, .12, .62, Q, 1.05, { skip: '-' }); v.box(0, y + h + .12, z, 4, .1, .36, Q, 1.02); vrch = y + h + .2; }
  else if (R.h === 'kry') { const z = zl - .2, h = 2.25; v.push(X0, y, z); v.wall(4, h, .4, [-1, 1].map(x => ({ x: x + 2, y: .95, w: .78, h: .85 })), L, L === 'plaster' || L === 'oprany' ? 'plaster' : L, { t, ti: .85, rev: Q }); v.pop(); for (const s of [-1, 1]) { v.quad(...(s > 0 ? [V(2, y, z + .2), V(2, y, z - .2), V(2, y + h, z - .2), V(2, y + h, z + .2)] : [V(-2, y, z - .2), V(-2, y, z + .2), V(-2, y + h, z + .2), V(-2, y + h, z - .2)]), L, t); v.box(s, y + .82, zl + .02, 1.1, .13, .2, Q, 1.06, { skip: '-' }); v.box(s, y + 1.8, zl, 1.1, .14, .1, W, TMA, { skip: '-' }); } sloupky(v, -f + .12, y, h); vrch = sedlo(v, zl, -f, y + h, R); }
  else if (R.h === 'pod') { const o = .8, h = 2.25; v.at(0, 0, 0, 0, () => podsebiti(v, 4 - 2 * o, 2 * f, y, h, { jen: 1, e: o })); sloupky(v, -f + .12, y, h); vrch = sedlo(v, f + o, -f, y + h, R, { s: .95 }); }
  else if (kor) { v.box(0, H - .14, 0, 4, .16, 2 * f + .24, Q, 1.04, { skip: '-' }); vrch = sedlo(v, f + .05, -f - .05, H + .02, R, { s: .85, ov: .2, stit: L, ts: t }); }
  if (!kor && R.h !== 'kry' && R.h !== 'pod') v.box(0, y, -f + .09, 4, .45, .18, L, t);
  // střílny, opěráky a co na zdi visí
  const oz = R.w !== 'nic', zs = y2 => zp(y2) + .0, oy = clamp(H * .47, yp + .3, H - (e ? 2.45 : 1.6));
  if (R.o !== 'ne') for (const x of R.a === 'ano' || oz ? [-1.15, 1.15] : [0]) { okno(g, x, oy, .13, 1.05, { typ: 'str', z: zs(oy) }); if (R.o === 'kli') { g.box(x, oy - .28, zs(oy), .58, .42, .12, Q, 1.05); g.at(x, oy + .02, zs(oy) + .068, 0, () => { g.push(0, 0, 0, 0, HP); g.disc(.15, 0, 12, 'plain', .02); g.pop(); }); } }
  if (R.a === 'ano') for (const x of oz ? [-1.99 + .5] : [0]) { const h = H * .66; g.push(x, 0, f); hranol(g, 1.15, 3.2 + ep * 2, 1, 1.2, -4, h, Lq, tq); const q = [V(-.5, h, .6), V(.5, h, .6), V(.5, h + .85, 0), V(-.5, h + .85, 0)]; g.quad(...q, Q, 1.02); for (const s of [-1, 1]) { const p = [V(s * .5, h, .6), V(s * .5, h, 0), V(s * .5, h + .85, 0)]; g.poly(s > 0 ? p : p.reverse(), L, t); } g.box(0, h - .1, .3, 1.14, .13, .72, Q, 1.06, { skip: '-' }); g.pop(); }
  if (R.w === 'pra') prapor(g, 0, H - (e ? 1.05 : .3), f - .02, 1, Math.min(2.5, H * .4)); if (R.w === 'zna') relief(g, 0, clamp(H * .5, yp + .2, H - (e ? 2.5 : 1.8)), f - .02, .8);
  if (R.w === 'pre') { const z = zl + .38, y0 = H - .55; for (const x of [-.45, .45]) for (let j = 0; j < 4; j++) v.box(x, y0 - 1.12 + j * .28, f + (j + 1) * (e + .8) / 8, .28, .27, (j + 1) * (e + .8) / 4, Q, v.r.range(.9, 1), { skip: '-' }); v.box(0, y0, z, 1.35, 2.75, .84, L, t, { skip: '-' }); okno(v, 0, y0 + 1.55, .2, .42, { z: z + .42, ram: .08 }); v.at(0, y0 + 2.75, zl, 0, () => krytina(v, q => [V(-.85, .62 * (1 - q), lerp(-.08, 1.05, q)), V(.85, .62 * (1 - q), lerp(-.08, 1.05, q)), V(.85, .62 * (1 - q), -.1), V(-.85, .62 * (1 - q), -.1)], 1.3, KL, kt)); vrch = Math.max(vrch, y0 + 3.4); }
  if (R.w === 'vez') { const r = .98, h = strecha(R.h) ? 3.6 : 2.5; v.at(0, H, zl - .1, 0, () => { v.lathe([[.1, -2.5], [.28, -2.3], [r * .62, -1.75], [r * .66, -1.6], [r * .97, -1.1], [r + .06, -1], [r + .06, -.86], [r, -.82]], 16, Q, .98); const S = tvar('kruh', r * 2); stena(v, S, 0, -.85, 0, h, L, t); pas(v, S, -.05, .1, h - .1, h + .06, Q, 1.05, { vn: 0 }); for (const a of [-.85, 0, .85]) naKruhu(v, a, r - .03, .75, () => okno(v, 0, 0, .13, .9, { typ: 'str' })); v.at(0, h + .05, 0, 0, () => kuzel(v, r + .02, r * 2.5, KL, kt, { n: 16, ov: .26, zv: .5, mak: .55 })); }); vrch = H + h + 4; }
  if (R.i === 'sch') { schody(v, -f, H); b.solid.push([0, 0, 4.2, 2 * f + .3], [0, -f - 1, 3.9, 1.9]); } else b.solid.push([0, 0, 4.2, 2 * f + .3]);
  if (R.b === 'ano') zelen(g, -1.95, 1.95, zp, Math.min(H * .85, 6.5), 340); b.vrch = vrch;
}
/** dřevěné sloupky krytého ochozu na vnitřní straně */
function sloupky(g, z, y, h) { for (const x of [-1, 1]) { g.box(x, y - .02, z, .17, h + .02, .17, W, TMA); for (const s of [-1, 1]) g.beam([x, y + h - .7, z], [x + s * .6, y + h - .06, z], .1, .1, W, TMA); } g.box(0, y + h - .16, z, 4, .17, .17, W, TMA, { skip: '-' }); g.box(0, y + .92, z, 4, .09, .08, W, TMA, { skip: '-' }); g.box(0, y + .45, z, 4, .06, .05, W, TMA, { skip: '-' }); }

/** cena jednoho dílu dlouhého 4 m */
export function cenaHradby(R) {
  const k = (R.v + 1.4) / 7.4 * (.35 + .65 * R.s / 2.1), z = ZDIVO[R.d], kam = 4 * z[3] * k * (R.h === 'kor' ? .85 : 1) + { rov: -.2, sik: 0, mas: 1.2 }[R.p] + { rov: 0, kra: 0, obl: .6 }[R.x] + (R.h === 'hla' || R.h === 'kry' ? .4 : 0) + (R.a === 'ano' ? 1 : 0) + ({ pre: 2, vez: 4, zna: 1 }[R.w] || 0), drevo = ({ kry: 2, pod: 4, kor: 1 }[R.h] || 0) + (R.i === 'sch' ? 3 : 0) + (R.w === 'vez' ? 1 : 0), gr = z[5] * .2 * k + (strecha(R.h) ? KRYTINA[R.k][3] * .1 : 0) + ({ pra: 2, zna: 4 }[R.w] || 0);
  return Object.fromEntries(Object.entries({ drevo, kamen: Math.max(1, kam), grose: gr }).map(([a, b]) => [a, Math.round(b)]).filter(q => q[1] > 0));
}
/** odolnost proti katapultu; obyčejný díl má 620 */
export const odolnostHradby = R => Math.round(620 * ZDIVO[R.d][4] * Math.pow(R.s / 2.1, 1.2) * { rov: .95, sik: 1, mas: 1.25 }[R.p] / 10) * 10;

STAV.hradba = {
  VOLBY: HRADBA, ZAKLAD: ZH, jde: jdeH, cisti: cistiH, cena: cenaHradby, postav: postavHradbu, odolnost: odolnostHradby, zeStare: () => cistiH({ d: 'kva' }),
  def: (d, v) => { const R = recept(v); return Object.assign(Object.create(d), { n: 'Vlastní hradba', v: 1, d: R.i === 'sch' ? R.s + 3.9 : R.s + .5, t: 'Hradba podle vlastního návrhu.' }); },
  KARTY: [['tvar', 'Zeď', ['v', 's', 'p', 'a']], ['zdi', 'Zdivo', ['d', 'q', 'r', 'o']], ['vrs', 'Vršek', ['h', 'x', 'k']], ['ozd', 'Ozdoby', ['w', 'i', 'b']]], FOTO: { h: 'vrsek', x: 'vrsek', w: '', p: '' },
  jm: { karta: 'Navrhnout hradbu', okno: 'Vlastní hradba', prest: 'Přestavba hradby', skladej: 'Skládej hradbu z dílů.', moje: 'Moje hradba', nahoda: 'Náhodná hradba', vzory: 'Předlohy podle hradů a zámků', ceho: 'hradby' }, pamet: ['hradba', 'hradby'], foto: 1,
  info: R => [`Cena je za díl dlouhý 4 m. Odolnost ${odolnostHradby(R)}.${R.w !== 'nic' || R.i !== 'ne' ? ' Ozdoba a schody přijdou na každý třetí díl.' : ''}`, 'Kratší i delší úsek se složí z dílů po 4 m.'],
  ram: R => [6.3, R.v], rozloz: (R, m) => m ? [[R, 0]] : [[prosty(R), -4], [R, 0], [prosty(R), 4]],
};
STAV.hradba.VZORY = [
  ['Kokořín', { v: 6, s: 2.1, p: 'rov', d: 'pis', h: 'cim', x: 'kra', o: 'str' }],
  ['Křivoklát', { v: 6, s: 2.1, p: 'sik', d: 'bil', q: 'lom', h: 'kry', x: 'rov', k: 'tas', o: 'str' }],
  ['Karlštejn', { v: 7.5, s: 2.1, p: 'sik', d: 'okr', q: 'lom', h: 'pod', k: 'bri', o: 'str' }],
  ['Italský hrad', { v: 7.5, s: 2.1, p: 'rov', d: 'cih', r: 'ano', h: 'vlas', x: 'rov', w: 'pra' }],
  ['Pernštejn', { v: 7.5, s: 2.1, p: 'mas', d: 'opr', q: 'lom', h: 'kry', x: 'obl', k: 'hne', a: 'ano' }],
  ['Kost', { v: 9, s: 2.8, p: 'sik', d: 'pis', h: 'hla', x: 'kra', o: 'kli' }],
  ['Spišský hrad', { v: 7.5, s: 2.8, p: 'mas', d: 'vap', h: 'cim', x: 'rov', o: 'kli' }],
  ['Czocha', { v: 6, s: 2.1, p: 'sik', d: 'lom', h: 'stri', x: 'obl', w: 'vez', k: 'med', b: 'ano' }],
  ['Městské hradby', { v: 6, s: 1.6, p: 'sik', d: 'lom', h: 'kry', x: 'rov', k: 'sin', i: 'sch' }],
  ['Klášterní zeď', { v: 4.5, s: 1.6, p: 'rov', d: 'bil', h: 'kor', k: 'tas', b: 'ano' }],
].map(([n, o]) => [n, kod(cistiH(o))]);
STAV.hradba.nahodna = (r = Math.random) => { const J = L => L[Math.floor(r() * L.length)], R = {}; for (const f in HRADBA) R[f] = J(HRADBA[f][1])[0]; if (r() < .6) R.q = 'stej'; if (r() < .5) R.d = J(['lom', 'kva', 'pis', 'vap', 'opr', 'bil']); if (r() < .6) R.w = 'nic'; R.i = r() < .25 ? 'sch' : 'ne'; R.a = r() < .3 ? 'ano' : 'ne'; R.b = r() < .2 ? 'ano' : 'ne'; return cistiH(R); };

// ================================================================ BRÁNA (průjezd podél z, průčelí v z = 2,8)
export const BRANA = {
  t: ['Druh', [['dve', 'Dvě věže'], ['vez', 'Jedna věž'], ['pru', 'Prostá brána']]],
  f: ['Tvar věží', [['kruh', 'Kruhové'], ['ctv', 'Hranaté'], ['osm', 'Osmiboké']]],
  s: ['Velikost', [['str', 'Střední'], ['mal', 'Malá'], ['vel', 'Velká']]],
  v: ['Výška', [['str', 'Střední'], ['niz', 'Nízká'], ['vys', 'Vysoká'], ['obr', 'Obrovská']]],
  p: ['Pata věží', VV.p[1]],
  j: ['Oblouk', [['pul', 'Půlkruhový'], ['lom', 'Lomený'], ['seg', 'Plochý']]],
  u: ['Vrata', [['dub', 'Dubová'], ['kov', 'Okovaná']]],
  d: VV.d, q: VV.q, n: VV.n, r: VV.r,
  h: ['Vršek věží', VV.h[1]], e: ['Střecha', VV.e[1]], k: KR, i: VV.i, o: VV.o, l: VV.l, b: VV.b, w: VV.w,
  g: ['Nad průjezdem', [['cim', 'Cimbuří'], ['kra', 'Cimbuří na krakorcích'], ['hra', 'Hrázděné patro'], ['zde', 'Zděné patro']]],
  z: ['Znak', [['ne', 'Bez znaku'], ['kam', 'Kamenný znak'], ['pra', 'Prapory']]],
};
const ZB = { t: 'dve', f: 'kruh', s: 'str', v: 'str', p: 'sik', j: 'pul', u: 'dub', d: 'lom', q: 'stej', n: 'bez', r: 'ano', h: 'cim', e: 'zad', k: 'tas', i: 'ne', o: 'str', l: 'vla', b: 'ne', w: 'ne', g: 'cim', z: 'kam' };
const H0 = 4.6, ZP = 2.8, PR = 1.55, DV = { mal: 4.3, str: 5, vel: 5.8 }, JV = { mal: 5.6, str: 6.3, vel: 7 }, VD = { niz: 8.8, str: 11, vys: 13.5, obr: 16.5 }, VJ = { niz: 9.6, str: 12, vys: 15, obr: 18.5 }, VP = { niz: 6.4, str: 7.4, vys: 8.6, obr: 10 };
/** věž brány zapsaná jako recept samostatné věže */
const vezB = R => ({ t: R.t === 'vez' ? 'obd' : R.f, s: R.t === 'vez' ? JV[R.s] : DV[R.s], v: R.t === 'vez' ? VJ[R.v] : VD[R.v], p: R.t === 'vez' ? 'rov' : R.p, d: R.d, q: R.t === 'vez' ? 'stej' : R.q, n: R.n, r: R.r, h: R.h, u: 'nic', e: R.e, k: R.k, o: R.o, a: 'ne', w: R.w, x: 'ne', i: R.i, z: R.t === 'vez' || R.z === 'pra' ? R.z : 'ne', l: R.l, b: R.t === 'vez' ? 'ne' : R.b });
const krytaB = R => R.g === 'hra' || R.g === 'zde';
function jdeB(R, f, k) {
  const pru = R.t === 'pru'; if (f === 'f' || f === 'p') return R.t === 'dve'; if (f === 'g') return R.t !== 'vez' && (!['hra', 'zde'].includes(k) || R.v !== 'niz' || pru);
  if (f === 's') return !pru || k === 'str'; if (f === 'n') return k === 'bez' || pru || R.t === 'vez' || R.f === 'ctv';
  if (pru) { if (['h', 'e', 'i', 'w', 'l'].includes(f)) return false; if (f === 'k') return krytaB(R); return true; }
  if (f === 'k') return R.e !== 'zad' && R.e !== 'kam' || (R.t === 'dve' && krytaB(R)); if (f === 'z' && k === 'kam') return true; if (['h', 'e', 'i', 'w'].includes(f)) return jdeVez(vezB(R), f, k); return true;
}
const cistiB = cistic(BRANA, ZB, 'brana', R => {
  if (R.t === 'pru') Object.assign(R, { f: 'kruh', p: 'sik', s: 'str', h: 'cim', e: 'zad', i: 'ne', w: 'ne', l: 'vla' }); else { const c = ocisti(vezB(R)); for (const f of ['n', 'h', 'e', 'i', 'w']) R[f] = c[f]; if (R.t === 'vez') Object.assign(R, { f: 'ctv', p: 'rov', g: 'cim' }); else if (krytaB(R) && R.v === 'niz') R.g = 'cim'; } return R;
});
/** rozměry, podle kterých se brána staví, přichytává a počítá v cestách */
export function miryB(R) {
  if (R.t === 'vez') { const d = JV[R.s], w = d * 1.25; return { hp: w / 2, zz: ZP - d, kon: w / 2 - .4, pul: w / 2, zp: ZP, H: VJ[R.v] }; }
  if (R.t === 'pru') return { hp: 2.95, zz: -1.9, kon: 2.55, pul: 2.95, zp: ZP, H: R.g === 'hra' ? Math.max(6.3, VP[R.v] - 1) : VP[R.v] + (R.g === 'kra' ? .5 : R.g === 'zde' ? 1.2 : 0) };
  const r = DV[R.s] / 2, ep = { rov: 0, sik: .3, mas: .63 }[R.p], X = r + Math.max(1.85, 1.62 + ep); return { hp: X - r + .3, zz: -2.8, kon: X + r - .55, pul: X + r, zp: 1 + r + ep, r, X, ep, H: { cim: 7.3, kra: 7.9, hra: 6.3, zde: 9 }[R.g] };
}
/** obyčejná brána má věže 5,6 m od středu, brána z návrháře podle velikosti */
export const konecBrany = b => b.v > 1 ? miryB(recept(b.v)).kon : 5.6;
/** výška klenby ve vzdálenosti x od osy */
const klenba = { pul: x => 2.15 + Math.sqrt(Math.max(0, PR * PR - x * x)), lom: x => { const R = PR * 1.45, e = R - PR; return 1.8 + Math.sqrt(Math.max(0, R * R - (Math.abs(x) + e) ** 2)); }, seg: x => { const h = .8, R = (PR * PR + h * h) / (2 * h); return 2.75 + Math.sqrt(Math.max(0, R * R - x * x)) - (R - h); } };

function prujezd(b, R, M, L, t) {
  const g = b.g.base, Y = klenba[R.j], sp = Y(PR), { hp, zz } = M, n = 14, xs = Array.from({ length: n + 1 }, (_, i) => -PR * Math.cos(Math.PI * i / n)), top = Y(0);
  for (const s of [1, -1]) { const z = s > 0 ? ZP : zz, qd = (x0, x1, a0, a1, y1) => { const p = [V(x0, a0, z), V(x1, a1, z), V(x1, y1, z), V(x0, y1, z)], u = p.map(k => [k.x * s, -k.y]), r = s > 0 ? [0, 1, 2, 3] : [1, 0, 3, 2]; g.quad(...r.map(k => p[k]), L, t, { uv: r.map(k => u[k]) }); }; qd(-hp, -PR, -4, -4, H0); qd(PR, hp, -4, -4, H0); for (let i = 0; i < n; i++) { qd(xs[i], xs[i + 1], Y(xs[i]), Y(xs[i + 1]), H0); const a = xs[i], c = xs[i + 1]; g.at((a + c) / 2, (Y(a) + Y(c)) / 2, z + s * .05, 0, () => g.box(0, -.04, 0, Math.hypot(c - a, Y(c) - Y(a)) + .03, .42, .18, Q, g.r.range(.97, 1.12), { skip: '-' }), 0, Math.atan2(Y(c) - Y(a), c - a)); }
    for (const e of [-1, 1]) for (let i = 0, m = Math.round(sp / .45); i < m; i++) g.box(e * (PR + (i % 2 ? .3 : .22)), i * sp / m, z - s * .04, i % 2 ? .6 : .44, sp / m - .02, .28, Q, g.r.range(.95, 1.1), { skip: '-' }); }
  for (let i = 0; i < n; i++) { const a = xs[i], c = xs[i + 1]; g.quad(V(c, Y(c), ZP), V(a, Y(a), ZP), V(a, Y(a), zz), V(c, Y(c), zz), L, .78); }
  for (const e of [-1, 1]) { const p = [V(e * PR, -.6, ZP), V(e * PR, -.6, zz), V(e * PR, sp, zz), V(e * PR, sp, ZP)], o = [V(e * hp, -4, ZP), V(e * hp, -4, zz), V(e * hp, H0, zz), V(e * hp, H0, ZP)], i = [1, 0, 3, 2], u = o.map(k => [-k.z * e, -k.y]); e < 0 ? g.quad(...p, L, .85) : g.quad(...i.map(k => p[k]), L, .85); e > 0 ? g.quad(...o, L, t, { uv: u }) : g.quad(...i.map(k => o[k]), L, t, { uv: i.map(k => u[k]) }); const w = hp - PR; g.box(e * (PR + w / 2), H0 - .03, (ZP + zz) / 2, w, .03, ZP - zz, Q, .9); }
  g.box(0, -3, (ZP + zz) / 2, PR * 2 + .1, 3.05, ZP - zz + .4, 'cobble', .95);
  // mříž a vrata
  const z = 1.75, y0 = b.shut ? .28 : Math.min(top - .95, 2.8), BX = [-1.4, -1, -.6, -.2, .2, .6, 1, 1.4]; for (const x of BX) { g.beam([x, y0, z], [x, Math.max(y0 + .1, Y(x) + .1), z], .07, .07, W, .8); g.at(x, y0, z, 0, () => g.lathe([[0, -.22], [.05, 0]], 4, 'iron', 1.2)); } for (let y = y0 + .28; y < top; y += .58) { let x = PR; while (x > .2 && Y(x) < y) x -= .05; g.beam([-x, y, z], [x, y, z], .08, .07, 'iron'); }
  const kov = R.u === 'kov', vh = top - .06; for (const e of [-1, 1]) g.at(e * (PR - .02), .05, .5, b.shut ? e > 0 ? Math.PI : 0 : e > 0 ? HP + .12 : HP - .12, () => { g.box(.765, 0, 0, 1.53, vh, .12, P, kov ? .62 : .88, { grain: 'y', skip: '-' }); const A = kov ? [.25, .8, 1.35, 1.9, 2.45, 3] : [.4, 1.5, 2.6]; for (const q of A) for (const s of [.07, -.07]) { g.box(.73, q, s, 1.4, kov ? .13 : .1, .025, 'iron', kov ? .9 : 1.1, { skip: '-' }); if (kov) for (let i = 0; i < 5; i++) g.box(.17 + i * .28, q + .035, s * 1.24, .06, .06, .03, 'iron', 1.5, { skip: '-' }); } if (kov) for (const x of [.06, 1.47]) for (const s of [.07, -.07]) g.box(x, 0, s, .1, vh, .025, 'iron', .9, { skip: '-' }); });
  for (const e of [-1, 1]) { F.torch(g, e * 1.98, 2.3, ZP + .02, 0); b.light(e * 1.98, 2.9, ZP + .7, { k: .8, fl: 1 }); }
}
/** patro nad průjezdem mezi podlahou a výškou H: zdi, podlaha a naviják mříže */
function patro(b, R, M, L, t) {
  const g = b.g.up1, { hp, zz, H } = M, w = 2 * hp, d = ZP - zz, zc = (ZP + zz) / 2, h = H - H0, th = .6, Li = L === 'plaster' || L === 'oprany' ? 'plaster' : L, [ow, oh0, typ] = OK[R.o];
  for (const [a, l, r] of [[0, w, ZP], [HP, d, hp], [Math.PI, w, -zz], [-HP, d, hp]]) g.at(0, 0, a % Math.PI ? zc : 0, a, () => { const p = [V(-l / 2, H0, r), V(l / 2, H0, r), V(l / 2, H, r), V(-l / 2, H, r)], q = [V(l / 2 - th, H0, r - th), V(-l / 2 + th, H0, r - th), V(-l / 2 + th, H, r - th), V(l / 2 - th, H, r - th)]; g.quad(...p, L, t, { uv: p.map(k => [k.x, -k.y]) }); g.quad(...q, Li, .9); g.quad(p[3], p[2], q[3], q[2], Q, .9);
    if (a % Math.PI) return; const predek = !a, y2 = H - 1.55, O = []; if (h > 3.4) { for (const x of [-.95, .95]) O.push([x, H - .45 - oh0, ow, oh0, typ]); } if (!(predek && R.z === 'kam')) { if (h < 3.4 || R.o === 'str') O.push([0, h < 2 ? 4.95 : 5.05, .14, h < 2 ? .8 : 1.1, 'str']); } else if (h <= 3.4 && hp > 2.8) for (const x of [-2.05, 2.05]) O.push([x, h < 2 ? 4.95 : 5, .14, h < 2 ? .8 : 1.05, 'str']); for (const [x, y, a1, b1, ty] of O) if (y + b1 < H - .15 && y > H0 + .25) okno(g, x, y, a1, b1, { z: r - .02, typ: ty }); });
  g.box(0, H0 - .02, zc, w - .2, .1, d - .2, P, .95, { grain: 'x' }); navijak(b, zc);
  if (R.z === 'kam') relief(g, 0, 4.78, ZP - .02, .84);
}
function navijak(b, zc) { const k = b.g.int1; k.push(0, H0 + .09, 0); k.at(-1.1, .9, 1.55, 0, () => k.cyl(.14, .14, 2.2, 10, W, 1), 0, -HP); for (const e of [-1.05, 1.05]) k.box(e, 0, 1.55, .12, 1.1, .5, W); F.table(k, -.5, 0, zc - .6, 0, 1.2, .7); F.candle(k, -.5, .76, zc - .6); F.mug(k, -.2, .76, zc - .5); F.stool(k, -.5, 0, zc); F.chest(k, 1.3, 0, zc - .5, -HP, .9); k.pop(); }
/** co je nahoře nad průjezdem */
function vrsek(b, R, M, L, t) {
  const g = b.g.roof, { hp, zz, H } = M, w = 2 * hp, d = ZP - zz, zc = (ZP + zz) / 2, pru = R.t === 'pru', [, KL, kt] = KRYTINA[R.k]; if (!krytaB(R)) {
    const e = R.g === 'kra' ? .5 : 0, typ = ['stri', 'vlas'].includes(R.h) ? R.h : '', C = (x, z, ry, l, n) => g.at(x, H + .1, z, ry, () => g.at(-l / 2, 0, 0, 0, () => cimburi(g, l, L, t, { typ, n, th: .45, pas: .7 }))); g.box(0, H - .12, zc + e / 2, w, .24, d + e, Q, 1, { skip: '-' }); if (e) g.at(-hp, H - .1, ZP, 0, () => krakorce(g, w, 0, e, { n: Math.round(w / .8) })); const n = Math.max(3, Math.round(w / 1.5)); C(0, ZP + e - .225, 0, w, n); C(0, zz + .225, Math.PI, w, n); if (pru) for (const s of [-1, 1]) C(s * (hp - .225), zc, s * HP, d - .9, 2); return H + 2;
  }
  let y = H, o = 0; if (R.g === 'hra') { o = pru ? .35 : .3; const ww = pru ? w + .7 : w; g.box(0, H - .1, zc, w, .2, d, Q, .95, { skip: '-' }); g.at(0, 0, zc, 0, () => hrazdeni(g, ww, d + 2 * o, H + .12, 2.5, { t: '#efe6cf' })); y = H + 2.62; } else g.box(0, H - .1, zc, w + (pru ? .24 : 0), .2, d + .24, Q, 1.04, { skip: '-' });
  const W2 = w + (pru ? 2 * (o || .1) : 0), D = d + 2 * (o || .1), v = D / 2 * 1.25; g.at(0, y + .05, zc, 0, () => { if (pru) valba(g, Math.max(W2, D + .01), D, v, KL, kt, { ov: .45, zv: .4, hr: 2.2 }); else { const ov = .45, r = s => q => { const yy = v * (1 - q), zq = s * q * (D / 2 + ov); return s > 0 ? [V(-hp, yy, zq), V(hp, yy, zq), V(hp, yy, 0), V(-hp, yy, 0)] : [V(hp, yy, zq), V(-hp, yy, zq), V(-hp, yy, 0), V(hp, yy, 0)]; }; for (const s of [1, -1]) svah(g, r(s), Math.hypot(v, D / 2), KL, kt); g.box(0, v - .03, 0, w, .13, .24, KL === 'tiles' ? 'tiles' : KL === 'plain' ? KL : 'iron', KL === 'plain' ? kt : .8); for (const s of [-1, 1]) { const p = [V(s * hp, 0, D / 2), V(s * hp, 0, -D / 2), V(s * hp, v, 0)]; g.poly(s > 0 ? p : p.reverse(), P, .7); } } }); return y + v;
}
/** jedna rovná plocha střechy po řadách */
function svah(g, f, S, L, t) { const step = { tiles: .2, bridlice: 1 / 3, shingles: .25 }[L] || .3, m = Math.max(3, Math.round(S / step)), l = f(1)[0].distanceTo(f(1)[1]); for (let j = 0; j < m; j++) { const A = f(j / m), B = f((j + 1) / m), n = V().crossVectors(B[1].clone().sub(B[0]), A[3].clone().sub(B[0])).normalize().multiplyScalar(.055), a = B[0].clone().add(n), c = B[1].clone().add(n); g.quad(a, c, A[2], A[3], L, t, { uv: [[0, (j + 1) * step - .003], [l, (j + 1) * step - .003], [l, j * step], [0, j * step]] }); g.quad(B[0], B[1], c, a, L, .42); } const A = f(0), B = f(1); g.quad(B[1], B[0], A[3], A[2], P, .55); }

export function postavBranu(b, R) {
  const M = miryB(R), { base, up1, roof } = b.g, [, L, t] = ZDIVO[R.d], [, Lq, tq] = ZDIVO[R.q] || ZDIVO[R.d], { hp, zz } = M, vez = R.t === 'vez'; b.floors = 2; b.vrch = 0; for (const g of [base, up1, roof]) g.omi = 1;
  prujezd(b, R, M, vez || R.t === 'pru' ? Lq : L, vez || R.t === 'pru' ? tq : t);
  if (vez) { const zc = (ZP + zz) / 2; for (const g of Object.values({ base, up1, int1: b.g.int1, roof })) g.push(0, 0, zc); postav(b, vezB(R), { h0: H0, dole: 1 }); for (const g of [base, up1, b.g.int1, roof]) g.pop(); pasek(up1, hp, zz, H0, Q); if (R.n === 'kva') base.at(0, 0, zc, 0, () => narozi(base, 2 * hp, ZP - zz, 2 * hp, ZP - zz, -.6, H0 - .02, .97)); }
  else {
    patro(b, R, M, L, t); b.vrch = vrsek(b, R, M, L, t); if (R.t === 'pru') { pasek(up1, hp, zz, H0 - .02, Q); if (R.n === 'kva') for (const [g, a, c] of [[base, -.6, H0 - .03], [up1, H0 + .17, M.H - .15]]) g.at(0, 0, (ZP + zz) / 2, 0, () => narozi(g, 2 * hp, ZP - zz, 2 * hp, ZP - zz, a, c, .97)); if (R.z === 'pra') for (const e of [-1, 1]) prapor(up1, e * 2.35, M.H - .5, ZP, .72, 1.7); }
    else { const T = vezB(R); for (const e of [-1, 1]) { for (const g of [base, up1, roof]) g.push(e * M.X, 0, 1); postav(b, T, { h0: H0, pata: .6 }); for (const g of [base, up1, roof]) g.pop(); } }
  }
  if (R.b === 'ano' && R.t !== 'dve') for (const e of [-1, 1]) zelen(base, e < 0 ? -hp : PR + .55, e < 0 ? -PR - .55 : hp, () => ZP, e < 0 ? 4.5 : 3, 160);
  // kde se stojí a chodí
  const x0 = 1.42, x1 = M.pul + (M.ep ? .2 : 0), z0 = zz, z1 = M.zp; for (const e of [-1, 1]) b.solid.push([e * (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0]); const zs = Math.max(4, M.zp + .75); for (const e of [-1, 1]) b.spot(e * 2.4, 0, zs, 0, 'guard', { out: 1 }); b.door = [0, 3.4, 0, 5.0]; b.gate = [2.6, Math.max(10, 2 * (1.9 - zz), 2 * (M.zp + .8))]; b.yard = 0; b.snap = 1; b.roadThrough = 1; if (b.lv) moatParts(b);
}
const pasek = (g, hp, zz, y, L) => { const d = ZP - zz, c = (ZP + zz) / 2; for (const [x, z, w, e] of [[0, ZP + .03, 2 * hp + .2, .14], [0, zz - .03, 2 * hp + .2, .14], [-hp - .03, c, .14, d + .2], [hp + .03, c, .14, d + .2]]) g.box(x, y, z, w, .17, e, L, 1.05, { skip: '-' }); };

export function cenaBrany(R) {
  const z = ZDIVO[R.d], o = { drevo: 7, kamen: 0, nastroje: 3, grose: 20 }, v = { niz: .8, str: 1, vys: 1.2, obr: 1.5 }[R.v]; if (R.t === 'pru') { o.kamen = 20 * z[3] * v; o.grose = 14; o.nastroje = 2; } else { const c = cenaVeze(vezB(R)), dve = R.t === 'dve'; o.kamen += (c.kamen || 0) * (dve ? 1.8 : 1.05) + (dve ? 7 * z[3] : 0); o.drevo += (c.drevo || 0) * (dve ? 1.1 : 1.05); o.grose += (c.grose || 0); }
  if (R.t !== 'vez') { if (R.g === 'kra') o.kamen += 2; if (R.g === 'zde') o.kamen += 4 * z[3]; if (R.g === 'hra') o.drevo += 7; if (krytaB(R)) { o.drevo += 4; o.grose += KRYTINA[R.k][3] * .5; } } if (R.t !== 'vez') o.grose += R.z === 'kam' ? 5 : R.z === 'pra' ? 3 : 0; if (R.u === 'kov') { o.nastroje += 2; o.grose += 8; } o.grose += z[5] * (R.t === 'pru' ? 1 : .4); return Object.fromEntries(Object.entries(o).map(([a, b]) => [a, Math.round(b)]).filter(q => q[1] > 0));
}
/** kolik vydrží vrata proti beranidlu a sekerám; obyčejná brána má 520 */
export const pevnostVrat = R => R.u === 'kov' ? 680 : 520;
STAV.brana = {
  VOLBY: BRANA, ZAKLAD: ZB, jde: jdeB, cisti: cistiB, cena: cenaBrany, postav: postavBranu, odolnost: pevnostVrat, zeStare: v => cistiB({ d: 'kva', s: 'mal', v: 'niz', e: v === 1 ? 'spi' : 'zad', z: 'kam' }),
  def: (d, v) => { const R = recept(v), M = miryB(R); return Object.assign(Object.create(d), { n: 'Vlastní brána', v: 1, w: Math.round((2 * M.pul + .4) * 10) / 10, d: Math.round((2 * Math.max(M.zp, -M.zz) + 1) * 10) / 10, t: 'Brána podle vlastního návrhu.' }); },
  KARTY: [['tvar', 'Tvar', ['t', 'f', 's', 'v', 'p']], ['pru', 'Průjezd', ['j', 'u', 'g', 'z']], ['zdi', 'Zdi', ['d', 'q', 'n', 'r', 'o']], ['vrs', 'Vršek', ['h', 'e', 'k', 'i', 'l']], ['ozd', 'Ozdoby', ['w', 'b']]], FOTO: { t: '', g: '', f: '', h: 'vrsek', e: 'vrsek', j: 'dole', u: 'dole' },
  jm: { karta: 'Navrhnout bránu', okno: 'Vlastní brána', prest: 'Přestavba brány', skladej: 'Skládej bránu z dílů.', moje: 'Moje brána', nahoda: 'Náhodná brána', vzory: 'Předlohy podle hradů a zámků', ceho: 'brány' }, pamet: ['brana', 'brany'], foto: 0,
  info: R => [`Vrata vydrží ${pevnostVrat(R)}. Hlídají dva strážní.`, 'Hlídají dva strážní.'], ram: R => [miryB(R).pul + 1, R.t === 'pru' ? miryB(R).H : vezB(R).v],
};
STAV.brana.VZORY = [
  ['Křivoklát', { t: 'dve', f: 'kruh', s: 'mal', v: 'str', p: 'sik', j: 'lom', d: 'bil', q: 'pis', h: 'pro', e: 'str', k: 'tas', o: 'mal', l: 'mak', g: 'kra', z: 'kam' }],
  ['Karlštejn', { t: 'vez', s: 'mal', v: 'niz', j: 'lom', d: 'okr', q: 'lom', n: 'kva', r: 'bez', h: 'pod', e: 'val', k: 'bri', o: 'mal', l: 'mak', z: 'kam' }],
  ['Pernštejn', { t: 'vez', s: 'str', v: 'niz', j: 'lom', d: 'opr', q: 'stej', n: 'kva', r: 'bez', h: 'pro', e: 'val', k: 'hne', o: 'mal', l: 'mak', z: 'kam' }],
  ['Czocha', { t: 'pru', v: 'str', j: 'pul', d: 'lom', n: 'kva', o: 'mal', g: 'hra', k: 'tas', z: 'kam' }],
  ['Kost', { t: 'vez', s: 'vel', v: 'str', j: 'seg', d: 'pis', n: 'kva', h: 'pro', e: 'str', k: 'sin', o: 'kri', l: 'mak', z: 'kam' }],
  ['Kokořín', { t: 'pru', v: 'vys', j: 'lom', d: 'pis', n: 'kva', g: 'kra', o: 'str', z: 'kam' }],
  ['Italský hrad', { t: 'dve', f: 'ctv', s: 'str', v: 'vys', p: 'rov', j: 'pul', d: 'cih', h: 'vlas', g: 'cim', o: 'obl', l: 'vla', z: 'pra' }],
  ['Přímořská pevnost', { t: 'dve', f: 'kruh', s: 'vel', v: 'str', p: 'mas', j: 'seg', u: 'kov', d: 'kva', h: 'cim', g: 'kra', o: 'str', l: 'vla', z: 'kam' }],
  ['Pražská věž', { t: 'vez', s: 'vel', v: 'vys', j: 'lom', d: 'kva', n: 'kva', h: 'pro', e: 'str', k: 'bri', o: 'got', w: 'ano', l: 'mak', z: 'kam' }],
  ['Pohádková brána', { t: 'dve', f: 'osm', s: 'str', v: 'vys', p: 'sik', j: 'lom', d: 'bil', h: 'pro', e: 'str', k: 'bri', o: 'got', g: 'zde', l: 'vla', z: 'pra' }],
].map(([n, o]) => [n, kod(cistiB(o))]);
STAV.brana.nahodna = (r = Math.random) => { const J = L => L[Math.floor(r() * L.length)], R = {}; for (const f in BRANA) R[f] = J(BRANA[f][1])[0]; if (r() < .6) R.q = 'stej'; if (r() < .5) R.d = J(['lom', 'kva', 'pis', 'vap', 'opr', 'bil']); R.w = r() < .15 ? 'ano' : 'ne'; R.b = r() < .2 ? 'ano' : 'ne'; if (R.p === 'rov' && r() < .5) R.p = 'sik'; return cistiB(R); };
