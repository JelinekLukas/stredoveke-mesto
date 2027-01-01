// Stavebnice: hráč si složí vlastní věž (tady), hradbu nebo bránu (js/hradby.js) z voleb. Recept se ukládá jako krátký kód, znak na každou volbu.
import * as THREE from 'three';
import { TAU, lerp, clamp } from './util.js';
import * as F from './props.js';
import { hranol, narozi, krytina, valba, kuzel, makovice, praporec, prapor, okno, naKruhu, vikyr, relief, roh4, kruh, oblouky, CIH, BRI, MED, TMA } from './dily.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), HP = Math.PI / 2, W = 'timber', P = 'planks', Q = 'kvadry', H0 = 4, T = .95;

/** povrchy zdí: název, vrstva textury, odstín, násobek ceny kamene, odolnosti a příplatek v groších */
export const ZDIVO = {
  lom: ['Lomový kámen', 'lomovy', 1.15, 1, 1, 0], kva: ['Kvádry', 'ashlar', 1, 1.25, 1.2, 0], pis: ['Pískovec', 'piskovec', [1.36, 1.16, .84], 1.1, 1.05, 0], vap: ['Vápenec', 'vapenec', [1.02, 1, .92], 1.1, 1.1, 0],
  cih: ['Cihly', 'brick', [1.3, 1.22, 1.15], .85, .9, 0], opr: ['Oprýskaná omítka', 'oprany', 1.05, 1, 1, 0], bil: ['Bílá omítka', 'plaster', '#efe9da', 1, 1, 6], okr: ['Okrová omítka', 'plaster', '#dcc48f', 1, 1, 6], ruz: ['Růžová omítka', 'plaster', '#d8a096', 1, 1, 6], sed: ['Šedá omítka', 'plaster', '#c4c2ba', 1, 1, 6],
};
/** krytiny: název, vrstva, odstín, příplatek */
export const KRYTINA = { tas: ['Červené tašky', 'tiles', CIH, 0], hne: ['Tmavé tašky', 'tiles', [.92, .74, .66], 0], bri: ['Břidlice', 'bridlice', BRI, 6], sin: ['Šindel', 'shingles', '#8d8374', 0], med: ['Měď se zelenou patinou', 'plain', MED, 16] };
const Z = Object.entries(ZDIVO).map(([k, v]) => [k, v[0]]);
/** Volby v pořadí, v jakém stojí v kódu. Nové volby a nové možnosti se smějí přidávat jen na konec, jinak by se změnily uložené věže. */
export const VOLBY = {
  t: ['Půdorys', [['kruh', 'Kruhová'], ['ctv', 'Čtvercová'], ['obd', 'Obdélná'], ['osm', 'Osmiboká']]],
  s: ['Šířka', [[6, '6 m'], [7, '7 m'], [8, '8 m'], [9.5, '9,5 m'], [11, '11 m']]],
  v: ['Výška po ochoz', [[8, '8 m'], [10, '10 m'], [12, '12 m'], [14.5, '14 m'], [17, '17 m'], [20, '20 m'], [24, '24 m']]],
  p: ['Pata', [['rov', 'Rovná'], ['sik', 'Skosená'], ['mas', 'Mohutná']]],
  d: ['Zdivo', Z],
  q: ['Zdivo dole', [['stej', 'Stejné'], ...Z]],
  n: ['Nároží', [['bez', 'Hladké'], ['kva', 'Z kvádrů']]],
  r: ['Římsy', [['bez', 'Žádné'], ['ano', 'Pásy kolem zdi']]],
  h: ['Vršek', [['cim', 'Cimbuří'], ['stri', 'Cimbuří se stříškami'], ['vlas', 'Vlaštovčí ocasy'], ['zab', 'Ochoz se zábradlím'], ['pod', 'Prkenné podsebití'], ['hra', 'Hrázděné patro'], ['obl', 'Patro na obloučcích'], ['pro', 'Patro s okny']]],
  u: ['Nad ochozem', [['nic', 'Nic navíc'], ['niz', 'Menší patro'], ['vys', 'Štíhlá věž']]],
  e: ['Střecha', [['zad', 'Bez střechy'], ['niz', 'Nízká'], ['spi', 'Špičatá'], ['str', 'Strmá'], ['val', 'S hřebenem'], ['sti', 'Stupňovité štíty'], ['kam', 'Kamenná špice'], ['ban', 'Cibulová báň']]],
  k: ['Krytina', Object.entries(KRYTINA).map(([k, v]) => [k, v[0]])],
  o: ['Okna', [['str', 'Jen střílny'], ['mal', 'Malá'], ['kri', 'S kamenným křížem'], ['got', 'Gotická'], ['obl', 'Oblouková']]],
  a: ['Arkýř', [['ne', 'Bez arkýře'], ['ano', 'Arkýř']]],
  w: ['Nárožní věžičky', [['ne', 'Bez věžiček'], ['ano', 'Nárožní věžičky']]],
  x: ['Schodišťová věžička', [['ne', 'Bez přístavku'], ['ano', 'Schodišťová věžička']]],
  i: ['Vikýře', [['ne', 'Bez vikýřů'], ['ano', 'Vikýře']]],
  z: ['Znak', [['ne', 'Bez znaku'], ['kam', 'Kamenný znak'], ['pra', 'Dlouhý prapor']]],
  l: ['Vrchol', [['mak', 'Zlacená makovice'], ['vla', 'Vlajka se znakem']]],
  b: ['Břečťan', [['ne', 'Bez břečťanu'], ['ano', 'Břečťan']]],
};
const POLE = Object.keys(VOLBY);
/** druhy staveb ve stavebnici; hradba a brána se zapisují v js/hradby.js. Recept nese druh v poli id, bez něj je to věž. */
export const STAV = { vez: { VOLBY } };
export const druh = R => STAV[R?.id || 'vez'];
export const ZAKLAD = { t: 'kruh', s: 7, v: 12, p: 'sik', d: 'lom', q: 'stej', n: 'bez', r: 'ano', h: 'cim', u: 'nic', e: 'zad', k: 'tas', o: 'str', a: 'ne', w: 'ne', x: 'ne', i: 'ne', z: 'ne', l: 'vla', b: 'ne' };

const hran = R => R.t === 'ctv' || R.t === 'obd', kryty = R => ['pod', 'hra', 'obl', 'pro'].includes(R.h), rozmer = R => R.t === 'obd' ? [R.s * 1.25, R.s] : [R.s, R.s];
/** jde tahle možnost dohromady se zbytkem věže? Co nejde, to okno vůbec nenabídne. */
export function jde(R, pole, k) {
  if (pole === 'n') return k === 'bez' || hran(R);
  if (pole === 'u') return k === 'nic' ? !(['kam', 'ban', 'sti'].includes(R.e)) : !kryty(R);
  if (pole === 'e') return k === 'zad' ? !kryty(R) : k === 'val' ? hran(R) && R.u !== 'vys' : k === 'sti' ? hran(R) && R.u !== 'vys' : true;
  if (pole === 'k') return R.e !== 'zad' && R.e !== 'kam';
  if (pole === 'a') return k === 'ne' || R.v >= 10;
  if (pole === 'i') return k === 'ne' || (['niz', 'spi', 'str', 'val'].includes(R.e) && R.u === 'nic');
  return true;
}
/** doplní chybějící a srovná, co k sobě nejde */
export function cisti(o) {
  if (o?.id && o.id !== 'vez') return STAV[o.id].cisti(o);
  const R = { ...ZAKLAD }; for (const f of POLE) if (o && VOLBY[f][1].some(q => q[0] === o[f])) R[f] = o[f];
  if (kryty(R)) { R.u = 'nic'; if (R.e === 'zad') R.e = 'spi'; } if (!hran(R)) R.n = 'bez'; if (!jde(R, 'e', R.e)) R.e = 'spi'; if (!kryty(R) && !jde(R, 'u', R.u)) R.u = 'niz'; if (R.v < 10) R.a = 'ne'; if (!jde(R, 'i', 'ano')) R.i = 'ne'; return R;
}
export const kod = R => Object.entries(druh(R).VOLBY).map(([f, q]) => q[1].findIndex(q => q[0] === R[f]).toString(36)).join('');
export const zKodu = (s, id = 'vez') => cisti(typeof s === 'string' ? { ...(id === 'vez' ? {} : { id }), ...Object.fromEntries(Object.entries(STAV[id].VOLBY).map(([f, q], i) => [f, q[1][parseInt(s[i], 36)]?.[0]])) } : s);

