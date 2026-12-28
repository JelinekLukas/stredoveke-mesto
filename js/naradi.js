// Nástroje a zbraně do ruky. Leží v dlani: úchop v počátku, osa z dopředu podél násady,
// y vzhůru, x do strany. Ostří sekery míří dolů (-y). Rozměry jsou v metrech.
import { lerp } from './util.js';

const TMAVE = [.36, .36, .38], KOV = [.56, .57, .60], OSTRI = [1.0, 1.02, 1.06], MOSAZ = [.95, .62, .24], JASAN = '#a98558', DUB = '#7d5a38', KUZE = '#4e2f1d';
/** násada: mírně prohnutá, v úchopu ohmataná (tmavší) */
export function nasada(g, lo, a, b, r = .016, o = {}) {
  const n = 7, P = [], R = []; for (let i = 0; i < n; i++) { const q = i / (n - 1), l = lerp(a, b, q); P.push([0, Math.sin(q * Math.PI * 1.7) * (o.ohyb ?? .006), l]); R.push([r * (o.sirka ?? .86) * (i ? 1 : 1.12), r * (i ? 1 : 1.18)]); }
  g.tube(P, R, lo ? 5 : 10, 'wood', o.barva || JASAN, { n: lo ? 3 : 12, ts: q => { const l = Math.abs(lerp(a, b, q)); return shade(o.barva || JASAN, l < .13 ? .78 : 1); } });
}
const shade = (h, k) => { const n = parseInt(h.slice(1), 16), f = c => Math.pow((c & 255) / 255, 2.2) * 1.38 * k; return [f(n >> 16), f(n >> 8), f(n)]; };
/** plochý kovaný tvar: průřezy {n (dolů), a, b (podél), x (půltloušťka), v (vyklenutí), t} */
const deska = (g, q, S, m = 5, o = {}) => g.loft(S.map(({ n, a, b, x, v = 0 }) => { const r = []; for (let i = 0; i < m; i++) { const s = i / (m - 1); r.push(q(lerp(a, b, s), n + v * (1 - (2 * s - 1) ** 2), x)); } for (let i = m - 1; i >= 0; i--) { const s = i / (m - 1); r.push(q(lerp(a, b, s), n + v * (1 - (2 * s - 1) ** 2), -x)); } return r; }), 'forged', S.map(s => s.t || TMAVE), { crease: .82, ...o });

