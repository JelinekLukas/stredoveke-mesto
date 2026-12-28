// Osmá část katalogu: kolbiště pro rytířské turnaje.
import * as THREE from 'three';
import * as F from './props.js';
import { uv } from './erb.js';
import { lerp, TAU } from './util.js';
import { DEFS } from './buildings.js';
import { banner } from './buildings2.js';

const W = 'timber', P = 'planks', V = (x, y, z) => new THREE.Vector3(x, y, z);
const two = (g, a, b, c, d, t) => { g.quad(a, b, c, d, 'cloth', t); g.quad(b, a, d, c, 'cloth', t); };
/** trojúhelníkový praporek v barvách sídla na žerdi */
const praporek = (g, x, y0, z, h, k) => { g.beam([x, y0, z], [x, y0 + h, z], .06, .06, W, 1.1); g.blob(x, y0 + h + .03, z, .05, .07, .05, 'plain', '#d9a640', 6); const u = uv('barvy', (k % 3 + .5) / 3, .5); for (const s of [1, -1]) { const p = [V(x, y0 + h - .03, z), V(x, y0 + h - .5, z), V(x + .95, y0 + h - .24, z)], q = (s > 0 ? p : p.reverse()).map((e, i) => g.vert(e, V(0, 0, s), ...u, 'znak', [1, 1, 1], 0, e.x > x + .1 ? .45 : 0)); g.i.push(...q); } };
/** velký kulatý stan se špičatou střechou, pruhy střídají dvě barvy */
function stan(g, x, z, ry, a, b) {
  g.at(x, 0, z, ry, () => { const N = 16, R = 1.75, H = 1.95, T = 3.9, c = (r, y, i) => { const q = i / N * TAU; return V(Math.sin(q) * r, y, Math.cos(q) * r); }; for (let i = 0; i < N; i++) { const t = i % 2 ? a : b; if (i !== 0 && i !== N - 1) two(g, c(R, 0, i), c(R, 0, i + 1), c(R * .97, H, i + 1), c(R * .97, H, i), t); else two(g, c(R, 0, i ? i + .55 : 0 + .45), c(R, 0, i ? i + 0 : 1), c(R * .97, H, i ? i : 1), c(R * .97, H, i ? i + 1 : 0), t); two(g, c(R * 1.06, H - .04, i), c(R * 1.06, H - .04, i + 1), c(R * .42, lerp(H, T, .52), i + 1), c(R * .42, lerp(H, T, .52), i), t); two(g, c(R * .42, lerp(H, T, .52), i), c(R * .42, lerp(H, T, .52), i + 1), c(.03, T, i + 1), c(.03, T, i), t); two(g, c(R * 1.07, H - .26, i), c(R * 1.07, H - .26, i + 1), c(R * 1.06, H - .03, i + 1), c(R * 1.06, H - .03, i), i % 2 ? b : a); if (i % 2) g.beam([Math.sin(i / N * TAU) * R * 1.05, H - .06, Math.cos(i / N * TAU) * R * 1.05], [Math.sin(i / N * TAU) * R * 1.65, 0, Math.cos(i / N * TAU) * R * 1.65], .014, .014, 'cloth', .6); } g.cyl(.05, .05, T, 6, W, 1); g.blob(0, T + .05, 0, .08, .1, .08, 'plain', '#d9a640', 7); });
}
function kolbiste(b) {
  const g = b.g.base, L = 13.2, A = '#8f2a24', B = '#ddd2b8';
  for (const s of [-1, 1]) for (let i = 0; i < 26; i++) g.blob(g.r.range(-14.5, 14.5), .02, s * g.r.range(.8, 1.7), g.r.range(.06, .16), .012, g.r.range(.05, .12), 'dirt', g.r.range(.75, .95), 6);
  // hrazení uprostřed, podél kterého se jezdí
  for (let i = 0; i <= 11; i++) { const x = lerp(-L, L, i / 11); g.box(x, -.3, 0, .14, 1.62, .14, W, 1); g.blob(x, 1.34, 0, .085, .07, .085, 'plain', i % 2 ? A : B, 7); } g.beam([-L, 1.22, 0], [L, 1.22, 0], .1, .12, W, 1.1); for (let i = 0; i < 22; i++) { const x0 = lerp(-L, L, i / 22), x1 = lerp(-L, L, (i + 1) / 22), t = i % 2 ? A : B, v = .03 * Math.sin(i * 1.7); two(g, V(x0, .32, v), V(x1, .32, -v), V(x1, 1.2, .0), V(x0, 1.2, .0), t); two(g, V(x0, .14 + (i % 2) * .05, v), V(x1, .14 + (i % 2) * .05, -v), V(x1, .33, -v), V(x0, .33, v), i % 2 ? '#d9b24a' : A); }
  // zábradlí před stojícími diváky
  for (let i = 0; i <= 14; i++) { const x = lerp(-14.6, 14.6, i / 14); g.box(x, -.3, 4.15, .1, 1.35, .1, W, .95); } for (const y of [.5, .95]) g.beam([-14.7, y, 4.15], [14.7, y, 4.15], .06, .09, W, 1.05); for (let i = 1; i < 28; i += 1) { const x = lerp(-14.6, 14.6, i / 28); if (i % 2) { const u = uv('stit', .5, .5); two(g, V(x - .24, .52, 4.21), V(x + .24, .52, 4.21), V(x + .24, .93, 4.21), V(x - .24, .93, 4.21), i % 4 === 1 ? A : B); } }
  // tribuna: tři stupně lavic, uprostřed krytá lóže
  g.at(0, 0, -5.6, 0, () => {
    for (let r = 0; r < 3; r++) { const y = .35 + r * .48, z = 1.25 - r * .85; for (const s of [-1, 1]) { g.box(s * 5.6, y - .06, z, 7.4, .07, .86, P, 1, { grain: 'x', skip: '' }); g.box(s * 5.6, y - .45, z + .42, 7.4, .42, .05, P, .9, { grain: 'x', skip: '' }); g.box(s * 5.6, y + .38, z - .12, 7.3, .06, .32, P, 1.12, { grain: 'x', skip: '' }); for (const x of [2.2, 4.4, 6.8, 9]) g.box(s * x, y, z - .12, .07, .38, .24, W, .9); for (let i = 0; i < 6; i++) b.spot(s * (2.7 + i * 1.18), y, z - 5.66, 0, 'sit', { out: 1, tri: 1 }); } }
    for (const s of [-1, 1]) for (const x of [2, 5.6, 9.2]) for (const z of [-.95, 1.6]) g.box(s * x, -.6, z, .16, z < 0 ? 2.6 : .95, .16, W, .9); for (const s of [-1, 1]) { g.beam([s * 2, 1.95, -.95], [s * 9.3, 1.95, -.95], .09, .1, W, 1); g.box(s * 5.6, .75, -.95, 7.3, 1.15, .06, P, .95, { grain: 'y', skip: '' }); }
    g.box(0, -.6, .1, 3.7, 1.72, 3.1, P, .95, { grain: 'y' }); g.box(0, 1.1, .1, 3.8, .08, 3.2, P, 1.1, { skip: '', grain: 'x' }); for (const s of [-1, 1]) { g.box(s * 1.78, 1.1, 1.58, .14, 2.7, .14, W, 1.05); g.box(s * 1.78, 1.1, -1.38, .14, 2.7, .14, W, 1.05); g.beam([s * 1.78, 1.95, 1.58], [s * 1.78, 1.95, -1.38], .07, .1, W, 1.1); } g.beam([-1.78, 1.95, 1.6], [1.78, 1.95, 1.6], .08, .12, W, 1.1);
    for (let i = 0; i < 6; i++) { const x0 = lerp(-1.75, 1.75, i / 6), x1 = lerp(-1.75, 1.75, (i + 1) / 6), t = i % 2 ? '#d9b24a' : A; two(g, V(x0, 1.18, 1.67), V(x1, 1.18, 1.67), V(x1, 1.93, 1.67), V(x0, 1.93, 1.67), t); two(g, V(x0 * 1.09, 3.62, 1.86), V(x1 * 1.09, 3.62, 1.86), V(x1 * .6, 4.5, .1), V(x0 * .6, 4.5, .1), t); two(g, V(x1 * 1.09, 3.62, -1.66), V(x0 * 1.09, 3.62, -1.66), V(x0 * .6, 4.5, .1), V(x1 * .6, 4.5, .1), t); two(g, V(x0 * 1.09, 3.36, 1.87), V(x1 * 1.09, 3.36, 1.87), V(x1 * 1.09, 3.64, 1.86), V(x0 * 1.09, 3.64, 1.86), i % 2 ? A : '#d9b24a'); two(g, V(x0, 1.18, -1.42), V(x1, 1.18, -1.42), V(x1, 3.7, -1.42), V(x0, 3.7, -1.42), i % 2 ? '#7d231e' : A); }
    for (const s of [-1, 1]) two(g, V(s * 1.91, 3.62, 1.86), V(s * 1.91, 3.62, -1.66), V(s * 1.05, 4.5, .1), V(s * 1.05, 4.5, .1), A); for (const x of [-.95, 0, .95]) { F.chair(g, x, 1.18, -.35, 0); b.spot(x, 1.18, -5.9, 0, 'sit', { out: 1, loze: 1 }); } for (const x of [-1.78, 1.78]) praporek(g, x, 3.75, 1.58, 1.5, x > 0 ? 1 : 0);
    banner(g, 0, 3.55, -1.33, 0, .8, 1.05);
  });
  stan(g, -13.2, -5.5, .5, '#3d5a73', '#ddd2b8'); stan(g, 13.2, -5.5, -.5, A, '#d9b24a'); for (const [x, k] of [[-15.2, 0], [15.0, 1], [-9.8, 2], [9.6, 0]]) praporek(g, x, -.3, -3.2 + Math.abs(x) * .02, 4.4, k);
  for (const x of [-10.4, 10.4]) g.at(x, 0, -3.35, 0, () => { for (const s of [-.5, .5]) { g.beam([s, 0, -.25], [s, 1.25, 0], .07, .07, W); g.beam([s, 0, .25], [s, 1.25, 0], .07, .07, W); } g.beam([-.6, 1.2, 0], [.6, 1.2, 0], .07, .07, W, 1.1); for (let i = 0; i < 5; i++) g.beam([-.42 + i * .2, .02, .32], [-.38 + i * .2, 2.9, -.1], .045, .045, 'plain', i % 2 ? '#e6dfd0' : '#9c2f28'); });
  for (let i = 0; i < 24; i++) b.spot(lerp(-13.8, 13.8, (i * 7 % 24) / 23), 0, 5.0 + (i % 3) * .55, Math.PI, i % 3 ? 'cheer' : 'talk', { out: 1, zab: 1 }); b.draha = [L, 1.25];
  b.solid.push([0, 0, 2 * L, .3], [0, 4.15, 29.4, .2], [0, -5.6, 19, 3.5], [-13.2, -5.5, 3.5, 3.5], [13.2, -5.5, 3.5, 3.5]); b.door = [15.6, 2.6, 16.2, 2.6]; b.yard = 235;
}
Object.assign(DEFS, { kolbiste: { n: 'Kolbiště', c: 'mesto', w: 31.6, d: 14.8, v: 1, make: kolbiste, open: 1, t: 'Dráha s hrazením, tribuna a stany rytířů.' } });
