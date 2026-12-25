// Stavby a doplňky pro hru Od osady k městu: tábor osadníků, staveniště, lešení a plameny.
import * as THREE from 'three';
import { Geo, V } from './kit.js';
import * as F from './props.js';
import { DEFS, proto } from './buildings.js';
import { clamp, lerp } from './util.js';

function tent(b, x, z, ry, col) {
  const g = b.g.base, W = 1.35, H = 1.95, L = 1.5, two = (a, q, c, d, t) => { g.quad(a, q, c, d, 'cloth', t); g.quad(q, a, d, c, 'cloth', t); }, P = (a, y, c) => V(a, y, c);
  g.at(x, 0, z, ry, () => {
    for (const s of [-1, 1]) { const n = 4; for (let i = 0; i < n; i++) { const z0 = lerp(-L, L, i / n), z1 = lerp(-L, L, (i + 1) / n), sg = i % 2 ? .93 : 1, m = [s * W * .52, H * .44], q = [s * W, .02], t = [0, H]; const f = (a, c) => s > 0 ? two(P(a[0], a[1], z1), P(a[0], a[1], z0), P(c[0], c[1], z0), P(c[0], c[1], z1), col) : two(P(a[0], a[1], z0), P(a[0], a[1], z1), P(c[0], c[1], z1), P(c[0], c[1], z0), col); f(q, m); f(m, t); } g.beam([s * W * 1.02, 0, L], [s * W * 1.5, -.15, L + .5], .03, .03, 'bark'); g.beam([0, H, L], [s * W * 1.5, 0, L + .5], .012, .012, 'cloth', .6); }
    g.poly([P(W, .02, -L), P(-W, .02, -L), P(0, H, -L)], 'cloth', col); g.poly([P(-W, .02, -L), P(W, .02, -L), P(0, H, -L)], 'cloth', col);
    two(P(-W, .02, L), P(-W * .55, .02, L + .1), P(-.08, H * .93, L), P(0, H, L), col); two(P(W * .55, .02, L + .1), P(W, .02, L), P(0, H, L), P(.08, H * .93, L), col);
    for (const e of [-L, L]) g.beam([0, -.2, e], [0, H + .22, e], .07, .07, 'bark'); g.beam([0, H, -L - .1], [0, H, L + .1], .06, .06, 'bark');
    for (const s of [-1, 1]) { g.box(s * .55, 0, -.2, .75, .12, 1.9, 'straw', .95); g.box(s * .55, .1, 0, .7, .05, 1.3, 'cloth', s > 0 ? '#5d6b3a' : '#7d2f2a'); }
  });
  const c = Math.cos(ry), s = Math.sin(ry); for (const k of [-.55, .55]) b.spot(x + k * c - .95 * s, .1, z - k * s - .95 * c, ry, 'sleep');
}
function tabor(b) {
  const g = b.g.base; F.cart(g, 5.6, 0, 3.6, -.5, 'sacks'); b.solid.push([5.6, 3.6, 1.8, 2.6]);
  tent(b, -4.6, -2.8, .55, '#cfc3a4'); tent(b, -1.4, -4, .18, '#b9a98a'); tent(b, 1.9, -4, -.2, '#d6cdb6'); tent(b, 5, -2.6, -.6, '#b7a27e');
  for (const [x, z] of [[-4.6, -2.8], [-1.4, -4], [1.9, -4], [5, -2.6]]) b.solid.push([x, z, 2.2, 2.4]);
  F.fire(g, 0, 0, .8, 1.5); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; g.blob(Math.sin(a) * .62, .06, .8 + Math.cos(a) * .62, .17, .13, .15, 'rock', 1.1, 7); } b.light(0, .9, .8, { k: 2, fl: 1 }); b.smoke(0, 1, .8, .7);
  g.log(-1.8, .2, .8, 1.9, .2, Math.PI / 2 + .1); g.log(1.8, .2, 1, 1.9, .2, Math.PI / 2 - .15); g.log(0, .2, 2.7, 2, .2);
  F.barrel(g, -5.6, 0, 2.2, .9); F.barrel(g, -4.8, 0, 2.6, .85); F.sack(g, -5.7, 0, 3.4, 1); F.sack(g, -5.1, 0, 3.6, .95, 1); F.chest(g, -3.7, 0, 3.4, .3); F.logsPile(g, 3.1, 0, 4.3, .2, 7, 4, 1, .1); F.bucket(g, -2.6, 0, 2.3);
  b.spot(-1.8, 0, .8, Math.PI / 2, 'sit', { out: 1 }); b.spot(1.8, 0, 1, -Math.PI / 2, 'sit', { out: 1 }); b.spot(0, 0, 2.7, Math.PI, 'sit', { out: 1 }); b.spot(-3.6, 0, 2.6, .3, 'talk', { out: 1 }); b.spot(3.2, 0, 3.3, Math.PI, 'stand', { out: 1 }); b.spot(-.9, 0, -1.2, 0, 'stand'); b.spot(1.3, 0, -1.1, 0, 'talk'); b.yard = 175;
}
DEFS.tabor = { n: 'Tábor osadníků', c: '', w: 15, d: 12, v: 1, home: 8, make: tabor, t: 'Stany, ohniště a vůz se zásobami. Tady všechno začíná.' };

