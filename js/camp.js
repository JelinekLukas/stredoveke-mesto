// Od osady k městu: pravidla hry. Ceny, potřeby lidí, roční období, hodnosti sídla a události.
import { DEFS } from './buildings.js';
import { G } from './mats.js';
import { fertility, HALF } from './world.js';
import { clamp, lerp, rng, TAU } from './util.js';
import { Raid, SOLDIER, TOWER } from './raid.js';
import { mixOf, mixText } from './foes.js';
import { UP, STORE } from './up.js';
import { Family, full } from './family.js';
import { LEVEL, daily, sucho, zima, pozar, take } from './udalosti.js';
import { WEAPON, MAKE, ITEM, GOAL, ROOM, LIFE, level } from './arms.js';

export const RANK = ['Osada', 'Ves', 'Městečko', 'Královské město'];
export const SEASON = ['Jaro', 'Léto', 'Podzim', 'Zima'];
export const RES = { drevo: 'dřevo', kamen: 'kámen', nastroje: 'nástroje', grose: 'groše', obili: 'obilí', mouka: 'mouka', chleb: 'chléb', maso: 'maso', ryby: 'ryby', pivo: 'pivo' };
const CK = ['drevo', 'kamen', 'nastroje', 'grose', 'obili'];
/** kolik sekund trvá herní den při normální rychlosti a kolik dní má roční období */
export const DAY = 597, SD = 3;
/** dosah staveb v metrech */
export const REACH = { drevorubec: 45, hajovna: 45, kamenik: 65, statek: 90, studna: 45, kasna: 60, kostel: 120, kostelik: 80, kriz: 30, bozimuka: 30, krcma: 65, stanek: 55, trznice: 95, lazne: 65, rybar: 45 };
/** co kde leží: materiál ve skladu, jídlo v sýpce; tábor má od obojího trochu */
const FOOD = new Set(['obili', 'mouka', 'chleb', 'maso', 'ryby', 'pivo']);
/** pověst u krále potřebná k povýšení */
const REP = [40, 60, 80, 85];

// stavba: [od hodnosti, dřevo, kámen, nástroje, groše, obilí]
const T = {
  tabor: [9], srub: [0, 9], studna: [0, 4, 4], drevorubec: [0, 8], statek: [0, 18], pole: [0, 0, 0, 0, 0, 3], sklad: [0, 14], sypka: [0, 16], kamenik: [0, 14], hajovna: [0, 8], chalupa: [0, 17], kriz: [0, 0, 4], rybar: [0, 12], palisada: [0, 1], pbrana: [0, 7], lavka: [0, 10],
  plot: [0, .5], ohrada: [0, .5], ohniste: [0, 1], lavicka: [0, 1], sudy: [0, 2], bedny: [0, 2], seno: [0, 0, 0, 0, 0, 1], drivi: [0, 3], slepice: [0, 1, 0, 0, 3], zahon: [0, 1], strasak: [0, 1], koryto: [0, 2], uly: [0, 3], vuz: [0, 5],
  kamenka: [1, 8, 14], pivovar: [1, 20, 12, 2, 10], pvez: [1, 12, 0, 1], most: [1, 26, 0, 2, 10], mlyn: [1, 24, 8, 1], pekar: [1, 14, 12], kovar: [1, 14, 10], dobytek: [1, 16, 0, 0, 15], reznik: [1, 14, 6, 1], krcma: [1, 22, 8], kostel: [1, 30, 55, 4, 40], kostelik: [1, 34, 6, 2, 15], skola: [1, 26, 10, 2, 20], hrbitov: [1, 2, 8], stanek: [1, 6], lucerna: [1, 1, 0, 0, 1], kvetnac: [0, 1], kvetiny: [0, 0, 1], trakar: [0, 2], ker: [0, 0, 0, 0, 1], zivyplot: [0, 0, 0, 0, 1], oblouk: [0, 2], praporky: [1, 2, 0, 0, 1], ukazatel: [0, 1], kos: [1, 0, 1, 1], bozimuka: [1, 0, 5], stul: [1, 4], altan: [1, 12, 0, 0, 6], jezirko: [1, 0, 6, 0, 6], holubnik: [1, 5, 0, 0, 4], majka: [1, 6, 0, 0, 4], hodiny: [1, 0, 4, 0, 4], pranyr: [1, 4], prase: [1, 0, 0, 0, 5], ovce: [1, 0, 0, 0, 6], krava: [1, 0, 0, 0, 10], kun: [1, 0, 0, 0, 12], skala: [1, 0, 3], zvonice: [1, 10, 18, 1], zbrojir: [1, 16, 12, 3], platner: [1, 14, 16, 3], kasarny: [1, 24, 16, 4, 20], terc: [1, 2], figurina: [1, 2], stojan: [1, 3, 0, 2],
  mostk: [2, 8, 46, 3, 40], dum: [2, 20, 14, 1, 15], kupec: [2, 20, 16, 1, 35], staje: [2, 18, 0, 2, 20], trznice: [2, 30, 10, 2, 60], radnice: [2, 30, 36, 5, 100], lazne: [2, 16, 22, 2, 40], kasna: [2, 0, 14, 1], socha: [2, 0, 10, 1, 25], vez: [2, 6, 22, 1], brana: [2, 10, 30, 3, 20], hradba: [2, 0, 4], tvrz: [2, 16, 46, 3], sibenice: [2, 6], korouhev: [2, 2, 0, 0, 2],
  palac: [3, 40, 110, 10, 300], katedrala: [3, 90, 180, 8, 150],
};
export const lvl = id => T[id]?.[0] ?? 0;
export const cost = (id, n = 1) => { const o = {}; if (n && n.def) n = n.def.span ? n.def.w / 20 : n.sx || 1; (T[id] || []).slice(1).forEach((v, i) => { if (v) o[CK[i]] = Math.max(1, Math.round(v * n)); }); return o; };
/** práce v sekundách jednoho stavitele; drobnosti stojí hned */
const work = b => { const d = b.def, id = b.id; if (id === 'tabor' || d.field || (d.w * d.d < 9 && !d.line) || d.tilt) return 0; const c = cost(id, b); return Math.max(12, ((c.drevo || 0) + (c.kamen || 0) * 1.3) * 3.6); };
/** cena vylepšení na stupeň l: první je levnější než nová stavba, druhý chce i kámen a nástroje */
export const upCost = (b, l = (b.lv || 0) + 1) => { if (UP[b.id]?.cost) return UP[b.id].cost[l - 1] || {}; const o = {}, c = cost(b.id); for (const k of ['drevo', 'kamen']) if (c[k]) o[k] = Math.ceil(c[k] * (l > 1 ? 1.1 : .8)); if (l > 1) { o.kamen = (o.kamen || 0) + 8; o.nastroje = 2; } return o; };
/** hodnost potřebná pro vylepšení na stupeň l */
export const upRank = (id, l) => UP[id]?.cost ? lvl(id) : Math.min(3, Math.max(lvl(id), l > 1 ? 1 : 0));
const hard = b => b.upg != null && !(b.pr < 1) ? Math.max(20, ((upCost(b).drevo || 0) + (upCost(b).kamen || 0) * 1.3) * 3.6) : work(b);
/** pohodlí domu 0–1 podle hodnosti sídla: co stačilo v osadě, ve městě už nestačí */
export const QUAL = { tabor: [.2, .1, .05, .05], srub: [.8, .6, .4, .35], chalupa: [.95, .8, .62, .55], kamenka: [1, .92, .78, .7], dum: [1, 1, .95, .92], kupec: [1, 1, 1, 1], tvrz: [1, .9, .85, .8], palac: [1, 1, 1, 1] };
/** jak dům drží teplo */
export const WARM = { tabor: .4, srub: .85, chalupa: .92 };
const LOUD = ['kovar', 'reznik', 'dobytek', 'kamenik', 'zbrojir', 'platner'];
const DECOR = ['lavicka', 'lucerna', 'socha', 'kasna', 'zahon', 'slepice', 'uly', 'korouhev', 'kun', 'ovce', 'krava', 'prase', 'seno', 'drivi', 'vuz', 'koryto', 'strasak', 'sudy', 'bedny', 'plot', 'ohrada', 'ohniste', 'skala', 'kvetnac', 'kvetiny', 'trakar', 'ker', 'zivyplot', 'oblouk', 'stul', 'altan', 'jezirko', 'holubnik', 'majka', 'praporky', 'ukazatel', 'hodiny', 'bozimuka', 'kos'];
const PRI = ['statek', 'drevorubec', 'rybar', 'mlyn', 'pekar', 'hajovna', 'kamenik', 'kostel', 'kostelik', 'kovar', 'krcma', 'pivovar', 'skola', 'sypka', 'dobytek', 'reznik', 'brana', 'vez', 'pvez', 'kasarny', 'radnice', 'stanek', 'trznice', 'staje', 'sklad', 'lazne', 'zbrojir', 'platner', 'tvrz', 'palac'];
/** kdo bere plat 1 groš denně z pokladny */
export const PAID = ['brana', 'vez', 'pvez', 'kasarny', 'tvrz', 'palac', 'radnice', 'kostel', 'kostelik', 'lazne', 'skola'];
/** štít a kusy zbroje: značka ve výstroji a název ve zbrojnici */
export const PART = [['s', 'stit'], ['h', 'helma'], ['b', 'kyrys'], ['l', 'nohavice']];
const ESS = new Set(['statek', 'mlyn', 'pekar', 'drevorubec']), MEN = ['brana', 'vez', 'pvez', 'kovar', 'drevorubec', 'kasarny', 'kostel', 'kostelik'];
export const PRICE = { drevo: 1, kamen: 2, nastroje: 4, obili: 1, chleb: 1, maso: 2, ryby: 2, pivo: 2 };
export const START = { obili: 34, mouka: 0, chleb: 16, drevo: 60, nastroje: 6, zver: 0, maso: 0, ryby: 0, kamen: 10, pivo: 0, grose: 40 };
/** krátké slovní hodnocení půdy */
export const soilName = f => f < .3 ? 'chudá' : f < .55 ? 'průměrná' : f < .75 ? 'dobrá' : 'výborná';

