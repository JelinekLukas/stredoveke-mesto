// Šestá část katalogu: škola s lavicemi pro dvanáct dětí.
import * as F from './props.js';
import { DEFS, PL, house, walls, sign, CLOTHS } from './buildings.js';

const Y = PL + .02, HP = Math.PI / 2, W = 'timber', P = 'planks', A = 'ashlar';
function skola(b, v) {
  const { base, int0, roof } = b.g, w = 9.6, d = 6.4, Z = -1.1; for (const g of Object.values(b.g)) g.push(0, 0, Z);
  const H = house(b, { w, d, shut: v ? '#3f566b' : '#5d6b3a', fl: [{ h: 2.85, st: v ? 'timber' : 'stone', brace: 2, f: [{ x: -2.9, w: 1, h: 1.05 }, { x: -.9, w: 1, h: 1.05 }, { x: 1.1, w: 1, h: 1.05 }, { x: 3.5, door: 1, w: 1.15, h: 2.05, a: .8 }], b: [-2.6, 0, 2.6], l: [{ x: 0, w: .8, h: .9 }], r: [{ x: -.8 }] }], roof: { L: 'shingles', h: 3.4, g: v ? 'plaster' : P, oz: .5, ox: .45, hatch: 1 }, ch: [3.9, -2.1, .7], ch0: 2.0 });
  walls(b, w + .2, d + .2, 0, Z); const g = int0; F.hearth(g, b, 3.72, Y, -2.12, 0); b.light(3.6, 1.2, Z - 1.4, { k: .9, fl: 1, in: 1 });
  // lavice: tři řady po dvou, v každé sedí dva žáci čelem k učiteli
  for (let r = 0; r < 3; r++) for (const s of [-1, 1]) { const x = -1.35 + r * 1.55, z = s * 1.28 - .1; F.bench(g, x, Y, z, HP, 1.9, .37); g.at(x - .62, Y, z, HP, () => { g.box(0, .58, 0, 1.95, .05, .42, P, 1.1, { skip: '-', grain: 'x' }); for (const e of [-.85, .85]) g.box(e, 0, 0, .06, .58, .34, W, .9); }); for (const e of [-.45, .45]) { g.at(x - .62, Y + .63, z + e, HP + .1 * s, () => { g.box(0, 0, 0, .24, .018, .17, 'plain', '#4a2f1c'); g.box(0, .018, 0, .19, .006, .125, 'plain', '#2c241c'); g.beam([.16, .012, -.06], [.17, .012, .09], .012, .012, 'plain', '#d8c9a0'); }); b.spot(x, Y, z + e + Z, -HP, 'sit', { desk: 1 }); } }
  // učitel: pult s knihou, tabule s písmeny a police
  g.box(-3.3, Y, -.1, .5, .95, .8, P, .95); g.at(-3.28, Y + .95, -.1, HP, () => { g.box(0, 0, 0, .74, .1, .5, P, 1.1); for (const s of [-1, 1]) g.box(s * .14, .1, 0, .27, .035, .34, 'plain', '#e9dfc4'); g.box(0, .095, 0, .6, .02, .38, 'plain', '#5a2f22'); }); F.candle(g, -3.3, Y + 1.05, .28, 1.2);
  g.box(-w / 2 + .56, 1.25, -.1, .06, 1.05, 2.0, 'plain', '#2f3a33'); for (const y of [1.2, 2.3]) g.box(-w / 2 + .58, y, -.1, .1, .07, 2.12, W); for (const z of [-1.13, .93]) g.box(-w / 2 + .58, 1.2, z, .1, 1.15, .07, W); for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) { const z = .65 - i * .29, y = 1.98 - r * .29; g.box(-w / 2 + .6, y, z, .012, .16, .022, 'plain', '#e6e2d4'); if ((i + r) % 3) g.box(-w / 2 + .6, y + (i % 2 ? .14 : .07), z - .05, .012, .022, .1, 'plain', '#e6e2d4'); if ((i * r) % 2) g.box(-w / 2 + .6, y, z - .09, .012, .16, .022, 'plain', '#e6e2d4'); }
  F.shelf(g, -1.9, 1.5, -d / 2 + (v ? .23 : .52), 0, 1.5, 'pots', 2); F.chest(g, -3.6, Y, -2.2, 0, 1); F.chest(g, -3.9, Y, 1.95, Math.PI, .9); F.stool(g, -2.75, Y, -1.9); F.basket(g, 2.4, Y, -2.35, 'apple'); F.barrel(g, 2.85, Y, -2.35, .75); g.box(-3.0, Y, -.1, 1.3, .014, 3, 'cloth', CLOTHS[v]);
  b.light(-1, 1.9, Z, { in: 1, k: .8 }); b.spot(-2.65, Y, -.1 + Z, HP, 'talk', { teach: 1 });
  // zvonička na hřebeni
  roof.push(-2.6, H.y + 3.25, 0); roof.box(0, -.4, 0, .95, .8, .95, P, .95); for (const x of [-1, 1]) for (const z of [-1, 1]) roof.box(x * .38, .4, z * .38, .13, 1.0, .13, W); roof.lathe([[.26, .72], [.24, .78], [.17, .95], [.12, 1.12], [0, 1.18]], 14, 'plain', '#8c6a30'); roof.at(0, 1.4, 0, Math.PI / 4, () => roof.cone(.92, 1.25, 'shingles', { seg: 4, flat: 1, flare: .2 })); roof.pop();
  for (const e of Object.values(b.g)) e.pop();
  const q = base; F.bench(q, -1, 0, 2.7, 0, 1.6); F.barrel(q, 4.9, 0, 2.35, .9, { fill: 'glass' }); q.at(-3.6, .02, 3.3, .3, () => { q.push(0, .06, 0, 0, HP); q.torus && q.torus(.34, .025, W, 1.1, 18); q.pop(); }); for (const [x, z, r] of [[-4.6, 3.4, .22], [-4.2, 3.9, .18], [-4.9, 4.0, .2]]) { q.at(x, 0, z, 0, () => q.cyl(r, r * 1.05, .3 + r, 10, 'bark', 1, { cap: 'rings' })); }
  sign(q, 2.45, 2.75, 2.12, () => { q.box(-.11, -.02, 0, .2, .26, .03, 'plain', '#e9dfc4'); q.box(.11, -.02, 0, .2, .26, .03, 'plain', '#e9dfc4'); q.box(0, -.03, 0, .02, .28, .04, 'plain', '#5a2f22'); });
  for (const s of [-1, 1]) q.box(3.5 + s * .9, 0, 2.6, .2, .5, .2, A, 1); b.spot(-1, 0, 2.75, 0, 'sit', { out: 1 }); b.spot(1.2, 0, 3.6, Math.PI, 'talk', { out: 1 }); b.door = [3.5, 1.2, 3.5, 3.6]; b.yard = 80;
}
DEFS.skola = { n: 'Škola', c: 'mesto', w: 11, d: 9.4, v: 2, make: skola, jobs: 1, job: 'učitel', t: 'Světnice s lavicemi, tabulí a zvoničkou. Učí se tu dvanáct dětí.' };
