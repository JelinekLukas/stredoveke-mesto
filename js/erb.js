// Znak sídla: skládá se z vybraných výsad. V panelu je jako obrázek, ve městě visí na branách a hlavních stavbách.
import * as THREE from 'three';
import { VYSADY } from './vysady.js';

const GOLD = '#e0b13e', SIL = '#e6e4dc', RED = '#9c2a22', BLUE = '#26497a', GREEN = '#2f6236', BLACK = '#23211f';
/** pole štítu, barva znamení a tvary v rámečku 100 × 100: [cesta, tloušťka čáry (0 = výplň), jiná barva] */
const ZN = {
  selske: [GREEN, GOLD, [['M50 96V34', 5], ...[0, 1, 2, 3].flatMap(i => [-1, 1].map(s => [`M50 ${70 - i * 14}C${50 + s * 6} ${54 - i * 14} ${50 + s * 20} ${54 - i * 14} ${50 + s * 24} ${46 - i * 14}C${50 + s * 26} ${62 - i * 14} ${50 + s * 14} ${72 - i * 14} 50 ${70 - i * 14}Z`, 0])), ['M50 4C58 14 58 24 50 32C42 24 42 14 50 4Z', 0], ['M50 88C64 86 74 78 80 66', 4], ['M50 88C36 86 26 78 20 66', 4]]],
  lesni: [GOLD, GREEN, [['M44 74H56V96H44Z', 0, '#5a3a20'], ['M50 4L70 32H60L80 56H66L88 80H12L34 56H20L40 32H30Z', 0]]],
  horni: [BLACK, SIL, [['M20 92L74 30', 7], ['M80 92L26 30', 7], ['M58 24L82 8L94 24L76 44Z', 0], ['M42 24L30 10C18 12 8 22 4 36L24 44Z', 0]]],
  sklad: [RED, GOLD, [['M50 10V88', 5], ['M28 90H72', 6], ['M14 26H86', 5], ['M18 26L6 60M18 26L30 60', 2.5], ['M82 26L70 60M82 26L94 60', 2.5], ['M2 60H34C32 74 4 74 2 60Z', 0], ['M66 60H98C96 74 68 74 66 60Z', 0], ['M50 2A7 7 0 1 1 49.9 2Z', 0]]],
  varecne: [BLUE, GOLD, [['M22 30H68V92H22Z', 0], ['M68 42C92 40 92 80 68 78', 7], ['M18 32C12 18 26 10 34 16C40 6 56 8 58 16C70 12 78 24 72 32Z', 0, SIL], ['M36 42V82M54 42V82', 4, '#a87a1e']]],
  pevnostni: [RED, SIL, [['M20 8H34V20H43V8H57V20H66V8H80V36H74V94H26V36H20Z', 0], ['M40 94V72A10 10 0 0 1 60 72V94Z', 0, BLACK], ['M46 44H54V58H46Z', 0, BLACK]]],
  hut: [BLUE, GOLD, [['M50 14L22 92', 6], ['M50 14L78 92', 6], ['M50 2A9 9 0 1 1 49.9 2Z', 0], ['M30 62C42 72 58 72 70 62', 5]]],
  vojsko: [RED, SIL, [['M18 10L74 78', 7], ['M82 10L26 78', 7], ['M62 84L84 64', 6, GOLD], ['M38 84L16 64', 6, GOLD], ['M76 80L88 94', 7, GOLD], ['M24 80L12 94', 7, GOLD]]],
  svobodne: [SIL, RED, [['M50 40V94', 8], ['M50 72H72V82H50ZM50 86H66V95H50Z', 0], ['M50 6A17 17 0 1 1 49.9 6Z', 7]]],
};
const shape = (c, w, h) => { c.beginPath(); c.moveTo(0, 0); c.lineTo(w, 0); c.lineTo(w, h * .5); c.bezierCurveTo(w, h * .78, w * .74, h * .92, w / 2, h); c.bezierCurveTo(w * .26, h * .92, 0, h * .78, 0, h * .5); c.closePath(); };
/** nakreslí znak do plátna; prázdná místa jsou šedá, aby bylo vidět, že něco ještě přijde */
export function kresli(vys, w = 256, cv = document.createElement('canvas'), jen = 0) {
  const h = Math.round(w * 1.2), c = cv.getContext('2d'), by = r => vys.find(k => VYSADY[k].r === r); cv.width = w; cv.height = h; c.clearRect(0, 0, w, h); const e = w * .03; c.save(); c.translate(e, e); const W = w - 2 * e, H = h - 2 * e; shape(c, W, H); c.save(); c.clip();
  const part = (k, x, y, a, b, cx, cy, s) => { const z = ZN[k]; c.fillStyle = z ? z[0] : '#6d6a62'; c.fillRect(x, y, a, b); if (!z) return; c.save(); c.translate(cx - s / 2, cy - s / 2); c.scale(s / 100, s / 100); c.lineCap = 'round'; for (const [d, t, q] of z[2]) { const p = new Path2D(d); if (t) { c.lineWidth = t; c.strokeStyle = q || z[1]; c.stroke(p); } else { c.fillStyle = q || z[1]; c.fill(p); } } c.restore(); };
  const [a, b, d] = jen ? [vys[0]] : [1, 2, 3].map(by), top = d ? H * .34 : 0; if (d) part(d, 0, 0, W, top, W / 2, top / 2, top * .82);
  if (b || d) { const m = (H + top) / 2 - H * .07, s = Math.min(W * .4, (H - top) * .6); part(a, 0, top, W / 2, H, W * .27, m, s); part(b, W / 2, top, W / 2, H, W * .73, m, s); } else part(a, 0, 0, W, H, W / 2, H * .45, W * .66);
  c.lineWidth = w * .012; c.strokeStyle = '#1c1916'; c.beginPath(); if (b || d) { c.moveTo(W / 2, top); c.lineTo(W / 2, H); } if (d) { c.moveTo(0, top); c.lineTo(W, top); } c.stroke(); c.restore(); shape(c, W, H); c.lineWidth = w * .045; c.strokeStyle = '#3a2c18'; c.stroke(); c.lineWidth = w * .02; c.strokeStyle = GOLD; c.stroke(); c.restore(); return cv;
}