const BIG = new Set(['kostel', 'kostelik', 'radnice', 'trznice', 'katedrala', 'skola', 'hrbitov', 'tvrz', 'palac', 'kasarny', 'mlyn', 'most', 'mostk', 'lazne', 'krcma']);
export class Camp {
  constructor(game, d) {
    this.g = game; this.q = []; const o = d || {}; Object.assign(this, { cv: 2, phase: 0, rank: 0, day: 0, lastH: 8, happy: 65, rep: 30, warm: 1, winters: 0, wp: 0, mod: '', trade: false, purse: 0, req: null, nreq: 2, won: false, born: 0, fireAt: -1, cold: 0, beer: 0, aid: -99, dep: {}, raids: true, rw: null, nraid: 0, raidN: 0, arm: {}, armT: {}, ord: null, opus: 0, siege: 0, sday: 0, fin: 0, diff: 0, later: [], evs: {}, nev: 0, slow: 0, feast: null, storm: -9 }, o.s || {}); const s = o.s || {};
    // osada z první verze: jeden den byl jedno období, pověst ani sklady nebyly
    if (s.day != null && !s.cv) { this.day = s.day * SD; if (this.req) this.req.until = this.day + 4; this.aid = this.aid * SD; this.rep = 34 + this.rank * 14; this.nreq = this.day + 2; }
    this.fam = new Family(this, o.f); this.raid = null; this.dayS = DAY; this.saved = o.p || null; this.need = []; this.t = { come: 25, go: 20, cap: 0 }; this.r = rng(this.day * 97 + 13 + (Date.now() % 9973)); this.snow = this.season === 3 && this.phase ? .95 : 0; this.reach = REACH; this.treeT = DAY * 4.5; this.fieldT = DAY * 3; this.days = 9; this.acc = 0; this.reqs = 0; this.shots = [];
  }
  static fresh(diff = 0) { return { s: { diff }, p: [] }; }
  /** zásoby, se kterými se začíná */
  static stock(diff = 0) { const o = { ...START }; for (const k in o) o[k] = Math.round(o[k] * LEVEL[diff].start); return o; }
  /** pravidla zvolené obtížnosti */
  get D() { return LEVEL[this.diff] || LEVEL[0]; }
  data() { const k = ['cv', 'phase', 'rank', 'day', 'happy', 'rep', 'warm', 'winters', 'wp', 'mod', 'trade', 'purse', 'req', 'nreq', 'won', 'born', 'fireAt', 'cold', 'beer', 'aid', 'lastH', 'dep', 'raids', 'rw', 'nraid', 'raidN', 'arm', 'armT', 'ord', 'opus', 'siege', 'sday', 'fin', 'diff', 'later', 'evs', 'nev', 'slow', 'feast', 'storm'], s = {}; for (const q of k) s[q] = typeof this[q] === 'number' ? +this[q].toFixed(3) : this[q]; const B = this.g.blds; return { s, f: this.fam.data(), p: this.g.people.list.filter(p => !p.bye && p.home).map(p => [p.id, p.fem, p.home.uid, +(p.f ?? 1).toFixed(2), Math.round(p.h ?? 60), p.pin || 0, +(p.q ?? .7).toFixed(2), Math.round(p.hurt || 0), { ...(p.gear ? { g: p.gear } : {}), ...(p.sk ? { s: [Math.round(p.sk.m), Math.round(p.sk.b)] } : {}), ...(p.tour ? { t: 1 } : {}), ...(p.ag != null ? { a: [p.name, p.sur ?? 0, p.ag, p.mate || 0, p.mom || 0, p.dad || 0, +(p.edu || 0).toFixed(2), +(p.em || 0).toFixed(1), p.since || 0, p.nat || 0, p.lb ?? -1, p.wid || 0] } : {}) }]), pr: Object.fromEntries(B.filter(b => !this.done(b)).map(b => [b.uid, +b.pr.toFixed(3)])), off: B.filter(b => b.off).map(b => b.uid), burnt: B.filter(b => b.burnt).map(b => b.uid), owe: Object.fromEntries(B.filter(b => b.owe).map(b => [b.uid, b.owe])), lim: Object.fromEntries(B.filter(b => b.lim != null).map(b => [b.uid, b.lim])), upg: Object.fromEntries(B.filter(b => b.upg != null).map(b => [b.uid, +b.upg.toFixed(3)])) }; }
  get season() { return Math.floor(this.day / SD) % 4; } get year() { return Math.floor(this.day / (SD * 4)) + 1; } get dd() { return this.day % SD; }
  get pop() { let n = 0; for (const p of this.g.people.list) if (!p.bye) n++; return n; }
  get hold() { return this.phase === 0 || !!this.dialog; }
  done(b) { return !(b.pr < 1); }
  n(id) { let n = 0; for (const b of this.g.blds) if (b.id === id && this.done(b)) n++; return n; }
  staff(ids) { let n = 0; for (const p of this.g.people.list) if (p.job && !p.hurt && ids.includes(p.job.id)) n++; return n; }
  /** kolik se vejde: tábor má základ, sklad a sýpka přidávají, skladník uvnitř ještě víc */
  cap(k) { if (k === 'grose') return 9999; if (k === 'zver') return 10; const f = FOOD.has(k), q = 25 + this.n('tabor') * 50 + this.store(f ? 'sypka' : 'sklad') + (f ? 0 : this.staff(['sklad']) * 30); return k === 'nastroje' ? Math.round(q * .4) : q; }
  /** nejbližší místo, kam se zboží ukládá */
  storeOf(k, x, z) { const id = FOOD.has(k) ? 'sypka' : 'sklad', at = { x, z }; let b = null, d = 1e9; for (const q of this.g.blds) if ((q.id === id || q.id === 'tabor') && this.done(q) && !q.fire) { const e = Math.hypot(q.x - x, q.z - z) + (this.g.nav.link(at, this.g.people.exit(q)) ? 0 : 1e4); if (e < d) { d = e; b = q; } } return b; }
  /** uloží zboží; co se nevejde, propadne */
  /** místo ve všech hotových skladech nebo sýpkách i s vylepšeními */
  store(id) { let n = 0; for (const b of this.g.blds) if (b.id === id && this.done(b)) n += STORE + (b.lv || 0) * UP[id].store; return n; }
  /** o kolik kratší je práce ve vylepšené dílně */
  fast(b) { return 1 / (1 + (UP[b.id]?.fast || 0) * (b.lv || 0)); }
  /** proč teď stavba nejde vylepšit, nebo null */
  upNo(b) { const l = (b.lv || 0) + 1, r = upRank(b.id, l); return r > this.rank ? `Odemkne se, až sídlo povýší: ${RANK[r]}` : this.lack(upCost(b)); }
  upgrade(b) { if (!UP[b.id] || !this.done(b) || b.upg != null || (b.lv || 0) >= UP[b.id].n) return; const no = this.raid ? 'Během nájezdu to nejde.' : this.upNo(b); if (no) return this.g.ui.hint(no, 1); this.pay(upCost(b)); b.upg = 0; b.idle = 0; this.g.snd?.play('stavba', .7); this.g.dirtySave = true; this.g.instances(); this.g.shadowDirty = true; }
  /** zrušené vylepšení vrátí materiál jako rozestavěná stavba */
  upStop(b) { if (b.upg == null) return; const c = upCost(b), k = b.upg > .05 ? .5 : 1; for (const q in c) this.g.sim.res[q] += Math.floor(c[q] * k); delete b.upg; this.g.dirtySave = true; this.g.instances(); this.g.shadowDirty = true; }
  put(k, n) { const S = this.g.sim.res; S[k] = Math.min(Math.max(S[k] || 0, this.cap(k)), (S[k] || 0) + n); this.g.dirtySave = true; }
  /** nástroje se prací opotřebují; bez nich jde všechno pomaleji */
  wear(q) { const S = this.g.sim.res; S.nastroje = Math.max(0, S.nastroje - q); }
  pace(p) { return this.fam.pace(p) * (this.day < this.slow ? 1.25 : 1) * (this.g.sim.res.nastroje >= 1 ? 1 : 1.6) * lerp(1.35, .9, clamp((p.h ?? 60) / 85)); }
  note(b, s) { b.note = s; }
  slots(b) { return Math.min(b.lim ?? (b.id === 'kasarny' ? 3 : 9), b.def.jobs || 0); }
  mood(d) { for (const p of this.g.people.list) p.h = clamp((p.h ?? 60) + d, 3, 100); this.happy = clamp(this.happy + d, 3, 100); }
  fame(d) { this.rep = clamp(this.rep + d, 0, 100); }
  // ------------------------------------------------ krajina: půda, kámen a stromy
  soil(f) { return lerp(.4, 1.6, f.fert ??= fieldSoil(f)); }
  left(d) { return Math.max(0, d.n - (this.dep[d.i] || 0)); }
  rocks() { return this.g.deposits.filter(d => !d.off && this.left(d) > 0); }
  quarry(b) { let o = null, m = REACH.kamenik; for (const d of this.rocks()) { const e = Math.hypot(d.x - b.x, d.z - b.z); if (e < m && this.link(b, d)) { m = e; o = d; } } return o; }
  /** vede tam suchá cesta? U mostu stačí jeden konec. */
  link(a, b) { const N = this.g.nav; if (!b.def?.span) return N.link(a, b); const h = b.def.w / 2 + 2, c = Math.cos(b.ry) * h, s = Math.sin(b.ry) * h; return N.link(a, { x: b.x + c, z: b.z - s }) || N.link(a, { x: b.x - c, z: b.z + s }); }
  /** ke staveništi se musí dát dojít odněkud, kde lidé žijí */
  reached(b) { const h = this.g.blds.find(q => q.def.home && this.done(q)); return !h || this.link(h, b); }
  mine(d, n) { const l = this.left(d), k = Math.min(n, l), st = q => Math.ceil(q / d.n * 6); this.dep[d.i] = (this.dep[d.i] || 0) + k; if (st(l) !== st(this.left(d))) this.g.drawRocks(); if (l > 0 && !this.left(d)) this.g.ui.hint('Ložisko kamene je vytěžené.', 1); return k; }
  felled(l) { const s = new Set(l), g = this.g, F = g.forest; for (const t of l) if (t.i != null) g.cut.add(t.i); g.added = g.added.filter(t => !s.has(t)); F.trees = F.trees.filter(t => !s.has(t)); F.dirty = true; g.dirtySave = true; }
  /** volné místo pro sazenici v okruhu hájovny */
  plantSpot(b, r) {
    const g = this.g, W = g.world, R = REACH.hajovna; for (let i = 0; i < 26; i++) { const a = r() * TAU, d = 9 + Math.sqrt(r()) * (R - 9), x = b.x + Math.sin(a) * d, z = b.z + Math.cos(a) * d; if (Math.max(Math.abs(x), Math.abs(z)) > HALF - 12 || W.H(x, z) < 1 || W.slope(x, z, 2) > .8 || W.roadAt(x, z) > .15 || !g.nav.free(x, z)) continue;
      if (g.forest.trees.some(t => (t.x - x) ** 2 + (t.z - z) ** 2 < (t.sp === 3 ? 4 : 19)) || g.deposits.some(q => !q.off && Math.hypot(q.x - x, q.z - z) < 10)) continue; if (g.blds.some(q => { const dx = x - q.x, dz = z - q.z, m = 3.2; if (dx * dx + dz * dz > 700) return false; const c = Math.cos(q.ry), s = Math.sin(q.ry); return Math.abs(dx * c - dz * s) < q.def.w * (q.sx || 1) / 2 + m && Math.abs(dx * s + dz * c) < q.def.d / 2 + m; })) continue; return { x, z }; } return null;
  }
  plant(q, r) { const g = this.g, t = { x: q.x, z: q.z, sp: r.pick([0, 1, 2, 2]), s: r.range(.75, 1.2), a: r() * TAU, g: .07, y: g.world.H(q.x, q.z) }; g.added.push(t); g.forest.trees.push(t); g.forest.dirty = true; }
  // ------------------------------------------------ stavění
  /** null = na stavbu máme, jinak co chybí */
  lack(c) { const S = this.g.sim.res, m = [], big = []; for (const k in c) if (S[k] < c[k]) (c[k] > this.cap(k) ? big : m).push(`${RES[k]} ${Math.ceil(c[k] - S[k])}`); if (big.length) return `Tolik se do zásob nevejde (${big[0].split(' ')[0]}). Postav nejdřív další sklad.`; return m.length ? 'Chybí: ' + m.join(', ') : null; }
  pay(c, k = 1) { const S = this.g.sim.res; for (const q in c) S[q] = Math.max(0, S[q] - c[q] * k); }
  locked(id) { return lvl(id) > this.rank ? lvl(id) : 0; }
  begun(b) { b.pr = work(b) ? 0 : 1; if (b.def.field) { b.growth = 0; b.cut = 0; } }
  back(b) { return this.done(b) || b.pr > .05 ? .5 : 1; }
  /** cena stavby i s vylepšeními */
  worth(b) { const o = cost(b.id, b); for (let l = 1; l <= (b.lv || 0) + (b.upg != null ? 1 : 0); l++) { const c = upCost(b, l); for (const q in c) o[q] = (o[q] || 0) + c[q]; } return o; }
  refund(b, k) { const c = this.worth(b); for (const q in c) this.g.sim.res[q] = (this.g.sim.res[q] || 0) + Math.floor(c[q] * k); }
  refundRaw(c) { for (const q in c) this.g.sim.res[q] += c[q]; }
  // ------------------------------------------------ vojsko, zbrojnice a výcvik
  /** dovednosti 0–100: m = boj zblízka, b = střelba; začátečník něco málo umí */
  skill(p) { return p.sk ??= { m: 4 + (p.id * 7 % 11), b: 3 + (p.id * 5 % 13) }; }
  life(p) { return SOLDIER.has(p.job?.id) || TOWER[p.job?.id] ? LIFE.man : LIFE.folk; }
  mil(p) { return !!p.job && !p.bye && (SOLDIER.has(p.job.id) || !!TOWER[p.job.id]); }
  back_(p) { const g = p.gear, A = this.arm, put = k => { A[k] = Math.min(ROOM, (A[k] || 0) + 1); }; if (!g) return; if (!g.f) put(g.w); if (g.s) put('stit'); if (g.h) put('helma'); if (g.b) put('kyrys'); if (g.l) put('nohavice'); p.gear = null; }
  /** Vojákovi dá zbraň hráč, jinak si sám vezme nejlepší, co ve zbrojnici je. Strážní mají luk od věže. */
  arms(p, w) { const A = this.arm, g = p.gear ||= { w: 'kyj', f: 1 }; if (g.w === w) return; if (!g.f) A[g.w] = Math.min(ROOM, (A[g.w] || 0) + 1); if (w === 'kyj') { g.w = w; g.f = 1; } else { A[w]--; g.w = w; delete g.f; } if (WEAPON[w].two && g.s) { delete g.s; A.stit = Math.min(ROOM, (A.stit || 0) + 1); } p.drl = null; this.g.dirtySave = true; }
  equip() {
    if (this.raid && !this.raid.over) return; const A = this.arm, L = this.g.people.list, M = []; for (const p of L) { if (this.mil(p)) M.push(p); else if (p.gear) this.back_(p); }
    M.sort((a, b) => (SOLDIER.has(a.job.id) ? 0 : 1) - (SOLDIER.has(b.job.id) ? 0 : 1) || a.id - b.id); for (const p of M) {
      this.skill(p); if (TOWER[p.job.id]) { const g = p.gear ||= { w: 'luk', f: 1 }; if (!g.f) A[g.w] = Math.min(ROOM, (A[g.w] || 0) + 1); if (g.s) { A.stit = Math.min(ROOM, (A.stit || 0) + 1); delete g.s; } g.w = 'luk'; g.f = 1; delete g.own; }
      else { if (!p.gear || (p.gear.f && p.gear.w === 'luk')) p.gear = { ...p.gear, w: 'kyj', f: 1 }; const g = p.gear; if (!g.own && (g.w === 'kyj' || g.w === 'kopi')) { const w = (p.slot % 3 === 2 && A.luk > 0 && g.w === 'kyj' ? ['luk'] : ['mec', 'halapartna', 'palcat', ...(g.w === 'kyj' ? ['kopi', 'luk'] : [])]).find(k => A[k] > 0); if (w) this.arms(p, w); } if (!g.s && !g.no?.s && !WEAPON[g.w].two && A.stit > 0) { g.s = 1; A.stit--; } }
      const g = p.gear; for (const [k, q] of [['b', 'kyrys'], ['h', 'helma'], ['l', 'nohavice']]) if (!g[k] && !g.no?.[k] && A[q] > 0) { g[k] = 1; A[q]--; }
    }
  }
  /** kolik kusů od každé věci leží ve zbrojnici a kolik jich nosí lidé */
  arsenal() { const w = {}; for (const p of this.g.people.list) { const g = p.gear; if (!g || p.bye) continue; if (!g.f) w[g.w] = (w[g.w] || 0) + 1; for (const [k, q] of PART) if (g[k]) w[q] = (w[q] || 0) + 1; } return Object.keys(ITEM).map(k => [k, this.arm[k] || 0, w[k] || 0]); }
  /** Hráč vojákovi sundá nebo dá štít či kus zbroje. Co sundal, to si voják sám nevezme. */
  wear1(p, k) { const g = p.gear, A = this.arm, q = PART.find(e => e[0] === k)[1]; if (!g || (this.raid && !this.raid.over)) return; if (g[k]) { delete g[k]; A[q] = (A[q] || 0) + 1; (g.no ||= {})[k] = 1; } else { if (!(A[q] > 0) || (k === 's' && WEAPON[g.w].two)) return; A[q]--; g[k] = 1; if (g.no) delete g.no[k]; } this.g.dirtySave = true; }
  /** Voják se zase vystrojí sám tím nejlepším, co je volné. */
  auto(p) { if (!p.gear) return; delete p.gear.own; delete p.gear.no; this.equip(); this.g.dirtySave = true; }
  /** kolik lidí se kvůli zavřené bráně nedostane domů */
  shutOut() { return this.g.gateList.some(b => b.shut) ? this.g.people.list.filter(p => !p.bye && !p.in && p.home && !this.g.nav.link(p, this.g.people.exit(p.home))).length : 0; }
  want(k) { return this.armT[k] ?? GOAL[k]; }
  /** co má dílna vyrobit teď: čeho je proti přání nejméně */
  nextArm(b) {
    const S = this.g.sim.res, wip = k => this.g.people.list.filter(q => q.raw?.[2] === k).length, L = Object.keys(MAKE).filter(k => MAKE[k][0] === b.id).map(k => [((this.arm[k] || 0) + wip(k)) / (this.want(k) || 1e-9), k]).filter(q => this.want(q[1]) > 0 && q[0] < 1).sort((a, c) => a[0] - c[0]);
    if (!L.length) { this.note(b, 'armok'); return null; } const ok = L.find(([, k]) => S.drevo >= MAKE[k][1] + 8 && S.grose >= MAKE[k][2] + 6); this.note(b, ok ? '' : S.drevo < MAKE[L[0][1]][1] + 8 ? 'low:drevo' : 'low:grose'); return ok?.[1] || null;
  }
  /** pošle do stavby nejvhodnějšího člověka: volného, cvičeného a blízko */
  recruit(b) {
    if (b.id === 'kasarny' && this.g.people.list.filter(q => q.job === b).length >= this.slots(b)) b.lim = Math.min(b.def.jobs, this.slots(b) + 1); const sk = TOWER[b.id] ? 'b' : 'm', E = p => (p.job ? ESS.has(p.job.id) ? 400 : 120 : 0) + (p.fem ? 60 : 0) + (p.site ? 20 : 0) + (p.home ? Math.hypot(p.home.x - b.x, p.home.z - b.z) * .3 : 0) - (p.sk?.[sk] || 0) * 2;
    const L = this.g.people.list.filter(p => !p.bye && !p.arr && !p.hurt && p.cl === 1 && p.home && !p.pin && !this.mil(p)).sort((a, c) => E(a) - E(c)), p = L[0]; if (!p) return this.g.ui.hint('Není koho poslat.', 1); const o = p.job?.def.job; this.skill(p); this.assign(p, b); this.g.ui.hint(`${p.name} teď slouží jako ${b.def.job}. Předtím: ${o || 'bez práce'}.`); return p;
  }
  /** vojáci z kasáren, tvrze a paláce, kteří mohou do boje */
  get troop() { return this.g.people.list.filter(p => !p.bye && !p.hurt && !p.down && p.job && SOLDIER.has(p.job.id)); }
  /** Rozkaz všem vojákům, nebo jen jednomu (p). Místo obrany platí i pro další nájezdy, ostatní rozkazy jen do konce boje. */
  command(o, p) {
    const L = p ? [p] : this.troop, g = this.g, R = this.raid && !this.raid.over ? this.raid : null; if (p) p.ord = o; else { this.ord = o.k === 'sam' ? null : o; for (const q of L) delete q.ord; } for (const q of L) { q.rp = null; q.re = 0; } g.dirtySave = true; g.snd?.play('roh', .35);
    const who = p ? p.name : 'Vojáci'; let out = 0; if (R) for (const q of L) { const a = q.in ? g.people.exit(q.in) : q, to = o.k === 'brana' ? o : o.k === 'zpet' ? g.people.exit(q.job) : o.k === 'utok' ? R.near(q, R.live(), 1e9) : null; if (to && !g.nav.link(a, to)) out++; }
    g.ui.hint(out ? `${who}: rozkaz platí, ale cesta tam nevede${p ? '' : ` (vojáků: ${out})`}. Otevři bránu.` : { sam: `${who}: bez rozkazu, ${p ? 'jde' : 'jdou'} proti lapkům podle sebe.`, brana: `${who}: brání místo${o.n ? `, ${o.n.toLowerCase()}` : ''}.${R || this.rw ? '' : ' Postaví se tam při příštím nájezdu.'}`, utok: `${who}: do útoku!`, zpet: `${who}: zpátky ke kasárnám.` }[o.k], out ? 1 : 0);
  }
  /** věže a brány, kde teď nikdo neslouží */
  empty() { return this.g.blds.filter(b => TOWER[b.id] && this.done(b) && !this.g.people.list.some(p => p.job === b && !p.hurt && !p.bye)); }
  // ------------------------------------------------ rybolov
  /** místa na břehu, kam se dá dojít a odkud se dá nahodit */
  banks(b) {
    const N = this.g.nav, W = this.g.world, k = N.ver + ':' + b.x.toFixed(1) + ':' + b.z.toFixed(1); if (b.bk?.k === k) return b.bk.L; const L = []; for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, u = Math.sin(a), v = Math.cos(a); for (let r = 4; r < REACH.rybar; r += 1.2) { const x = b.x + u * r, z = b.z + v * r; if (W.H(x, z) >= .3) continue; if (W.H(x + u * 2.5, z + v * 2.5) > -.15) continue; let q = r; while (q > r - 7 && !(W.H(b.x + u * q, b.z + v * q) > .6 && N.free(b.x + u * q, b.z + v * q))) q -= .5; if (q <= r - 7 || q < 3) break; const s = { x: b.x + u * q, z: b.z + v * q, ry: a, d: q }; if (Math.max(Math.abs(s.x), Math.abs(s.z)) < HALF - 10 && !L.some(o => Math.hypot(o.x - s.x, o.z - s.z) < 2.6)) L.push(s); break; } }
    L.sort((a, c) => a.d - c.d); const o = L.filter(s => b.uid < 0 || this.link(b, s)).slice(0, 8); b.bk = { k, L: o }; return o;
  }
  bank(b, slot, r) { const L = this.banks(b), used = this.g.people.list.filter(p => p.pose === 'fish'); const f = L.filter(s => !used.some(p => Math.hypot(p.x - s.x, p.z - s.z) < 2)); return f.length ? f[(slot + r.int(0, 2)) % f.length] : null; }
  /** kolik ryb se chytí: víc rybářů u jednoho místa si je bere navzájem, v zimě berou méně */
  shoal(b) { let n = 0; for (const q of this.g.blds) if (q.id === 'rybar' && this.done(q) && !q.off && Math.hypot(q.x - b.x, q.z - b.z) < 80) n++; return 3 * Math.pow(Math.max(1, n), -.55) * (this.season === 3 ? .5 : 1); }
  catch(b, r) { return Math.floor(this.shoal(b) + r()); }
  crew(b) { let n = 0; for (const p of this.g.people.list) if (p.site === b) n++; return n; }
  size(b) { return clamp(Math.ceil(hard(b) / 45), 1, UP[b.id]?.cost ? 12 : 6); }
  /** čeká na stavebníky? */
  open(b) { return (!this.done(b) || b.upg != null) && !b.fire && !b.owe; }
  /** Najde staveniště pro člověka, nebo null. Kdo má práci, dostane se sem jen ve chvíli, kdy v ní nemá co dělat. */
  siteFor(p) { if (p.site) { if (this.open(p.site) && this.g.blds.includes(p.site)) return p.site; p.site = null; } let best = null, bd = 1e9; for (const b of this.g.blds) { if (!this.open(b)) continue; const n = this.crew(b); if (n >= this.size(b)) continue; const d = Math.hypot(b.x - p.x, b.z - p.z) + n * 25; if (d < bd && this.link(p, b)) { bd = d; best = b; } } p.site = best; return best; }
  work(b, s) { if (this.done(b)) { if (b.upg == null) return; b.upg += s / hard(b); this.g.dirtySave = true; if (b.upg >= 1) { delete b.upg; delete b.idle; this.g.raise(b, (b.lv || 0) + 1); this.g.changed(); this.g.ui.hint(UP[b.id].bridge ? 'Padací most je hotový. Zvedne se, když zavřeš bránu.' : UP[b.id].names ? `${b.def.n}, hotová etapa: ${UP[b.id].names[b.lv].toLowerCase()}` : `Vylepšeno: ${b.def.n}, stupeň ${b.lv + 1}`); if (UP[b.id].names) { this.fam.write('s', `Katedrála, hotová etapa: ${UP[b.id].names[b.lv].toLowerCase()}.`); this.mood(3); this.fame(3); } this.g.snd?.play('vyhra', .5); } return; } const o = b.pr; const wall = b.def.line && b.burnt; b.pr = Math.min(1, b.pr + s / work(b)); const st = v => v < .34 ? 0 : v < .68 ? 1 : v < 1 ? 2 : 3; if (st(o) !== st(b.pr)) { if (this.done(b)) { if (b.id === 'kasarny' && !b.burnt) { this.arm.kopi = Math.min(ROOM, (this.arm.kopi || 0) + 3); this.g.ui.hint('Kasárny jsou hotové a leží v nich tři kopí do začátku.'); } if (BIG.has(b.id) && !b.burnt) this.fam.write('s', `Dostavěno: ${b.def.n.toLowerCase()}.`); delete b.idle; b.burnt = 0; this.g.changed(); if (b.def.span || wall || b.shut) this.g.commit(); if (!b.def.line) this.g.ui.hint('Hotovo: ' + b.def.n); } else this.g.instances(); this.g.shadowDirty = true; } this.g.dirtySave = true; }
  begin() { this.phase = 1; this.lastH = this.g.hour; const h = this.g.blds.find(b => b.id === 'tabor'); for (let i = 0; i < 8; i++) this.g.people.add(h, i % 2); this.fam.seed(this.g.people.list, .5); this.fam.write('s', 'Osm osadníků postavilo tábor a založilo osadu.'); this.g.changed(); this.goals(); this.say('Osadníci jsou na místě', `Král ti svěřil kus divočiny. Jsi lokátor: máš tu založit sídlo a dovést ho až k městským právům. Máš osm lidí, čtyři stany a vůz zásob.\n\nNejdřív studna, dřevorubec, statek s polem a první chaty. Vůz v táboře stačí jako sklad jen na začátek, brzy budeš potřebovat sklad a sýpku.\n\nJedno roční období trvá ${SD} dny. Do zimy potřebuješ zásobu dřeva a sklizené pole.`, [['Dáme se do práce']]); }
  // ------------------------------------------------ lidé
  /** volná místa podle důležitosti; pins = kolik jich hráč obsadil ručně */
  jobs(blds, pins = new Map()) { const l = []; let np = 0; for (const b of blds) if (this.done(b) && !b.off && b.def.jobs) { const k = pins.get(b) || 0; np += k; const low = this.days < 2.5 ? 0 : 14, stop = /^(full|norock|notree|nofield)/.test(b.note || '') || (this.season === 3 && b.id === 'hajovna'); for (let i = k; i < this.slots(b); i++) l.push([i * (b.id === 'statek' ? low : b.id === 'drevorubec' ? 20 : 40) + (PRI.indexOf(b.id) + 1 || 30) + (stop ? 200 : 0), b]); } l.sort((a, b) => a[0] - b[0]); return l.slice(0, Math.max(0, Math.round(this.hands * .88) - np)).map(q => q[1]); }
  /** hráč dosadí člověka na místo */
  assign(p, b) { if (this.slots(b) <= this.g.people.list.filter(q => q.pin === b.uid).length) b.lim = Math.min(b.def.jobs, this.slots(b) + 1); if (b.lim >= b.def.jobs && b.id !== 'kasarny') delete b.lim; p.pin = b.uid; b.off = false; this.g.changed(); }
  /** hráč člověka uvolní a místo zavře, aby se hned neobsadilo znovu */
  release(p) { const b = p.job; p.pin = 0; if (b) b.lim = Math.max(0, this.g.people.list.filter(q => q.job === b).length - 1); this.g.changed(); }
  /** dospělí, kteří mohou pracovat */
  get hands() { let n = 0; for (const p of this.g.people.list) if (!p.bye && p.cl === 1) n++; return n; }
  men(j) { return MEN.includes(j.id); }
  homeOk(h) { return this.g.blds.includes(h) && (this.done(h) || h.burnt); }
  beds(tent = false) { const n = new Map(); for (const p of this.g.people.list) if (!p.bye && p.home) n.set(p.home, (n.get(p.home) || 0) + 1); const o = []; for (const b of this.g.blds) if (b.def.home && this.done(b) && (tent || b.id !== 'tabor')) for (let i = n.get(b) || 0; i < b.def.home; i++) o.push(b); return o; }
  /** rozdělí lidi do domů; kdo nemá kde spát, odejde */
  settle() {
    const L = [...this.g.people.list].sort((a, b) => Math.min(a.id, a.mate || a.mom || a.id) - Math.min(b.id, b.mate || b.mom || b.id)), out = L.filter(p => !p.bye && !this.homeOk(p.home)), free = this.beds(), tents = out.length > free.length ? this.beds(true).filter(b => b.id === 'tabor') : []; let lost = 0;
    for (const p of out) { const b = free.shift() || tents.shift(); if (b) p.home = b; else { this.bye(p); lost++; } }
    for (const p of L) if (!p.bye && p.home?.id === 'tabor' && free.length) { p.home = free.shift(); if (p.st !== 'walk') p.t = Math.min(p.t, 1); }
    if (lost && this.phase) this.g.ui.hint(`Bez střechy nad hlavou odešli: ${lost}`, 1);
  }
  bye(p) { p.bye = 1; p.job = null; p.site = null; p.after = null; p.st = 'idle'; p.path = null; p.t = 0; }
  /** noví lidé z cest; dva najednou bývají manželé */
  come(n) {
    const f = this.fam.room(); let k = 0, first = null; for (; k < n && f.length; k++) { let i = first ? f.indexOf(first.home) : Math.floor(this.r() * f.length); const two = i >= 0 && first && k === 1 && this.r() < .6; if (i < 0) i = Math.floor(this.r() * f.length); const p = this.fam.arrive(this.g.people.add(f.splice(i, 1)[0], first && k === 1 ? 1 - first.fem : this.pop % 2, 1)); if (two) { this.fam.pair(first, p); first.t = p.t = 1; p.x = first.x + .8; p.z = first.z; p.y = first.y; if (!this.g.nav.free(p.x, p.z)) p.x = first.x; } first ||= p; }
    if (k) { this.born += k; this.g.changed(); } return k;
  }
  // ------------------------------------------------ čas
  update(dt, hour) {
    const w = this.season === 3; this.snow += clamp((w && this.phase ? .95 : 0) - this.snow, -dt / 70, dt / 90); G.uSnow.value = this.snow; if (this.hold || !dt) return;
    const S = this.g.sim.res; if (this.lastH < 5 && hour >= 5) this.morning(); if (this.lastH < 8 && hour >= 8) this.due = 1; this.lastH = hour; if (this.due && !this.raid) { this.due = 0; daily(this); this.g.people.sync(this.g.blds); }
    this.g.sim.growK = [1.05, 1.35, .6, 0][this.season] * (this.mod === 'sucho' ? .5 - .1 * this.D.k : this.mod === 'zavlaha' ? .85 : 1);
    for (const b of this.g.blds) if (!this.done(b) || b.upg != null) b.idle = this.crew(b) || b.owe ? 0 : (b.idle || 0) + dt;
    this.fam.tick(dt, hour); this.acc += dt; if (this.acc >= 1) { const q = this.acc; this.acc = 0; this.live(q); this.equip(); this.goals(); } if (this.shots.length) { for (const a of this.shots) a.t += dt; this.shots = this.shots.filter(a => a.t < a.T + 9); }
    const pop = this.pop, h = this.happy;
    // příchod a odchod
    if (h > 50 && (this.days > 1.6 || pop < 5) && this.t.come > -1 && (this.t.come -= dt) < 0) { this.t.come = lerp(110, 42, clamp((h - 50) / 40)) * (w ? 2.5 : 1) * lerp(1.5, .8, this.rep / 100) * this.D.come; this.come(this.rank && this.r() < .4 ? 2 : 1); }
    if (pop > 4 && (this.t.go -= dt) < 0) { this.t.go = 80; const L = this.g.people.list.filter(p => !p.bye && p.cl !== 0 && p.h < 26).sort((a, b) => a.h - b.h), p = L[0]; if (p) { const why = this.wants(p).sort((a, b) => a.v * 1 - b.v)[0]; const G = this.fam.leave(p); if (this.goD !== this.day) { this.goD = this.day; this.goN = 0; } if (this.goN++ < 2) this.fame(-1); this.g.people.sync(this.g.blds); this.g.ui.hint(G.length > 1 ? `${p.name} a rodina odcházejí hledat lepší místo. Nejvíc chybělo: ${why.name.toLowerCase()}.` : `${p.name} odchází hledat lepší místo. Nejvíc chybělo: ${why.name.toLowerCase()}.`, 1); } }
    if (!pop) { this.come(4) || this.revive(); }
    if (this.fireAt >= 0 && hour >= this.fireAt) { this.fireAt = -1; if (!this.raid && !this.dialog) { this.ignite(); this.g.snd?.play('zvon', .7); if (this.hot?.fire) pozar(this, this.hot); } } this.burn(dt);
    const w_ = this.rw; if (w_ && !this.raid && (this.day > w_.day || (this.day === w_.day && hour >= w_.h)) && hour > 7 && hour < 17) { this.rw = null; this.attack(w_); } this.raid?.update(dt);
  }
  /** jednou za sekundu: jídlo, pivo, topení, potřeby každého člověka a oprava spálenišť */
  /** Dílna, která stála kvůli plnému skladu, se vrátí do práce, jakmile zásoby klesnou. Bez toho by na ni už nikdo nezbyl a stála by dál. */
  stale() { let n = 0; for (const b of this.g.blds) if (b.note?.startsWith('full:')) { const k = b.note.slice(5), c = k === 'nastroje' ? Math.min(30, this.cap(k)) : this.cap(k); if ((this.g.sim.res[k] || 0) < c * .8) { b.note = ''; n = 1; } } if (n) this.g.people.sync(this.g.blds); }
  live(q) {
    this.stale();
    const S = this.g.sim.res, P = this.g.people.list.filter(p => !p.bye), n = P.length; if (!n) return; if (P.some(p => p.ag == null)) this.fam.seed(this.g.people.list, .6); this.survey(P); let eat = 0;
    for (const p of P) { if (p.tour) continue; if (p.hp != null && !this.raid && (p.hp += q * 100 / DAY) >= this.life(p)) delete p.hp; if (p.hurt && (p.hurt -= q) <= 0) { p.hurt = 0; p.t = 0; this.g.ui.hint(`${p.name}: rány se zahojily.`); } p.f ??= .6 + p.r() * .4; p.q ??= .65; p.h ??= 62; const mouth = p.cl === 0 ? p.ag < 2 ? .15 : .5 : 1; eat += mouth; p.f = Math.max(0, p.f - .42 * this.D.jidlo / DAY * q * mouth); if (p.f < .5) { this.k = (this.k || 0) + 1; const e = this.k % 4 === 0 && S.maso >= 1 ? 'maso' : this.k % 4 === 2 && S.ryby >= 1 ? 'ryby' : S.chleb >= 1 ? 'chleb' : S.ryby >= 1 ? 'ryby' : S.maso >= 1 ? 'maso' : S.obili >= 1 ? 'obili' : null; if (e) { S[e]--; p.f += .5; p.q += ({ obili: .6, chleb: .92, ryby: 1.1, maso: 1.35 }[e] - p.q) * .35; } } }
    const hr = [.15, 0, .25, .85][this.season] * (this.mod === 'mraz' ? 1.6 : 1) * this.D.teplo; if (hr) { this.cold += n * hr / DAY * q; this.warm += ((S.drevo >= 1 ? this.mod === 'setri' && this.season === 3 ? .72 : 1 : 0) - this.warm) * Math.min(1, q / 80); while (this.cold >= 1) { this.cold--; if (S.drevo >= 1) S.drevo--; } } else this.warm += (1 - this.warm) * Math.min(1, q / 90);
    if (this.rank) { let d = 0; for (const p of P) if (p.cl && p.home?.sv?.krcma) d++; this.beer += d * .38 / DAY * q; while (this.beer >= 1) { this.beer--; if (S.pivo >= 1) { S.pivo--; S.grose += .5; } } }
    let sum = 0; const N = new Map(); for (const p of P) { let s = 0, w = 0, lo = 1; for (const e of this.wants(p)) { s += e.v * e.w; w += e.w; if (e.k === 'jidlo' || (e.k === 'teplo' && this.season === 3)) lo = Math.min(lo, e.v); const o = N.get(e.k); if (o) { o.v += e.v; if (e.v < o.lo) { o.lo = e.v; o.tip = e.tip; } } else N.set(e.k, { ...e, lo: e.v }); } let t = 100 * s / w; if (lo < .35) t = Math.min(t, 10 + lo * 70); t = clamp(t + clamp(p.em || 0, -28, 16), 3, 100); p.h += (t - p.h) * Math.min(1, q / 150); sum += p.h; }
    this.need = [...N.values()].map(e => ({ ...e, v: e.v / n })); this.happy = sum / n; this.days = (S.obili + S.mouka + S.chleb + S.maso + S.ryby) / (eat * .84 * this.D.jidlo);
    for (const b of this.g.blds) if (b.owe && !b.fire && !this.lack(b.owe)) { this.pay(b.owe); b.owe = null; b.idle = 0; this.g.ui.hint(`${b.def.n}: materiál na opravu je připravený, lidé se dávají do práce.`); if (this.g.sel === b) this.g.ui.select(b); }
  }
  revive() { let h = this.g.blds.find(b => b.id === 'tabor'); if (!h) { const S = this.g.sim.res; S.obili = Math.max(20, S.obili); S.drevo = Math.max(30, S.drevo); this.phase = 0; this.g.setTool(null); this.g.ui.hint('Sídlo je prázdné. Král posílá nové osadníky, vyber jim místo pro tábor.'); return; } for (let i = 0; i < 6; i++) this.g.people.add(h, i % 2, 1); Object.assign(this.g.sim.res, { obili: Math.max(20, this.g.sim.res.obili), drevo: Math.max(20, this.g.sim.res.drevo) }); this.happy = 55; this.warm = 1; this.g.changed(); this.say('Nový začátek', 'Sídlo se vylidnilo. Král poslal další osadníky a trochu zásob. Opuštěné domy na ně čekají.', [['Začít znovu']]); }
  /** Co má každý dům v dosahu: voda, kostel, krčma, trh a pěkné okolí. */
  survey(P) {
    const R = REACH, by = {}, H = new Map(), S = this.g.sim.res; for (const b of this.g.blds) if (this.done(b)) (by[b.id] ||= []).push(b); for (const p of P) if (p.home) H.set(p.home, (H.get(p.home) || 0) + 1); for (const b of this.g.blds) if (b.def.home && !H.has(b)) H.set(b, 0);
    const d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), near = (h, id, r = R[id]) => (by[id] || []).some(b => d(h, b) <= r), man = new Set(this.g.people.list.filter(p => p.job).map(p => p.job)), open = (h, id) => (by[id] || []).some(b => man.has(b) && d(h, b) <= R[id]);
    const kat = this.stage >= 3; const W = [...(by.studna || []).map(b => ({ b, r: R.studna, left: 24 })), ...(by.kasna || []).map(b => ({ b, r: R.kasna, left: 45 }))];
    for (const [h, n] of H) { let k = n, any = false; for (const w of W.map(w => [d(h, w.b), w]).filter(q => q[0] <= q[1].r).sort((a, b) => a[0] - b[0])) { any = true; const t = Math.min(k, w[1].left); w[1].left -= t; k -= t; if (!k) break; }
      const ch = kat || near(h, 'kostel') || near(h, 'kostelik'), far = Math.max(kat ? .9 : 0, near(h, 'kostel') ? open(h, 'kostel') ? .85 : .5 : 0, near(h, 'kostelik') ? open(h, 'kostelik') ? .7 : .4 : 0), kr = near(h, 'krcma'), op = open(h, 'krcma'); let dc = 0; for (const id of DECOR) if (near(h, id, 34)) dc++; const loud = LOUD.some(id => near(h, id, 24));
      h.sv = { water: any, voda: n ? (any ? .35 + .65 * (n - k) / n : W.length ? .15 : 0) : any ? 1 : .15, kostel: ch, farar: kat || open(h, 'kostel') || open(h, 'kostelik'), vira: far + (near(h, 'kriz') || near(h, 'bozimuka') ? .3 : 0) + (near(h, 'zvonice', 120) ? .1 : 0) + (near(h, 'hrbitov', 120) ? .1 : 0), krcma: op, pub: kr, pivo: op ? S.pivo >= 1 ? 1 : .35 : kr ? .2 : 0, trh: Math.max(near(h, 'trznice') ? .8 : 0, near(h, 'stanek') ? .5 : 0) + (near(h, 'lazne') ? .35 : 0), okoli: .3 + dc / 7 - (loud ? .3 : 0), loud };
    }
    this.safe = clamp(this.staff(['vez', 'pvez', 'brana', 'kasarny', 'tvrz', 'palac']) / (P.length / 14) * .7 + Math.min(.3, this.n('hradba') / 70 + this.n('palisada') / 120) + (this.n('pranyr') ? .1 : 0));
  }
  /** Potřeby jednoho člověka: hodnota 0–1, váha a věta, co s tím. */
  wants(p) {
    const h = p.home || {}, s = h.sv || {}, R = this.rank, w = this.season === 3, N = [], add = (k, name, wt, v, tip) => N.push({ k, name, w: wt, v: clamp(v), tip }), q = p.q ?? .65, hw = WARM[h.id] ?? 1, hq = QUAL[h.id]?.[R] ?? .8;
    add('jidlo', 'Jídlo', 3, clamp((p.f ?? 1) / .45) * clamp(q), (p.f ?? 1) < .3 ? 'Má hlad. Zásoby jídla docházejí, přidej pole nebo rybáře.' : q < .75 ? 'Jí jen kaši. Pomůže rybář, nebo mlýn a pekárna.' : q < .95 ? 'Má chléb. Potěšilo by ještě maso nebo ryby.' : 'Jí dobře.');
    add('voda', 'Voda', 1.5, s.voda ?? 1, !s.water ? `Studna je dál než ${REACH.studna} m od domu.` : s.voda < 1 ? 'Studna v okolí nestačí všem. Jedna obslouží 24 lidí.' : 'Voda je blízko.');
    add('teplo', 'Teplo', 2, this.warm * (w ? hw : 1), this.warm < .7 ? 'Není čím topit. Chybí dřevo.' : w && hw < .8 ? 'Ve stanu je zima.' : w && hw < 1 ? 'Dům by mohl lépe držet teplo.' : 'Je v teple.');
    add('bydleni', 'Bydlení', 2, hq, h.id === 'tabor' ? 'Bydlí ve stanu. Postav dům.' : hq < .7 ? 'Chce lepší dům, tenhle už nestačí.' : 'S domem je spokojenost.');
    if (R >= 1) { add('vira', 'Víra', 1.2, s.vira ?? 0, !s.kostel ? `Do ${REACH.kostelik} m tu není dřevěný kostelík ani do ${REACH.kostel} m kamenný kostel. Trochu pomůže kříž nebo boží muka u domu.` : !s.farar ? 'V kostele chybí farář.' : s.vira < .8 ? 'Kostelík je v dosahu. Víc víry přidá kříž, zvonice nebo kamenný kostel.' : 'Kostel je v dosahu.'); if (p.cl !== 0) add('pivo', 'Pivo', 1, s.pivo ?? 0, s.krcma ? s.pivo < .5 ? 'Krčma je blízko, ale nemá pivo. Vaří ho pivovar.' : 'Večer je kam zajít.' : s.pub ? 'V krčmě nikdo nečepuje. Chybí krčmář.' : `V okruhu ${REACH.krcma} m není krčma.`); }
    if (R >= 2) { add('trh', 'Trh a lázně', .9, s.trh ?? 0, s.trh > .7 ? 'Trh je blízko.' : 'Chybí blízký trh nebo lázně.'); add('bezpeci', 'Bezpečí', 1.1, this.safe, this.safe < .7 ? 'Věže, brány a kasárny potřebují víc stráží.' : 'Cítí se v bezpečí.'); }
    add('okoli', 'Okolí', .7, s.okoli ?? .3, s.loud ? 'Blízko domu je hlučná nebo páchnoucí dílna.' : s.okoli < .7 ? 'Lavičky, záhony a jiné drobnosti u domu by potěšily.' : 'Kolem domu je hezky.'); return N;
  }
  goalList() {
    const pop = this.pop, tent = this.g.people.list.filter(p => !p.bye && p.home?.id === 'tabor').length, B = (id, n = 1, t) => [t || DEFS[id].n, Math.min(n, this.n(id)), n];
    const rep = ['Pověst u krále', Math.round(this.rep), REP[this.rank]];
    return [[['Obyvatelé', pop, 14], ['Nikdo nebydlí ve stanu', pop - tent, pop], B('studna'), B('statek'), B('pole', 2, 'Pole s obilím'), B('drevorubec'), B('sklad'), B('sypka'), rep],
      [['Obyvatelé', pop, 38], B('kamenik'), B('hajovna'), B('mlyn'), B('pekar'), ['Kostelík nebo kostel', Math.min(1, this.n('kostel') + this.n('kostelik')), 1], B('krcma'), B('pivovar'), ['Přečkané zimy', Math.min(1, this.winters), 1], ['Spokojenost', Math.round(this.happy), 58], rep],
      [['Obyvatelé', pop, 85], B('radnice'), B('trznice'), B('lazne'), B('brana'), B('vez', 2, 'Kruhové věže'), B('hradba', 25, 'Díly hradeb'), ['Přečkané zimy', Math.min(2, this.winters), 2], ['Spokojenost', Math.round(this.happy), 65], rep], this.fin ? [] : [['Hotové etapy katedrály', this.stage, 4], ...(this.raids || this.siege === 2 ? [['Odražené obléhání', this.siege === 2 ? 1 : 0, 1]] : []), ['Obyvatelé', pop, 110], ['Spokojenost', Math.round(this.happy), 65], rep]][this.rank];
  }
  goals() {
    const l = this.goalList(); if (!l.length || this.dialog || !l.every(g => g[1] >= g[2])) return; if (this.rank === 3) return this.finish(); const S = this.g.sim.res; this.rank++; this.fam.write('s', `Osada povýšila: ${RANK[this.rank]}.`.replace('Osada', RANK[this.rank - 1])); this.g.snd?.play('vyhra', .8); this.g.dirtySave = true; this.g.ui.open(this.g.ui.cat); this.g.save();
    const gift = [null, { grose: 40, nastroje: 5, kamen: 12 }, { grose: 80, nastroje: 6, kamen: 25 }, { grose: 300 }][this.rank]; for (const k in gift) S[k] += gift[k]; const g = Object.entries(gift).map(([k, v]) => `${RES[k]} ${v}`).join(', ');
    this.say(['', 'Osada se stává vsí', 'Král udělil trhové právo', 'Královské město!'][this.rank], ['', 'Lidé se usadili a pole rodí. Teď půjde stavět z kamene: přibyl mlýn, pekárna, dřevěný kostelík i kamenný kostel, pivovar, krčma a další stavby. Lidé ale začnou chtít víc než jídlo a střechu. Kostel a krčma pomůžou jen domům ve svém okruhu, tak si dobře rozmysli, kam je dáš.', 'Z vesnice je městečko. Smíš stavět měšťanské domy, radnici, tržnici i hradby. Obyvatelé teď čekají i bezpečí, trh a lepší domy než roubené chaty.', `Z osmi lidí ve stanech vyrostlo královské město. Trvalo to ${this.year}. rok a přišlo sem ${this.born} nových obyvatel. Král ti dovolil postavit hradní palác a má pro tebe ještě jeden úkol.`][this.rank] + `\n\nDar od krále: ${g}.`, [['Pokračovat']]); if (this.rank === 3) { this.won = true; this.plan(); }
  }
  /** kolik etap katedrály je hotových: 0–4 */
  get stage() { const b = this.g.blds.find(b => b.id === 'katedrala'); return b && this.done(b) ? (b.lv || 0) + 1 : 0; }
  /** úkol po královském městě */
  plan() { if (this.opus) return; this.opus = 1; this.say('Králův velký plán', `Král chce z tvého města udělat své sídlo. Dvůr sem ale přesune, až tu bude stát katedrála.\n\nStaví se na čtyři etapy a každá spolkne hodně dřeva, kamene, nástrojů i grošů. Najdeš ji v záložce Město.${this.raids ? '\n\nVelká stavba přitáhne i závistivce. Odbojný pán Havran z Lomu prý sbírá vojsko, tak na hradby nezapomeň.' : ''}`, [['Pustíme se do toho']]); }
  /** konec velkého úkolu: král se stěhuje do města */
  finish() {
    this.fin = this.day + 1; this.fam.write('s', 'Král se se dvorem přestěhoval do města.'); this.fame(15); this.mood(10); this.g.sim.res.grose += 500; this.g.snd?.play('vyhra', 1); this.g.dirtySave = true; const n = id => this.n(id), B = this.g.blds.filter(b => this.done(b) && !b.def.line && !b.def.field).length;
    this.say('Sídlo krále', `Zvony katedrály zvoní a král se svým dvorem projíždí branou. Osada z pár stanů je hlavní město království.\n\nTrvalo to ${this.day + 1} dní, ${this.year}. rok od založení.\n\nObyvatel: ${this.pop}. Za celou dobu jich přišlo ${this.born} a narodilo se ${this.fam.births}. Svateb: ${this.fam.weds}. Staveb: ${B}, k nim polí: ${n('pole')}. Přečkaných zim: ${this.winters}. Nájezdů: ${this.raidN}${this.siege === 2 ? ' a k tomu jedno odražené obléhání' : ''}.\n\nDar od krále: groše 500. Hrát můžeš dál${this.raids ? ', lapkové ale budou chodit ve větším počtu' : ''}.`, [['Hrát dál']]); this.g.save();
  }
  morning() {
    if (this.rank === 3 && !this.opus) this.plan();
    this.day++; const s = this.season, dd = this.dd, S = this.g.sim.res, pop = this.pop, r = this.r, news = [], first = dd === 0; this.trade = false; for (const f of this.g.blds) if (f.def.field) delete f.fert;
    if (first && s === 0) { if (this.wp && pop >= this.wp * .75) this.winters++; this.mod = ''; } if (first && s === 3) this.wp = pop; if (first && s === 2 && (this.mod === 'sucho' || this.mod === 'zavlaha')) this.mod = '';
    const tax = Math.round(pop * (.08 + this.happy / 650) * (this.staff(['radnice']) ? 1.4 : 1) + this.staff(['stanek', 'trznice']) * .8); const wage = this.staff(PAID), paid = S.grose + tax >= wage; S.grose = paid ? S.grose + tax - wage : 0; if (!paid) { this.mood(-6); this.fame(-2); } news.push(`${SEASON[s]}, den ${dd + 1} ze ${SD}. Vybráno: groše ${tax}${wage ? `, platy: ${wage}` : ''}.${paid ? '' : ' Na platy nezbylo a lidé reptají.'}`); this.fireAt = this.rank && this.g.blds.length > 14 && r() < this.D.fire ? 8 + r() * 11 : -1;
    if (this.happy > 72) this.fame(.5);
    // bez sýpkaře se jídlo kazí
    if (!this.staff(['sypka'])) { let l = 0; for (const k of ['obili', 'mouka', 'chleb', 'maso', 'ryby']) if (S[k] > 25) { const q = Math.floor((S[k] - 25) * .07); S[k] -= q; l += q; } if (l > 2) news.push(`Zkazilo se jídlo: ${l}. Pohlídal by ho sýpkař.`); }
    if (this.req && this.day > this.req.until) this.fail();
    const market = this.n('stanek') + this.n('trznice');
    if ((s === 0 || s === 2) && dd === 1 && this.rank && market) { this.trade = true; this.purse = Math.round(50 + pop * 1.5); this.say('Přijeli kupci', 'Na trhu složili zboží a zdrží se do příštího rána. Můžeš jim prodat přebytky, nebo koupit, co ti chybí.', [['Obchodovat', () => this.g.ui.camp.shop()], ['Teď ne']]); }
    if (first && s === 1 && this.year > 1 && r() < this.D.bad) sucho(this);
    if (first && s === 2) { const need = Math.round(pop * 3.4 * this.D.teplo); if (this.year > 1 && (this.D.aid > 1 || this.day - (this.evs.mraz ?? -99) > 15) && r() < this.D.bad) { this.evs.mraz = this.day; zima(this, need); } else if (this.year === 1) this.say('Blíží se zima', `Za ${SD} dny přijde zima. Nic v ní neroste a každý dům topí. Až do jara počítej se spotřebou: dřevo ${need}, jídlo ${Math.round(pop * 3.2 * this.D.jidlo)}. Do zimy má pole čas ještě na jednu sklizeň.`, [['Rozumím']]); }
    if (s === 2 && dd === 2 && this.rank) this.levy(); else if (!this.req && this.day >= this.nreq && s !== 3) this.offer();
    if (s === 0 && dd === 2 && this.day > 8 && this.fam.room().length >= 3 && this.rep >= 25) { const n = Math.min(5, this.fam.room().length); this.say('Poutníci u brány', `Skupina lidí hledá nový domov. Je jich ${n} a mají s sebou trochu nářadí. Volné postele máš.`, [['Přijmout', sc => { take(this, n, sc); S.nastroje += 2; }], ['Poslat dál']], ['poutnici', { n }]); }
    // z úplného dna se dá vždycky odrazit: nejvýš jednou za rok pomůže král
    const poor = S.drevo < 9 && !this.g.blds.some(b => b.id === 'drevorubec' && this.done(b) && this.g.sim.tree(b, REACH.drevorubec)), starve = S.obili + S.chleb + S.maso + S.ryby + S.mouka < 4;
    if ((poor || starve) && this.day - this.aid >= SD * 4 * this.D.aid) { this.aid = this.day; this.fam.write('s', 'Zásoby došly a král poslal pomoc.'); if (starve) S.obili += 30; if (poor) S.drevo += 26; this.fame(-6); this.mood(4); this.say('Pomoc od krále', `Král slyšel, že je zle, a poslal vůz: ${[starve && 'obilí 30', poor && 'dřevo 26'].filter(Boolean).join(', ')}. Další pomoc přijde nejdřív za ${this.D.aid > 1 ? 'dva roky' : 'rok'} a tvoje pověst utrpěla. ${starve ? 'Obilí stačí i na osetí nového pole.' : 'Postav dřevorubce blízko lesa a vedle něj hájovnu.'}`, [['Děkujeme']], ['kralvuz']); }
    // bez dřeva by nešel postavit ani dřevorubec: na první chatu se vždycky něco posbírá
    if (S.drevo < 9 && !this.staff(['drevorubec'])) { S.drevo += 9; news.push('Dřevo došlo a nikdo tu nekácí. Lidé posbírali v lese chrastí: dřevo 9.'); }
    this.fam.morning(news); this.scout(); this.g.people.sync(this.g.blds); this.g.ui.hint(news.join(' ')); this.g.dirtySave = true;
  }
  // ------------------------------------------------ nájezdy
  /** den předem přijde varování; v zimě a v osadě je klid */
  scout() {
    if (!this.raids || !this.rank || this.rw || this.raid) return; if (this.besiege()) return; if (!this.nraid) { this.nraid = this.day + 3; return; } if (this.day < this.nraid || this.pop < 10 || Math.floor((this.day + 1) / SD) % 4 === 3) return;
    const n = Raid.size(this), at = Raid.spot(this, n); if (!at) { this.nraid = this.day + 2; return; } const S = this.g.sim.res, pay = Math.round(8 + n * 6 + this.pop * .3), mix = mixOf(this, n); this.rw = { ...at, n, mix, day: this.day + 1, h: +this.r.range(9, 13).toFixed(1), pay };
    this.say('Blíží se lapkové', `Pastevci viděli v lese ozbrojenou tlupu. Je jich asi ${n} a zítra dopoledne přijdou krást. Směr ukazuje červená značka v krajině.${mixText(mix).map(t => '\n\n' + t).join('')}\n\nPalisáda a brána je zdrží, strážní z věží po nich budou střílet a vojáci z kasáren jim půjdou naproti.\n\nNebo jim můžeš zaplatit, aby táhli dál.`, [['Budeme se bránit'], ...(S.grose >= pay ? [[`Zaplatit ${pay} grošů (pověst −2)`, () => this.ransom()]] : [])]);
  }
  /** Obléhání: přijde jednou, když katedrála dostane střechu. Dokud se neodrazí, vojsko se vrací. */
  besiege() {
    if (this.rank < 3 || this.siege === 2 || this.stage < 3) return false; if (!this.sday) this.sday = this.day + 2; if (this.day < this.sday || Math.floor((this.day + 2) / SD) % 4 === 3) return this.sday - this.day < 3;
    const n = Math.round(clamp(14 + this.pop / 15, 17, 24) * [1, 1.15, 1.3][this.diff]), m = 8 + this.diff, at = Raid.spot(this, n); if (!at) { this.sday = this.day + 2; return true; } let b = null; for (let i = 0; i < 6 && !b; i++) { const q = Raid.spot(this, m); if (q && Math.hypot(q.x - at.x, q.z - at.z) > 110) b = q; }
    const more = [{ ...(b || at), n: m, at: 75, mix: { z: 2 } }]; this.rw = { ...at, n, mix: mixOf(this, n, 1), more, siege: 1, day: this.day + 2, h: +this.r.range(9, 11).toFixed(1), pay: 0 };
    this.say('Havran z Lomu táhne na město', `Odbojný pán Havran z Lomu nesnese, že se sem král stěhuje. Za dva dny tu bude s vojskem. Zvědové napočítali ${n} mužů a dalších ${m} přitáhne o něco později${b ? ' z jiné strany' : ''}.\n\n${mixText(this.rw.mix).join('\n\n')}\n\nHavran sám zůstane před městem a pošle napřed ostatní. Výpad přímo na něj může bitvu ukončit dřív, ale není to bez rizika. Vykoupit se nedá.\n\nObsaď věže, dej vojákům rozkaz, kde mají stát, a zavři brány.`, [['Připravíme se'], ['Ukázat, odkud přijdou', () => this.g.ui.camp.look(at.x, at.z, 120)]]); this.g.snd?.play('roh', .8); return true;
  }
  ransom() { const w = this.rw, S = this.g.sim.res; if (!w || w.siege || S.grose < w.pay) return; S.grose -= w.pay; this.rw = null; this.fame(-2); this.nraid = this.day + 6 - this.D.gap; this.g.ui.hint('Lapkové vzali výkupné a táhnou dál.'); }
  attack(o) { this.raid = new Raid(this, o); this.g.setTool(null); if (this.g.speed > 1) this.g.ui.setSpeed(1); const e = this.empty().length, w = this.g.gateList.filter(b => !b.shut).length; this.g.ui.hint((o.test ? 'Zkušební nájezd začíná. Po boji se všechno vrátí zpět.' : o.siege ? 'Havranovo vojsko je tady!' : 'Lapkové jsou tady!') + (w ? ` Otevřených bran: ${w}. Zavřeš je tlačítkem nahoře.` : '') + (e ? ` Pozor, věže a brány bez strážného: ${e}.` : ''), 1); this.g.snd?.play('roh'); }
  /** nájezd na zkoušku: nic se neukradne natrvalo a nikdo nepřijde k úrazu */
  drill() { if (!this.phase || this.raid || this.dialog) return this.g.ui.hint('Teď to nejde.', 1); const n = Math.max(this.rw?.n || 0, Raid.size(this)), at = Raid.spot(this, n); if (!at) return this.g.ui.hint('K sídlu odnikud nevede cesta, lapkové se sem nedostanou.', 1); this.attack({ ...at, n, mix: this.rw?.mix || mixOf(this, n), test: 1 }); }
  /** poškození jako po požáru: materiál na opravu se vezme ze zásob */
  damage(b, k) { const c = cost(b.id, b), o = {}; for (const q of ['drevo', 'kamen']) if (c[q]) o[q] = Math.max(1, Math.round(c[q] * k)); b.owe = Object.keys(o).length ? o : { drevo: 1 }; b.pr = clamp(1 - k, .15, .9); b.burnt = 1; b.idle = 0; }
  raidEnd(R, hurt, dead) {
    this.g.snd?.play(Object.keys(R.stolen || {}).length || dead?.length ? 'prohra' : 'vyhra', .8);
    const dn = R.foes.filter(f => f.down).length, lost = Object.keys(R.stolen).length, N = L => L.map(full).join(', '), won = !lost; let fm = 0; if (!R.test) { this.raidN++; this.nraid = this.day + 6 - this.D.gap + Math.floor(this.r() * 3); fm = won ? 5 : dn * 2 >= R.n ? 1 : -3; if (R.siege) { if (dn >= R.n * .6) R.won = 1; this.siege = R.won ? 2 : 0; this.sday = R.won ? 0 : this.day + 7; fm = R.won ? 20 : -5; } this.fame(fm); this.mood((won ? 4 : -3) - dead.length * 4 + (R.siege && R.won ? 6 : 0)); if (R.siege && R.won) this.g.sim.res.grose += 200; }
    const sg = R.siege && !R.test; if (sg) R.pre = R.won ? 'Havranovo vojsko je rozprášené a už se nevrátí. V jeho táboře se našlo: groše 200.' : 'Havran město vyplenil a odtáhl. Asi za týden přijde znovu, dokud ho neporazíš.';
    const T = [...(R.pre ? [R.pre] : []), `${R.siege ? 'Útočníků' : 'Lapků'} bylo ${R.n}. Zneškodněno: ${dn}, uteklo: ${R.away}.`, lost ? `${R.test ? 'Odnesli by' : 'Odnesli'}: ${this.bill(R.stolen)}.` : 'Neodnesli nic.']; if (hurt.length) T.push(R.test ? `Zranění by utrpěli: ${N(hurt)}.` : `Zranění: ${N(hurt)}. Pár dní se budou léčit doma a nebudou pracovat.`); if (dead.length) T.push(`Nájezd nepřežili: ${N(dead)}.`); if (R.fires.length) T.push(R.test ? `Žháři by zapálili: ${R.fires.join(', ').toLowerCase()}.` : `Žháři zapálili: ${R.fires.join(', ').toLowerCase()}.${R.burnt.length ? ' ' + R.burnt.join(' ') : ''}`); if (R.broken.length) T.push(`${R.test ? 'Prosekali by' : 'Prosekali'} díly opevnění: ${R.broken.length}.${R.test ? '' : ' Lidé je opraví, jakmile bude materiál.'}`); { const s = Object.values(R.shots).reduce((a, b) => [a[0] + b[0], a[1] + b[1]], [0, 0]); if (s[0]) T.push(`Z věží a luků letělo šípů: ${s[0]}, trefilo jich ${s[1]} (${Math.round(s[1] / s[0] * 100)} %).`); const e = this.empty(); if (e.length) T.push(`Bez strážného stály a nestřílely: ${e.length === 1 ? e[0].def.n : `věže a brány (${e.length})`}.`); const q = Object.entries(R.gain || {}); if (q.length) T.push(`Po lapcích zbylo do zbrojnice: ${q.map(([k, n]) => `${ITEM[k].toLowerCase()} ${n}`).join(', ')}.`); this.last = { shots: R.shots }; }
    T.push(R.test ? 'Byla to jen zkouška, všechno je zase jako předtím.' : `Pověst u krále ${fm < 0 ? '−' : '+'}${Math.abs(fm)}.`);
    if (!R.test) { this.fam.write('s', R.siege ? R.won ? `Havranovo vojsko obléhalo město a bylo poraženo. Padlo nebo se vzdalo útočníků: ${dn} z ${R.n}.` : 'Havran z Lomu vyplenil město.' : won ? `Nájezd lapků odražený. Zneškodněno: ${dn} z ${R.n}.` : `Lapkové utekli s kořistí: ${this.bill(R.stolen)}.`); for (const p of dead) this.fam.die(p, R.siege ? 'padl při obléhání'.replace('padl', p.fem ? 'padla' : 'padl') : `${p.fem ? 'zahynula' : 'zahynul'} při nájezdu`); }
    this.say(sg ? R.won ? 'Obléhání je odražené!' : 'Město padlo do Havranových rukou' : won ? 'Nájezd je odražený' : 'Lapkové utekli s kořistí', T.join('\n\n'), [['Rozumím', () => { this.raid = null; }]]);
  }
  /** král chce dodávku; hráč si vybere jednu ze dvou */
  offer() {
    const S = this.g.sim.res, r = this.r, B = { drevo: 20, obili: 14, kamen: 14, chleb: 14, pivo: 12, maso: 8, ryby: 10, nastroje: 4 }, src = { drevo: 'drevorubec', obili: 'statek', kamen: 'kamenik', chleb: 'pekar', pivo: 'pivovar', maso: 'reznik', ryby: 'rybar', nastroje: 'kovar' }, L = Object.keys(B).filter(k => k === 'drevo' || this.n(src[k])); const pick = () => L.splice(Math.floor(r() * L.length), 1)[0], O = [pick(), pick()].filter(Boolean).map(k => { const n = Math.min(this.cap(k), Math.round(B[k] * (1 + this.rank * .9) * r.range(.85, 1.2))); return { k, n, pay: Math.round(n * PRICE[k] * 1.4), fame: 9 + this.rank * 2, until: this.day + 5 }; });
    this.nreq = this.day + 3; this.say('Posel od krále', `Král potřebuje zásoby a dává ti na výběr. Na dodání máš 5 dní.\n\n${O.map(o => `${RES[o.k][0].toUpperCase() + RES[o.k].slice(1)} ${o.n}: odměna groše ${o.pay}, pověst +${o.fame}.`).join('\n\n')}\n\nKdyž slib nedodržíš, král se rozzlobí a bude chtít pokutu.`, [...O.map(o => [`Slíbit ${RES[o.k]}`, () => { this.req = o; this.reqs++; }]), ['Odmítnout (pověst −3)', () => this.fame(-3)]], ['posel']);
  }
  /** nesplněný slib: pokuta, nebo velká ztráta pověsti */
  fail() {
    const q = this.req, S = this.g.sim.res, fine = Math.round(q.n * PRICE[q.k] * 1.2); this.req = null; this.nreq = this.day + 4; const can = S.grose >= fine, B = [['Král si to zapamatuje (pověst −16)', () => this.fame(-16)]]; if (can) B.unshift([`Zaplatit ${fine} grošů (pověst −6)`, () => { S.grose -= fine; this.fame(-6); }]);
    this.say('Král se hněvá', `Slíbená dodávka nedorazila: ${RES[q.k]} ${q.n}. Král chce pokutu ${fine} grošů.${can ? '' : ' Tolik ale nemáš.'}`, B, ['posel']);
  }
  /** podzimní královská daň */
  levy() {
    const S = this.g.sim.res, n = Math.round(this.pop * (1 + this.rank * .8)), can = S.grose >= n, B = [['Nezaplatit (pověst −12)', () => this.fame(-12)]]; if (can) B.unshift([`Zaplatit ${n} grošů (pověst +2)`, () => { S.grose -= n; this.fame(2); }]);
    this.say('Královská daň', `Každý podzim vybírá král daň podle počtu obyvatel. Letos chce groše: ${n}.${can ? '' : ` Máš jen ${Math.floor(S.grose)}.`}`, B, ['posel']);
  }
  give() { const q = this.req, S = this.g.sim.res; if (!q || S[q.k] < q.n) return; S[q.k] -= q.n; S.grose += q.pay; this.fame(q.fame ?? 9); this.mood(3); this.req = null; this.nreq = this.day + 3; this.g.ui.hint(`Král děkuje. Groše +${q.pay}, pověst +${q.fame ?? 9}.`); }
  /** Obchod: B = {zboží: +koupit / −prodat}. Vrací, kolik grošů zbude tobě a kolik kupcům. */
  deal(B) { let g = this.g.sim.res.grose, p = this.purse; for (const k in B) { const m = B[k] > 0 ? B[k] * PRICE[k] * 2 : B[k] * PRICE[k]; g -= m; p += m; } return { grose: g, purse: p }; }
  canDeal(B, k, n) { const S = this.g.sim.res, N = { ...B, [k]: (B[k] || 0) + n }, d = this.deal(N), a = Math.floor(S[k]) + N[k]; return d.grose >= 0 && d.purse >= 0 && a >= 0 && (N[k] <= 0 || a <= this.cap(k)); }
  settleDeal(B) { const S = this.g.sim.res, d = this.deal(B); if (d.grose < 0 || d.purse < 0) return false; for (const k in B) S[k] = Math.max(0, S[k] + B[k]); S.grose = d.grose; this.purse = d.purse; this.g.dirtySave = true; return true; }
  // ------------------------------------------------ požár
  burnable() { return this.g.blds.filter(q => this.done(q) && (q.def.home || q.def.jobs) && !['tabor', 'vez', 'pvez', 'brana', 'kamenik', 'dobytek', 'kostel', 'kostelik', 'tvrz', 'palac', 'katedrala'].includes(q.id)); }
  /** když hoří víc domů, lidé se rozdělí; kdo dohasil jeden, běží k dalšímu */
  relay() { const F = this.g.blds.filter(b => b.fire && !b.drill); for (const b of F) { const n = this.g.people.list.filter(p => p.ff === b).length; if (n < 8) this.muster(b, 8 - n); } }
  /** pošle k ohni n nejbližších lidí s vědry; od jiného ohně jen tolik, aby tam taky někdo zbyl */
  muster(b, n) { const P = this.g.people.list, at = q => P.filter(p => p.ff === q).length, sp = new Map(), fair = Math.ceil(P.length / 2 / Math.max(1, this.g.blds.filter(q => q.fire).length)); const L = P.filter(p => !p.bye && p.cl === 1 && !p.arr && !p.war && !p.down && !p.hurt && p.ff !== b && (!p.ff?.fire || (sp.has(p.ff) || sp.set(p.ff, at(p.ff) - Math.min(4, fair)), sp.set(p.ff, sp.get(p.ff) - 1), sp.get(p.ff) >= 0))).sort((a, c) => Math.hypot(a.x - b.x, a.z - b.z) - Math.hypot(c.x - b.x, c.z - b.z)).slice(0, n); for (const p of L) { p.hide = 0; p.ff = b; p.st = 'idle'; p.path = null; p.after = null; p.load = 0; p.t = 0; } }
  ignite(b) { const L = this.burnable(); b ||= L[Math.floor(this.r() * L.length)]; if (!b) return; b.fire = .22; b.peak = .22; this.g.setOpen0(b); const raid = this.raid && !this.raid.over; if (!raid) this.muster(b, 10); this.g.instances(); this.g.ui.hint(raid ? `Žhář zapálil: ${b.def.n.toLowerCase()}!${this.raid.alarm ? ' V poplachu nikdo nehasí.' : ''}` : `Hoří! ${b.def.n}. Lidé běží s vědry.`, 1); this.hot = b; }
  wet(b) { return this.g.blds.some(q => (q.id === 'studna' || q.id === 'kasna') && this.done(q) && Math.hypot(q.x - b.x, q.z - b.z) < 65); }
  douse(b) { if (b.fire) b.fire -= this.wet(b) ? .055 : .018; }
  burn(dt) {
    for (const b of this.g.blds) if (b.fire) {
      if (b.drill) { b.fire = clamp(b.fire + dt * .0085, .01, .9); continue; } b.fire += dt * .0085; b.peak = Math.max(b.peak, b.fire); if (b.fire > 0 && b.fire < 1) continue; const lost = b.fire >= 1; b.fire = 0; this.hot = null; if (!(this.raid && !this.raid.over)) this.relay();
      // škoda podle toho, jak moc se oheň rozhořel; materiál na opravu se vezme ze skladu
      const k = lost ? .7 : clamp(b.peak * .75, .12, .6), c = cost(b.id, b), o = {}; for (const q of ['drevo', 'kamen']) if (c[q]) o[q] = Math.max(1, Math.round(c[q] * k * (q === 'kamen' && !lost ? .5 : 1))); if (!Object.keys(o).length) o.drevo = 2; b.owe = o; b.pr = lost ? .15 : clamp(1 - k, .7, .9); b.burnt = 1; b.idle = 0; this.g.changed();
      const t = this.bill(o), R = this.raid && !this.raid.over ? this.raid : null; if (R) { R.burnt.push(`${b.def.n}: ${lost ? 'zbyly jen základy' : 'oheň uhašený'}, oprava stojí: ${t}.`); this.g.ui.hint(`${b.def.n}: ${lost ? 'zbyly jen základy.' : 'oheň je uhašený.'}`, lost ? 1 : 0); continue; } this.fam.write('s', `${b.def.n}: ${lost ? 'požár ji zničil do základů'.replace('ji ', '') : 'lidé uhasili požár'}.`); this.say(lost ? 'Dům lehl popelem' : 'Oheň je uhašený', `${b.def.n}: ${lost ? 'zbyly jen základy.' : k < .3 ? 'škoda je malá.' : 'škoda je velká.'} Na opravu je potřeba ${t}.\n\nMateriál se vezme ze zásob, jakmile tam bude, a lidé se pustí do opravy.${b.def.jobs ? ' Do té doby se tu nepracuje.' : ''}`, [['Opravit']]);
    }
  }
  bill(o) { return Object.entries(o).map(([k, v]) => `${RES[k]} ${v}`).join(', '); }
  // ------------------------------------------------ rady a okna
  /** Co hráč potřebuje vědět o místě, kam chce stavět. */
  spotInfo(b) {
    const g = this.g, d = (q, r) => Math.hypot(q.x - b.x, q.z - b.z) <= r, has = id => g.blds.some(q => q.id === id && this.done(q) && d(q, REACH[id])); if (b.def.field) { const f = fieldSoil(b); return `Půda: ${soilName(f)}, sklizeň bude ${Math.round(lerp(.4, 1.6, f) * 100)} %.${g.blds.some(q => q.id === 'statek' && d(q, REACH.statek)) ? '' : ' Statek je moc daleko.'}`; }
    if (b.id === 'drevorubec' || b.id === 'hajovna') { let n = 0; for (const t of g.forest.trees) if (t.sp !== 3 && t.g >= .9 && d(t, REACH.drevorubec)) n++; return `Vzrostlých stromů v okruhu: ${n}.`; } if (b.id === 'kamenik') { const q = this.quarry(b); return q ? `Ložisko v okruhu, kamene v něm zbývá ${this.left(q)}.` : 'V okruhu není žádné ložisko. Skály v krajině mají bílý kruh.'; }
    if (b.id === 'rybar') { const L = this.banks(b), n = Math.round(this.shoal(b) / 3 * 100); return L.length ? `Míst u vody: ${L.length}, nejbližší ${Math.round(L[0].d)} m. Úlovek ${n} %.${n < 95 && this.season !== 3 ? ' Rybáři blízko sebe si ryby berou navzájem.' : ''}` : `Do ${REACH.rybar} m není voda, ke které se dá dojít.`; } if (b.id === 'statek') return `Statek obslouží pole do ${REACH.statek} m. Zelená půda je nejlepší.`; if (b.def.home) return `Místo pro ${b.def.home}. V dosahu: ` + [['studna', 'studna', 0], ['kostel', 'kostel', 1], ['krcma', 'krčma', 1], ['trznice', 'tržnice', 2]].filter(q => this.rank >= q[2]).map(([k, t]) => `${t} ${has(k) || (k === 'studna' && has('kasna')) || (k === 'kostel' && has('kostelik')) ? 'ano' : 'ne'}`).join(', ') + '.';
    if (REACH[b.id]) { let n = 0, m = 0; for (const p of g.people.list) if (!p.bye && p.home) { m++; if (Math.hypot(p.home.x - b.x, p.home.z - b.z) <= REACH[b.id]) n++; } return `V okruhu bydlí lidí: ${n} z ${m}.`; } return null;
  }
  /** proč dílna stojí, podle poslední zprávy jejích lidí */
  why(b) { const q = b.note; if (!q) return ''; if (q.startsWith('full:')) return `Sklad je plný (${RES[q.slice(5)]}). Vylepši ${FOOD.has(q.slice(5)) ? 'sýpku, nebo postav další' : 'sklad, nebo postav další'}.`; if (q === 'low:grose') return 'V pokladně není dost grošů na železo.'; if (q.startsWith('low:')) return q === 'low:zver' ? 'Chybí dobytek na porážku.' : `Čeká se na surovinu: ${RES[q.slice(4)]}.`; return { nobridge: this.g.gateList.some(b => b.shut) ? 'Na pole se odtud nedá dojít. Otevři bránu.' : 'Na pole se odtud nedá dojít. Postav most.', nofield: `V okruhu ${REACH.statek} m není pole.`, notree: `V okruhu ${REACH.drevorubec} m nejsou vzrostlé stromy. Postav hájovnu, nebo chatu přesuň.`, nofish: `Do ${REACH.rybar} m se nedá dojít k vodě.`, norock: `V okruhu ${REACH.kamenik} m není ložisko kamene. Přesuň huť blíž ke skalám.`, planted: 'Celý okruh je osázený.', winter: 'V zimě se nesází.' }[q] || ''; }
  advice() {
    if (this.phase && !this.raid) { const n = this.shutOut(); if (n) return `Brána je zavřená a za hradbami zůstalo lidí: ${n}. Nedostanou se domů, otevři ji.`; }
    const S = this.g.sim.res, B = this.g.blds, has = id => B.some(b => b.id === id), n = this.pop; if (!this.phase) return 'Vyber místo pro tábor. Hodí se rovina blízko lesa a ložiska kamene.';
    if (this.raid) return this.raid.alarm ? 'Lidé jsou v úkrytu a práce stojí. Po boji poplach skončí sám.' : 'Lapkové útočí! Zvoněním na poplach pošleš lidi do bezpečí.'; if (this.rw) return `${this.rw.day > this.day + 1 ? 'Pozítří' : this.rw.day > this.day ? 'Zítra' : 'Dnes'} dopoledne ${this.rw.siege ? `přitáhne Havranovo vojsko, mužů ${this.rw.n + this.rw.more[0].n}` : `přijdou lapkové, asi ${this.rw.n}`}. ${this.empty().length ? 'Pozor, některá věž nebo brána nemá strážného a nebude střílet.' : this.staff(['vez', 'pvez', 'kasarny', 'brana']) ? 'Věže mají posádku. Ještě zkontroluj, že v opevnění není díra.' : 'Pomůže dřevěná věžička se strážným a palisáda kolem skladu.'}`;
    if (this.hot) return this.wet(this.hot) ? 'Hoří, ale studna je blízko.' : 'Hoří a studna je daleko! Příště ji postav blíž k domům.'; const site = B.find(b => this.open(b) && b.idle > 40), owe = B.find(b => b.owe); if (S.drevo < 8 && !has('drevorubec')) return 'Dochází dřevo. Postav dřevorubce u lesa.'; const ripe = B.filter(b => b.def.field && b.growth >= 1 && this.done(b)).length; if (ripe > 2 && this.days < 4 && has('statek')) { const f = B.find(b => b.id === 'statek' && this.done(b) && this.g.people.list.filter(p => p.job === b && !p.hurt).length < this.slots(b)); return `Zralé obilí stojí na polích (${ripe}) a sedláci ho nestíhají sklidit. ${f ? 'Pošli na statek víc lidí.' : 'Postav další statek, jeden zvládne asi pět polí.'}`; } if (this.days < 1) return has('statek') ? 'Jídla je málo. Přidej pole v dosahu statku.' : 'Jídla je málo. Postav statek a pole.';
    if (!has('drevorubec')) return 'Začni dřevorubcem u lesa, dřevo bude potřeba na všechno.'; if (!has('studna')) return 'Lidé potřebují studnu.'; if (!has('statek')) return 'Postav statek a vedle něj pole. Zapni si Úrodnost, ať vidíš dobrou půdu.'; if (owe) return `${owe.def.n} čeká na opravu. Chybí: ${this.bill(owe.owe)}.`; const st = B.find(b => ['full:', 'notre', 'noroc', 'nofie', 'nobri'].includes((b.note || '').slice(0, 5)) && this.done(b) && !b.off); if (st) return `${st.def.n}: ${this.why(st)}`;
    if (this.season === 2 && this.day > 5 && this.days < 3.5) return `Jídlo vystačí jen na ${this.days.toFixed(1).replace('.', ',')} dne a zima trvá ${SD}. Přidej pole nebo rybáře a s dalšími domy počkej na jaro.`; if (this.season === 2 && S.drevo < n * 2.6 * this.D.teplo) return `Na zimu se hodí dřevo: ${Math.round(n * 2.6 * this.D.teplo)}.`; if (this.req && S[this.req.k] < this.req.n && this.req.until - this.day < 2) return `Král čeká na dodávku: ${RES[this.req.k]} ${this.req.n}.`; if (this.fam.room().length === 0) return this.happy > 50 ? 'Volné postele došly, zbylé si rodiny drží pro děti. Nové domy přilákají další lidi.' : 'Nejdřív zvedni spokojenost, pak přijdou další.'; if (site) return 'Stavba stojí, všichni mají svou práci. Někoho z ní uvolni křížkem v panelu stavby, začne stavět.'; if (S.nastroje < 2) return has('kovar') ? 'Nástroje docházejí a práce se zpomalí. Kovář potřebuje dřevo.' : this.rank ? 'Nástroje docházejí a práce se zpomalí. Postav kovárnu, nebo je kup od kupců.' : 'Nástroje docházejí a práce se zpomalí. Kovárna se odemkne, až bude z osady ves.';
    const w = [...this.need].sort((a, b) => (a.v - 1) * a.w - (b.v - 1) * b.w)[0]; if (w && w.v < .6) return `${w.name}: ${w.tip}`; const g = this.goalList().find(g => g[1] < g[2]); if (this.rank === 3 && !this.fin && g) return g[0] === 'Hotové etapy katedrály' ? has('katedrala') ? 'Katedrála čeká na další etapu. Klikni na ni a podívej se, co je potřeba.' : 'Král chce katedrálu. Najdi pro ni velké rovné místo, je v záložce Město.' : g[0] === 'Odražené obléhání' ? this.stage < 3 ? 'Až bude mít katedrála střechu, přitáhne Havran. Zatím posiluj obranu.' : 'Havran sbírá vojsko. Posiluj obranu.' : `Než se král přestěhuje, chybí: ${g[0].toLowerCase()} (${g[1]} z ${g[2]}).`; return g ? g[0] === 'Pověst u krále' ? 'K povýšení chybí pověst. Plň královy žádosti.' : `K povýšení chybí: ${g[0].toLowerCase()} (${g[1]} z ${g[2]}).` : 'Město vzkvétá.';
  }
  say(title, text, btns, scene) { this.q.push({ title, text, btns, scene }); this.next(); }
  next() { if (this.dialog || !this.q.length) return; const d = this.dialog = this.q.shift(); if (d.scene) d.sc = this.g.deje?.scene(...d.scene); this.g.ui.camp.event(d, i => { const f = d.btns[i]?.[1]; this.dialog = null; f?.(d.sc); d.sc?.leave(); this.g.dirtySave = true; if (!this.g.ui.camp.busy) this.next(); }); }
}
/** průměrná úrodnost pod polem */
export function fieldSoil(f) { const c = Math.cos(f.ry), s = Math.sin(f.ry); let q = 0; for (const [u, v] of [[0, 0], [-6, -4], [6, -4], [6, 4], [-6, 4]]) q += fertility(f.x + u * c + v * s, f.z - u * s + v * c); return q / 5; }
