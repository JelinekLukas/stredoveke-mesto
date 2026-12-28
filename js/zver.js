// Zvířata: hotové modely (js/zvirata.js) se vkládají do geometrie staveb v barvě srsti a s klidným pohybem hlavy.
import * as THREE from 'three';
import { DILY, DATA, POCET } from './zvirata.js';
import { LAYER } from './mats.js';
import { rng, clamp } from './util.js';

const R = 16, D = new DataView(DATA.buffer, DATA.byteOffset), I0 = POCET * R, POV = ['srst', 'flesh', 'vlna', 'peri', 'clay'].map(n => LAYER[n]), v = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Color();
const rgb = h => { c.set(h); return [c.r, c.g, c.b]; };
/** barvy: [srst, druhá barva, tmavá]; o.skvrny 0–1 kolik těla zakryjí skvrny druhé barvy; o.hlava = o kolik metrů se hlava pohupuje */
export function zvire(g, jmeno, barvy, o = {}) {
  const ph = g.r.int(1, 250), sd = g.r.int(1, 1e6), sk = o.skvrny || 0, q = rng(sd), S = []; if (sk) for (let k = 0; k < 7; k++) S.push([q.range(-.4, .4), q.range(.55, 1.35), q.range(-.9, .6), q.range(.16, .34)]);
  const a = [barvy.map(rgb), S, sk, ph, Math.round((o.hlava || 0) * 250)]; vloz(g, g.near || g, jmeno, ...a); if (g.far) vloz(g, g.far, jmeno + '~', ...a); // blízko podrobný model, do dálky hrubý
}
function vloz(g, C, jmeno, B, S, sk, ph, am) {
  const [v0, vn, i0, ni] = DILY[jmeno], base = C.p.length / 3;
  for (let k = v0; k < v0 + vn; k++) {
    const a = k * R, x = D.getInt16(a, 1) / 8000, y = D.getInt16(a + 2, 1) / 8000, z = D.getInt16(a + 4, 1) / 8000; v.set(x, y, z).applyMatrix4(g.M); n.set(D.getInt8(a + 6), D.getInt8(a + 7), D.getInt8(a + 8)).transformDirection(g.M);
    let r = D.getUint8(a + 10) / 255, h = D.getUint8(a + 11) / 255, b = D.getUint8(a + 12) / 255; const l = D.getUint8(a + 9), ao = D.getUint8(a + 14) / 255, w = D.getUint8(a + 15) / 255;
    if (D.getUint8(a + 13)) { r *= r; h *= h; b *= b; } else { if (sk && !l && r > .5) { let f = 0; for (const s of S) f = Math.max(f, 1.5 - Math.hypot(x - s[0], y - s[1], z - s[2]) / s[3] + .22 * Math.sin(x * 23 + z * 17 + s[0] * 40) * Math.sin(y * 19 + s[2] * 30)); f = clamp((f - .5) * 6) * sk; h = Math.max(h, r * f); r *= 1 - f; } const [e, f, d] = B; [r, h, b] = [0, 1, 2].map(j => e[j] * r + f[j] * h + d[j] * b); }
    C.p.push(v.x, v.y, v.z); C.n.push(n.x, n.y, n.z); C.u.push(x, y); C.t.push(clamp(r * ao / 2), clamp(h * ao / 2), clamp(b * ao / 2)); if (am) C.m.push(POV[l], ph, 3, Math.round(w * am)); else C.m.push(POV[l], 0, g.fl, 0);
  }
  for (let k = 0; k < ni; k++) C.i.push(base + D.getUint16(I0 + (i0 + k) * 2, 1));
}
const p = (g, a) => g.r.pick(a);
const DRUHY = {
  krava(g, o) { const t = p(g, ['stoj', 'pase', 'pase', o.lezi === 0 ? 'stoj' : 'lezi']), s = p(g, [['#5f4230', '#cdbfa6', '#221712', 0], ['#44342a', '#cdbfa6', '#1b1310', 0], ['#6b4e38', '#d3c7b0', '#2a1c14', .9], ['#332822', '#cfc4b0', '#171210', 1], ['#80684a', '#d8cdb8', '#33241a', 0]]); zvire(g, 'krava' + (t === 'stoj' ? '' : '_' + t), s, { skvrny: s[3], hlava: t === 'pase' ? .10 : .035 }); },
  ovce(g) { const t = p(g, ['', '_pase', '_pase']), s = p(g, [['#c9bfaa', '#c9bfaa', '#2f2722'], ['#beb299', '#beb299', '#8c7a64'], ['#d0c6b2', '#d0c6b2', '#3a2f28'], ['#5b4b3e', '#5b4b3e', '#241d19']]); zvire(g, 'ovce' + t, s, { hlava: t ? .06 : .03 }); },
  prase(g) { const s = p(g, [['#a8857a', '#4a3a34', '#5a4436', 0], ['#977468', '#3a2d28', '#3a2a22', .9], ['#75564a', '#3a2d28', '#2a1f1a', .8]]), t = p(g, ['', '_ryje', '_ryje']); zvire(g, 'prase' + t, s, { skvrny: s[3], hlava: t ? .05 : .025 }); },
  kun(g, o) { const s = p(g, [['#4e3626', '#d8d0c2', '#15100d'], ['#64462f', '#d8d0c2', '#1c1410'], ['#33241b', '#d8d0c2', '#100c0a'], ['#8d857a', '#cfc8bc', '#3a3531'], ['#7a5a3e', '#dcd2be', '#b89a6c']]), t = o.am < .5 ? '' : p(g, ['', '_pase']); zvire(g, 'kun' + t, s, { hlava: t ? .09 : .05 }); },
};
export const zvirata = (g, k, o = {}) => DRUHY[k](g, o);
export function slepice(g, kohout) { if (kohout) return zvire(g, 'kohout', ['#5f2f1c', '#b5702a', '#10211c'], { hlava: .012 }); const s = p(g, [['#744a2e', '#b5783c', '#2c1b12'], ['#cfc6b4', '#d8d0c0', '#8f8778'], ['#4a3020', '#7a5230', '#1c1410'], ['#94703f', '#c29152', '#3a2718']]), t = g.r() < .5; zvire(g, t ? 'slepice_zobe' : 'slepice', s, { hlava: t ? .035 : .012 }); }
export const kachna = g => zvire(g, 'kachna', p(g, [['#6e6152', '#173f2a', '#d0c8b8'], ['#8a7558', '#8a7558', '#4a3b2b'], ['#d8d3c8', '#d8d3c8', '#c8c2b4']]), { hlava: .012 });
export const holub = (g, c = '#c9c6be') => zvire(g, 'holub', [c, c === '#c9c6be' ? c : '#3e5a55', c === '#c9c6be' ? '#a9a69e' : '#3a4049'], { hlava: .010 });
