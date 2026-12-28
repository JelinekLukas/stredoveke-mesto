// Krajiny: ze jména a čísla (semínka) vznikne vždycky stejná krajina. Tady jsou výšky, voda, lesy, půda a kámen;
// kreslení a úpravy terénu má world.js. 'udoli' je původní krajina, její čísla se nesmí měnit, stojí na ní starší uložené hry.
import { fbm2, ridged2, noise2, sstep, clamp, lerp, rng, TAU } from './util.js';

/** polovina strany mapy v metrech; PUV je velikost, se kterou hra začínala */
export const HALF = 384, PUV = 320;
/** n = jméno, t = popis; les, uroda = posun proti údolí, skal = počet skalisek, ton = odstín trávy */
export const TYPY = {
  udoli: { n: 'Údolí řeky', t: 'Původní krajina. Řeka, louky, lesy i kámen, ode všeho něco.', les: 0, uroda: 0, skal: 13, ton: [1, 1, 1] },
  soutok: { n: 'Soutok dvou řek', t: 'U řek je nejlepší půda a dost ryb. Voda chrání před lapky, ale za ní už potřebuješ mosty.', les: -.02, uroda: .05, skal: 14, ton: [.96, 1.02, .96] },
  jezera: { n: 'Jezerní kraj', t: 'Jezera mezi lesy a loukami. Ryb je dost, ale na velké město musíš hledat místo.', les: .06, uroda: -.02, skal: 14, ton: [.92, 1, .98] },
  lesy: { n: 'Hluboké lesy', t: 'Dřeva víc, než spotřebuješ. Mýtina je malá a místo na pole musíš nejdřív vykácet.', les: .27, uroda: -.03, skal: 14, ton: [.88, .97, .90] },
  vrchovina: { n: 'Vrchovina', t: 'Kopce a spousta kamene. Rovného místa a dobré půdy je málo, zato se tu dobře brání. Nejtěžší krajina.', les: .03, uroda: -.07, skal: 22, ton: [1.04, 1, .92] },
  rovina: { n: 'Úrodná rovina', t: 'Široká pole a nejlepší půda. Lesa a kamene je málo, tak s nimi šetři.', les: -.25, uroda: .13, skal: 8, ton: [1.10, 1.03, .86] },
  pobrezi: { n: 'Pobřeží', t: 'Na jedné straně moře, odtud lapkové nepřijdou. Plno ryb, půda u vody je písčitá.', les: -.03, uroda: -.02, skal: 13, ton: [1.02, 1.02, .94] },
};
const KEY = Object.keys(TYPY);

// ---- údolí: původní výpočet
const reka0 = z => 118 + 42 * Math.sin(z / 95 + .6) + 16 * Math.sin(z / 41) + (z < -PUV ? (z + PUV) * .12 : 0) + (z > PUV ? (z - PUV) * .2 : 0);
const udoli = {
  typ: 'udoli', sem: 0, T: TYPY.udoli, hrad: { x: -118, z: -112 }, tok: [.12, -1],
  /** vzdálenost ke břehu, ve vodě záporná */
  voda: (x, z) => Math.abs(x - reka0(z)) - 9 - 2.5 * noise2(z / 50, 3),
  vyska(x, z) {
    const r = Math.hypot(x, z * .96) + 70 * fbm2(x / 260 + 9, z / 260);
    let h = 3.4 + 3.2 * fbm2(x / 150, z / 150, 4) + 1.0 * fbm2(x / 42 + 5, z / 42, 3);
    h += 21 * sstep(78, 30, Math.hypot(x + 118, z + 112) + 14 * fbm2(x / 45, z / 45, 3)); // hradní kopec
    const north = clamp(.62 - z / 1500 - Math.abs(x) / 9000 * -1, .16, 1);
    const m = sstep(300, 1250, r), hill = sstep(270, 560, r);
    h += hill * (16 + 34 * (fbm2(x / 210 + 3, z / 210, 4) + .45)) * lerp(.55, 1, north);
    h += m * 520 * north * ridged2(x / 760 + 1.7, z / 760 + 4.1, 6) + m * 60 * north * ridged2(x / 190, z / 190, 4);
    const d = Math.abs(x - reka0(z)), w = 9 + 2.5 * noise2(z / 50, 3), far = 1 + sstep(300, 1500, Math.abs(z)) * 5;
    h = lerp(Math.min(h, .6 + d * .16), h, sstep(10, 60 * far, d - w));
    return lerp(-2.4, Math.max(h, .75), sstep(-4, 7, d - w));
  },
  /** úrodnost půdy 0–1: velké skvrny, u řeky lepší, na kopcích horší */
  puda(x, z) { return clamp(.44 + 1.05 * fbm2(x / 95 + 31.7, z / 95 - 12.3, 3) + .22 * sstep(75, 22, Math.abs(x - reka0(z))) - .5 * sstep(7, 17, this.vyska(x, z))); },
  /** hustota lesa; nad 0,1 roste les */
  les(x, z) { const R = Math.hypot(x, z); return fbm2(x / 75 + 4, z / 75 + 4) + sstep(150, 300, R) * .30 - sstep(170, 90, R) * .55 - (Math.hypot(x + 118, z + 112) < 60 ? 1 : 0); },
  jehlici: (x, z) => fbm2(x / 60 + 20, z / 60) + sstep(180, 300, Math.hypot(x, z)) * .15,
  daleko: (x, z) => fbm2(x / 75 + 4, z / 75 + 4),
};