const cache = new Map(), memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
/** hlavní těleso stavby [x, z, šířka, hloubka] */
export const body = b => { const s = b.proto.solid[0], d = b.def; return s && s[2] * s[3] > d.w * d.d * .2 ? s : [0, 0, d.w * .8, d.d * .8]; };
/** staveniště: vytyčené základy a hromady materiálu */
export const siteGeo = b => memo('s' + b.id + b.v, () => {
  const g = new Geo(b.id.length * 7 + 3), [x, z, w, d] = body(b), W = w / 2 + .5, D = d / 2 + .5, line = b.def.line;
  g.box(x, -1.2, z, w, 1.45, d, line ? 'ashlar' : 'rubble', .95); if (!line) g.box(x, .22, z, w - .7, .05, d - .7, 'dirt', 1);
  const c = [[-W, -D], [W, -D], [W, D], [-W, D]].map(([a, e]) => [a + x, e + z]); c.forEach(([a, e], i) => { g.beam([a, -.3, e], [a, .85, e], .07, .07, 'timber', 1.1); if (line) return; const [p, q] = c[(i + 1) % 4]; g.beam([a, .68, e], [p, .68, q], .018, .018, 'cloth', 1.3); });
  if (!line) { F.logsPile(g, x - W + 1.2, 0, z + D + .8, 0, 9, 5, 1.7, .11); for (let i = 0; i < 9; i++) g.box(x + W - 1.6 + (i % 3) * .52, Math.floor(i / 3) * .3, z + D + .7 + (i % 2) * .1, .48, .29, .4, 'ashlar', 1); }
  return g.build();
});
/** lešení kolem rozestavěné stavby */
export const scaffGeo = b => memo('l' + b.id + b.v + '^' + (b.lv || 0), () => {
  const g = new Geo(b.id.length * 5 + 1), [x, z, w, d] = body(b), H = clamp(b.proto.h * .72, 2.4, 10), W = w / 2 + 1, D = d / 2 + 1, lv = Math.max(1, Math.round(H / 2.1));
  for (const s of [-1, 1]) { const n = Math.max(1, Math.round(w / 2.8)), m = Math.max(1, Math.round(d / 2.8)); for (let i = 0; i <= n; i++) { const X = x + lerp(-W, W, i / n); g.beam([X, -.4, z + s * D], [X, H + .7, z + s * D], .1, .1, 'bark'); for (let l = 1; l <= lv; l++) g.beam([X, l * H / lv, z + s * D], [X, l * H / lv, z + s * (D - .85)], .07, .07, 'bark'); } for (let i = 1; i < m; i++) { const Z = z + lerp(-D, D, i / m); g.beam([x + s * W, -.4, Z], [x + s * W, H + .7, Z], .1, .1, 'bark'); }
    for (let l = 1; l <= lv; l++) { const y = l * H / lv; g.beam([x - W - .2, y, z + s * D], [x + W + .2, y, z + s * D], .08, .08, 'bark'); g.beam([x + s * W, y, z - D - .2], [x + s * W, y, z + D + .2], .08, .08, 'bark'); g.box(x, y + .04, z + s * (D - .42), w + 1.7, .05, .72, 'planks', 1, { grain: 'x', skip: '' }); }
    g.beam([x - W, 0, z + s * D], [x - W + 2.6, H, z + s * D], .06, .06, 'bark'); }
  F.ladder(g, x + W * .5, 0, z + D + .5, 0, H / lv + .5); return g.build();
});