/** malý štít jen s jedním znamením, k volbě výsady */
export const maly = (k, w = 72) => { const cv = document.createElement('canvas'), o = VYSADY[k].r; return kresli([k], w, cv, o); };
/** kde štít na stavbě visí: [x, y, z, šířka, na které části stavby] */
const KDE = {
  brana: [[0, 4.72, 2.9, 1.15, 'up1'], [0, 7.02, -2.83, 1, 'up1', Math.PI]], pbrana: [[0, 3.95, 1.12, .8, 'up1'], [0, 3.85, -1.12, .8, 'up1', Math.PI]], kasarny: [[0, 3.55, [.13, .45], .8, 'up1']],
  radnice: [[0, 4.55, 3.9, 1, 'up1']], tvrz: [[0, 5, 3.72, 1.3, 'up1']], palac: [[0, 4.35, 3.82, 1.3, 'base']],
};
export class Erby {
  constructor(g) {
    this.g = g; this.cv = document.createElement('canvas'); this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4; const s = new THREE.Shape(), H = 1.2; s.moveTo(-.5, H / 2); s.lineTo(.5, H / 2); s.lineTo(.5, 0); s.bezierCurveTo(.5, -H * .28, .24, -H * .42, 0, -H / 2); s.bezierCurveTo(-.24, -H * .42, -.5, -H * .28, -.5, 0);
    const G = new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: false, curveSegments: 8 }), P = G.attributes.position, uv = G.attributes.uv; for (let i = 0; i < P.count; i++) uv.setXY(i, P.getX(i) + .5, P.getY(i) / H + .5);
    this.m = new THREE.InstancedMesh(G, new THREE.MeshStandardMaterial({ map: this.tex, roughness: .62, metalness: .05 }), 96); this.m.count = 0; this.m.frustumCulled = false; this.m.castShadow = false; this.m.receiveShadow = true; g.scene.add(this.m); this.q = new THREE.Matrix4(); this.k = '';
  }
  redraw() { this.k = ''; this.sync(); }
  /** rozvěsí znaky po stavbách, které je mají vidět */
  sync() {
    const g = this.g, V = g.camp?.vys || []; let n = 0; if (V.length) { const k = V.join(); if (k !== this.k) { this.k = k; kresli(V, 256, this.cv); this.tex.dispose(); this.tex.needsUpdate = true; } for (const b of g.blds) for (const [x, y, z, w, part, ry = 0] of KDE[b.id] || []) { if (n >= 96 || !g.parts(b).includes(part)) continue; this.q.makeRotationY(ry).scale(_s.set(w, w, 1)).setPosition(x, y, z.length ? z[(b.v || 0) % z.length] : z).premultiply(b.m); this.m.setMatrixAt(n++, this.q); } }
    this.m.count = n; this.m.visible = n > 0; this.m.instanceMatrix.needsUpdate = true;
  }
}
const _s = new THREE.Vector3();
