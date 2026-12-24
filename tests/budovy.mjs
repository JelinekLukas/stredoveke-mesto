// Vytvoří každou budovu ve všech podobách a ohlásí vadnou geometrii.
import { registerHooks } from 'node:module';
const three = new URL('../vendor/three.module.min.js', import.meta.url).href;
registerHooks({ resolve: (s, c, next) => s === 'three' ? { url: three, shortCircuit: true } : next(s, c) });
const { proto, DEFS } = await import('../js/buildings.js');
for (const f of ['2', '3', '4']) await import(`../js/buildings${f}.js`);
let n = 0, bad = 0;
for (const id in DEFS) for (let v = 0; v < DEFS[id].v; v++) {
  const p = proto(id, v); let t = 0, e = 0;
  for (const g of Object.values(p.geo)) { t += g.index.count / 3; for (const x of g.attributes.position.array) if (!isFinite(x)) e++; }
  n++; if (e) bad++; console.log(id, v, t | 0, e ? 'CHYBA ' + e : '');
}
console.log(`${n} podob, vadných ${bad}`); process.exitCode = bad ? 1 : 0;