// ---- ostatní krajiny: skládají se z řek, jezer, moře a kopců podle semínka
class Kraj {
  constructor(typ, sem) {
    const T = TYPY[typ], r = rng(sem * 97 + KEY.indexOf(typ) * 7919 + 3); Object.assign(this, { typ, sem, T, ox: r.range(-9000, 9000), oz: r.range(-9000, 9000), reky: [], jezera: [], more: null, kopce: [], hory: 1, vlny: 1, vrchy: 0, mytina: 1, tok: [.12, -1] });
    const reka = (off, w, th = r() * TAU) => ({ s: Math.sin(th), c: Math.cos(th), off, w, a: r.range(26, 46), p: r.range(80, 115), f: r() * TAU, b: r.range(8, 17), q: r.range(34, 48), g: r() * TAU, n: r.range(0, 99) }), smer = o => { this.tok = [-o.s, -o.c].map(v => v || .01); return o; };
    if (typ === 'soutok') { const a = smer(reka(r.range(70, 105), 10)); this.reky.push(a); const b = reka(r.range(-60, 60), 7.5, Math.atan2(a.s, a.c) + r.range(1.05, 1.6)); b.od = a; b.str = r() < .5 ? 1 : -1; a.off *= b.str; this.reky.push(b); }
    if (typ === 'lesy') this.reky.push(smer(reka(r.range(80, 130) * (r() < .5 ? 1 : -1), 5.5))); if (typ === 'vrchovina') this.reky.push(smer(reka(r.range(95, 140) * (r() < .5 ? 1 : -1), 6.5))); if (typ === 'rovina') this.reky.push(smer(reka(r.range(150, 215) * (r() < .5 ? 1 : -1), 9)));
    if (typ === 'pobrezi') { const o = reka(r.range(125, 175), 0); this.more = o; this.tok = [o.c * .3, -o.s * .3].map(v => v || .01); }
    if (typ === 'jezera') { this.tok = [.08, .1]; const n = r.int(5, 7); for (let i = 0; i < 200 && this.jezera.length < n; i++) { const R = r.range(24, 58), a = r() * TAU, d = this.jezera.length ? r.range(60 + R, 330) : r.range(62, 95) + R; const j = { x: Math.sin(a) * d, z: Math.cos(a) * d, R, e: r.range(.7, 1), t: r() * TAU, n: r.range(0, 99) }; if (this.jezera.every(q => Math.hypot(q.x - j.x, q.z - j.z) > q.R + R + 34)) this.jezera.push(j); } }
    const N = { vrchovina: 9, rovina: 1, jezera: 3, lesy: 3 }[typ] ?? 2; if (typ === 'vrchovina') { this.vrchy = 15; this.hory = 1.1; } if (typ === 'rovina') { this.vlny = .45; this.hory = .16; } if (typ === 'pobrezi') this.hory = .6; if (typ === 'lesy') this.mytina = .62; if (typ === 'jezera') this.hory = .75;
    for (let i = 0; i < 300 && this.kopce.length < N; i++) { const a = r() * TAU, d = this.kopce.length ? r.range(120, 340) : r.range(130, 185), x = Math.sin(a) * d, z = Math.cos(a) * d; if (this.voda(x, z) < 62 || this.kopce.some(q => Math.hypot(q.x - x, q.z - z) < 105)) continue; this.kopce.push({ x, z, h: this.kopce.length ? r.range(10, 22) : r.range(18, 22), r: r.range(24, 34), R: r.range(70, 90) }); }
    this.hrad = this.kopce[0] || { x: 1e5, z: 1e5 }; const sa = r() * TAU, o = this.more || this.reky[0]; this.hs = this.more ? -o.c : Math.sin(sa); this.hc = this.more ? o.s : Math.cos(sa); // hory jsou na opačné straně než moře
  }
  osa(o, x, z) { const u = x * o.c - z * o.s, v = x * o.s + z * o.c, A = v / o.p + o.f, B = v / o.q + o.g, k = o.a / o.p * Math.cos(A) + o.b / o.q * Math.cos(B); return (u - o.off - o.a * Math.sin(A) - o.b * Math.sin(B)) / Math.sqrt(1 + k * k * .8); }
  voda(x, z) {
    let d = 1e9; for (const o of this.reky) { const q = this.osa(o, x, z); if (o.od && this.osa(o.od, x, z) * o.str > 0) continue; d = Math.min(d, Math.abs(q) - o.w - o.w * .27 * noise2((x * o.s + z * o.c) / 50, o.n)); }
    for (const j of this.jezera) { const dx = x - j.x, dz = z - j.z, c = Math.cos(j.t), s = Math.sin(j.t), l = Math.hypot(dx * c - dz * s, (dx * s + dz * c) / j.e); if (l < j.R + 260) d = Math.min(d, l - j.R - j.R * .55 * fbm2(x / 55 + j.n, z / 55, 3)); }
    if (this.more) d = Math.min(d, -this.osa(this.more, x, z) + 13 * fbm2(x / 60 + this.ox, z / 60, 3)); return d;
  }
  vyska(x, z) {
    const X = x + this.ox, Z = z + this.oz, R = Math.hypot(x, z), r = R * .98 + 70 * fbm2(X / 260, Z / 260), dw = this.voda(x, z);
    let h = 3.4 + 3.2 * this.vlny * fbm2(X / 150, Z / 150, 4) + this.vlny * fbm2(X / 42 + 5, Z / 42, 3);
    if (this.vrchy) h += this.vrchy * sstep(45, 170, R) * sstep(-.10, .42, fbm2(X / 125 + 2, Z / 125, 3)) * 1.5;
    for (const k of this.kopce) { const d = Math.hypot(x - k.x, z - k.z); if (d < k.R + 16) h += k.h * sstep(k.R, k.r, d + 14 * fbm2(X / 45, Z / 45, 3)); }
    const t = x * this.hs + z * this.hc, n = clamp(.62 + t / 1500 + Math.abs(x * this.hc - z * this.hs) / 9000, .16, 1) * this.hory, m = sstep(360, 1310, r), hill = sstep(330, 620, r) * Math.min(1, this.hory * 1.6);
    h += hill * (16 + 34 * (fbm2(X / 210 + 3, Z / 210, 4) + .45)) * lerp(.55, 1, Math.min(1, n)); if (m) h += m * n * (520 * ridged2(X / 760, Z / 760, 6) + 60 * ridged2(X / 190, Z / 190, 4));
    const far = 1 + sstep(360, 1500, R) * 5; h = lerp(Math.min(h, .6 + (dw + 9) * .16), h, sstep(10, 60 * far, dw)); return lerp(-2.4, Math.max(h, .75), sstep(-4, 7, dw));
  }
  puda(x, z) { const w = this.voda(x, z); return clamp(.44 + this.T.uroda + 1.05 * fbm2((x + this.ox) / 95, (z + this.oz) / 95, 3) + (this.more ? -.16 : .22) * sstep(66, 13, w) - .5 * sstep(7, 17, this.vyska(x, z))); }
  les(x, z) { const R = Math.hypot(x, z), k = this.mytina, D = this.hrad; return fbm2((x + this.ox) / 75, (z + this.oz) / 75) + this.T.les + sstep(150 * k, 300, R) * .30 - sstep(170 * k, 90 * k, R) * (.55 + Math.max(0, this.T.les)) - sstep(70, 48, Math.hypot(x - D.x, z - D.z) + 45 * noise2((x + this.ox) / 38, (z + this.oz) / 38)); }
  jehlici(x, z) { return fbm2((x + this.ox) / 60, (z + this.oz) / 60) + sstep(180, 300, Math.hypot(x, z)) * .15 + (this.typ === 'vrchovina' ? .16 : this.typ === 'lesy' ? .07 : this.typ === 'rovina' ? -.12 : 0); }
  daleko(x, z) { return fbm2((x + this.ox) / 75, (z + this.oz) / 75) + this.T.les * .6; }
}
const pamet = new Map();
/** krajina podle jména a čísla; neznámé jméno dá původní údolí */
export function kraj(typ, sem) { if (typ === 'udoli' || typeof typ !== 'string' || !Object.hasOwn(TYPY, typ) || !Number.isFinite(sem)) return udoli; const k = typ + (sem = Math.abs(Math.floor(sem)) % 1e6); if (!pamet.has(k)) { if (pamet.size > 40) pamet.clear(); pamet.set(k, new Kraj(typ, sem)); } return pamet.get(k); }