// Ve hře má stavba celočíselnou podobu v. Podoby 0 a 1 jsou obyčejné věže, hradby a brány, od dvojky výš ukazují do téhle tabulky.
const TAB = [null, null], IDX = new Map();
export const podoba = (s, id = 'vez') => { const R = zKodu(s, id), k = (R.id || 'vez') + kod(R); if (!IDX.has(k)) { IDX.set(k, TAB.length); TAB.push(R); } return IDX.get(k); };
export const recept = v => TAB[v] || null;
/** podoba stavby do uložené hry a zpátky */
/** stojí podle návrhu hráče? */
export const vlastni = b => !!STAV[b.id] && b.v > 1;
export const uloz = (id, v) => v > 1 && STAV[id] ? kod(TAB[v]) : v;
export const nacti = (id, v) => typeof v === 'string' ? STAV[id] ? podoba(v, id) : 0 : v;
/** obyčejná kruhová věž přeložená do voleb, aby se z ní dalo v návrháři vyjít */
export const zeStare = v => cisti({ d: 'kva', e: v === 1 ? 'spi' : 'zad' });

// ------------------------------------------------ pravidla
const OBJEM = R => { const [w, d] = rozmer(R), o = R.t === 'kruh' ? Math.PI * w : R.t === 'osm' ? w * 3.31 : 2 * (w + d); return o * (R.v + (kryty(R) ? 2 : 1)); }, REF = Math.PI * 7 * 13;
/** cena v kampani podle velikosti a výzdoby */
export function cena(R) {
  const k = OBJEM(R) / REF, z = ZDIVO[R.d], [w, d] = rozmer(R), pl = w * d / 49, kam = (19 * z[3] * k + { rov: 0, sik: 1, mas: 6 }[R.p] * w / 7 + (R.u === 'niz' ? 4 : R.u === 'vys' ? 9 : 0) + (R.h === 'obl' ? 6 : 0) + (R.e === 'kam' ? 8 : 0) + (R.w === 'ano' ? 8 : 0) + (R.x === 'ano' ? 8 : 0) + (R.a === 'ano' ? 3 : 0) + (R.z === 'kam' ? 1 : 0)) * (R.h === 'hra' || R.h === 'pod' ? .93 : 1);
  const str = R.e === 'zad' ? 0 : R.e === 'kam' ? 1 : { niz: 4, spi: 6, str: 9, val: 7, sti: 7, ban: 8 }[R.e] * (R.u === 'nic' ? pl : .45), drevo = 3 + R.v / 5 + str + (R.h === 'pod' ? 9 * w / 7 : R.h === 'hra' ? 10 * w / 7 : 0) + (R.i === 'ano' ? 2 : 0);
  const gr = z[5] * k + (R.q !== 'stej' ? ZDIVO[R.q][5] * .3 : 0) + (R.e === 'zad' || R.e === 'kam' ? 0 : KRYTINA[R.k][3] * (R.u === 'nic' ? pl : .5)) + (R.e === 'ban' ? 10 : 0) + (R.o === 'got' ? 8 : R.o === 'obl' || R.o === 'kri' ? 4 : 0) + (R.z === 'kam' ? 5 : R.z === 'pra' ? 3 : 0);
  return Object.fromEntries(Object.entries({ drevo, kamen: kam, nastroje: k > 1.8 ? 2 : 1, grose: gr }).map(([a, b]) => [a, Math.round(b)]).filter(q => q[1] > 0));
}
/** odolnost proti katapultu; obyčejná kruhová věž má 760 */
export const odolnost = R => Math.round(760 * ZDIVO[R.d][4] * Math.pow(R.s / 7, 1.3) * { rov: .95, sik: 1.05, mas: 1.3 }[R.p] / 10) * 10;
/** kolik stavba z návrháře stojí a vydrží, ať je to věž, hradba, nebo brána */
export const cenaR = R => druh(R).cena(R), odolnostR = R => druh(R).odolnost(R);
/** dostřel, prodleva a přesnost strážného: čím výš stojí, tím dál dostřelí */
export const strelba = R => [Math.round(52 + (R.v - 12) * .9), 3, .74];
export const strazni = R => R.s >= 9.5 ? 2 : 1;
export const defVeze = (d, v) => { const R = TAB[v], [w, h] = rozmer(R); return Object.assign(Object.create(d), { n: 'Vlastní věž', v: 1, w: w + 1.4, d: h + 1.4, jobs: strazni(R), t: 'Věž podle vlastního návrhu.' }); };
/** kde na věži stojí strážný, který se dívá směrem a (ve světě): na ochozu u zdi, v krytém patře u nejbližšího okna; druhý z dvojice stojí vedle */
export function naVezi(J, a, druhy) {
  const p = J.proto, l = a - J.ry; if (p.okna) { let b = null, m = 9, x = null; for (let i = druhy && p.okna.length > 1 ? 0 : 1; i < 2; i++) { x = b; b = null; m = 1e9; for (const q of p.okna) if (q !== x) { const e = Math.abs(Math.atan2(Math.sin(q[2] - l), Math.cos(q[2] - l))) * 8 + (x ? Math.hypot(q[0] - x[0], q[1] - x[1]) : Math.abs(q[0] * Math.cos(l) - q[1] * Math.sin(l))); if (e < m) { m = e; b = q; } } } const c = Math.cos(J.ry), s = Math.sin(J.ry); return [J.x + b[0] * c + b[1] * s, J.z - b[0] * s + b[1] * c]; }
  const o = druhy ? .42 : 0, r = p.straz ? p.straz(l + o) : J.id === 'vez' ? 2.55 : 1; return [J.x + Math.sin(a + o) * r, J.z + Math.cos(a + o) * r];
}

