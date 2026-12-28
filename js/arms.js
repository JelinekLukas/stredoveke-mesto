// Zbraně, zbroj a výcvik. Rána má pevnou sílu, takže jde říct, na kolik ran zbraň koho srazí; náhoda je jen v tom, jestli trefí.
import { clamp } from './util.js';

/** d síla rány, t sekundy mezi ranami, r dosah v metrech, ap = jakou část zbroje rána obejde, tool = čím se kreslí, up = jak se nese v klidu */
export const WEAPON = {
  ruce: { n: 'holé ruce', d: 8, t: 1, r: 1.7, tool: 0, pose: 'sword' },
  kladivo: { n: 'kladivo', d: 13, t: 1.1, r: 1.7, tool: 11, pose: 'sword' }, lopata: { n: 'lopata', d: 14, t: 1.3, r: 2, tool: 14, pose: 'thrust' }, motyka: { n: 'motyka', d: 14, t: 1.3, r: 1.9, tool: 20, pose: 'sword' },
  sekera: { n: 'sekera', d: 21, t: 1.35, r: 1.8, tool: 12, pose: 'sword' }, kyj: { n: 'kyj s hřeby', d: 15, t: 1.1, r: 1.8, tool: 24, pose: 'sword' },
  kopi: { n: 'kopí', d: 20, t: 1.15, r: 2.7, tool: 26, up: 13, pose: 'thrust' }, mec: { n: 'meč', d: 27, t: 1.1, r: 1.9, tool: 22, pose: 'sword' },
  palcat: { n: 'palcát', d: 24, t: 1.15, r: 1.8, ap: .6, tool: 28, pose: 'sword' }, halapartna: { n: 'halapartna', d: 38, t: 1.9, r: 2.8, two: 1, tool: 29, up: 27, pose: 'heavy' },
  kamen: { n: 'kámen z katapultu', d: 75, t: 9, r: 60, ap: .7, tool: 0, pose: 'sword' },
  luk: { n: 'luk', d: 26, t: 3.2, r: 34, two: 1, bow: 1, tool: 23, pose: 'bow' },
};
/** kolik ze síly rány zbroj pohltí */
export const ARMOR = { helma: { n: 'helma', k: .12 }, kyrys: { n: 'kyrys', k: .25 }, nohavice: { n: 'plátové nohavice', k: .1 } };
/** šance, že štít ránu nebo šíp zastaví */
export const BLOCK = .22;
export const LIFE = { foe: 70, man: 100, folk: 60 };
/** co se vyrábí a leží ve zbrojnici: [kdo to dělá, dřevo, groše] */
export const MAKE = { kopi: ['zbrojir', 3, 2], mec: ['zbrojir', 2, 6], palcat: ['zbrojir', 2, 5], halapartna: ['zbrojir', 3, 7], luk: ['zbrojir', 4, 1], stit: ['zbrojir', 4, 1], helma: ['platner', 2, 4], kyrys: ['platner', 3, 8], nohavice: ['platner', 2, 5] };
export const ITEM = { kopi: 'Kopí', mec: 'Meč', palcat: 'Palcát', halapartna: 'Halapartna', luk: 'Luk', stit: 'Štít', helma: 'Helma', kyrys: 'Kyrys', nohavice: 'Plátové nohavice' };
export const GOAL = { kopi: 2, mec: 2, palcat: 0, halapartna: 0, luk: 1, stit: 2, helma: 2, kyrys: 2, nohavice: 2 };
/** nejvíc kusů od každé věci ve zbrojnici */
export const ROOM = 12;
/** čím se brání lidé bez výzbroje: nářadím svého řemesla */
export const TRADE = { drevorubec: 'sekera', reznik: 'sekera', kamenik: 'kladivo', kovar: 'kladivo', zbrojir: 'mec', platner: 'kladivo', statek: 'lopata', hajovna: 'lopata', dobytek: 'lopata', staje: 'lopata' };

const PIECE = [['h', 'helma'], ['b', 'kyrys'], ['l', 'nohavice']];
export const pieces = g => PIECE.filter(([k]) => g?.[k]).map(q => q[1]);
/** jakou část rány zbroj pohltí */
export const soak = (g, w) => pieces(g).reduce((s, k) => s + ARMOR[k].k, 0) * (1 - (WEAPON[w]?.ap || 0));
/** síla rány zbraní w proti výstroji g */
export const force = (w, g) => WEAPON[w].d * (1 - soak(g, w));
/** na kolik zásahů srazí zbraň w někoho s životy hp a výstrojí g */
export const blows = (w, hp, g) => Math.ceil(hp / force(w, g) - 1e-6);
export const FULL = { h: 1, b: 1, l: 1 };
/** co má člověk v rukou: [levá, pravá]; up = v klidu */
export const hands = (g, up) => { const w = WEAPON[g?.w] || WEAPON.ruce; return w.bow ? [23, 0] : [g.s && !w.two ? 25 : 0, up && w.up || w.tool]; };
/** bity zbroje pro kreslení */
export const plate = g => (g?.h ? 1 : 0) + (g?.b ? 2 : 0) + (g?.l ? 4 : 0);
export const level = v => v < 25 ? 'nováček' : v < 50 ? 'cvičený' : v < 75 ? 'zkušený' : 'mistr';
/** šance trefit nablízko podle výcviku obou */
export const melee = (a, d) => clamp(.62 + a * .0028 - d * .0018, .35, .93);
/** šance trefit šípem: base podle stanoviště, d vzdálenost, R dostřel, sk výcvik ve střelbě */
export const aimed = (base, d, R, sk) => clamp(base - .26 * clamp(d / R) + sk * .0024, .12, .95);
export const describe = g => { const a = pieces(g).map(k => ARMOR[k].n); if (g?.s) a.unshift('štít'); return a; };

/** výzbroj lapky: s každým nájezdem přibývá lepších zbraní a zbroje */
export function outfit(r, l) {
  const W = { kyj: Math.max(.4, 5 - l * .5), sekera: 3, kopi: 1.6 + l * .2, mec: l * .45, palcat: l * .3, halapartna: l > 4 ? l * .18 : 0, luk: l > 3 ? 1.5 : 0 }; let q = r() * Object.values(W).reduce((a, b) => a + b, 0), w = 'kyj'; for (const k in W) if ((q -= W[k]) < 0) { w = k; break; }
  return { w, ...(!WEAPON[w].two && r() < Math.min(.6, .12 + l * .05) ? { s: 1 } : {}), ...(r() < Math.min(.7, l * .06) ? { h: 1 } : {}), ...(r() < Math.min(.5, l * .04) ? { b: 1 } : {}), ...(r() < Math.min(.4, l * .03) ? { l: 1 } : {}) };
}