/** ložiska kamene: dvě kousek od středu mapy, ostatní kdekoliv v rovině */
export function skaly(K) {
  const o = [], rovne = (x, z, h) => [[7, 0], [-7, 0], [0, 7], [0, -7]].every(([u, v]) => Math.abs(K.vyska(x + u, z + v) - h) <= 2.6), hledej = (r, n, M, blizko) => { for (let i = 0; i < 4000 && o.length < n; i++) { const near = blizko && o.length < 2, R = near ? r.range(48, 105) : M, a = r() * TAU, x = near ? Math.sin(a) * R : r.range(-R, R), z = near ? Math.cos(a) * R : r.range(-R, R), h = K.vyska(x, z); if (h < 2 || h > 26 || (!blizko && Math.max(Math.abs(x), Math.abs(z)) < PUV - 12) || (K === udoli ? Math.abs(x - reka0(z)) < 32 : K.voda(x, z) < 22) || o.some(q => Math.hypot(q.x - x, q.z - z) < 92)) continue; if (!rovne(x, z, h)) continue; o.push({ i: o.length, x: Math.round(x), z: Math.round(z), n: Math.round(r.range(24, 42)) * 10 }); } };
  if (K === udoli) { hledej(rng(4711), 13, 270, 1); hledej(rng(4712), 17, 350, 0); } else hledej(rng(K.sem + 4713), K.T.skal, 340, 1); return o;
}