// ------------------------------------------------ tvary
/** půdorys: stěny s natočením, délkou a vzdáleností od středu a obrys ve vzdálenosti e od zdi */
export function tvar(t, w, d = w) {
  const S = { t, w, d, h: Math.min(w, d) / 2, m: t === 'kruh' ? 40 : t === 'osm' ? 8 : 4 }, n = t === 'kruh' ? 12 : 8, tg = Math.tan(Math.PI / n);
  S.f = t === 'ctv' || t === 'obd' ? e => [[0, w + 2 * e, d / 2 + e], [HP, d + 2 * e, w / 2 + e], [Math.PI, w + 2 * e, d / 2 + e], [-HP, d + 2 * e, w / 2 + e]] : e => Array.from({ length: n }, (_, i) => [i / n * TAU, 2 * (w / 2 + e) * tg, w / 2 + e]);
  S.o = t === 'kruh' ? (e, y) => kruh(w / 2 + e, y, 40) : t === 'osm' ? (e, y) => kruh((w / 2 + e) / Math.cos(Math.PI / 8), y, 8, Math.PI / 8) : (e, y) => roh4(w / 2 + e, d / 2 + e, y);
  /** rohy: místo a směr ven */
  S.r = e => t === 'kruh' ? [] : t === 'osm' ? Array.from({ length: 8 }, (_, i) => { const a = (i + .5) / 8 * TAU, r = (w / 2 + e) / Math.cos(Math.PI / 8); return [Math.sin(a) * r, Math.cos(a) * r, a]; }) : [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([x, z]) => [x * (w / 2 + e), z * (d / 2 + e), Math.atan2(x, z)]);
  S.dal = (a, e) => { let r = 1e9; if (t === 'kruh') return w / 2 + e; for (const [q, , b] of S.f(e)) { const c = Math.cos(a - q); if (c > .01) r = Math.min(r, b / c); } return r; }; return S;
}
/** plášť mezi obrysem (e0, y0) a (e1, y1); vzor běží souvisle i přes hranici pater. vn = pohled zevnitř */
export function stena(g, S, e0, y0, e1, y1, L, t, vn) {
  if (y1 - y0 < .01) return; const A = S.o(e0, y0), B = S.o(e1, y1), n = A.length; if (S.t === 'kruh') { const s = { plaster: 2.6, ashlar: 3.2, brick: 1.9 }[L] || 2.8, o = Math.max(1, Math.round(TAU * S.h / s)) * s, k = vn ? -1 : 1; for (let i = 0; i < n; i++) { const j = (i + 1) % n, N = q => V(Math.sin(q / n * TAU) * k, 0, Math.cos(q / n * TAU) * k), p = [A[i], A[j], B[j], B[i]], u = [[i / n * o, -y0], [(i + 1) / n * o, -y0], [(i + 1) / n * o, -y1], [i / n * o, -y1]], ns = [N(i), N(i + 1), N(i + 1), N(i)], r = vn ? [1, 0, 3, 2] : [0, 1, 2, 3]; g.quad(...r.map(q => p[q]), L, t, { uv: r.map(q => u[q]), ns: r.map(q => ns[q]) }); } return; }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, p = [A[i], A[j], B[j], B[i]], a = p[0].distanceTo(p[1]) / 2, b = p[2].distanceTo(p[3]) / 2, o = i * 7, u = [[o - a, -y0], [o + a, -y0], [o + b, -y1], [o - b, -y1]], r = vn ? [1, 0, 3, 2] : [0, 1, 2, 3]; g.quad(...r.map(q => p[q]), L, t, { uv: r.map(q => u[q]) }); }
}
/** vodorovné mezikruží mezi obrysy a (vnitřní) a b (vnější); dolu = vidět zespodu */
export function mezi(g, S, a, b, y, L, t, dolu) { const A = S.o(a, y), B = S.o(b, y), n = A.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n, p = [B[i], B[j], A[j], A[i]], r = dolu ? [1, 0, 3, 2] : [0, 1, 2, 3]; g.quad(...r.map(q => p[q]), L, t, { n: V(0, dolu ? -1 : 1, 0), uv: r.map(q => [p[q].x, p[q].z]) }); } }
/** obvodový pás (parapet, římsa, deska) od obrysu a po obrys b */
export const pas = (g, S, a, b, y0, y1, L, t, o = {}) => { stena(g, S, b, y0, b, y1, L, t); if (o.vn !== 0) stena(g, S, a, y0, a, y1, L, o.ti ?? t, 1); mezi(g, S, a, b, y1, o.vrch || L, o.tv ?? t); mezi(g, S, a, b, y0, L, o.td ?? .7, 1); };
export const deska = (g, S, e, y, L, t) => g.poly(S.o(e, y), L, t), strop = (g, S, e, y, L, t) => g.poly(S.o(e, y).reverse(), L, t);
export const naStene = (g, [a, , b], f) => g.at(Math.sin(a) * b, 0, Math.cos(a) * b, a, f);

/** jeden zub cimbuří, střed dole v počátku */
export function zub(g, w, h, th, typ, L, t, str) {
  if (typ === 'vlas') { const a = w / 2, H = h + .45, S = [[-a, 0], [a, 0], [a, H], [0, h * .72], [-a, H]]; for (const s of [1, -1]) for (const q of [[0, 1, 3], [1, 2, 3], [0, 3, 4]]) { const p = q.map(i => V(S[i][0], S[i][1], s * th / 2)); g.poly(s > 0 ? p : p.reverse(), L, t); } for (const [i, j] of [[1, 2], [2, 3], [3, 4], [4, 0]]) { const p = S[i], q = S[j]; g.quad(V(p[0], p[1], th / 2), V(p[0], p[1], -th / 2), V(q[0], q[1], -th / 2), V(q[0], q[1], th / 2), L, t); } return; }
  g.box(0, 0, 0, w, h, th, L, t); if (typ === 'stri') { const x = w / 2 + .08, z = th / 2 + .14, y = h - .02; for (const s of [1, -1]) { const p = [V(-x, y, s * z), V(x, y, s * z), V(x, h + .3, 0), V(-x, h + .3, 0)]; s > 0 ? g.quad(...p, 'tiles', CIH) : g.quad(p[1], p[0], p[3], p[2], 'tiles', CIH); } g.quad(V(x, y, -z), V(-x, y, -z), V(-x, y, z), V(x, y, z), 'tiles', .5); for (const e of [-1, 1]) { const p = [V(e * w / 2, h - .02, th / 2), V(e * w / 2, h - .02, -th / 2), V(e * w / 2, h + .27, 0)]; g.poly(e > 0 ? p : p.reverse(), L, t); } } else g.box(0, h, 0, w + .08, .09, th + .1, Q, 1.05, { skip: '-' });
  if (str) g.box(0, h * .18, th / 2 + .005, .09, h * .62, .02, 'plain', .03);
}
/** parapet se zuby kolem obrysu: e = vnější líc, th tloušťka */
export function zuby(g, S, e, y, th, typ, L, t, o = {}) {
  const h = o.h || .95, py = o.pas ?? .8; pas(g, S, e - th, e, y, y + py, L, t); if (typ !== 'vlas') pas(g, S, e - th - .05, e + .05, y + py - .02, y + py + .06, Q, 1.02); const Y = y + py + .05, k = o.krok || 1.75, w = .56;
  if (S.t === 'kruh') { const R = S.h + e - th / 2, n = Math.max(6, Math.round(R * TAU / k)); for (let i = 0; i < n; i++) naKruhu(g, i / n * TAU, R, Y, () => zub(g, R * TAU / n * w, h * g.r.range(.98, 1.02), th, typ, L, t, i % 2 && !o.bez)); return; }
  for (const f of S.f(e - th / 2)) naStene(g, f, () => { const n = Math.max(1, Math.round(f[1] / k)); for (let i = 1; i < n; i++) g.at((i / n - .5) * f[1], Y, 0, 0, () => zub(g, f[1] / n * w, h, th, typ, L, t, i % 2 && !o.bez)); });
  for (const [x, z, a] of S.r(e)) { const c = o.roh || .85; S.t === 'osm' ? g.at(x - Math.sin(a) * (th / 2 + .02), Y, z - Math.cos(a) * (th / 2 + .02), a, () => { g.box(0, 0, 0, c * .8, h, th, L, t); g.box(0, h, 0, c * .8 + .08, .09, th + .1, Q, 1.05, { skip: '-' }); }) : g.at(x - Math.sign(x) * c / 2, Y, z - Math.sign(z) * c / 2, 0, () => { g.box(0, 0, 0, c, h, c, L, t); if (typ === 'stri') krytina(g, q => roh4((c / 2 + .1) * q + .001, (c / 2 + .1) * q + .001, h + .42 * (1 - q)), .7, 'tiles', CIH); else g.box(0, h, 0, c + .08, .09, c + .08, Q, 1.05, { skip: '-' }); }); }
}
/** kamenné krakorce po obvodu, vyložené o e */
export function konzoly(g, S, e, y, o = {}) { const K = () => { for (let j = 0; j < 3; j++) { const z = e * (j + 1) / 3; g.box(0, -(3 - j) * .27, z / 2 - .08, .28, .26, z + .16, Q, g.r.range(.88, 1.02), { skip: '-' }); } }; if (S.t === 'kruh') { const n = Math.round(S.h * TAU / (o.krok || .85)); for (let i = 0; i < n; i++) naKruhu(g, (i + .5) / n * TAU, S.h, y, K); return; } for (const f of S.f(0)) naStene(g, f, () => { const n = Math.max(2, Math.round((f[1] - .3) / (o.krok || .85))); for (let i = 0; i <= n; i++) g.at((i / n - .5) * (f[1] - .3), y, 0, 0, K); }); }

