// Zvířata: hotové modely s kostrou (js/zvirata.js), barvy srsti a seznam zvířat, která ke stavbě patří.
// O jejich pohyb se stará js/stado.js; do sítě stavby se zvíře zapeče jen pro náhled.
import * as THREE from 'three';
import { DILY, DATA, POCET } from './zvirata.js';
import { LAYER } from './mats.js';
import { clamp } from './util.js';

const R = 24, D = new DataView(DATA.buffer, DATA.byteOffset), I0 = POCET * R, POV = ['srst', 'flesh', 'vlna', 'peri', 'clay'].map(n => LAYER[n]), v = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Color();
export const rgb = h => { c.set(h); return [c.r, c.g, c.b]; };
/** barvy: [srst, druhá barva, tmavá]; o.skvrny 0–1 kolik těla zakryjí skvrny druhé barvy. Zvíře se zapíše ke stavbě, poloha platí v jejích osách. */
export function zvire(g, k, barvy, o = {}) { const z = { k, m: g.M.clone(), b: barvy.map(rgb), sk: o.skvrny || 0, sd: g.r(), am: o.am }; if (g.zv) g.zv.push(z); else zapec(g, z); }
/** jeden bod modelu: poloha, normála, povrch, barva (váhy tří barev, nebo pevná), zastínění, kosti a váhy */
const bod = (a, f) => { let r = D.getUint8(a + 10) / 255, h = D.getUint8(a + 11) / 255, b = D.getUint8(a + 12) / 255; const k = D.getUint8(a + 13); if (k) { r *= r; h *= h; b *= b; } f(D.getInt16(a, 1) / 8000, D.getInt16(a + 2, 1) / 8000, D.getInt16(a + 4, 1) / 8000, D.getInt8(a + 6), D.getInt8(a + 7), D.getInt8(a + 8), POV[D.getUint8(a + 9)], r, h, b, k, D.getUint8(a + 14) / 255, a + 16); };
/** nehybné zvíře vložené do geometrie (náhledy) */
export function zapec(C, { k, m, b: B }) {
  const [v0, vn, i0, ni] = DILY[k], base = C.p.length / 3;
  for (let q = v0; q < v0 + vn; q++) bod(q * R, (x, y, z, nx, ny, nz, l, r, h, b, pev, ao) => { v.set(x, y, z).applyMatrix4(m); n.set(nx, ny, nz).transformDirection(m); if (!pev) [r, h, b] = [0, 1, 2].map(j => B[0][j] * r + B[1][j] * h + B[2][j] * b); C.p.push(v.x, v.y, v.z); C.n.push(n.x, n.y, n.z); C.u.push(x, y); C.t.push(clamp(r * ao / 2), clamp(h * ao / 2), clamp(b * ao / 2)); C.m.push(l, 0, 3, 0); });
  for (let q = 0; q < ni; q++) C.i.push(base + D.getUint16(I0 + (i0 + q) * 2, 1));
}
/** síť pro pohyb: barva jako váhy tří barev srsti (mat.y = 1 značí pevnou barvu), ke každému bodu čtyři kosti */
export function sit(k) {
  const [v0, vn, i0, ni] = DILY[k], P = new Float32Array(vn * 3), N = new Float32Array(vn * 3), U = new Float32Array(vn * 2), T = new Float32Array(vn * 3), M = new Uint8Array(vn * 4), J = new Uint8Array(vn * 4), W = new Uint8Array(vn * 4), I = new Uint16Array(ni);
  for (let q = 0; q < vn; q++) bod((v0 + q) * R, (x, y, z, nx, ny, nz, l, r, h, b, pev, ao, e) => { P.set([x, y, z], q * 3); N.set([nx / 127, ny / 127, nz / 127], q * 3); U.set([x, y], q * 2); T.set([r * ao, h * ao, b * ao], q * 3); M.set([l, pev ? 1 : 0, 3, 0], q * 4); for (let j = 0; j < 4; j++) { J[q * 4 + j] = D.getUint8(e + j); W[q * 4 + j] = D.getUint8(e + 4 + j); } });
  for (let q = 0; q < ni; q++) I[q] = D.getUint16(I0 + (i0 + q) * 2, 1);
  const g = new THREE.BufferGeometry(), a = (n, A, s, z) => g.setAttribute(n, new THREE.BufferAttribute(A, s, z)); a('position', P, 3); a('normal', N, 3); a('uv', U, 2); a('tint', T, 3); a('mat', M, 4); a('kost', J, 4); a('vaha', W, 4, true); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
}
const p = (g, a) => g.r.pick(a);
const DRUHY = {
  krava(g, o) { const s = p(g, [['#5f4230', '#cdbfa6', '#221712', 0], ['#44342a', '#cdbfa6', '#1b1310', 0], ['#6b4e38', '#d3c7b0', '#2a1c14', .9], ['#332822', '#cfc4b0', '#171210', 1], ['#80684a', '#d8cdb8', '#33241a', 0]]); zvire(g, 'krava', s, { skvrny: s[3] }); },
  ovce(g) { const s = p(g, [['#c9bfaa', '#c9bfaa', '#2f2722'], ['#beb299', '#beb299', '#8c7a64'], ['#d0c6b2', '#d0c6b2', '#3a2f28'], ['#5b4b3e', '#5b4b3e', '#241d19']]); zvire(g, 'ovce', s); },
  prase(g) { const s = p(g, [['#a8857a', '#4a3a34', '#5a4436', 0], ['#977468', '#3a2d28', '#3a2a22', .9], ['#75564a', '#3a2d28', '#2a1f1a', .8]]); zvire(g, 'prase', s, { skvrny: s[3] }); },
  kun(g, o) { const s = p(g, [['#4e3626', '#d8d0c2', '#15100d'], ['#64462f', '#d8d0c2', '#1c1410'], ['#33241b', '#d8d0c2', '#100c0a'], ['#8d857a', '#cfc8bc', '#3a3531'], ['#7a5a3e', '#dcd2be', '#b89a6c']]); zvire(g, 'kun', s, { am: o.am }); },
};
export const zvirata = (g, k, o = {}) => DRUHY[k](g, o);
export function slepice(g, kohout) { if (kohout) return zvire(g, 'kohout', ['#5f2f1c', '#b5702a', '#10211c']); const s = p(g, [['#744a2e', '#b5783c', '#2c1b12'], ['#cfc6b4', '#d8d0c0', '#8f8778'], ['#4a3020', '#7a5230', '#1c1410'], ['#94703f', '#c29152', '#3a2718']]); zvire(g, 'slepice', s); }
export const kachna = g => zvire(g, 'kachna', p(g, [['#6e6152', '#173f2a', '#d0c8b8'], ['#8a7558', '#8a7558', '#4a3b2b'], ['#d8d3c8', '#d8d3c8', '#c8c2b4']]));
export const holub = (g, c = '#c9c6be') => zvire(g, 'holub', [c, c === '#c9c6be' ? c : '#3e5a55', c === '#c9c6be' ? '#a9a69e' : '#3a4049']);
