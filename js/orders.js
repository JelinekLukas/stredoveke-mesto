// Rozkazy vojákům: bránit místo, zaútočit, stáhnout se, nebo ať se rozhodnou sami.
import { GATE } from './nav.js';

/** k = značka rozkazu, n = nápis na tlačítku, t = co vojáci udělají */
export const ORDER = {
  sam: { n: 'Ať jdou sami', t: 'Vojáci vyrazí proti nejbližšímu lapkovi, jakmile se přiblíží.' },
  brana: { n: 'Bránit místo', t: 'Klikni na bránu nebo do krajiny. Vojáci se tam postaví a nenechají se odlákat.' },
  utok: { n: 'Zaútočit', t: 'Výpad: vojáci jdou hned po nejbližším lapkovi, ať je kdekoli.' },
  zpet: { n: 'Stáhnout se', t: 'Vojáci přestanou bojovat, vrátí se ke kasárnám a brání jen je.' },
};
const FORT = new Set(['palisada', 'hradba']);

/** Místo obrany podle toho, kam hráč klikl. U brány a zdi se stojí na vnitřní straně, čelem ven. a = kam se vojáci dívají. */
export function holdAt(g, b, x, z) {
  const N = g.nav, S = g.blds.filter(q => ['sklad', 'sypka', 'tabor'].includes(q.id) && !(q.pr < 1)).map(q => g.people.exit(q)), far = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
  if (b && (GATE.has(b.id) || FORT.has(b.id))) {
    // vnitřní strana je ta, odkud je to po cestě blíž k zásobám
    const L = [4.2, -4.2].map(m => ({ x: b.x + Math.sin(b.ry) * m, z: b.z + Math.cos(b.ry) * m })).filter(q => N.near(q.x, q.z) >= 0).map(q => ({ ...q, d: Math.min(1e9, ...S.map(s => N.path(q.x, q.z, s.x, s.z) ? N.tot : 1e8 + far(q, s))) })).sort((p, q) => p.d - q.d), q = L[0] || { x: b.x, z: b.z };
    return { k: 'brana', x: +q.x.toFixed(1), z: +q.z.toFixed(1), a: +Math.atan2(b.x - q.x, b.z - q.z).toFixed(2), n: b.def.n };
  }
  if (b && !b.def.field) { const e = g.people.exit(b); return { k: 'brana', x: +e.x.toFixed(1), z: +e.z.toFixed(1), a: +Math.atan2(e.x - b.x, e.z - b.z).toFixed(2), n: b.def.n }; }
  if (!N.free(x, z)) { const k = N.near(x, z); if (k < 0) return null;[x, z] = N.at(k); } const c = S.length ? S.reduce((o, s) => ({ x: o.x + s.x / S.length, z: o.z + s.z / S.length }), { x: 0, z: 0 }) : { x: 0, z: 0 };
  return { k: 'brana', x: +x.toFixed(1), z: +z.toFixed(1), a: +Math.atan2(x - c.x, z - c.z).toFixed(2), n: '' };
}
/** i-té místo v sevřeném šiku; lučištníci stojí za ním */
export function slotOf(g, O, i, bow) {
  const l = [0, 1, -1, 2, -2][i % 5] * 1.35, b = Math.floor(i / 5) * 1.5 + (bow ? 2.2 : 0), c = Math.cos(O.a), s = Math.sin(O.a), q = { x: O.x + c * l - s * b, z: O.z - s * l - c * b };
  return g.nav.free(q.x, q.z) && g.nav.link(q, O) ? q : { x: O.x, z: O.z };
}