/** střecha nad obrysem S rozšířeným o e, okap ve výšce y */
export function strecha(g, S, e, y, R, o = {}) {
  const [, L, t] = KRYTINA[R.k], w = S.w + 2 * e, d = S.d + 2 * e, h2 = Math.min(w, d) / 2, vl = R.l === 'vla', ov = o.ov ?? .45, k = R.e, mk = vl ? .01 : clamp(.55 + h2 * .16, .6, 1.4), zak = (y, x = 0) => { if (vl) praporec(g, x, y - .1, 0, clamp(h2 * .4, 1.1, 1.9)); }; let vrch = 0;
  g.at(0, y, 0, 0, () => {
    if (k === 'kam') { const n = S.t === 'kruh' ? 12 : S.m, X = S.t === 'kruh' ? tvar('kruh', w) : null, hh = h2 * 3.1, r = (q, Y) => S.t === 'kruh' ? kruh((h2 + .12) * q, Y, 12) : S.o((e + .12), Y).map(p => V(p.x * q, Y, p.z * q)); pas(g, S, e - .2, e + .22, -.12, .14, Q, 1.04, { vn: 0 }); strop(g, S, e, -.1, P, .55); const A = r(1, .12); for (let i = 0; i < n; i++) { const a = A[i], b = A[(i + 1) % n], c = V(0, hh, 0), m = a.distanceTo(b) / 2, l = c.distanceTo(a.clone().lerp(b, .5)), N = V().crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize(), s = 2.6, i0 = [g.vert(a, N, (-m + i * 3) / s, 0, Q, [.93, .93, .93]), g.vert(b, N, (m + i * 3) / s, 0, Q, [.93, .93, .93]), g.vert(c, N, i * 3 / s, -l / s, Q, [.93, .93, .93])]; g.i.push(...i0); g.beam([a.x, a.y, a.z], [0, hh, 0], .13, .13, Q, 1); for (let j = 1; j < 5; j++) { const p = a.clone().lerp(c, j / 5.5); g.at(p.x, p.y, p.z, Math.atan2(a.x, a.z), () => g.blob(0, .06, .08, .1, .14, .13, Q, 1.02, 6)); } } vrch = hh; if (!vl) makovice(g, 0, hh - .1, 0, mk); return; }
    if (k === 'ban') { const s = Math.min(1.75, (h2 + .25) / 3.2), M = R.k === 'med' ? 'plain' : L, z = R.k === 'med' ? '#5a8f7a' : typeof t === 'string' ? .55 : .7, Lx = M; pas(g, S, e - .25, e + .3, -.1, .16, Q, 1.02, { vn: 0 }); strop(g, S, e, -.09, P, .55); if (S.t !== 'osm') deska(g, S, e + .28, .165, M, t); g.at(0, -3.12 * s + .16, 0, 0, () => {
      const B = [[3.2, 3.12], [3.12, 3.5], [2.95, 3.95], [2.75, 4.35], [2.75, 4.9], [2.6, 5.5], [2.05, 6.1], [1.3, 6.55], [1.05, 6.8]], A8 = { flat: 1, a0: Math.PI / 8, a1: Math.PI / 8 + TAU }, ro = i => (i + .5) / 8 * TAU; g.lathe(B, 8, Lx, t, A8); for (let i = 0; i < 8; i++) for (let j = 1; j < B.length; j++) { const a = ro(i), S = Math.sin(a), c = Math.cos(a); g.beam([S * B[j - 1][0], B[j - 1][1], c * B[j - 1][0]], [S * B[j][0], B[j][1], c * B[j][0]], .09, .09, Lx, z); }
      for (let i = 0; i < 4; i++) { const a = i * HP; g.at(Math.sin(a) * 2.52, 4.5, Math.cos(a) * 2.52, a, () => { g.torus(.36, .09, Lx, t, 14); g.at(0, 0, .02, 0, () => g.disc(.34, 0, 14, 'glass', .7, { glow: 255, flag: 2 }), HP); }); } g.lathe([[1.15, 6.8], [1.15, 6.95], [.95, 7]], 8, Lx, z, A8); for (let i = 0; i < 8; i++) { const a = ro(i); g.beam([Math.sin(a) * .85, 6.95, Math.cos(a) * .85], [Math.sin(a) * .85, 8.6, Math.cos(a) * .85], .12, .12, Lx, z); } g.lathe([[.5, 6.95], [.5, 8.6]], 8, 'plain', .12, { flat: 1 }); g.lathe([[.8, 8.55], [1.15, 8.6], [1.1, 8.8], [.95, 9.1], [.85, 9.5], [.45, 9.95], [.18, 10.3], [.08, 11.6], [0, 12.2]], 8, Lx, t, A8); }, 0, 0, s); vrch = 9 * s; if (!vl) makovice(g, 0, vrch - .3 * s, 0, .75 * s + .15); return; }
    if (k === 'sti') { const v = h2 * 1.35, z = ZDIVO[R.d], x = w >= d; g.at(0, 0, 0, x ? 0 : HP, () => { const A = Math.max(w, d), B = Math.min(w, d), n = clamp(Math.round(B / 1.25), 4, 8), c = B / 2 / n; for (const s of [-1, 1]) for (const i of [-1, 1]) { const y0 = v, p = [V(-A / 2 + .2, y0, 0), V(A / 2 - .2, y0, 0), V(A / 2 - .2, -.12, i * (B / 2 + .38)), V(-A / 2 + .2, -.12, i * (B / 2 + .38))]; if (s > 0) { const m = Math.round(Math.hypot(v, B / 2) / .2), l = 1 / m; for (let j = 0; j < m; j++) { const a = p[0].clone().lerp(p[3], j * l), b = p[1].clone().lerp(p[2], j * l), c = p[1].clone().lerp(p[2], (j + 1) * l), e = p[0].clone().lerp(p[3], (j + 1) * l), nn = V(0, B / 2, i * v).normalize().multiplyScalar(.055), q = [e.add(nn), c.add(nn), b, a], u = [[0, (j + 1) * .2 - .003], [A, (j + 1) * .2 - .003], [A, j * .2], [0, j * .2]]; i > 0 ? g.quad(...q, L, t, { uv: u }) : g.quad(q[1], q[0], q[3], q[2], L, t, { uv: [u[1], u[0], u[3], u[2]] }); } } else i > 0 ? g.quad(p[0], p[1], p[2], p[3], P, .55) : g.quad(p[1], p[0], p[3], p[2], P, .55); } g.beam([-A / 2, v + .05, 0], [A / 2, v + .05, 0], .22, .14, L === 'tiles' ? 'tiles' : 'iron', .8);
      for (const s of [-1, 1]) g.at(s * (A / 2 - .2), 0, 0, s * HP, () => { for (let i = 0; i < n; i++) { const a = B / 2 - i * c; g.box(0, i * v / n - .02, 0, a * 2, v / n + .5, .46, z[1], z[2]); g.box(0, (i + 1) * v / n + .48, 0, a * 2 + .1, .1, .58, 'brick', .95, { skip: '-' }); } if (B > 5) for (const x of [-B * .14, B * .14]) okno(g, x, v * .2, .55, .9, { z: .23 }); }); vrch = v + .55; if (vl) praporec(g, -A / 2 + .2, vrch, 0, 1.6); else for (const s of [-1, 1]) makovice(g, s * (A / 2 - .2), vrch, 0, .7); }); return; }
    const hr = k === 'val' ? Math.max(w, d) * .42 + Math.abs(w - d) * .4 : Math.abs(w - d) * (k === 'str' ? .85 : 1), v = h2 * { niz: 1, spi: 2.05, str: 3.1, val: 2 }[k], zv = k === 'niz' ? .25 : .7;
    if (S.t === 'kruh') kuzel(g, h2, v, L, t, { ov, zv, mak: mk, n: o.n || 32 }); else if (S.t === 'osm') kuzel(g, h2 / Math.cos(Math.PI / 8), v, L, t, { n: 8, a0: Math.PI / 8, ov, zv, mak: mk }); else g.at(0, 0, 0, w >= d ? 0 : HP, () => valba(g, Math.max(w, d), Math.min(w, d), v, L, t, { ov, zv, hr, mak: mk })); zak(v, hr > .5 ? -hr / 2 : 0); vrch = v;
    if (R.i === 'ano' && !o.bez) { const q = k === 'niz' ? .2 : .17, F4 = S.t === 'kruh' || S.t === 'osm' ? [0, HP, Math.PI, -HP].map(a => [a, 9, h2]) : S.f(e), zd = ZDIVO[R.d]; for (const [a, l, b] of F4) for (const x of l > 9.5 && k !== 'str' && l < 20 ? [-l * .17, l * .17] : [0]) { const s = clamp(h2 / 4, .75, 1.15), z = (b + ov * .6) * (1 - q) - .62 * s; g.at(0, 0, 0, a, () => g.at(x, v * q, z, 0, () => vikyr(g, 0, 0, 0, 0, { w: .95, h: .8, L, t, zed: zd[1] === 'plaster' ? 'plaster' : 'planks', zt: zd[1] === 'plaster' ? zd[2] : .8 }), 0, 0, s)); } }
  }); if (vl && ['kam', 'ban'].includes(k)) praporec(g, 0, y + vrch - .15, 0, clamp(h2 * .4, 1.1, 1.9)); return y + vrch;
}

