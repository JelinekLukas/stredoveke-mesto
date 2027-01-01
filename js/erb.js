// Znak sídla, který si hráč složí sám: tvar štítu, dělení pole, barvy a znamení.
// Jeden obrázek (atlas) slouží štítům na stavbách, vlajkám i praporům; ty mají povrch 'znak' a jen si z něj berou svůj kus.
import * as THREE from 'three';
import { G } from './mats.js';
import { KRESBY } from './znameni.js';

const VLASTNI = {
  klas: ['Klas', [['M50 96V34', 5], ...[0, 1, 2, 3].flatMap(i => [-1, 1].map(s => [`M50 ${70 - i * 14}C${50 + s * 6} ${54 - i * 14} ${50 + s * 20} ${54 - i * 14} ${50 + s * 24} ${46 - i * 14}C${50 + s * 26} ${62 - i * 14} ${50 + s * 14} ${72 - i * 14} 50 ${70 - i * 14}Z`, 0])), ['M50 4C58 14 58 24 50 32C42 24 42 14 50 4Z', 0], ['M50 88C64 86 74 78 80 66', 4], ['M50 88C36 86 26 78 20 66', 4]]],
  smrk: ['Smrk', [['M44 78H56V97H44Z', 0], ['M50 4L70 32H60L80 56H66L88 80H12L34 56H20L40 32H30Z', 0]]],
  kladiva: ['Hornická kladiva', [['M20 92L74 30', 7], ['M80 92L26 30', 7], ['M58 24L82 8L94 24L76 44Z', 0], ['M42 24L30 10C18 12 8 22 4 36L24 44Z', 0]]],
  vahy: ['Váhy', [['M50 10V88', 5], ['M28 90H72', 6], ['M14 26H86', 5], ['M18 26L6 60M18 26L30 60', 2.5], ['M82 26L70 60M82 26L94 60', 2.5], ['M2 60H34C32 74 4 74 2 60Z', 0], ['M66 60H98C96 74 68 74 66 60Z', 0], ['M50 2A7 7 0 1 1 49.9 2Z', 0]]],
  korbel: ['Korbel', [['M22 36H68V94H22Z', 0], ['M68 44C92 42 92 80 68 78', 7], ['M18 32C12 18 26 10 34 16C40 6 56 8 58 16C70 12 78 24 72 32Z', 0]]],
  vez: ['Věž', [['M20 8H34V20H43V8H57V20H66V8H80V36H74V94H62V74A12 12 0 0 0 38 74V94H26V36H20Z', 0]]],
  kruzitko: ['Kružítko', [['M50 14L22 92', 6], ['M50 14L78 92', 6], ['M50 2A9 9 0 1 1 49.9 2Z', 0], ['M30 62C42 72 58 72 70 62', 5]]],
  mece: ['Zkřížené meče', [['M18 10L74 78', 7], ['M82 10L26 78', 7], ['M62 84L84 64', 6], ['M38 84L16 64', 6], ['M76 80L88 94', 7], ['M24 80L12 94', 7]]],
  klic: ['Klíč', [['M50 40V94', 8], ['M50 72H72V82H50ZM50 86H66V95H50Z', 0], ['M50 6A17 17 0 1 1 49.9 6Z', 7]]],
};
/** všechna znamení: klíč → jméno */
export const ZNAMENI = Object.fromEntries([...Object.entries(KRESBY), ...Object.entries(VLASTNI)].map(([k, v]) => [k, v[0]]));
export const BARVY = { zlata: ['Zlatá', '#e0ac34'], stribrna: ['Stříbrná', '#e4e2da'], cervena: ['Červená', '#9c2620'], modra: ['Modrá', '#24477c'], zelena: ['Zelená', '#2c6136'], cerna: ['Černá', '#211f1e'], fialova: ['Purpurová', '#5f2a5e'], hneda: ['Hnědá', '#7a4a24'] };
const KOV = new Set(['zlata', 'stribrna']);
export const DELENI = { cele: 'Jedna barva', svisle: 'Svisle půlený', vodorovne: 'Vodorovně půlený', kosmo: 'Kosmo dělený', sikmo: 'Šikmo dělený', ctvrceny: 'Čtvrcený', krizem: 'Dělený křížem', kul: 'Svislý pruh', breven: 'Vodorovný pruh', bridlo: 'Šikmý pruh', krokev: 'Krokev', kriz: 'Kříž', hlava: 'Hlava štítu', lem: 'Lem', pruhy: 'Svislé pruhy', tramy: 'Vodorovné pruhy', routy: 'Kosočtverce', sach: 'Šachovnice' };
export const ROZLOZENI = { 1: 'Jedno velké', 2: 'Dvě vedle sebe', 3: 'Tři', 4: 'Čtyři' };
/** tvary štítu jako cesta od -0,5 do 0,5 na šířku a od horního okraje dolů (výška 1,2): [jméno, kreslení] */
export const TVARY = {
  hrot: ['Gotický', c => { c.moveTo(-.5, 0); c.lineTo(.5, 0); c.lineTo(.5, .5); c.bezierCurveTo(.5, .86, .24, 1.08, 0, 1.2); c.bezierCurveTo(-.24, 1.08, -.5, .86, -.5, .5); }],
  oblouk: ['Španělský', c => { c.moveTo(-.5, 0); c.lineTo(.5, 0); c.lineTo(.5, .7); c.bezierCurveTo(.5, 1.03, .28, 1.2, 0, 1.2); c.bezierCurveTo(-.28, 1.2, -.5, 1.03, -.5, .7); }],
  francouz: ['Francouzský', c => { c.moveTo(-.5, 0); c.lineTo(.5, 0); c.lineTo(.5, .92); c.bezierCurveTo(.5, 1.06, .42, 1.1, .3, 1.1); c.bezierCurveTo(.12, 1.1, .04, 1.12, 0, 1.2); c.bezierCurveTo(-.04, 1.12, -.12, 1.1, -.3, 1.1); c.bezierCurveTo(-.42, 1.1, -.5, 1.06, -.5, .92); }],
  svycar: ['Vykrojený', c => { c.moveTo(-.5, .04); c.bezierCurveTo(-.32, .11, -.14, .1, 0, 0); c.bezierCurveTo(.14, .1, .32, .11, .5, .04); c.lineTo(.5, .55); c.bezierCurveTo(.5, .88, .22, 1.08, 0, 1.2); c.bezierCurveTo(-.22, 1.08, -.5, .88, -.5, .55); }],
  slza: ['Normanský', c => { c.moveTo(-.44, .3); c.bezierCurveTo(-.42, .08, -.2, 0, 0, 0); c.bezierCurveTo(.2, 0, .42, .08, .44, .3); c.bezierCurveTo(.46, .62, .2, 1, 0, 1.2); c.bezierCurveTo(-.2, 1, -.46, .62, -.44, .3); }],
  kulaty: ['Oválný', c => { c.moveTo(0, 0); c.bezierCurveTo(.3, 0, .5, .24, .5, .58); c.bezierCurveTo(.5, .94, .3, 1.2, 0, 1.2); c.bezierCurveTo(-.3, 1.2, -.5, .94, -.5, .58); c.bezierCurveTo(-.5, .24, -.3, 0, 0, 0); }],
};
/** znak, dokud si hráč nesloží svůj */
export const ZAKLAD = { t: 'hrot', d: 'kriz', a: 'cervena', b: 'zlata', z: '', y: '', c: 'zlata', n: 1 };
/** z čehokoliv (uložená hra, starší verze) udělá platný znak */
export function cisti(o) { const v = { ...ZAKLAD }, q = o && typeof o === 'object' ? o : {}, ok = (k, M) => typeof q[k] === 'string' && Object.hasOwn(M, q[k]) && (v[k] = q[k]); ok('t', TVARY); ok('d', DELENI); ok('a', BARVY); ok('b', BARVY); ok('c', BARVY); ok('z', ZNAMENI); if (v.z) ok('y', ZNAMENI); if ([1, 2, 3, 4].includes(q.n)) v.n = q.n; return v; }
const jeden = (M, r) => { const K = Object.keys(M); return K[Math.floor(r() * K.length)]; };
/** náhodný znak podle pravidla heraldiky: kov na barvu a barva na kov, aby byl vidět i zdálky */
export function nahodny(r = Math.random) { const kov = () => r() < .5 ? 'zlata' : 'stribrna', bar = () => { let k; do k = jeden(BARVY, r); while (KOV.has(k)); return k; }, x = bar(); let y = bar(); while (y === x) y = bar(); const d = ['cele', 'cele', 'svisle', 'vodorovne', 'kosmo', 'ctvrceny', 'lem', 'hlava'][Math.floor(r() * 8)], jas = r() < .5, two = d === 'lem' || d === 'hlava', a = jas ? kov() : x, b = two ? (jas ? x : kov()) : jas ? (a === 'zlata' ? 'stribrna' : 'zlata') : y; return { t: jeden(TVARY, r), d, a, b, z: jeden(ZNAMENI, r), y: '', c: jas ? x : kov(), n: d === 'svisle' ? 2 : 1 }; }
export const jina = k => ['zlata', 'stribrna'].includes(k) ? 'cervena' : 'zlata'; // barva, která s danou dobře ladí
/** splývá znamení s polem? */
export function splyva(o) { if (!o.z) return false; const lum = k => { const n = parseInt(BARVY[k][1].slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }, dist = (p, q) => { const A = lum(p), B = lum(q); return Math.abs(.3 * (A[0] - B[0]) + .59 * (A[1] - B[1]) + .11 * (A[2] - B[2])); }; const F = ['cele', 'lem', 'hlava'].includes(o.d) ? [o.a] : ['kul', 'breven', 'bridlo', 'krokev', 'kriz'].includes(o.d) && o.n === 1 ? [o.b] : [o.a, o.b]; return F.some(k => dist(k, o.c) < 42); }

const cache = new Map(), P2 = d => cache.get(d) || (cache.set(d, new Path2D(d)), cache.get(d));
/** znamení doprostřed (x, y) do čtverce o straně s */
export function kresba(c, k, x, y, s, col) {
  c.save(); c.translate(x, y); c.fillStyle = c.strokeStyle = col; c.lineCap = 'round'; const K = KRESBY[k];
  if (K) { const [bx, by, bw, bh] = K[1], q = s / Math.max(bw, bh); c.scale(q, q); c.translate(-bx - bw / 2, -by - bh / 2); for (const d of K[2].split('|')) c.fill(P2(d)); } else { c.scale(s / 100, s / 100); c.translate(-50, -50); for (const [d, t] of VLASTNI[k][1]) if (t) { c.lineWidth = t; c.stroke(P2(d)); } else c.fill(P2(d)); }
  c.restore();
}
/** pole znaku do obdélníku w × h (počátek vlevo nahoře); tvar kolem si ořízne volající */
function pole(c, o, w, h, k = {}) {
  const A = BARVY[o.a][1], B = BARVY[o.b][1], poly = (...L) => { c.beginPath(); L.forEach(([x, y], i) => i ? c.lineTo(x * w, y * h) : c.moveTo(x * w, y * h)); c.closePath(); c.fill(); }, R = (x, y, a, b) => c.fillRect(x * w, y * h, a * w, b * h), m = Math.min(w, h); c.fillStyle = A; c.fillRect(-1, -1, w + 2, h + 2); c.fillStyle = B; const p = .3;
  switch (o.d) {
    case 'svisle': R(.5, 0, .51, 1.01); break; case 'vodorovne': R(0, .5, 1.01, .51); break; case 'kosmo': poly([0, 0], [1, 1], [0, 1]); break; case 'sikmo': poly([1, 0], [1, 1], [0, 1]); break;
    case 'ctvrceny': R(.5, 0, .51, .5); R(0, .5, .5, .51); break; case 'krizem': poly([0, 0], [.5, .5], [0, 1]); poly([1, 0], [.5, .5], [1, 1]); break;
    case 'kul': R(.5 - p / 2, 0, p, 1.01); break; case 'breven': R(0, .5 - p / 2, 1.01, p); break; case 'bridlo': poly([-.2, 0], [.2, 0], [1.2, 1], [.8, 1]); break; case 'krokev': poly([0, .78], [.5, .3], [1, .78], [1, 1.04], [.5, .56], [0, 1.04]); break;
    case 'kriz': { const q = m * .2, cy = (k.cy ?? .44) * h; c.fillRect(w / 2 - q / 2, 0, q, h + 1); c.fillRect(0, cy - q / 2, w + 1, q); break; } case 'hlava': R(0, 0, 1.01, .3); break;
    case 'lem': c.save(); c.lineWidth = m * .24; c.strokeStyle = B; if (k.obrys) { k.obrys(); c.stroke(); } else c.strokeRect(0, 0, w, h); c.restore(); break;
    case 'pruhy': for (let i = 0; i < 3; i++) R((i * 2 + 1) / 6, 0, 1 / 6, 1.01); break; case 'tramy': for (let i = 0; i < 3; i++) R(0, (i * 2 + 1) / 6, 1.01, 1 / 6); break;
    case 'routy': { const q = m / 4, t = q * 1.5; for (let i = -1; i < w / q + 1; i++) for (let j = -1; j < h / t + 1; j++) { c.beginPath(); const x = i * q, y = j * t; c.moveTo(x, y - t / 2); c.lineTo(x + q / 2, y); c.lineTo(x, y + t / 2); c.lineTo(x - q / 2, y); c.closePath(); c.fill(); } break; }
    case 'sach': { const q = m / 5; for (let i = 0; i * q < w; i++) for (let j = 0; j * q < h; j++) if (i + j & 1) c.fillRect(i * q, j * q, q + .5, q + .5); break; }
  }
  if (!o.z) return; const C = BARVY[o.c][1], hl = o.d === 'hlava' ? .15 : 0, cy = (k.cy ?? .46) + hl, z = i => i % 2 && o.y ? o.y : o.z, sh = 1 - hl * 1.3, lem = o.d === 'lem' ? .82 : 1, S = m * lem * sh;
  if (o.n === 1) kresba(c, z(0), w / 2, cy * h, S * (k.jedno ?? .72), C); else if (o.n === 2) for (const i of [0, 1]) kresba(c, z(i), w * (i ? .5 + .235 * lem : .5 - .235 * lem), cy * h, Math.min(w * .42 * lem, h * .7), C);
  else { const dx = Math.min(.24 * w, .3 * h) * lem, dy = .21 * h * sh * lem, s = Math.min(dx * 1.7, dy * 1.85); (o.n === 3 ? [[-1, -1, 0], [1, -1, 1], [0, 1.02, 0]] : [[-1, -1, 0], [1, -1, 1], [-1, 1, 1], [1, 1, 0]]).forEach(([x, y, i]) => kresba(c, z(i), w / 2 + x * dx * (o.n === 4 && y > 0 ? .88 : 1), cy * h + y * dy, s * (o.n === 4 && y > 0 ? .9 : 1), C)); }
}
/** štít široký w do obrázku na místo (x, y) */
export function stit(c, o, x, y, w) {
  const obrys = () => { c.beginPath(); TVARY[o.t][1]({ moveTo: (a, b) => c.moveTo((a + .5) * w, b * w), lineTo: (a, b) => c.lineTo((a + .5) * w, b * w), bezierCurveTo: (...q) => c.bezierCurveTo(...q.map((v, i) => i % 2 ? v * w : (v + .5) * w)) }); c.closePath(); };
  c.save(); c.translate(x, y); obrys(); c.save(); c.clip(); pole(c, o, w, w * 1.2, { obrys, cy: o.t === 'slza' ? .4 : .44, jedno: o.t === 'slza' ? .64 : .72 }); c.restore(); c.lineJoin = 'round'; obrys(); c.lineWidth = w * .05; c.strokeStyle = '#33271a'; c.stroke(); c.restore();
}
/** samostatný obrázek štítu do panelu */
export function obrazek(o, w = 128, cv = document.createElement('canvas')) { cv.width = w; cv.height = Math.round(w * 1.2); const c = cv.getContext('2d'), e = w * .03; c.clearRect(0, 0, w, cv.height); stit(c, o, e, e * 1.1, w - 2 * e); return cv; }
/** tlačítko návrháře: jen znamení, jen dělení */
export const nahled = (f, w = 44, h = 44) => { const cv = document.createElement('canvas'); cv.width = w * 2; cv.height = h * 2; const c = cv.getContext('2d'); f(c, w * 2, h * 2); return cv; };
export const nahledPole = (c, o, w, h) => { c.save(); c.beginPath(); c.rect(0, 0, w, h); c.clip(); pole(c, o, w, h); c.restore(); };

// ---- atlas 1024 × 1024: štít, vlajka na šířku, prapor na výšku a tři barvy na praporky
const N = 1024, KUS = { stit: [8, 8, 440, 528], vlajka: [472, 8, 544, 340], prapor: [472, 372, 300, 644], barvy: [16, 600, 384, 128] };
/** převod místa v kusu (0–1, shora) na souřadnice textury */
export const uv = (k, x, y) => { const [a, b, w, h] = KUS[k]; return [(a + 2 + x * (w - 4)) / N, (b + 2 + y * (h - 4)) / N]; };
function atlas(o, cv) {
  const c = cv.getContext('2d'); c.fillStyle = BARVY[o.a][1]; c.fillRect(0, 0, N, N); const kus = (k, f) => { const [x, y, w, h] = KUS[k]; c.save(); c.translate(x, y); c.beginPath(); c.rect(-6, -6, w + 12, h + 12); c.clip(); f(w, h); c.restore(); };
  { const [x, y, w] = KUS.stit; c.fillStyle = '#33271a'; c.fillRect(0, 0, 456, 552); stit(c, o, x, y, w); }
  kus('vlajka', (w, h) => pole(c, o, w, h, { cy: .5, jedno: .84 })); kus('prapor', (w, h) => { pole(c, { ...o, z: '' }, w, h, { cy: .38 }); if (!o.z) return; const q = { ...o, d: 'cele', n: 1 }, C = BARVY[o.c][1], y = h * .38; if (o.n === 2) { kresba(c, q.z, w / 2, h * .25, w * .62, C); kresba(c, o.y || q.z, w / 2, h * .6, w * .62, C); } else if (o.n > 2) [0, 1, 2].forEach(i => kresba(c, i % 2 && o.y ? o.y : q.z, w / 2, h * (.18 + i * .25), w * .5, C)); else kresba(c, q.z, w / 2, y, w * .8, C); });
  kus('barvy', (w, h) => [o.a, o.b, o.z ? o.c : o.b].forEach((k, i) => { c.fillStyle = BARVY[k][1]; c.fillRect(i * w / 3, -6, w / 3 + 6, h + 12); }));
}

/** kde štít na stavbě visí: [x, y, z (podle vzhledu), šířka, na které části stavby, otočení] */
const KDE = {
  brana: [[0, 4.72, 2.9, 1.15, 'up1'], [0, 7.02, -2.83, 1, 'up1', Math.PI]], pbrana: [[0, 3.95, 1.12, .8, 'up1'], [0, 3.85, -1.12, .8, 'up1', Math.PI]], kasarny: [[0, 3.55, [.13, .45], .8, 'up1']],
  radnice: [[0, 4.55, 3.9, 1, 'up1']], tvrz: [[0, 5, 3.72, 1.3, 'up1']], palac: [[0, 4.35, 3.82, 1.3, 'base']],
};
const MAX = 128, _s = new THREE.Vector3();
export class Erby {
  constructor(g) {
    this.g = g; this.cv = document.createElement('canvas'); this.cv.width = this.cv.height = N; this.tex = new THREE.CanvasTexture(this.cv); this.tex.flipY = false; this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8; G.tErb.value = this.tex; this.q = new THREE.Matrix4();
    this.m = new THREE.InstancedMesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ map: this.tex, roughness: .62, metalness: .05 }), MAX); this.m.count = 0; this.m.frustumCulled = false; this.m.receiveShadow = true; g.scene.add(this.m); this.set(null);
  }
  /** nastaví znak hry; null = základní */
  set(o) {
    this.o = cisti(o); this.vlastni = !!o; atlas(this.o, this.cv); this.tex.needsUpdate = true; const s = new THREE.Shape(), y = v => .6 - v; TVARY[this.o.t][1]({ moveTo: (a, b) => s.moveTo(a, y(b)), lineTo: (a, b) => s.lineTo(a, y(b)), bezierCurveTo: (a, b, c, d, e, f) => s.bezierCurveTo(a, y(b), c, y(d), e, y(f)) });
    const E = new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: false, curveSegments: 10 }), P = E.attributes.position, U = E.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, ...uv('stit', P.getX(i) + .5, (.6 - P.getY(i)) / 1.2)); this.m.geometry.dispose(); this.m.geometry = E;
  }
  data() { return this.vlastni ? { znak: this.o } : {}; }
  /** rozvěsí štíty po stavbách */
  sync() {
    const g = this.g; let n = 0; for (const b of g.blds) for (const [x, y, z, w, part, ry = 0] of b.id === 'brana' && b.v > 1 ? [] /* brána z návrháře má znak podle návrhu */ : KDE[b.id] || []) { if (n >= MAX || !g.parts(b).includes(part)) continue; this.q.makeRotationY(ry).scale(_s.set(w, w, 1)).setPosition(x, y, z.length ? z[(b.v || 0) % z.length] : z).premultiply(b.m); this.m.setMatrixAt(n++, this.q); }
    this.m.count = n; this.m.visible = n > 0; this.m.instanceMatrix.needsUpdate = true;
  }
}
