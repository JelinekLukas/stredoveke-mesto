// Katedrála: velká stavba na čtyři etapy. Stupeň b.lv: 0 základy, 1 zdi, 2 klenba a střecha, 3 věže.
import { V } from './kit.js';
import * as F from './props.js';
import { TAU, lerp } from './util.js';
import { DEFS, PL } from './buildings.js';
import { gothic, belfry, banner } from './buildings2.js';

const A = 'ashlar', W = 'timber', P = 'planks', HP = Math.PI / 2, Y = PL + .02, GOLD = '#d9a640';
const vs = a => a.map(q => V(...q));
/** výšky: ochoz bočních lodí, hlavní loď; X = líc bočních lodí, N = líc hlavní lodi, Z0 a Z1 = konce lodi, T = příčná loď */
const LO = 5.6, HI = 12, X = 8, N = 4.2, Z0 = -9, Z1 = 13, TZ = -4.6, TX = 9.6, TW = 6.4;

/** opěrák s fiálou */
function pier(g, x, z, ry, h, cap) { g.at(x, 0, z, ry, () => { g.box(0, -2.4, .45, .9, h + 2.4, 1, A, 1.03); g.box(0, h * .45, .5, 1.02, .16, 1.15, A, 1.12, { skip: '-' }); if (cap) { g.box(0, h, .45, .74, 1.1, .74, A, 1.1, { skip: '-' }); g.at(0, h + 1.1, .45, Math.PI / 4, () => g.lathe([[.55, 0], [.3, .7], [0, 1.7]], 4, A, 1.15)); } }); }
/** kruhové okno nad portálem */
function rose(g, y, z, r) {
  g.at(0, y, z, 0, () => { g.push(0, 0, 0, 0, HP); g.disc(r, .02, 32, 'glass', 1.35, { glow: 255, flag: 2 }); g.pop(); g.torus(r * 1.04, .17, A, 1.15, 32); g.torus(r * .34, .07, A, 1.1, 16); g.torus(r * .7, .06, A, 1.1, 24); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, s = Math.sin(a), c = Math.cos(a); g.beam([s * r * .34, c * r * .34, .05], [s * r, c * r, .05], .09, .09, A, 1.12); } });
}
/** jeřáb se šlapacím kolem, y = kde stojí */
function crane(g, x, y, z, ry, h) {
  g.at(x, y, z, ry, () => {
    for (const a of [-1, 1]) for (const c of [-1, 1]) g.beam([a * 1.2, 0, c * 1.1], [a * .16, h * .72, c * .16], .2, .2, W, .9); g.beam([0, 0, 0], [0, h, 0], .3, .3, W, .85); g.beam([-1.2, .1, -1.1], [1.2, .1, 1.1], .2, .2, W); g.beam([1.2, .1, -1.1], [-1.2, .1, 1.1], .2, .2, W);
    g.beam([0, h - .3, -2], [0, h + 1.3, 5], .22, .24, W, .9); g.beam([0, h * .62, .1], [0, h + .55, 2.6], .15, .15, W); g.beam([0, h + 1.2, 4.8], [0, h - 2.6, 4.8], .05, .05, 'straw'); g.box(0, h - 3.2, 4.8, .8, .6, .6, A, 1.1, { skip: '' }); g.beam([0, h - .1, -1.7], [.9, 2, -.1], .05, .05, 'straw');
    g.at(1, 1.75, 0, HP, () => { for (const q of [-.45, .45]) g.at(0, 0, q, 0, () => g.torus(1.5, .09, W, .9, 20)); for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; g.beam([Math.sin(a) * 1.45, Math.cos(a) * 1.45, -.5], [Math.sin(a) * 1.45, Math.cos(a) * 1.45, .5], .3, .05, P, .9); } for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI; g.beam([-Math.sin(a) * 1.4, -Math.cos(a) * 1.4, .45], [Math.sin(a) * 1.4, Math.cos(a) * 1.4, .45], .08, .08, W); } });
  });
}
/** nedostavěná hrana zdi: kvádry v různé výšce */
function jag(g, x0, z0, x1, z1, y, t) { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(l / .9)), al = Math.abs(x1 - x0) > Math.abs(z1 - z0); for (let i = 0; i < n; i++) { const k = (i + .5) / n, q = Math.round(g.r.range(-.4, 2.4)); if (q > 0) g.box(lerp(x0, x1, k), y, lerp(z0, z1, k), al ? .88 : t, q * .38, al ? t : .88, A, g.r.range(1, 1.12), { skip: 'b' }); } }