export const OK = { str: [.14, 1.1, 'str'], mal: [.55, .95, ''], kri: [1, 1.5, 'kriz'], got: [.95, 1.95, 'got'], obl: [.8, 1.4, 'obl'] };

/** Postaví věž podle receptu do prázdné budovy b. cast = {zc, h0, dole}: věž jako součást brány, bez vchodu a vnitřku; dole = přízemí už stojí */
export function postav(b, R, cast) {
  const H0 = cast?.h0 || 4, celo = { straz: b.straz, okna: b.okna };
  const { base, int0, up1, int1, roof } = b.g; for (const g of [base, up1, roof]) g.omi = 1; const [w, d] = rozmer(R), S = tvar(R.t, w, d), H = R.v, [, L, t] = ZDIVO[R.d], [, Lq, tq] = ZDIVO[R.q] || ZDIVO[R.d], YS = Math.min(7.4, H - 1), yp = R.p === 'mas' ? 4 : R.p === 'sik' || R.q !== 'stej' ? 2.4 : 0, ep = (R.p === 'mas' ? 1.05 : R.p === 'sik' ? .5 : 0) * (cast?.pata ?? 1), pata = y => yp ? ep * clamp((yp - y) / (yp + .6)) : 0, vr = kryty(R), kon = H - (vr ? R.h === 'obl' ? 1.3 : .3 : .85); b.floors = 2;
  // zdi: přízemí, první patro a zbytek jsou zvlášť, aby se dalo nahlédnout dovnitř
  if (!cast?.dole) { stena(base, S, pata(-4), -4, pata(-.6), -.6, Lq, tq); if (yp) { stena(base, S, pata(-.6), -.6, 0, yp, Lq, tq); stena(base, S, 0, yp, 0, H0, L, t); if (yp < 3.9) pas(base, S, -.05, .12, yp - .06, yp + .14, Q, 1.04, { vn: 0 }); } else stena(base, S, 0, -.6, 0, H0, L, t); }
  if (R.p === 'mas') pas(up1, S, -.05, .13, H0, H0 + .2, Q, 1.04, { vn: 0 }); stena(up1, S, 0, H0, 0, YS, L, t); stena(roof, S, 0, YS, 0, H, L, t); for (const [g, y0, y1] of cast?.dole ? [[up1, H0, YS]] : [[base, .1, H0], [up1, H0, YS]]) { stena(g, S, -T, y0, -T, y1, L === 'plaster' || L === 'oprany' ? 'plaster' : L, .95, 1); mezi(g, S, -T, 0, y1, Q, .9); } if (!cast?.dole) deska(base, S, -T, .12, 'cobble', 1); deska(up1, S, -T + .05, H0 + .02, P, .95);
  if (R.n === 'kva') { const N = (g, y0, y1, e0, e1) => y1 - y0 > .4 && narozi(g, w + 2 * e0, d + 2 * e0, w + 2 * e1, d + 2 * e1, y0, y1, .97); if (!cast?.dole) { if (yp) N(base, -.6, yp - .06, pata(-.6), .0); N(base, yp ? yp + .15 : -.6, H0 - .01, 0, 0); } N(up1, H0 + (R.p === 'mas' ? .2 : 0), YS, 0, 0); N(roof, YS, kon, 0, 0); }
  const rim = []; if (R.r === 'ano') { for (const y of H < 11 ? [7.55] : H < 16 ? [7.55, H - 2.4] : [7.55, (7.55 + H - 2.4) / 2, H - 2.4]) if (y < kon - .5) { rim.push(y); pas(roof, S, -.02, .11, y, y + .17, Q, 1.06, { vn: 0 }); } }

  // vchod
  const DZ = d / 2 + pata(1) + .02; if (!cast) { base.at(0, .1, DZ + .06, 0, () => { base.box(0, -.4, -.05, 1.75, 2.95, .9, Q, 1); base.box(0, 0, .41, 1.12, 2.1, .02, 'plain', .04); base.door({ x: 0, y: 0, w: 1.12, h: 2.1 }, .44, { frame: 0, open: .35 }); base.at(0, 2.1, .4, 0, () => { for (let i = 0; i < 7; i++) { const a = (i / 6 - .5) * 2.6; base.at(Math.sin(a) * .6, Math.cos(a) * .3 - .06, .02, 0, () => base.box(0, 0, 0, .26, .3, .12, Q, 1.1, { skip: '-' }), 0, -a * .7); } }); base.box(0, -.3, 1.1, 1.8, .22, .9, Q, 1); base.box(0, -.5, 1.5, 2.2, .24, 1.1, Q, .95); }); F.torch(base, 1.1, 1.75, d / 2 + pata(2) + .02, .1); b.light(1.15, 2.5, DZ + .75, { k: .9, fl: 1 }); }
  // vnitřek
  const q = S.h - T, k = Math.min(1.25, q / 2.35), z0 = S.t === 'kruh' ? 1 : 1.1; if (!cast) { int0.push(0, .12, 0, 0, 0, 0, 1); for (const [x, z, s] of [[-1.4, -1.2, 1], [-.7, -1.7, 1], [-1.6, -.4, .9]]) F.barrel(int0, x * k * z0, 0, z * k * z0, s); F.sack(int0, 1.6 * k, 0, -.3, 1); F.sack(int0, 1.55 * k, 0, .3, 1); F.chest(int0, 1.45 * k, 0, 1.0 * k, -1.4); F.stairs(int0, .2, 0, -1.4 * k + (k < 1 ? .1 : 0), 0, 3.8, .85, 2.7 * Math.min(1, k)); int0.pop(); F.torch(int0, -2.2 * k, 1.7, .4, 1.5); }
  if (!cast || cast.dole) { int1.push(0, H0 + .03, 0); F.table(int1, 0, 0, -.2, .2, 1.5, .8); F.candle(int1, .1, .76, -.2); F.mug(int1, .4, .76, -.1); F.mug(int1, -.35, .76, -.3); F.loaf(int1, -.1, .76, .02); F.stool(int1, .1, 0, .6); F.stool(int1, -.2, 0, -1); F.bed(int1, -1.75 * k, 0, -.3, 0, .75, '#7d2f2a'); F.bed(int1, 1.75 * k, 0, -.3, 0, .75, '#7d2f2a'); for (let i = 0; i < 5; i++) { const z = -2 * k + .02; int1.beam([-.6 + i * .3, 0, z], [-.6 + i * .3, 2.2, z - .15], .035, .035, W, 1.1); int1.at(-.6 + i * .3, 2.2, z - .15, 0, () => int1.lathe([[.02, 0], [.05, .1], [0, .34]], 4, 'iron', 1.7)); } int1.pop(); }

  // okna po patrech
  const ark = R.a === 'ano' ? clamp(H * .5, 5.2, H - 4.7) : 0, kdeP = y => y < YS - .8 ? up1 : roof, oY = [], M = R.t === 'kruh' ? null : S.f(0), hlava = kon - .35; for (let y = 4.9; y < hlava - 1; y += 3.55) oY.push(y); if (oY.length > 1) { const sk = (hlava - 1.9 - 4.9) / (oY.length - 1); if (sk > 2.6) oY.forEach((_, i) => { oY[i] = 4.9 + sk * i; }); }
  oY.forEach((y0, j) => { const pr = j === 0, [ow, oh0, typ] = OK[pr ? 'str' : R.o], oh = Math.min(oh0, hlava - y0 - .25); if (oh < .7) return; let y = y0; for (const r of rim) if (y - .35 < r + .17 && y + oh + .25 > r) y = r + .5; if (y + oh > hlava) return; const g = kdeP(y), pred = R.z !== 'ne' && (pr || (R.z === 'pra' && y < 8.6)) || (ark && y + oh > ark - 1.2 && y < ark + 3.9);
    if (!M) { for (let i = 0; i < 4; i++) { const a = i * HP + (pred && !i ? .95 : (j % 2 ? .42 : 0)) + (pr ? .55 : 0); naKruhu(g, a, S.h - .05, y, () => okno(g, 0, 0, ow, oh, { typ })); } return; }
    M.forEach(([a, l, r], i) => { if (R.t === 'osm' && (i + j) % 2) { if (!pr) return; } if (R.t === 'osm' && pr && i % 2 === 0) return; const X = R.t === 'osm' ? [0] : l > 7.4 ? [-l * .24, l * .24] : typ === 'str' ? [(j % 2 ? .16 : -.16) * l] : [0]; for (const x of X) { if (pred && !i && (Math.abs(x) < 1.7 || ark)) { if (l > 7 && !ark && Math.abs(x) < .1) continue; if (Math.abs(x) - ow / 2 < 1.45) continue; } g.at(0, 0, 0, a, () => okno(g, x, y, ow, oh, { z: r - .02, typ })); } }); });

  // vršek
  let eav = 0, yS = H, SS = S; const ro = [CIH], TR = TMA, okna = [];
  if (!vr) {
    const e = R.h === 'zab' ? .6 : .55; konzoly(roof, S, e, H); deska(roof, S, .12, H + .045, 'cobble', 1);
    if (R.h === 'zab') { pas(roof, S, 0, e + .05, H, H + .15, Q, 1.02, { vn: 0 }); deska(roof, S, .1, H + .155, 'cobble', .98); const B = () => roof.lathe([[.1, 0], [.06, .1], [.12, .42], [.06, .74], [.1, .84]], 6, Q, 1.05); if (R.t === 'kruh') { const n = Math.round((S.h + .4) * TAU / .72); for (let i = 0; i < n; i++) naKruhu(roof, i / n * TAU, S.h + .42, H + .14, B); } else for (const f of S.f(.42)) naStene(roof, f, () => { const n = Math.max(2, Math.round(f[1] / .72)); for (let i = 0; i < n; i++) if (i) roof.at((i / n - .5) * f[1], H + .14, 0, 0, B); roof.box(-f[1] / 2, H + .14, 0, .34, .98, .34, Q, 1.05); roof.box(-f[1] / 2, H + 1.12, 0, .44, .1, .44, Q, 1.1, { skip: '-' }); }); pas(roof, S, .28, .56, H + .97, H + 1.1, Q, 1.06); }
    else { mezi(roof, S, -.05, e, H + .001, L, .7, 1); zuby(roof, S, e, H, .45, R.h, L, t); }
    b.straz = a => S.dal(a, R.h === 'zab' ? -.25 : -.42) - (R.t === 'kruh' ? 0 : .12);
    if (R.u === 'nic' && R.e !== 'zad') { // střecha na sloupcích
      const Pp = [], ez = -.12; if (R.t === 'kruh') for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * TAU; Pp.push([Math.sin(a) * (S.h + ez), Math.cos(a) * (S.h + ez)]); } else { const rr = S.r(ez).map(q => [q[0], q[1]]); rr.forEach((p, i) => { const n = rr[(i + 1) % rr.length], l = Math.hypot(n[0] - p[0], n[1] - p[1]), m = Math.max(1, Math.round(l / 3)); for (let j = 0; j < m; j++) Pp.push([lerp(p[0], n[0], j / m), lerp(p[1], n[1], j / m)]); }); }
      Pp.forEach((p, i) => { const n = Pp[(i + 1) % Pp.length], l = Math.hypot(n[0] - p[0], n[1] - p[1]), ux = (n[0] - p[0]) / l, uz = (n[1] - p[1]) / l; roof.beam([p[0], H, p[1]], [p[0], H + 2.75, p[1]], .2, .2, W, .95); roof.beam([p[0], H + 2.68, p[1]], [n[0], H + 2.68, n[1]], .2, .22, W, .9); if (l > 1.6) for (const s of [0, 1]) { const o = s ? n : p, f = s ? -1 : 1; roof.beam([o[0], H + 1.95, o[1]], [o[0] + ux * f * .65, H + 2.6, o[1] + uz * f * .65], .12, .12, W, .9); } }); yS = strecha(roof, S, .22, H + 2.85, R, { ov: .7 });
    } else if (R.u !== 'nic') {
      const st = R.u === 'vys', S2 = SS = st ? tvar('kruh', Math.max(3, 2 * S.h - 3)) : tvar(R.t, w - 2.8, d - 2.8), h = st ? Math.max(5.5, H * .42) : 2.6, y1 = H + h; stena(roof, S2, 0, H, 0, y1, L, t); roof.at(0, H + .06, S2.d / 2, 0, () => { roof.box(0, 0, 0, 1, 1.95, .22, Q, 1.02); roof.box(0, 0, .1, .75, 1.75, .05, P, TMA, { grain: 'y' }); });
      const [ow, oh, typ] = st ? OK.str : OK.mal; for (let y = H + (st ? 2.6 : .95), j = 0; y + oh < y1 - (st ? .9 : .4); y += 2.1, j++) if (S2.t === 'kruh') for (let i = 0; i < 3; i++) naKruhu(roof, (i + 1) * HP + (st ? j * .8 + .4 : 0), S2.h - .04, y, () => okno(roof, 0, 0, ow, oh, { typ })); else S2.f(0).forEach(([a, , r], i) => { if (i && !(S2.t === 'osm' && i % 2)) roof.at(0, 0, 0, a, () => okno(roof, 0, y, ow, oh, { z: r - .02, typ })); });
      if (R.e === 'zad') { if (st) { konzoly(roof, S2, .4, y1, { krok: .7 }); mezi(roof, S2, -.05, .4, y1 + .001, L, .7, 1); deska(roof, S2, .1, y1 + .04, 'cobble', 1); zuby(roof, S2, .4, y1, .36, R.h === 'zab' ? 'cim' : R.h, L, t, { h: .75, pas: .65, krok: 1.45, bez: 1 }); if (R.l === 'vla') praporec(roof, 0, y1, 0, 1.7); yS = y1 + 1.4; } else { pas(roof, S2, -.3, .14, y1 - .05, y1 + .12, Q, 1.04, { vn: 0 }); deska(roof, S2, -.25, y1 + .06, 'cobble', 1); zuby(roof, S2, .1, y1 + .1, .32, R.h === 'zab' ? 'cim' : R.h, L, t, { h: .6, pas: .35, krok: 1.3, bez: 1, roh: .6 }); if (R.l === 'vla') praporec(roof, 0, y1, 0, 1.7); yS = y1 + 1; } }
      else { pas(roof, S2, -.05, .2, y1 - .1, y1 + .1, Q, 1.04, { vn: 0 }); yS = strecha(roof, S2, .06, y1 + .1, R, { ov: .32, n: 24 }); }
    } else if (R.l === 'vla') { roof.beam([0, H, 0], [0, H + 2.2, 0], .1, .1, W, 1.1); praporec(roof, 0, H + 2.1, 0, 2); yS = H + 4.3; } else yS = H + 1.8;
  } else {
    const e = eav = { pod: .85, hra: .35, obl: .72, pro: .06 }[R.h], h = { pod: 2.3, hra: 2.6, obl: 2.7, pro: 2.6 }[R.h]; deska(roof, S, e - .1, H + .05, P, .42); strop(roof, S, e, H + h - .01, P, .3); /* uvnitř patra je šero */
    if (R.h === 'pod') { mezi(roof, S, -.1, e, H - .1, P, .6, 1); for (const [a, l, r] of S.f(e)) roof.at(0, H, 0, a, () => { const g = roof, z = r, r0 = r - e, m = Math.max(1, Math.round(l / 1.35)), l0 = S.f(0)[0][1], n = Math.max(1, Math.round(l / 1.15)); for (let i = 0; i <= m; i++) { const x = lerp(-l / 2 + .55, l / 2 - .55, i / m); if (l < 2.6 && i !== (m >> 1)) continue; const X = l < 2.6 ? 0 : x; g.beam([X, -1.05, r0 - .02], [X, -.1, z - .1], .13, .15, W, TR); g.box(X, -.28, r0 + e / 2, .16, .16, e + .15, W, TR, { skip: '-' }); }
      g.box(0, 0, z, l, 1.02, .07, P, TR, { grain: 'y', skip: '-' }); g.box(0, h - .34, z, l, .34, .07, P, TR, { grain: 'y', skip: '-' }); g.box(0, 1.0, z + .03, l + .08, .1, .15, W, TR, { skip: '-' }); g.box(0, -.08, z + .03, l + .08, .15, .15, W, TR, { skip: '-' }); for (let i = 0; i < n + (S.t === 'kruh' ? 0 : 1); i++) g.box(lerp(-l / 2 + .07, l / 2 - .07, i / n), 0, z + .02, .14, h, .14, W, TR, { skip: '-' });
      for (let i = 0; i < n; i++) { const x = lerp(-l / 2, l / 2, (i + .5) / n), kl = n > 2 && i % 2; g.at(x, h - .36, z + .07, 0, () => g.box(0, kl ? -.92 : -.88, 0, l / n - .2, .9, .05, P, kl ? TR : '#7a5e44', { grain: 'y', skip: '-' }), kl ? 0 : -1.0); if (!kl) { g.beam([x, 1.12, z + .05], [x, h - .75, z + .72], .03, .03, W, .9); okna.push([Math.sin(a) * (r - .62) + Math.cos(a) * x, Math.cos(a) * (r - .62) - Math.sin(a) * x, a]); } } }); }
    else { const th = R.h === 'hra' ? .2 : .42, hr = R.h === 'hra', LL = hr ? 'plaster' : L, tt = hr ? '#efe6cf' : t; if (R.h === 'pro') pas(roof, S, -.05, .26, H - .22, H, Q, 1.04, { vn: 0 }); else if (R.h === 'obl') { mezi(roof, S, -.1, e, H - .02, Q, .6, 1); } else mezi(roof, S, -.1, e, H - .01, P, .6, 1);
      for (const [a, l, r] of S.f(e)) roof.at(0, H, 0, a, () => { const g = roof, n = Math.max(1, Math.round(l / (hr ? 2.3 : 2.2))), hw = hr ? .72 : .74, o = Array.from({ length: n }, (_, i) => ({ x: l * (i + .5) / n, y: 1, w: hw, h: 1 }));
        if (R.h === 'obl') g.at(-l / 2, -1.1, r - e, 0, () => oblouky(g, l, 0, e, L, t, { h: 1.12, n: Math.max(1, Math.round(l / 1.1)) })); if (hr) { const m = Math.max(2, Math.round(l / .8)); for (let i = 0; i <= m; i++) g.box(lerp(-l / 2 + .1, l / 2 - .1, i / m), -.22, r - .22, .17, .2, .52, W, TR, { skip: '-' }); }
        g.push(-l / 2, 0, r - th / 2); g.wall(l, h, th, o, LL, 'plaster', { t: tt, ti: .3, rev: hr ? W : Q, u0: a * 3 }); g.pop(); if (hr) { g.push(-l / 2, 0, 0); g.frame(l, h, r, o, { t: TR, brace: l > 3 ? 2 : 0, w: .19 }); g.pop(); }
        for (const c of o) { const x = c.x - l / 2; okna.push([Math.sin(a) * (r - .62) + Math.cos(a) * x, Math.cos(a) * (r - .62) - Math.sin(a) * x, a]); if (hr) { for (const s of [-1, 1]) g.at(x + s * (hw / 2 + .04), 1, r + .06, s * -.35, () => g.box(s * .2, 0, .03, .38, 1, .045, P, '#5f7a5c', { grain: 'y', skip: '-' })); } else { for (const s of [-1, 1]) g.box(x + s * (hw / 2 + .07), .97, r - .02, .15, 1.06, .16, Q, 1.05, { skip: '-' }); g.box(x, 2, r - .02, hw + .3, .16, .2, Q, 1.08, { skip: '-' }); g.box(x, .86, r + .02, hw + .4, .14, .26, Q, 1.08, { skip: '-' }); } } });
      if (R.n === 'kva' && !hr) narozi(roof, w + 2 * e, d + 2 * e, w + 2 * e, d + 2 * e, H + .02, H + h - .05, .97); if (!hr) pas(roof, S, e - .1, e + .16, H + h - .16, H + h, Q, 1.04, { vn: 0 }); }
    b.okna = okna; yS = strecha(roof, S, e, H + h, R, { ov: R.h === 'pod' ? .4 : .5 });
  }

  // doplňky
  if (R.w === 'ano') { const e = vr ? eav + .12 : .5, A = R.t === 'kruh' || R.t === 'osm' ? [1, 3, 5, 7].map(i => { const a = i / 8 * TAU, r = S.h / (R.t === 'osm' ? Math.cos(Math.PI / 8) : 1) + e - .25; return [Math.sin(a) * r, Math.cos(a) * r, a]; }) : S.r(e - .3); const r1 = clamp(S.h * .24, .82, 1.15), hv = vr ? { pod: 2.3, hra: 2.6, obl: 2.7, pro: 2.6 }[R.h] + 1.5 : 2.1; for (const [x, z, a] of A) roof.at(x, H, z, 0, () => { roof.lathe([[.12, -2.5], [.3, -2.3], [r1 * .62, -1.75], [r1 * .66, -1.6], [r1 * .97, -1.1], [r1 + .06, -1], [r1 + .06, -.86], [r1, -.82]], 16, Q, .98); const S3 = tvar('kruh', r1 * 2); stena(roof, S3, 0, -.85, 0, hv, L, t); pas(roof, S3, -.05, .1, hv - .1, hv + .06, Q, 1.05, { vn: 0 }); for (const q of [-.6, .6]) naKruhu(roof, a + q, r1 - .03, .5, () => okno(roof, 0, 0, .12, .8, { typ: 'str' })); const c = KRYTINA[R.k]; roof.at(0, hv + .05, 0, 0, () => kuzel(roof, r1 + .02, r1 * 2.7, c[1], c[2], { n: 16, ov: .24, zv: .5, mak: .5 })); }); }
  if (R.x === 'ano') { const r1 = 1.35, c = KRYTINA[R.k], x = hran(R) ? -w / 2 + .15 : -Math.sin(.95) * (S.h + .45), z = hran(R) ? d / 2 + .1 : Math.cos(.95) * (S.h + .45), S3 = tvar('kruh', r1 * 2), y1 = Math.max(6.2, Math.min(H - 3.9, H * .74)); base.at(x, 0, z, 0, () => { stena(base, S3, .35, -4, 0, 1.6, Lq, tq); stena(base, S3, 0, 1.6, 0, H0, L, t); }); up1.at(x, 0, z, 0, () => stena(up1, S3, 0, H0, 0, Math.min(YS, y1), L, t)); roof.at(x, 0, z, 0, () => { stena(roof, S3, 0, YS, 0, y1, L, t); pas(roof, S3, -.05, .14, y1 - .1, y1 + .1, Q, 1.04, { vn: 0 }); roof.at(0, y1 + .1, 0, 0, () => kuzel(roof, r1 + .05, 3.3, c[1], c[2], { n: S.t === 'kruh' ? 20 : 8, ov: .28, zv: .5, mak: .6 })); }); for (let y = 2.2, j = 0; y < y1 - 1.2; y += 1.9, j++) { const g = y < H0 - 1 ? base : y < YS - 1 ? up1 : roof; if (Math.abs(y + .4 - H0) < .6 || Math.abs(y + .4 - YS) < .6) continue; g.at(x, 0, z, 0, () => naKruhu(g, -.9 + j * .55 % 1.3, r1 - .03, y, () => okno(g, 0, 0, .12, .85, { typ: 'str' }))); } }
  if (ark) { const g = roof, c = KRYTINA[R.k], z = d / 2; g.at(0, ark, z, 0, () => { for (const x of [-.95, 0, .95]) for (let j = 0; j < 3; j++) g.box(x, -.87 + j * .29, (j + 1) * .16, .28, .28, .32 * (j + 1), Q, .95, { skip: '-' }); const S4 = tvar('obd', 2.4, 2); stena(g, S4, 0, 0, 0, 2.3, R.h === 'hra' ? 'plaster' : L, R.h === 'hra' ? '#efe6cf' : t); strop(g, S4, .06, 0, Q, .8); pas(g, S4, -.05, .08, -.02, .12, Q, 1.04, { vn: 0 }); for (const x of [-.58, .58]) okno(g, x, .75, .56, 1.05, { z: 1 }); for (const s of [-1, 1]) g.at(0, 0, 0, s * HP, () => okno(g, s * -.55, .8, .42, .95, { z: 1.2 })); g.at(0, 2.3, 0, 0, () => { const Y = 1.35; krytina(g, q => [V(-1.42 * q - .001, Y * (1 - q), lerp(-.1, 1.25, q)), V(1.42 * q + .001, Y * (1 - q), lerp(-.1, 1.25, q)), V(1.42 * q + .001, Y * (1 - q), -.12), V(-1.42 * q - .001, Y * (1 - q), -.12)], 1.9, c[1], c[2]); }); }); }
  if (R.z === 'kam') relief(up1, 0, cast ? 4.95 : 4.25, d / 2 - .02, 1.15); if (R.z === 'pra') for (const x of cast?.dole ? [-w * .33, w * .33] : [0]) prapor(up1, x, cast && H < 10 ? 6.7 : 7.2, d / 2 + .02, cast ? .95 : 1.15, cast ? 2.4 : 3);
  if (R.b === 'ano') brectan(b, S, pata, d / 2, H);

  if (cast) { Object.assign(b, celo); b.vrch = Math.max(b.vrch || 0, yS); return; } b.solid.push([0, 0, w - .4, d - .4]); b.vrch = yS; b.spot(0, H + (R.h === 'zab' ? .16 : .06), S.h - 1, 0, 'guard', { top: 1 }); b.spot(.1, H0 + .03, .6, Math.PI, 'sit', { f: 1 }); b.spot(-1.7 * k, H0 + .56, -.3, 0, 'sleep', { f: 1 }); b.door = [0, d / 2 - .8, 0, d / 2 + 2.1]; b.yard = 60; b.snap = 1;
}
/** břečťan: lístky natočené všemi směry, u země hustě, výš řídce */
function brectan(b, S, pata, z0, H) {
  const { base, up1, roof } = b.g, r = base.r, YS = Math.min(7.4, H - 1); for (const [a0, sir, vys, n] of [[-.75, .8, Math.min(H * .72, 11), 420], [2.2, 1, Math.min(H * .5, 8), 330]]) for (let i = 0; i < n; i++) { const y = Math.pow(r(), 1.5) * vys, u = (r() + r() - 1) * sir * (1.05 - y / vys * .6), a = a0 + u + Math.sin(y * 1.3 + a0) * .12, R = S.dal(a, y < 4 ? pata(y) : 0) + .03 + r() * .09, g = y < H0 - .2 ? base : y < YS - .2 ? up1 : roof, s = r.range(.12, .24); g.at(Math.sin(a) * R, y, Math.cos(a) * R, a + r.range(-.6, .6), () => { const t = r.range(.55, 1.25); g.poly([V(0, -s, 0), V(s * .8, -s * .2, .03), V(s * .55, s * .7, 0), V(-s * .55, s * .7, 0), V(-s * .8, -s * .2, .03)], 'grass', [t * .72, t * .95, t * .6]); }, r.range(-.75, .1)); }
}