/** Dá se tu hrát? Kolem středu musí být dost souvislé roviny, blízko kámen, les a dobrá půda. */
export function vhodna(K) {
  const S = 9, n = 45, id = (i, j) => j * n + i, P = i => (i - (n - 1) / 2) * S, rov = new Uint8Array(n * n); let les = 0, puda = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = P(i), z = P(j), h = K.vyska(x, z); if (h < 1.2 || Math.abs(K.vyska(x + 4, z) - h) > 1.3 || Math.abs(K.vyska(x, z + 4) - h) > 1.3) continue; rov[id(i, j)] = 1; if (K.les(x, z) > .1) les++; if (K.puda(x, z) > .5) puda++; }
  const vid = new Uint8Array(n * n), m = (n - 1) / 2; let nej = 0, L = null; for (let s = 0; s < n * n; s++) { if (!rov[s] || vid[s]) continue; const Q = [s]; vid[s] = 1; for (let a = 0; a < Q.length; a++) { const i = Q[a] % n, j = (Q[a] / n) | 0; for (const [u, v] of [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]]) if (u >= 0 && v >= 0 && u < n && v < n && rov[id(u, v)] && !vid[id(u, v)]) { vid[id(u, v)] = 1; Q.push(id(u, v)); } } if (Q.length > nej) { nej = Q.length; L = new Set(Q); } }
  if (nej < n * n * .33) return false; let stred = 0, all = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (Math.hypot(i - m, j - m) * S < 95) { all++; if (L.has(id(i, j))) stred++; } if (stred < all * .62) return false;
  const D = skaly(K), blizko = D.filter(d => Math.hypot(d.x, d.z) < 170 && L.has(id(Math.round(d.x / S + m), Math.round(d.z / S + m)))).length; return D.length >= Math.min(8, K.T.skal) && blizko >= 2 && les > n * n * .04 && puda > n * n * (K.typ === 'vrchovina' ? .06 : .12);
}
/** nové semínko, na kterém se dá hrát */
export function novaPodoba(typ, r = Math.random) { if (typ === 'udoli') return 0; let s = 1; for (let i = 0; i < 40; i++) { s = 1 + Math.floor(r() * 99999); if (vhodna(kraj(typ, s))) break; } return s; }

/** mapka do okna nové hry: voda, louky, lesy, dobrá půda, svahy a skaliska */
export function mapka(K, cv, n = 96) {
  cv.width = cv.height = n; const c = cv.getContext('2d'), I = c.createImageData(n, n), D = I.data, S = HALF * 2 / n, H = new Float32Array((n + 1) * (n + 1)); for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) H[j * (n + 1) + i] = K.vyska(i * S - HALF, j * S - HALF);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + .5) * S - HALF, z = (j + .5) * S - HALF, h = H[j * (n + 1) + i], sv = clamp(1 + ((h - H[j * (n + 1) + i + 1]) + (h - H[(j + 1) * (n + 1) + i])) * -.055, .55, 1.4); let q; if (h < .55) q = [44, 84, 104]; else { const f = K.puda(x, z), m = clamp((f - .35) * 2.2); q = K.les(x, z) > .1 ? [38, 62, 34] : [lerp(112, 128, m), lerp(118, 140, m), lerp(70, 62, m)]; q = q.map(v => v * sv); } const k = (j * n + i) * 4; D[k] = q[0]; D[k + 1] = q[1]; D[k + 2] = q[2]; D[k + 3] = 255; }
  c.putImageData(I, 0, 0); c.fillStyle = '#d8d5cc'; c.strokeStyle = '#2a2a28'; c.lineWidth = n / 130; for (const d of skaly(K)) { c.beginPath(); c.arc((d.x + HALF) / S, (d.z + HALF) / S, n / 58, 0, TAU); c.fill(); c.stroke(); } return cv;
}