function katedrala(b) {
  const { base: g, int0: i0, roof: R } = b.g, s = b.lv || 0, up = s > 0, dn = s > 2, h0 = up ? LO : 2, w = .9;
  // základy, podlaha a schody
  g.box(0, -3, (Z0 + Z1) / 2, 2 * X + 1.1, 3 + PL, Z1 - Z0 + .8, 'rubble', .95); g.box(0, -3, TZ, 2 * TX + 1, 3 + PL, TW + 1, 'rubble', .95); g.box(0, PL - .03, (Z0 + Z1) / 2, 2 * X, .05, Z1 - Z0, 'cobble', 1.1); g.box(0, PL - .02, TZ, 2 * TX, .05, TW, 'cobble', 1.1); for (let i = 0; i < 3; i++) g.box(0, -2 + i * .08, Z1 + 1.5 - i * .4, 8.4 - i * .6, 2, 1.4, A, 1.1);
  g.at(0, PL + .01, Z0 - .1, 0, () => g.disc(4.7, 0, 24, 'cobble', 1.1)); const wall = (x0, z0, x1, z1, h) => { const al = Math.abs(x1 - x0) > .1, l = al ? Math.abs(x1 - x0) : Math.abs(z1 - z0); g.box((x0 + x1) / 2, PL, (z0 + z1) / 2, al ? l : w, h, al ? w : l, A, 1); if (!up) jag(g, x0, z0, x1, z1, PL + h, w); else g.box((x0 + x1) / 2, PL + h, (z0 + z1) / 2, al ? l : w + .3, .24, al ? w + .3 : l, A, 1.12, { skip: '-' }); };
  for (const q of [-1, 1]) {
    wall(q * X, TZ + TW / 2, q * X, Z1, h0); wall(q * X, Z0, q * X, TZ - TW / 2, h0); wall(q * TX, TZ - TW / 2, q * TX, TZ + TW / 2, h0); for (const e of [-1, 1]) wall(q * X, TZ + e * TW / 2, q * TX, TZ + e * TW / 2, h0);
    wall(q * 2.9, Z1, q * 1.45, Z1, h0); wall(q * N, Z0, q * X, Z0, h0);
    for (const z of [1.2, 4.4, 7.6]) pier(g, q * (X + .3), z, q * HP, up ? LO + 1.2 : 1.8, s > 1); pier(g, q * (X + .3), -8.5, q * HP, up ? LO + 1.2 : 1.8, s > 1);
    if (up) { for (const z of [-.2, 2.8, 6, 9]) { if (z === 9) continue; gothic(g, q * (X + w / 2), 1.7, z, q * HP, 1.25, 3.3); gothic(g, q * (X - w / 2), 1.7, z, -q * HP, 1.25, 3.3); } gothic(g, q * (TX + w / 2), 1.6, TZ, q * HP, 1.7, 3.8); gothic(g, q * (TX - w / 2), 1.6, TZ, -q * HP, 1.7, 3.8); }
    // pilíře mezi loděmi
    for (const z of [-8.4, -1.2, 2, 5.2, 8.4]) g.at(q * N, PL, z, 0, () => { g.box(0, 0, 0, 1.15, .35, 1.15, A, 1.1); const ph = up ? LO - .1 : g.r.range(.7, 2.2); g.cyl(.42, .42, ph, 12, A, 1.06, { cap: A }); for (let k = 0; k < 4; k++) g.at(Math.sin(k * HP) * .42, 0, Math.cos(k * HP) * .42, 0, () => g.cyl(.13, .13, ph, 6, A, 1.12, { cap: A })); if (up) g.box(0, ph - .3, 0, 1.2, .4, 1.2, A, 1.14, { skip: '-' }); });
    // věže v průčelí
    const tx = q * 5.7, tz = Z1 - 2.1, th = up ? LO : 2.1; g.box(tx, -3, tz, 5.7, 3.35, 5.7, A, .95); g.box(tx, .3, tz, 5.2, th - .1, 5.2, A, 1); if (!up) { for (const e of [-1, 1]) { jag(g, tx - 2.6, tz + e * 2.3, tx + 2.6, tz + e * 2.3, .2 + th, .7); jag(g, tx + e * 2.3, tz - 2, tx + e * 2.3, tz + 2, .2 + th, .7); } }
    for (const [x, z, r] of [[tx + q * 2.6, tz + 1.9, q * HP], [tx + q * 2.6, tz - 1.9, q * HP], [tx - 1.9, tz + 2.6, 0], [tx + 1.9, tz + 2.6, 0]]) g.at(x, 0, z, r, () => g.box(0, -2.4, .25, .8, th + 2.5, .7, A, 1.05)); b.solid.push([tx, tz, 6, 6]);
  }
  // závěr s ochozem
  g.at(0, 0, Z0 - .1, 0, () => { g.lathe([[5.1, -3], [4.9, .3], [4.75, up ? LO + 1.6 : 2.1]], 20, A, 1, { a0: HP, a1: 3 * HP }); g.lathe([[4.1, .2], [4.1, up ? LO + 1.6 : 2.1]].reverse(), 20, A, .95, { a0: HP, a1: 3 * HP }); for (let i = 0; i < 5; i++) { const a = HP + (i + .5) / 5 * Math.PI, S = Math.sin(a), C = Math.cos(a); if (up) gothic(g, S * 4.83, 1.7, C * 4.83, a, 1.05, 4); } for (let i = 1; i < 5; i++) { const a = HP + i / 5 * Math.PI; pier(g, Math.sin(a) * 4.8, Math.cos(a) * 4.8, a, up ? LO + .8 : 1.6, s > 1); } });
  // portál
  g.at(0, PL, Z1 + w / 2, 0, () => { const ph = up ? 1 : .45; for (let k = 0; k < 4; k++) for (const q of [-1, 1]) { g.at(q * (1.35 + k * .3), 0, .08 + k * .18, 0, () => g.cyl(.14, .14, 3.2 * ph, 8, A, 1.12, { cap: A })); if (up) { g.beam([q * (1.35 + k * .3), 3.2, .08 + k * .18], [q * (.8 + k * .16), 4.35 + k * .16, .08 + k * .18], .26, .26, A, 1.12); g.beam([q * (.8 + k * .16), 4.35 + k * .16, .08 + k * .18], [0, 5 + k * .24, .08 + k * .18], .26, .26, A, 1.12); } } }); if (up) { g.box(0, PL + 3.2, Z1, 2.9, LO - 3, w, A, 1); }
  if (s > 1) g.at(0, PL, Z1 + .1, 0, () => { for (const q of [-1, 1]) g.at(q * 1.3, 0, 0, q * -1.15, () => { g.box(q * -.62, 0, 0, 1.22, 3.15, .1, P, .72, { grain: 'y', skip: '-' }); for (const y of [.6, 1.6, 2.6]) g.box(q * -.62, y, .06, 1.1, .1, .03, 'iron', 1.2, { skip: '-' }); }); });
  b.solid.unshift([0, (Z0 + Z1) / 2 - 1.6, 2 * X + 1, Z1 - Z0 + 4]); b.solid.push([0, TZ, 2 * TX + 1, TW + 1]);
  if (up) { // horní zdi hlavní a příčné lodi
    const H = HI - LO, seg = (x, z, W_, D) => R.box(x, PL + LO, z, W_, H, D, A, 1); for (const q of [-1, 1]) {
      seg(q * N, (TZ + TW / 2 + Z1) / 2, w, Z1 - TZ - TW / 2); seg(q * N, (Z0 + TZ - TW / 2) / 2, w, TZ - TW / 2 - Z0); for (const e of [-1, 1]) seg(q * (N + TX) / 2, TZ + e * TW / 2, TX - N, w); seg(q * TX, TZ, w, TW);
      for (const z of [.4, 3.6, 6.8]) { gothic(R, q * (N + w / 2), LO + 2.6, z, q * HP, 1.5, 3.2); gothic(R, q * (N - w / 2), LO + 2.6, z, -q * HP, 1.5, 3.2); } R.box(q * N, PL + HI, (Z0 + Z1) / 2, w + .4, .28, Z1 - Z0, A, 1.12, { skip: '-' }); gothic(R, q * (TX + w / 2), LO + 1.2, TZ, q * HP, 2.2, 4.4);
      if (s > 1) for (const z of [1.2, 4.4, 7.6]) { R.beam([q * (X + .7), LO + 1.1, z], [q * (N + .3), HI - 1.4, z], .42, .5, A, 1.08); R.beam([q * (X + .7), LO + .2, z], [q * (N + 1.7), LO + 3.3, z], .3, .34, A, 1.04); }
      const tx = q * 5.7, tz = Z1 - 2.1, th = s > 1 ? 15 : HI - 2; if (!dn) { R.box(tx, PL + LO, tz, 5.04, th - LO, 5.04, A, 1); R.box(tx, PL + LO + .1, tz, 5.3, .22, 5.3, A, 1.12, { skip: '-' }); if (s > 1) { R.box(tx, PL + th, tz, 5.3, .22, 5.3, A, 1.12, { skip: '-' }); R.at(tx, PL + th + .2, tz, Math.PI / 4, () => R.cone(3.7, 1.8, 'shingles', { seg: 4, flat: 1 })); } else for (const e of [-1, 1]) { jag(R, tx - 2.5, tz + e * 2.2, tx + 2.5, tz + e * 2.2, PL + th, .6); jag(R, tx + e * 2.2, tz - 2, tx + e * 2.2, tz + 2, PL + th, .6); } }
      else { belfry(R, R, tx, tz, 5.04, 19, A, { bh: 4.2, sp: 11.5, rl: 'shingles' }); for (const e of [-1, 1]) for (const c of [-1, 1]) R.at(tx + e * 2.35, 23.2, tz + c * 2.35, Math.PI / 4, () => R.lathe([[.5, 0], [.42, 1.2], [.46, 1.25], [0, 3.6]], 4, A, 1.12)); R.box(tx, 34.4, tz, .1, 1.9, .1, 'plain', GOLD); R.box(tx, 35.5, tz, .9, .1, .1, 'plain', GOLD, { skip: '-' }); }
      for (const y of dn ? [7.4, 13] : s > 1 ? [7.4] : []) gothic(R, tx, y, tz + 2.52, 0, 1.1, 3.6), gothic(R, tx + q * 2.52, y, tz, q * HP, 1.1, 3.6);
    }
    R.box(0, PL + LO, Z1, 2 * N, H, w, A, 1); if (s > 1) rose(R, LO + 3.6, Z1 + w / 2 + .03, 1.75); else { R.at(0, LO + 3.6, Z1 + w / 2 + .02, 0, () => R.torus(1.8, .2, A, 1.15, 28)); R.at(0, LO + 3.6, Z1 + w / 2, 0, () => { R.push(0, 0, 0, 0, HP); R.disc(1.7, .015, 28, 'plain', '#15130f'); R.pop(); }); }
    R.at(0, 0, Z0 - .1, 0, () => { R.lathe([[3.85, LO + .4], [3.8, HI + .1]], 18, A, 1, { a0: HP, a1: 3 * HP }); R.lathe([[3.85, HI], [4.1, HI + .25]], 18, A, 1.12, { a0: HP, a1: 3 * HP }); for (let i = 0; i < 5; i++) { const a = HP + (i + .5) / 5 * Math.PI; gothic(R, Math.sin(a) * 3.8, LO + 2.6, Math.cos(a) * 3.8, a, 1.1, 3.2); } });
    if (s === 1) { for (const q of [-1, 1]) { jag(R, q * N, TZ + TW / 2, q * N, 8, PL + HI + .28, w); jag(R, q * TX, TZ - 2.6, q * TX, TZ + 2.6, PL + HI, w); } for (const z of [-7, 1, 4.4, 7.8]) { R.beam([-N, HI - .4, z], [N, HI - .4, z], .24, .26, W, .9); for (const q of [-1, 1]) R.beam([q * N, HI - 2, z], [q * (N - 1.8), HI - .4, z], .16, .16, W); } R.box(1.8, HI - .15, 6, 3.6, .08, 5, P, 1, { skip: '' }); crane(R, -1.6, HI - .1, 5.8, .6, 6); }
  }
  if (s > 1) { // střechy
    R.at(0, PL + HI + .25, (Z0 + Z1) / 2, HP, () => R.gable(Z1 - Z0 - .2, 2 * N + 1, 6.6, 'tiles', { gable: A, bt: null, ox: .15, oz: .35 })); R.at(0, PL + HI + .25, TZ, 0, () => R.gable(2 * TX + .6, TW + 1, 5.6, 'tiles', { gable: A, bt: null, ox: .15, oz: .35 })); R.at(0, HI + .3, Z0 + .1, 0, () => R.cone(4.4, 6.2, 'tiles', { seg: 24, flare: .15 })); R.at(0, LO + 1.6, Z0 - .1, 0, () => R.lathe([[5.1, 0], [3.8, 1.9]], 20, 'shingles', 1, { a0: HP, a1: 3 * HP }));
    for (const q of [-1, 1]) for (const [a, c] of [[TZ + TW / 2 + .3, Z1 - 4.6]]) R.at(q * (N + .3), PL + LO - .1, (a + c) / 2, q * HP, () => R.slope(-(c - a) / 2, (c - a) / 2, X - N + .2, 2.4, .5, 'shingles', 1, 1));
    R.box(0, PL + HI - .05, Z1 + .15, 2 * N - 2, .36, 1.1, A, 1.12, { skip: '-' }); for (const q of [-1, 1]) R.box(q * 6.1, PL + LO + .2, Z0 + .75, 4.2, .25, 2.2, A, 1.08, { skip: '-' });
    // vnitřek
    i0.box(0, Y, Z0 + 1.2, 7, .2, 6, A, 1.08); i0.box(0, Y + .2, Z0 - .6, 3.4, 1, 1.2, A, 1.14); i0.box(0, Y + 1.2, Z0 - .6, 3.5, .04, 1.3, 'cloth', '#e6dfcd'); i0.box(0, Y + .45, Z0 + .02, 1.4, .74, .02, 'cloth', '#7a1f2a'); i0.box(0, Y + 1.24, Z0 - .9, .12, 1.7, .1, 'plain', GOLD); i0.box(0, Y + 2.35, Z0 - .9, .85, .12, .1, 'plain', GOLD, { skip: '-' }); for (const x of [-1.3, -.8, .8, 1.3]) F.candle(i0, x, Y + 1.24, Z0 - .6, 2); b.light(0, 3, Z0 + .6, { in: 1, k: 1.6 });
    i0.box(0, Y, 3.4, 1.4, .014, 17.6, 'cloth', '#7a2f2c'); for (let i = 0; i < 6; i++) for (const q of [-1, 1]) { const z = .2 + i * 1.55; F.bench(i0, q * 2.25, Y, z, Math.PI, 2.6); i0.box(q * 2.25, Y + .4, z + .2, 2.6, .5, .05, P, .95, { grain: 'x', skip: '-' }); } i0.at(0, Y, 10.6, 0, () => { i0.lathe([[.42, 0], [.26, .2], [.2, .7], [.55, 1], [.58, 1.15], [.47, 1.15], [.4, 1]], 12, A, 1.15); i0.disc(.47, 1.06, 14, 'glass', 1.4); }); for (const z of [-1, 6]) { i0.at(0, 4.6, z, 0, () => i0.torus(1.1, .05, 'iron', 1.2, 24), HP); for (let i = 0; i < 10; i++) F.candle(i0, Math.sin(i / 10 * TAU) * 1.1, 4.6, z + Math.cos(i / 10 * TAU) * 1.1, 1.3); b.light(0, 4.2, z, { in: 1, k: 1.1 }); }
    for (const q of [-1, 1]) for (const z of [2, 5.2]) banner(i0, q * (N - .55), 5, z, -q * HP, .9, 2.4, q > 0 ? '#8f2a24' : '#2f4f8f', GOLD); for (let i = 0; i < 6; i++) b.spot((i % 2 ? 1 : -1) * (1.7 + (i % 3) * .5), Y, .2 + i * 1.55, Math.PI, 'sit', { pub: 1 }); b.spot(0, Y + .2, Z0 + 1.4, 0, 'talk');
  }
  if (dn) { R.at(0, PL + HI + 5.4, TZ, 0, () => { R.box(0, 0, 0, 1.5, 2.2, 1.5, P, .85); R.at(0, 2.2, 0, Math.PI / 4, () => R.cone(1.35, 7.5, 'shingles', { seg: 4, flat: 1, flare: .1 })); R.box(0, 9.9, 0, .08, 1.3, .08, 'plain', GOLD); R.box(0, 10.7, 0, .6, .08, .08, 'plain', GOLD, { skip: '-' }); }); for (const q of [-1, 1]) banner(g, q * 2.65, 5.4, Z1 + .62, 0, .85, 2.6, '#8f2a24', GOLD); b.smoke(0, -9, 0, 0); b.smokes.pop(); for (const q of [-1, 1]) { F.torch(g, q * 2.6, 2, Z1 + .6, 0); b.light(q * 2.6, 2.7, Z1 + 1.1, { k: .8, fl: 1 }); } }
  else { // staveniště
    if (!up) crane(g, 0, PL, 3.6, .5, 7.5); if (s === 2) crane(R, 0, PL + 15.4, Z1 - 2.1, 0, 4), R.box(0, PL + 15.1, Z1 - 2.1, 8, .3, 3.4, W, .9, { skip: '' }); for (const q of [-1, 1]) { for (let i = 0; i < 14; i++) g.box(q * (4.4 + (i % 4) * .62), Math.floor(i / 8) * .42, Z1 + 2.4 + (Math.floor(i / 4) % 2) * .6, .56, .4, .5, A, g.r.range(1, 1.12)); F.logsPile(g, q * 7.6, 0, Z1 + 2.6, HP, 10, 5, 2, .12); }
    g.at(2.4, 0, Z1 + 2.9, .5, () => { for (const x of [-.6, .6]) g.beam([x, 0, 0], [x, .7, 0], .1, .5, W); g.box(0, .7, 0, 1.6, .5, .7, A, 1.1, { skip: '' }); }); F.bucket(g, -1.8, 0, Z1 + 2.9); F.ladder(g, -X - 1.7, 0, 6.2, -HP, LO);
  }
  for (const [x, z, r] of [[-1.6, Z1 + 3, Math.PI], [1.4, Z1 + 3.3, -2.4], [3.4, Z1 + 3.1, 2.6]]) b.spot(x, 0, z, r, 'talk', { out: 1 }); b.door = [0, Z1 - .8, 0, Z1 + 2.6]; b.yard = 60;
}
DEFS.katedrala = { n: 'Katedrála', c: 'mesto', w: 21.5, d: 33, v: 1, one: 1, make: katedrala, t: 'Velký chrám se dvěma věžemi, příčnou lodí a kruhovým oknem.' };