export function hlavaSekery(g, lo, q, k = 1) {
  const S = [[-.036, -.022, .022, .012], [-.032, -.028, .028, .0175], [0, -.030, .030, .0205], [.022, -.028, .029, .0175], [.044, -.027, .031, .0105], [.078, -.036, .038, .0070], [.112, -.056, .046, .0050, .004], [.136, -.074, .053, .0040, .010], [.1365, -.0743, .0532, .0040, .010, OSTRI], [.158, -.090, .060, .0005, .016, OSTRI]];
  deska(g, q, S.map(([n, a, b, x, v = 0, t = TMAVE]) => ({ n: n * k, a: a * k, b: b * k, x: x * (k > 1 ? 1 : k), v: v * k, t })), lo ? 3 : 7);
}
export const sekera = (g, lo, bok) => { nasada(g, lo, -.40, .485, .0165, { ohyb: .010 }); hlavaSekery(g, lo, bok ? (l, n, t) => [n, t, .44 + l] : (l, n, t) => [t, -n, .44 + l], 1.08); if (!lo) bok ? g.box(0, -.004, .474, .024, .008, .02, 'forged', TMAVE, { skip: '-' }) : g.box(0, -.012, .474, .008, .024, .024, 'forged', TMAVE, { skip: '-' }); };
export function kladivo(g, lo) {
  nasada(g, lo, -.12, .325, .0145); const sq = (n, a, b, c) => [[-a, n, .3 - b + c], [-a + c, n, .3 - b], [a - c, n, .3 - b], [a, n, .3 - b + c], [a, n, .3 + b - c], [a - c, n, .3 + b], [-a + c, n, .3 + b], [-a, n, .3 + b - c]];
  g.loft([sq(-.074, .017, .017, .006), sq(-.070, .021, .021, .007), sq(-.050, .021, .021, .007), sq(-.040, .016, .016, .006), sq(-.022, .017, .019, .004), sq(.022, .018, .021, .004), sq(.034, .015, .017, .004), sq(.076, .018, .004, .001)], 'forged', [OSTRI, KOV, TMAVE, TMAVE, TMAVE, TMAVE, TMAVE, KOV], { crease: .8 });
}
export function krumpac(g, lo) {
  nasada(g, lo, -.42, .545, .0185, { sirka: .92, ohyb: .004 }); const P = [[0, .315, .385], [0, .235, .452], [0, .12, .508], [0, 0, .525], [0, -.12, .508], [0, -.235, .452], [0, -.33, .375]];
  g.tube(P, [[.0015, .0015], [.0105, .009], [.0165, .013], [.024, .019], [.0165, .013], [.012, .009], [.019, .002]], lo ? 4 : 8, 'forged', TMAVE, { n: lo ? 6 : 18, up: [1, 0, 0], sq: .62, ts: q => q < .1 || q > .92 ? OSTRI : q < .16 || q > .86 ? KOV : TMAVE });
  g.loft([-1, 1].map(s => [[-.027, .030 * s, .497], [.027, .030 * s, .497], [.027, .030 * s, .553], [-.027, .030 * s, .553]]), 'forged', TMAVE, { crease: .9 });
}
export function motyka(g, lo) {
  nasada(g, lo, -.52, 1.06, .0165, { ohyb: .008 }); g.tube([[0, 0, .985], [0, 0, 1.085]], [[.0215, .0215], [.0225, .0225]], lo ? 6 : 12, 'forged', TMAVE);
  g.tube([[0, -.008, 1.065], [0, -.030, 1.082], [0, -.062, 1.078]], [[.011, .008], [.012, .006], [.022, .005]], lo ? 4 : 7, 'forged', TMAVE, { n: lo ? 2 : 6, up: [1, 0, 0] });
  deska(g, (l, n, t) => [l, -n, 1.079 - n * .28 - n * n * 1.1 + t], [{ n: .050, a: -.020, b: .020, x: .0045 }, { n: .070, a: -.052, b: .052, x: .0038 }, { n: .115, a: -.062, b: .062, x: .0032 }, { n: .175, a: -.069, b: .069, x: .0026, v: .004 }, { n: .1755, a: -.069, b: .069, x: .0026, v: .004, t: OSTRI }, { n: .205, a: -.071, b: .071, x: .0004, v: .008, t: OSTRI }], lo ? 3 : 7);
}
/** srp: hřbet po oblouku, vnitřní hrana nabroušená */
export function srp(g, lo) {
  const M = (l, x, h = 0) => [x, -l * .39 + h, l * .92]; g.tube([M(-.075, 0), M(-.05, 0), M(.02, 0), M(.075, 0), M(.10, 0)], [[.013, .013], [.0175, .0175], [.0145, .0155], [.0165, .0165], [.0125, .0125]], lo ? 5 : 10, 'wood', DUB, { n: lo ? 3 : 10 }); g.tube([M(.090, 0), M(.112, 0)], [[.0155, .0155], [.0135, .0135]], lo ? 5 : 10, 'forged', TMAVE);
  const A = [[.105, .000], [.150, .018], [.205, .055], [.265, .082], [.330, .085], [.395, .060], [.440, .010], [.452, -.055], [.430, -.120], [.385, -.172]], n = lo ? 9 : 26, S = [], t = [], at = q => { const x = q * (A.length - 1), i = Math.min(A.length - 2, Math.floor(x)), f = x - i, p = A[Math.max(0, i - 1)], a = A[i], b = A[i + 1], c = A[Math.min(A.length - 1, i + 2)]; return [0, 1].map(k => .5 * (2 * a[k] + (b[k] - p[k]) * f + (2 * p[k] - 5 * a[k] + 4 * b[k] - c[k]) * f * f + (3 * a[k] - p[k] - 3 * b[k] + c[k]) * f ** 3)); };
  for (let i = 0; i <= n; i++) { const q = i / n, c = at(q), d = at(Math.min(1, q + .01)), e = at(Math.max(0, q - .01)), tx = d[0] - e[0], ty = d[1] - e[1], L = Math.hypot(tx, ty), nx = ty / L, ny = -tx / L, w = .006 + .020 * Math.sin(Math.min(1, q * 1.25 + .08) * Math.PI * .93) ** .8, th = .0036 * (1 - q * .7), P = (k, h) => M(c[0] + nx * w * k, c[1] + ny * w * k, h); S.push([P(0, th), P(.55, th * .8), P(1, 0), P(.55, -th * .8), P(0, -th)]); }
  const F = [], P = S.flat(), col = [TMAVE, KOV, OSTRI, KOV, TMAVE]; for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) { const a = i * 5 + j, b = i * 5 + (j + 1) % 5; F.push([a, b + 5, b], [a, a + 5, b + 5]); } g.mesh(P, F, 'forged', P.map((_, i) => col[i % 5]), { crease: .85 });
}
/** hrot kopí: tulej a listová čepel se žebrem; osa y vzhůru, začíná v 0 */
export function hrot(g, lo, h = .42, w = .031) {
  g.lathe([[.0185, 0], [.0195, .012], [.0165, .022], [.0135, h * .32], [.010, h * .42]], lo ? 6 : 12, 'forged', TMAVE); const S = [[.30, .22], [.37, .50], [.46, .92], [.54, 1], [.68, .78], [.84, .43], [.94, .17], [1, .0]]; const s = S.map(([y, k]) => { const a = w * k + .0006, t = .0085 * (1 - y * .75) + .0008; return [[a, y * h, 0], [a * .35, y * h, t * .62], [0, y * h, t], [-a * .35, y * h, t * .62], [-a, y * h, 0], [-a * .35, y * h, -t * .62], [0, y * h, -t], [a * .35, y * h, -t * .62]]; }), n = 8, F = [];
  for (let i = 0; i < s.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n; F.push([a, a + n, b], [b, a + n, b + n]); } g.mesh(s.flat(), F, 'forged', s.flatMap(() => [OSTRI, KOV, KOV, KOV, OSTRI, KOV, KOV, KOV]), { crease: .9 });
}
const HP = Math.PI / 2;
export const kopi = (g, lo, a, b) => { nasada(g, lo, a, b, .0145, { sirka: 1, ohyb: .003 }); g.at(0, 0, b - .03, 0, () => hrot(g, lo), HP); g.at(0, 0, a + .045, 0, () => g.lathe([[.0165, 0], [.0155, .05], [.004, .115], [0, .12]], lo ? 5 : 9, 'forged', TMAVE), -HP); };
/** halapartna: sekera, zadní hák a bodec na jednom kusu železa */
export function halapartna(g, lo, a, b) {
  nasada(g, lo, a, b, .0165, { sirka: .84, ohyb: .003, barva: DUB }); const q = (l, n, t) => [t, n, b - .16 + l];
  deska(g, q, [{ n: -.024, a: -.055, b: .055, x: .019 }, { n: 0, a: -.060, b: .060, x: .0215 }, { n: .024, a: -.055, b: .055, x: .017 }, { n: .045, a: -.050, b: .052, x: .0075 }, { n: .085, a: -.075, b: .064, x: .0052 }, { n: .125, a: -.125, b: .082, x: .0042, v: .006 }, { n: .1255, a: -.1255, b: .0822, x: .0042, v: .006, t: OSTRI }, { n: .152, a: -.150, b: .092, x: .0005, v: .012, t: OSTRI }], lo ? 3 : 7);
  g.tube([[0, -.018, b - .15], [0, -.070, b - .152], [0, -.120, b - .172], [0, -.158, b - .215]], [[.0085, .024], [.0065, .018], [.0055, .012], [.001, .001]], lo ? 4 : 6, 'forged', TMAVE, { n: lo ? 3 : 9, up: [1, 0, 0], ts: q => q > .75 ? OSTRI : TMAVE });
  g.at(0, 0, b - .11, 0, () => hrot(g, lo, .40, .020), HP); if (!lo) for (const s of [-1, 1]) g.box(s * .0155, -.007, b - .36, .004, .014, .34, 'forged', TMAVE, { skip: '-' });
}
export function palcat(g, lo) {
  nasada(g, lo, -.14, .40, .0145, { sirka: 1, barva: DUB, ohyb: 0 }); g.tube([[0, 0, -.15], [0, 0, -.12]], [[.020, .020], [.0165, .0165]], lo ? 6 : 10, 'forged', TMAVE); g.at(0, 0, .37, 0, () => { g.lathe([[.0185, 0], [.0225, .012], [.0205, .03], [.0205, .15], [.0235, .162], [.016, .178], [.006, .20], [0, .203]], lo ? 7 : 12, 'forged', KOV);
    for (let i = 0; i < 6; i++) g.at(0, 0, 0, i * Math.PI / 3, () => g.loft([[.028, .019, .0055], [.045, .040, .0052], [.082, .064, .0050], [.112, .050, .0048], [.150, .019, .0050]].map(([y, z, t], j, S) => [[-t, y, .012], [t, y, .012], [t * .55, y, z - .006], [0, y, z], [-t * .55, y, z - .006]]), 'forged', KOV, { crease: .85 })); }, HP);
}
/** selský kyj s hřeby */
export function kyj(g, lo) {
  g.tube([[0, 0, -.15], [0, .003, -.02], [.004, 0, .14], [0, .006, .32], [.006, .002, .48], [0, .004, .62], [.002, 0, .72], [0, 0, .745]], [[.021, .021], [.0165, .017], [.019, .020], [.027, .026], [.040, .038], [.049, .047], [.046, .045], [.020, .020]], lo ? 6 : 12, 'wood', DUB, { n: lo ? 6 : 22, ts: q => shade(DUB, q < .25 ? .72 : 1) });
  if (!lo) for (const [x, y, z, r] of [[.030, .018, .36, .013], [-.036, -.012, .52, .016]]) g.blob(x, y, z, r, r * .8, r * 1.3, 'wood', '#5f4227', 7); for (const l of [.44, .665]) g.tube([[0, .003, l - .011], [0, .003, l + .011]], [[l > .6 ? .050 : .039, l > .6 ? .048 : .037], [l > .6 ? .051 : .042, l > .6 ? .049 : .040]], lo ? 6 : 14, 'forged', TMAVE);
  for (let i = 0; i < (lo ? 6 : 13); i++) { const a = i * 2.4, l = .49 + (i % 4) * .046, c = Math.cos(a), s = Math.sin(a), r = .036 + (l - .48) * .06; g.tube([[c * r, s * r, l], [c * (r + .042), s * (r + .042), l + .004]], [[.0062, .0062], [.0006, .0006]], 5, 'forged', KOV); }
}
/** vidle z ohýbaného dřeva */
export function vidle(g, lo) {
  nasada(g, lo, -.56, .88, .0165, { ohyb: .009 }); const N = lo ? 4 : 12, s = lo ? 5 : 8; for (const x of [-1, 0, 1]) g.tube([[x * .006, 0, .80], [x * .055, .001, .875], [x * .112, .003, .955], [x * .118, .022, 1.08], [x * .104, .062, 1.225]], [[.0125, .0125], [.0125, .0125], [.0115, .0115], [.0095, .0095], [.0025, .0025]], s, 'wood', '#b3925f', { n: N });
  g.tube([[0, 0, .795], [0, 0, .835]], [[.0225, .0215], [.0245, .0215]], lo ? 6 : 11, 'leather', KUZE); g.tube([[-.108, .004, .945], [0, .002, .950], [.108, .004, .945]], [[.0068, .0068], [.0075, .0075], [.0068, .0068]], lo ? 4 : 7, 'wood', '#9c7c4e');
}
/** dřevěný rýč s okovanou hranou, jak je vídat na středověkých malbách */
export function ryc(g, lo) {
  nasada(g, lo, -.42, .36, .0175, { sirka: .95, ohyb: .004 }); g.tube([[-.068, .001, -.430], [-.03, 0, -.436], [.03, 0, -.436], [.068, .001, -.430]], [[.0135, .0135], [.0165, .0160], [.0165, .0160], [.0135, .0135]], lo ? 5 : 10, 'wood', JASAN, { n: lo ? 3 : 9 });
  const O = (l, w, t, h = 0) => { const p = [], m = lo ? 4 : 8; for (let i = 0; i <= m; i++) { const s = i / m * 2 - 1; p.push([s * w, h + t * Math.sqrt(1 - s ** 6 * .92) - s * s * .004, l]); } for (let i = m; i >= 0; i--) { const s = i / m * 2 - 1; p.push([s * w, h - t * Math.sqrt(1 - s ** 6 * .92) - s * s * .004, l]); } return p; };
  g.loft([O(.285, .017, .015), O(.315, .028, .016), O(.338, .070, .0155), O(.352, .090, .014), O(.44, .092, .011), O(.56, .091, .0085), O(.68, .080, .006)], 'wood', '#97744a', { crease: .7 });
  const H = (l, w, t) => O(l, w, t); g.loft([H(.565, .0955, .0118), H(.585, .0965, .0112), H(.655, .0915, .0095), H(.6555, .0915, .0095), H(.700, .078, .0052), H(.728, .054, .0028), H(.742, .026, .0014)], 'forged', [TMAVE, TMAVE, TMAVE, KOV, KOV, OSTRI, OSTRI], { crease: .55 });
  for (const s of [-1, 1]) { g.loft([.405, .57].map((l, i) => [[s * .086, .0125 - i * .002, l], [s * .0975, .008, l], [s * .0975, -.014, l], [s * .086, -.0175 + i * .003, l]]), 'forged', TMAVE, { crease: .9 }); if (!lo) for (const l of [.425, .50]) g.blob(s * .089, .013, l, .004, .003, .004, 'forged', KOV, 6); }
}
/** dlouhý luk: průřez do D, na koncích rohové koncovky; x = 0 je střed úchopu, tětiva vzadu */
export function luk(g, lo) {
  const P = [[0, -.175, -.68], [0, -.138, -.62], [0, -.020, -.42], [0, .046, -.2], [0, .060, 0], [0, .046, .2], [0, -.020, .42], [0, -.138, .62], [0, -.175, .68]]; g.tube(P, [[.0045, .005], [.0075, .008], [.0125, .011], [.0155, .013], [.0165, .0155], [.0155, .013], [.0125, .011], [.0075, .008], [.0045, .005]], lo ? 5 : 9, 'wood', '#b98a4e', { n: lo ? 8 : 26, up: [1, 0, 0] });
  g.tube([[0, .058, -.055], [0, .061, 0], [0, .058, .055]], [[.0185, .0165], [.0190, .0175], [.0185, .0165]], lo ? 5 : 11, 'leather', KUZE); if (!lo) for (const s of [-1, 1]) g.tube([[0, -.150, s * .642], [0, -.186, s * .700]], [[.0085, .0085], [.0035, .0035]], 7, 'glaze', '#d8c9a4'); g.beam([0, -.157, -.655], [0, -.157, .655], .0045, .0045, 'cloth', '#e8dcc0');
}
export const prut = (g, lo) => { g.tube([[0, 0, -.32], [0, .01, .2], [0, .06, 1.1], [0, .15, 2.0], [0, .235, 2.72]], [[.015, .015], [.0135, .0135], [.009, .009], [.0055, .0055], [.0022, .0022]], lo ? 4 : 8, 'wood', '#a88a55', { n: lo ? 4 : 14 }); g.beam([0, .235, 2.72], [0, -2.39, 1.42], .005, .005, 'cloth', '#efe8d6'); g.blob(0, -2.39, 1.42, .03, .045, .03, 'glaze', '#c4472f', lo ? 6 : 10); };
export function pochoden(g, lo) { nasada(g, lo, -.16, .5, .0175, { sirka: 1, barva: DUB, ohyb: .003 }); g.at(0, 0, .43, 0, () => { g.lathe([[.0215, 0], [.034, .02], [.044, .07], [.046, .13], [.036, .17], [0, .185]], lo ? 7 : 12, 'cloth', '#3a2a1c'); if (!lo) for (const y of [.035, .075, .115]) g.at(0, y, 0, 0, () => g.torus(.043, .006, 'cloth', '#2a1d13', 12), HP, .2); g.lathe([[.024, -.012], [.0235, .012]], lo ? 6 : 12, 'forged', TMAVE); }, HP); }
/** hůl s vyrostlou hlavicí (osa y) */
export const hul = (g, lo) => { g.tube([[0, .02, .10], [.006, .3, .075], [-.004, .62, .05], [0, .88, .032]], [[.0115, .0115], [.0125, .0125], [.0135, .0135], [.0145, .0145]], lo ? 5 : 9, 'wood', '#6d4d2f', { n: lo ? 3 : 10, up: [0, 0, 1] }); g.blob(0, .905, .03, .026, .023, .036, 'wood', '#6d4d2f', lo ? 6 : 11); g.at(0, 0, .102, 0, () => g.lathe([[.014, .015], [.0135, .05]], lo ? 5 : 9, 'forged', TMAVE), -.09); };
