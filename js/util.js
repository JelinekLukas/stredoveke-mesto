// Drobné pomůcky: náhoda se semínkem, šum, interpolace.
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const TAU = Math.PI * 2;

export function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  const f = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.range = (a, b) => a + (b - a) * f();
  f.int = (a, b) => Math.floor(f.range(a, b + 1));
  f.pick = a => a[Math.floor(f() * a.length)];
  return f;
}

const hash2 = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export { hash2 };
export function noise2(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  return lerp(lerp(hash2(ix, iy), hash2(ix + 1, iy), u), lerp(hash2(ix, iy + 1), hash2(ix + 1, iy + 1), u), v) * 2 - 1;
}
export function fbm2(x, y, o = 4) { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * noise2(x, y); const t = x * 1.6 - y * 1.2; y = x * 1.2 + y * 1.6 + 7.3; x = t + 3.1; a *= .5; } return s; }
export function ridged2(x, y, o = 5) { let a = .5, s = 0, w = 1; for (let i = 0; i < o; i++) { let n = 1 - Math.abs(noise2(x, y)); n *= n * w; w = clamp(n * 1.6); s += a * n; const t = x * 1.6 - y * 1.2; y = x * 1.2 + y * 1.6 + 7.3; x = t + 3.1; a *= .5; } return s; }

// drobnosti pro panely
export const $ = s => document.querySelector(s), el = (t, a = {}, ...k) => { const e = document.createElement(t); for (const q in a) q.startsWith('on') ? e.addEventListener(q.slice(2), a[q]) : q === 'text' ? e.textContent = a[q] : e.setAttribute(q, a[q]); e.append(...k); return e; };