/** předlohy podle skutečných hradů */
export const VZORY = [
  ['Kokořín', { t: 'kruh', s: 7, v: 17, p: 'sik', d: 'vap', h: 'cim', u: 'niz', e: 'kam', o: 'obl', l: 'mak' }],
  ['Karlštejn', { t: 'obd', s: 8, v: 17, p: 'sik', d: 'okr', q: 'lom', n: 'kva', h: 'pod', e: 'val', k: 'bri', o: 'kri', x: 'ano', w: 'ne', l: 'mak' }],
  ['Křivoklát', { t: 'kruh', s: 8, v: 20, p: 'mas', d: 'bil', q: 'lom', r: 'bez', h: 'pro', e: 'str', k: 'tas', o: 'mal', i: 'ano', l: 'mak' }],
  ['Kost', { t: 'obd', s: 7, v: 20, p: 'sik', d: 'pis', n: 'kva', r: 'ano', h: 'pro', e: 'niz', k: 'sin', o: 'got', l: 'mak' }],
  ['Marksburg', { t: 'ctv', s: 7, v: 12, p: 'sik', d: 'okr', q: 'lom', n: 'kva', r: 'bez', h: 'cim', u: 'vys', e: 'zad', o: 'mal', l: 'vla' }],
  ['Trosky', { t: 'ctv', s: 6, v: 12, p: 'sik', d: 'opr', q: 'lom', n: 'kva', r: 'bez', h: 'hra', e: 'str', k: 'bri', o: 'mal', l: 'vla' }],
  ['Czocha', { t: 'kruh', s: 8, v: 14.5, p: 'sik', d: 'lom', r: 'bez', h: 'zab', u: 'niz', e: 'ban', k: 'med', o: 'obl', l: 'mak', b: 'ano' }],
  ['Pernštejn', { t: 'ctv', s: 8, v: 17, p: 'mas', d: 'lom', n: 'kva', r: 'bez', h: 'obl', e: 'sti', k: 'tas', o: 'mal', a: 'ano', l: 'mak' }],
  ['Loket', { t: 'osm', s: 8, v: 10, p: 'mas', d: 'lom', r: 'bez', h: 'pro', e: 'str', k: 'bri', o: 'mal', l: 'mak' }],
  ['Italská věž', { t: 'ctv', s: 6, v: 20, p: 'rov', d: 'cih', r: 'ano', h: 'vlas', u: 'niz', e: 'niz', k: 'tas', o: 'obl', l: 'vla' }],
  ['Pohádkový zámek', { t: 'osm', s: 8, v: 17, p: 'sik', d: 'bil', r: 'ano', h: 'pro', e: 'str', k: 'bri', o: 'got', w: 'ano', z: 'kam', l: 'vla' }],
  ['Strážní bašta', { t: 'kruh', s: 9.5, v: 8, p: 'mas', d: 'kva', r: 'bez', h: 'cim', e: 'zad', o: 'str', l: 'vla' }],
].map(([n, o]) => [n, kod(cisti({ ...ZAKLAD, ...o }))]);
/** náhodná věž, na které k sobě díly ladí */
export function nahodna(r = Math.random) {
  const J = L => L[Math.floor(r() * L.length)], R = {}; for (const f of POLE) R[f] = J(VOLBY[f][1])[0]; const c = cisti(R); if (r() < .6) R.q = 'stej'; if (r() < .5) R.d = J(['lom', 'kva', 'pis', 'vap', 'opr', 'bil']); R.e = J(c.e === 'zad' ? ['zad', 'spi', 'str'] : [c.e]); for (const [f, p] of [['a', .3], ['w', .25], ['x', .3], ['i', .4], ['b', .2]]) R[f] = r() < p ? 'ano' : 'ne'; if (r() < .5) R.z = 'ne'; if (R.s >= 9.5 && r() < .5) R.s = 8; return cisti(R);
}
const FV = { t: '', p: '', h: 'vrsek', u: 'vrsek', e: 'vrsek' };
Object.assign(STAV.vez, {
  ZAKLAD, jde, cisti, cena, odolnost, VZORY, nahodna, postav, zeStare, def: defVeze, KARTY: [['tvar', 'Tvar', ['t', 's', 'v', 'p']], ['zdi', 'Zdi', ['d', 'q', 'n', 'r', 'o']], ['vrs', 'Vršek', ['h', 'u']], ['str', 'Střecha', ['e', 'k', 'i', 'l']], ['ozd', 'Ozdoby', ['a', 'w', 'x', 'z', 'b']]], FOTO: FV,
  jm: { karta: 'Navrhnout věž', okno: 'Vlastní věž', prest: 'Přestavba věže', skladej: 'Skládej věž z dílů.', moje: 'Moje věž', nahoda: 'Náhodná věž', vzory: 'Předlohy podle hradů a zámků', ceho: 'věže' }, pamet: ['vez', 'veze'], foto: 10,
  info: R => [`Dostřel ${strelba(R)[0]} m, odolnost ${odolnost(R)}, ${strazni(R) > 1 ? 'dva strážní' : 'jeden strážný'}.`, strazni(R) > 1 ? 'Dva strážní.' : 'Jeden strážný.'],
  /** co má být na obrázku: [půlka šířky, spodek, vršek, od jaké výšky je vršek] */
  ram: R => [R.s * (R.t === 'obd' ? .72 : .6) + 1.2, R.v],
});
