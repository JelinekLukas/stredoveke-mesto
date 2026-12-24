// Od osady k městu: pravidla hry. Ceny, potřeby lidí, roční období, hodnosti sídla a události.
import { DEFS, proto } from './buildings.js';
import { G } from './mats.js';
import { clamp, lerp, rng, TAU } from './util.js';

export const RANK = ['Osada', 'Ves', 'Městečko', 'Královské město'];
export const SEASON = ['Jaro', 'Léto', 'Podzim', 'Zima'];
export const RES = { drevo: 'dřevo', kamen: 'kámen', nastroje: 'nástroje', grose: 'groše', obili: 'obilí', mouka: 'mouka', chleb: 'chléb', maso: 'maso' };
const CK = ['drevo', 'kamen', 'nastroje', 'grose', 'obili'];
/** jeden herní den = jedno roční období; kolik sekund hry trvá při normální rychlosti */
export const DAY = 597;

// stavba: [od hodnosti, dřevo, kámen, nástroje, groše, obilí]
const T = {
  tabor: [9], srub: [0, 8], chalupa: [0, 14], drevorubec: [0, 8], statek: [0, 18], pole: [0, 0, 0, 0, 0, 3], studna: [0, 4, 4], kriz: [0, 0, 4], palisada: [0, 1],
  plot: [0, .5], ohrada: [0, .5], ohniste: [0, 1], lavicka: [0, 1], sudy: [0, 2], bedny: [0, 2], seno: [0, 0, 0, 0, 0, 1], drivi: [0, 3], slepice: [0, 1, 0, 0, 3], zahon: [0, 1], strasak: [0, 1], koryto: [0, 2], uly: [0, 3], vuz: [0, 5],
  kamenik: [0, 14], kamenka: [1, 8, 12], mlyn: [1, 24, 8, 1], pekar: [1, 14, 12], kovar: [1, 14, 10], dobytek: [1, 16, 0, 0, 15], reznik: [1, 14, 6, 1], krcma: [1, 22, 8], kostel: [1, 28, 45, 3, 30], hrbitov: [1, 2, 8], sklad: [1, 18, 4], stanek: [1, 6], lucerna: [1, 1, 0, 0, 1], pranyr: [1, 4], prase: [1, 0, 0, 0, 5], ovce: [1, 0, 0, 0, 6], krava: [1, 0, 0, 0, 10], kun: [1, 0, 0, 0, 12], skala: [1, 0, 3], zvonice: [1, 10, 18, 1],
  dum: [2, 18, 10, 1, 10], kupec: [2, 18, 12, 1, 30], staje: [2, 18, 0, 2, 20], zbrojir: [2, 16, 12, 4], trznice: [2, 30, 10, 2, 60], radnice: [2, 30, 36, 5, 100], lazne: [2, 16, 22, 2, 40], kasna: [2, 0, 14, 1], socha: [2, 0, 10, 1, 25], vez: [2, 6, 22, 1], brana: [2, 10, 30, 3, 20], hradba: [2, 0, 4], tvrz: [2, 16, 46, 3], kasarny: [2, 24, 22, 5, 40], sibenice: [2, 6], terc: [2, 2], figurina: [2, 2], stojan: [2, 3, 0, 2], korouhev: [2, 2, 0, 0, 2],
  palac: [3, 40, 110, 10, 300],
};
export const lvl = id => T[id]?.[0] ?? 0;
export const cost = (id, n = 1) => { const o = {}; (T[id] || []).slice(1).forEach((v, i) => { if (v) o[CK[i]] = Math.max(1, Math.round(v * n)); }); return o; };
/** práce v sekundách jednoho stavitele; drobnosti stojí hned */
const work = id => { const d = DEFS[id]; if (id === 'tabor' || d.field || (d.w * d.d < 9 && !d.line) || d.tilt) return 0; const c = cost(id); return Math.max(12, ((c.drevo || 0) + (c.kamen || 0) * 1.3) * 3.6); };
const QUAL = { tabor: .25, srub: .7, chalupa: .85, kamenka: .9, tvrz: .9 };
const DECOR = ['lavicka', 'lucerna', 'socha', 'kasna', 'zahon', 'slepice', 'uly', 'korouhev', 'kun', 'ovce', 'krava', 'prase', 'seno', 'drivi', 'vuz', 'koryto', 'strasak', 'sudy', 'bedny', 'plot', 'ohrada', 'ohniste', 'skala'];
const PRI = ['statek', 'drevorubec', 'mlyn', 'pekar', 'kamenik', 'kovar', 'dobytek', 'reznik', 'brana', 'vez', 'kostel', 'krcma', 'radnice', 'stanek', 'trznice', 'staje', 'sklad', 'lazne', 'kasarny', 'zbrojir', 'tvrz', 'palac'];
const ESS = new Set(['statek', 'mlyn', 'pekar', 'drevorubec']), MEN = ['brana', 'vez', 'kovar', 'drevorubec', 'kasarny', 'kostel'];
export const PRICE = { drevo: 1, kamen: 2, nastroje: 4, obili: 1, chleb: 1, maso: 2 };
export const START = { obili: 34, mouka: 0, chleb: 14, drevo: 60, nastroje: 4, zver: 0, maso: 0, kamen: 10, grose: 40 };

export class Camp {
  constructor(game, d) {
    this.g = game; this.q = []; const o = d || {}; Object.assign(this, { phase: 0, rank: 0, day: 0, lastH: 8, happy: 60, fed: 1, warm: 1, food: .6, winters: 0, wp: 0, mod: '', trade: false, req: null, won: false, born: 0, fireAt: -1, hunger: 0, cold: 0, aid: -9 }, o.s || {}); this.saved = o.p || null; this.need = []; this.t = { goal: 0, come: 20, go: 20, cap: 0 }; this.r = rng(this.day * 97 + 13 + (Date.now() % 9973)); this.snow = this.season === 3 && this.phase ? .95 : 0; this.fl = 0;
  }
  static fresh() { return { s: {}, p: [] }; }
  data() { const k = ['phase', 'rank', 'day', 'happy', 'fed', 'warm', 'food', 'winters', 'wp', 'mod', 'trade', 'req', 'won', 'born', 'fireAt', 'hunger', 'cold', 'aid', 'lastH'], s = {}; for (const q of k) s[q] = typeof this[q] === 'number' ? +this[q].toFixed(3) : this[q]; const B = this.g.blds; return { s, p: this.g.people.list.filter(p => !p.bye && p.home).map(p => [p.id, p.fem, p.home.uid]), pr: Object.fromEntries(B.filter(b => !this.done(b)).map(b => [b.uid, +b.pr.toFixed(3)])), off: B.filter(b => b.off).map(b => b.uid), burnt: B.filter(b => b.burnt).map(b => b.uid) }; }
  get season() { return this.day % 4; } get year() { return (this.day >> 2) + 1; }
  get pop() { let n = 0; for (const p of this.g.people.list) if (!p.bye) n++; return n; }
  get hold() { return this.phase === 0 || !!this.dialog; }
  done(b) { return !(b.pr < 1); }
  n(id) { let n = 0; for (const b of this.g.blds) if (b.id === id && this.done(b)) n++; return n; }
  staff(ids) { let n = 0; for (const p of this.g.people.list) if (p.job && ids.includes(p.job.id)) n++; return n; }
  cap(k) { return k === 'grose' ? 9999 : (k === 'nastroje' ? 40 : 80) + this.n('sklad') * (k === 'nastroje' ? 20 : 80) + (k === 'obili' ? this.n('statek') * 50 : 0) + (k === 'chleb' ? this.n('pekar') * 40 : 0); }
  // ------------------------------------------------ stavění
  /** null = na stavbu máme, jinak co chybí */
  lack(c) { const S = this.g.sim.res, m = [], big = []; for (const k in c) if (S[k] < c[k]) (c[k] > this.cap(k) ? big : m).push(`${RES[k]} ${Math.ceil(c[k] - S[k])}`); if (big.length) return 'Do skladu se tolik nevejde. Postav nejdřív sklad.'; return m.length ? 'Chybí: ' + m.join(', ') : null; }
  pay(c, k = 1) { const S = this.g.sim.res; for (const q in c) S[q] = Math.max(0, S[q] - c[q] * k); }
  locked(id) { return lvl(id) > this.rank ? lvl(id) : 0; }
  begun(b) { b.pr = work(b.id) ? 0 : 1; if (b.def.field) { b.growth = 0; b.cut = 0; } }
  back(b) { return this.done(b) || b.pr > .05 ? .5 : 1; }
  refund(b, k) { const c = cost(b.id, b.sx); for (const q in c) this.g.sim.res[q] = (this.g.sim.res[q] || 0) + Math.floor(c[q] * k); }
  refundRaw(c) { for (const q in c) this.g.sim.res[q] += c[q]; }
  crew(b) { let n = 0; for (const p of this.g.people.list) if (p.site === b) n++; return n; }
  size(b) { return clamp(Math.ceil(work(b.id) / 45), 1, 6); }
  /** najde staveniště pro člověka, nebo null */
  siteFor(p) { if (p.site) { if (!this.done(p.site) && this.g.blds.includes(p.site)) return p.site; p.site = null; } let best = null, bd = 1e9; for (const b of this.g.blds) { if (this.done(b) || b.fire) continue; const n = this.crew(b); if (n >= this.size(b)) continue; if (p.job && (n >= 2 || (ESS.has(p.job.id) && !(b.idle > 25)))) continue; const d = Math.hypot(b.x - p.x, b.z - p.z) + n * 25; if (d < bd) { bd = d; best = b; } } p.site = best; return best; }
  work(b, s) { if (this.done(b)) return; const o = b.pr; b.pr = Math.min(1, b.pr + s / work(b.id)); const st = v => v < .34 ? 0 : v < .68 ? 1 : v < 1 ? 2 : 3; if (st(o) !== st(b.pr)) { if (this.done(b)) { delete b.idle; b.burnt = 0; this.g.changed(); if (!b.def.line) this.g.ui.hint('Hotovo: ' + b.def.n); } else this.g.instances(); this.g.shadowDirty = true; } this.g.dirtySave = true; }
  begin() { this.phase = 1; this.lastH = this.g.hour; const h = this.g.blds.find(b => b.id === 'tabor'); for (let i = 0; i < 8; i++) this.g.people.add(h, i % 2); this.g.changed(); this.goals(); this.say('Osadníci jsou na místě', 'Král ti svěřil kus divočiny. Jsi lokátor: máš tu založit sídlo a dovést ho až k městským právům. Máš osm lidí, čtyři stany a vůz zásob.\n\nNejdřív studna, dřevorubec a první chaty. Do zimy potřebuješ zásobu dřeva na topení a sklizené pole.', [['Dáme se do práce']]); }
  // ------------------------------------------------ lidé
  jobs(blds) { const l = []; for (const b of blds) if (this.done(b) && !b.off && b.def.jobs) for (let i = 0; i < b.def.jobs; i++) l.push([i * 40 + (PRI.indexOf(b.id) + 1 || 30), b]); l.sort((a, b) => a[0] - b[0]); return l.slice(0, Math.max(1, Math.round(this.pop * .72))).map(q => q[1]); }
  men(j) { return MEN.includes(j.id); }
  homeOk(h) { return this.g.blds.includes(h) && (this.done(h) || h.burnt); }
  beds(tent = false) { const n = new Map(); for (const p of this.g.people.list) if (!p.bye && p.home) n.set(p.home, (n.get(p.home) || 0) + 1); const o = []; for (const b of this.g.blds) if (b.def.home && this.done(b) && (tent || b.id !== 'tabor')) for (let i = n.get(b) || 0; i < b.def.home; i++) o.push(b); return o; }
  /** rozdělí lidi do domů; kdo nemá kde spát, odejde */
  settle() {
    const L = this.g.people.list, out = L.filter(p => !p.bye && !this.homeOk(p.home)), free = this.beds(), tents = out.length > free.length ? this.beds(true).filter(b => b.id === 'tabor') : []; let lost = 0;
    for (const p of out) { const b = free.shift() || tents.shift(); if (b) p.home = b; else { this.bye(p); lost++; } }
    for (const p of L) if (!p.bye && p.home?.id === 'tabor' && free.length) { p.home = free.shift(); if (p.st !== 'walk') p.t = Math.min(p.t, 1); }
    if (lost && this.phase) this.g.ui.hint(`Bez střechy nad hlavou odešli: ${lost}`, 1);
  }
  bye(p) { p.bye = 1; p.job = null; p.site = null; p.after = null; p.st = 'idle'; p.path = null; p.t = 0; }
  come(n) { const f = this.beds(); let k = 0; for (; k < n && f.length; k++) this.g.people.add(f.splice(Math.floor(this.r() * f.length), 1)[0], this.pop % 2, 1); if (k) { this.born += k; this.g.changed(); } return k; }
  // ------------------------------------------------ čas
  update(dt, hour) {
    const w = this.season === 3; this.snow += clamp((w && this.phase ? .95 : 0) - this.snow, -dt / 70, dt / 90); G.uSnow.value = this.snow; if (this.hold || !dt) return;
    const S = this.g.sim.res, pop = this.pop; if (this.lastH < 5 && hour >= 5) this.morning(); this.lastH = hour;
    this.g.sim.growK = [1.05, 1.35, .45, 0][this.season] * (this.mod === 'sucho' ? .45 : 1);
    // jídlo: chléb a maso jsou lepší než kaše z obilí
    this.hunger += pop * .6 / DAY * dt; const a = 1 / Math.max(4, pop * .3); while (this.hunger >= 1) { this.hunger--; this.k = (this.k || 0) + 1; const e = this.k % 4 === 0 && S.maso >= 1 ? 'maso' : S.chleb >= 1 ? 'chleb' : S.maso >= 1 ? 'maso' : S.obili >= 1 ? 'obili' : null; if (e) S[e]--; this.fed += ((e ? 1 : 0) - this.fed) * a; if (e) this.food += ({ obili: .6, chleb: .9, maso: 1.35 }[e] - this.food) * a; }
    const hr = [.05, 0, .1, .32][this.season] * (w && this.mod === 'mraz' ? 1.6 : 1); if (hr) { this.cold += pop * hr / DAY * dt; this.warm += ((S.drevo >= 1 ? 1 : 0) - this.warm) * Math.min(1, dt / 80); while (this.cold >= 1) { this.cold--; if (S.drevo >= 1) S.drevo--; } } else this.warm += (1 - this.warm) * Math.min(1, dt / 90);
    for (const b of this.g.blds) if (!this.done(b)) b.idle = this.crew(b) ? 0 : (b.idle || 0) + dt;
    if ((this.t.cap -= dt) < 0) { this.t.cap = 1; for (const k in RES) if (S[k] > this.cap(k)) S[k] = this.cap(k); this.needs(); this.goals(); }
    this.happy += (this.target - this.happy) * Math.min(1, dt / 110);
    // příchod a odchod
    if (this.happy > 45 && this.fed > .5) { if ((this.t.come -= dt) < 0) { this.t.come = lerp(46, 14, clamp((this.happy - 45) / 45)) * (this.season === 3 ? 3 : 1); this.come(this.rank && this.r() < .5 ? 2 : 1); } } if ((this.happy < 28 || this.fed < .12) && pop > 4 && (this.t.go -= dt) < 0) { this.t.go = 42; const L = this.g.people.list.filter(p => !p.bye); const p = L.find(q => q.home?.id === 'tabor') || L[Math.floor(this.r() * L.length)]; this.bye(p); this.g.people.sync(this.g.blds); this.g.ui.hint(`${p.name} odchází hledat lepší místo.`, 1); }
    if (!pop) { this.come(4) || this.revive(); }
    if (this.fireAt >= 0 && hour >= this.fireAt) { this.fireAt = -1; this.ignite(); } this.burn(dt);
  }
  revive() { let h = this.g.blds.find(b => b.id === 'tabor'); if (!h) { const S = this.g.sim.res; S.obili = Math.max(20, S.obili); S.drevo = Math.max(30, S.drevo); this.phase = 0; this.g.setTool(null); this.g.ui.hint('Sídlo je prázdné. Král posílá nové osadníky, vyber jim místo pro tábor.'); return; } for (let i = 0; i < 6; i++) this.g.people.add(h, i % 2, 1); Object.assign(this.g.sim.res, { obili: Math.max(20, this.g.sim.res.obili), drevo: Math.max(20, this.g.sim.res.drevo) }); this.happy = 55; this.fed = this.warm = 1; this.g.changed(); this.say('Nový začátek', 'Sídlo se vylidnilo. Král poslal další osadníky a trochu zásob. Opuštěné domy na ně čekají.', [['Začít znovu']]); }
  /** spokojenost podle potřeb; vyšší hodnost = vyšší nároky */
  needs() {
    const P = this.g.people.list.filter(p => !p.bye), n = Math.max(1, P.length), R = this.rank, N = []; const add = (k, name, w, v, tip) => N.push({ k, name, w, v: clamp(v), tip });
    const S = this.g.sim.res, stock = S.obili + S.mouka + S.chleb + S.maso, days = stock / (n * .6); this.days = days;
    add('jidlo', 'Jídlo', 3, this.fed * clamp(this.food) * (days < .3 ? .8 : 1), days < .5 ? 'Zásoby docházejí. Přidej pole nebo statek.' : this.food < .75 ? 'Lidé jedí jen kaši. Pomůže mlýn a pekárna.' : this.food < .95 ? 'Zlepší ho maso od řezníka.' : 'Lidé jedí dobře.');
    let q = 0, t = 0; for (const p of P) { q += QUAL[p.home?.id] ?? 1; if (p.home?.id === 'tabor') t++; } add('teplo', 'Teplo', 2, this.warm * (this.season === 3 ? 1 - t / n * .6 : 1), this.warm < .7 ? 'Není čím topit. Přidej dřevorubce.' : t && this.season === 3 ? 'Ve stanech je zima.' : 'Dřeva na topení je dost.');
    add('bydleni', 'Bydlení', 2, q / n, t ? `Ve stanu bydlí ${t}. Postav domy.` : q / n < .85 ? 'Lepší domy lidi potěší.' : 'Bydlí se tu dobře.');
    const well = (this.n('studna') * 24 + this.n('kasna') * 40) / n; add('voda', 'Voda', 1.5, well, well < 1 ? 'Jedna studna stačí pro 24 lidí. Přidej další.' : 'Vody je dost.');
    if (R >= 1) add('vira', 'Víra', 1.2, Math.min(1, this.n('kostel') * 110 / n) * .85 + (this.n('kriz') ? .3 : 0) + (this.n('zvonice') ? .1 : 0) + (this.n('hrbitov') ? .1 : 0), this.n('kostel') ? 'Kostel stojí.' : 'Lidem chybí kostel. Pro začátek pomůže kříž.');
    if (R >= 1) { const v = Math.min(.6, this.n('krcma') * 40 / n) + (this.n('lazne') ? .25 : 0) + (this.n('trznice') ? .25 : this.n('stanek') ? .15 : 0) + (this.n('kasna') ? .1 : 0); add('zabava', 'Společnost', 1, v, this.n('krcma') ? 'Přilepší i lázně a trh.' : 'Po práci není kam jít. Postav krčmu.'); }
    if (R >= 2) { const g = this.staff(['vez', 'brana', 'kasarny', 'tvrz', 'palac']); add('bezpeci', 'Bezpečí', 1.2, g / (n / 14) * .7 + Math.min(.3, this.n('hradba') / 70) + (this.n('pranyr') ? .1 : 0), 'Věže, brána a kasárny potřebují stráže.'); }
    let dc = 0; for (const id of DECOR) if (this.n(id)) dc++; add('okoli', 'Okolí', .6, .3 + dc / 11, 'Lavičky, záhony, sochy a jiné drobnosti udělají sídlo hezčí.');
    let s = 0, w = 0; for (const e of N) { s += e.v * e.w; w += e.w; } let v = 100 * s / w; const bad = Math.min(N[0].v, this.season === 3 ? N[1].v : 1); if (bad < .35) v = Math.min(v, 12 + bad * 70); this.need = N; this.target = v;
  }
  goalList() {
    const pop = this.pop, tent = this.g.people.list.filter(p => !p.bye && p.home?.id === 'tabor').length, B = (id, n = 1, t) => [t || DEFS[id].n, Math.min(n, this.n(id)), n];
    return [[['Obyvatelé', pop, 14], ['Nikdo nebydlí ve stanu', pop - tent, pop], B('studna'), B('statek'), B('pole', 2, 'Pole s obilím'), B('drevorubec')],
      [['Obyvatelé', pop, 35], B('kamenik'), B('mlyn'), B('pekar'), B('kostel'), ['Přečkaná zima', Math.min(1, this.winters), 1], ['Spokojenost', Math.round(this.happy), 55]],
      [['Obyvatelé', pop, 80], B('krcma'), B('radnice'), B('trznice'), B('brana'), B('vez', 2, 'Kruhové věže'), B('hradba', 20, 'Díly hradeb'), ['Spokojenost', Math.round(this.happy), 65]], []][this.rank];
  }
  goals() {
    const l = this.goalList(); if (!l.length || this.dialog || !l.every(g => g[1] >= g[2])) return; const S = this.g.sim.res; this.rank++; this.g.dirtySave = true; this.g.ui.open(this.g.ui.cat); this.g.save();
    const gift = [null, { grose: 60, nastroje: 8, kamen: 15 }, { grose: 120, nastroje: 10, kamen: 30 }, { grose: 300 }][this.rank]; for (const k in gift) S[k] += gift[k]; const g = Object.entries(gift).map(([k, v]) => `${RES[k]} ${v}`).join(', ');
    this.say(['', 'Osada se stává vsí', 'Král udělil trhové právo', 'Královské město!'][this.rank], ['', 'Lidé se usadili a pole rodí. Teď půjde stavět z kamene: přibyl mlýn, pekárna, kostel, krčma a další stavby. Lidé ale začnou chtít víc než jídlo a střechu, chybět jim bude kostel i krčma.', 'Z vesnice je městečko. Smíš stavět měšťanské domy, radnici, tržnici i hradby. Obyvatelé teď čekají i bezpečí.', `Z osmi lidí ve stanech vyrostlo královské město. Trvalo to ${this.year}. rok a přišlo sem ${this.born} nových obyvatel. Král ti dovolil postavit hradní palác. Hrát můžeš dál.`][this.rank] + `\n\nDar od krále: ${g}.`, [['Pokračovat']]); if (this.rank === 3) this.won = true;
  }
  morning() {
    this.day++; const s = this.season, S = this.g.sim.res, pop = this.pop, r = this.r; this.trade = false; if (s === 0) { if (this.wp && pop >= this.wp * .75) this.winters++; this.mod = ''; } if (s === 3) this.wp = pop; if (s === 2 && this.mod === 'sucho') this.mod = '';
    const tax = Math.round(pop * (.3 + this.happy / 220) * (this.staff(['radnice']) ? 1.4 : 1) + this.staff(['stanek', 'trznice']) * 1.5 + this.staff(['krcma']) * 4); S.grose += tax; let news = [`${SEASON[s]}, ${this.year}. rok. Vybráno: groše ${tax}.`]; this.fireAt = this.rank && this.g.blds.length > 14 && r() < .3 ? 8 + r() * 11 : -1;
    const market = this.n('stanek') + this.n('trznice');
    if (this.req && this.day > this.req.until) { this.happy = Math.max(5, this.happy - 6); news.push('Králova žádost propadla.'); this.req = null; }
    if ((s === 0 || s === 2) && this.rank && market) { this.trade = true; this.say('Přijeli kupci', 'Na trhu složili zboží a zdrží se do příštího rána. Můžeš jim prodat přebytky, nebo koupit, co ti chybí.', [['Obchodovat', () => this.g.ui.camp.shop()], ['Teď ne']]); }
    else if (s === 1 && this.year > 1 && r() < .4) { this.mod = 'sucho'; this.say('Suché léto', 'Neprší už týdny a obilí roste pomalu. Sklizeň bude slabá. Šetři zásobami, nebo si do zimy opatři jiné jídlo.', [['Rozumím']]); }
    else if (s === 1 && this.rank && !this.req) { const k = ['drevo', 'kamen', 'chleb', 'maso', 'nastroje'].filter(k => k === 'drevo' || (S[k] > 6 && (k !== 'nastroje' || this.n('kovar')))), q = k[Math.floor(r() * k.length)], n = Math.round((q === 'nastroje' ? 6 : 14) * (1 + this.rank * .6)); this.say('Posel od krále', `Král potřebuje: ${RES[q]} ${n}. Máš na to čas do konce podzimu. Odměna: groše ${n * PRICE[q] * 2} a dobrá pověst.`, [['Přijmout', () => { this.req = { k: q, n, until: this.day + 1, pay: n * PRICE[q] * 2 }; }], ['Odmítnout', () => { this.happy = Math.max(5, this.happy - 3); }]]); }
    if (s === 2) { const need = Math.round(pop * .34); if (this.year > 1 && r() < .4) { this.mod = 'mraz'; this.say('Přijde tuhá zima', `Staří pastevci čtou z letu ptáků krutou zimu. Na topení připrav dřevo: ${Math.round(need * 1.6)}.`, [['Rozumím']]); } else if (this.year === 1) this.say('Blíží se zima', `V zimě nic neroste a každý dům topí. Zásoba na celou zimu: dřevo ${need}, jídlo ${Math.round(pop * .6)}.`, [['Rozumím']]); }
    if (s === 0 && this.day > 3 && !this.trade && this.beds().length >= 3) { const n = Math.min(6, this.beds().length); this.say('Poutníci u brány', `Skupina lidí hledá nový domov. Je jich ${n} a mají s sebou trochu nářadí. Volné postele máš.`, [['Přijmout', () => { this.come(n); S.nastroje += 3; }], ['Poslat dál']]); }
    // z úplného dna se dá vždycky odrazit: nejvýš jednou za rok pomůže král
    const poor = S.drevo < 8 && !this.n('drevorubec'), starve = S.obili + S.chleb + S.maso + S.mouka < 4 && this.fed < .5;
    if ((poor || starve) && this.day - this.aid >= 4) { this.aid = this.day; if (starve) S.obili += 26; if (poor) S.drevo += 26; this.happy = Math.max(this.happy, 34); this.say('Pomoc od krále', `Král slyšel, že je zle, a poslal vůz: ${[starve && 'obilí 26', poor && 'dřevo 26'].filter(Boolean).join(', ')}. Další pomoc přijde nejdřív za rok. ${starve ? 'Obilí stačí i na osetí nového pole.' : 'Nejdřív postav dřevorubce.'}`, [['Děkujeme']]); }
    this.g.ui.hint(news.join(' ')); this.g.dirtySave = true;
  }
  give() { const q = this.req, S = this.g.sim.res; if (!q || S[q.k] < q.n) return; S[q.k] -= q.n; S.grose += q.pay; this.happy = Math.min(100, this.happy + 6); this.req = null; this.g.ui.hint(`Král děkuje. Groše: +${q.pay}`); }
  swap(k, n) { const S = this.g.sim.res, p = PRICE[k]; if (n > 0) { const m = Math.min(n, Math.floor(S.grose / (p * 2)), Math.floor(this.cap(k) - S[k])); if (m > 0) { S[k] += m; S.grose -= m * p * 2; } } else { const m = Math.min(-n, Math.floor(S[k])); S[k] -= m; S.grose += m * p; } }
  // ------------------------------------------------ požár
  ignite(b) { const L = this.g.blds.filter(q => this.done(q) && (q.def.home || q.def.jobs) && !['tabor', 'vez', 'brana', 'kamenik', 'dobytek', 'kostel', 'tvrz', 'palac'].includes(q.id)); b ||= L[Math.floor(this.r() * L.length)]; if (!b) return; b.fire = .22; b.peak = .22; this.g.setOpen0(b); const near = this.g.people.list.filter(p => !p.bye && !p.arr).sort((a, c) => Math.hypot(a.x - b.x, a.z - b.z) - Math.hypot(c.x - b.x, c.z - b.z)).slice(0, 10); for (const p of near) { p.ff = b; p.st = 'idle'; p.path = null; p.after = null; p.load = 0; p.t = 0; } this.g.instances(); this.g.ui.hint(`Hoří! ${b.def.n}. Lidé běží s vědry.`, 1); this.hot = b; }
  wet(b) { return this.g.blds.some(q => (q.id === 'studna' || q.id === 'kasna') && this.done(q) && Math.hypot(q.x - b.x, q.z - b.z) < 65); }
  douse(b) { if (b.fire) b.fire -= this.wet(b) ? .055 : .018; }
  burn(dt) { for (const b of this.g.blds) if (b.fire) { b.fire += dt * .0085; b.peak = Math.max(b.peak, b.fire); if (b.fire <= 0 || b.fire >= 1) { const lost = b.fire >= 1; b.fire = 0; this.hot = null; if (lost || b.peak > .6) { b.pr = lost ? .2 : .7; b.burnt = 1; b.idle = 0; } this.g.changed(); this.g.ui.hint(lost ? `${b.def.n}: vyhořelo do základů. Lidé ji opraví, materiál najdou v troskách.` : b.burnt ? `Uhašeno. ${b.def.n} potřebuje opravit.` : 'Uhašeno včas, škoda je malá.', lost); } } }
  // ------------------------------------------------ rady a okna
  advice() {
    const S = this.g.sim.res, B = this.g.blds, has = id => B.some(b => b.id === id), n = this.pop; if (!this.phase) return 'Vyber místo pro tábor. Hodí se rovina blízko lesa.';
    if (this.hot) return this.wet(this.hot) ? 'Hoří, ale studna je blízko.' : 'Hoří a studna je daleko! Příště ji postav blíž k domům.'; const site = B.find(b => !this.done(b) && b.idle > 40); if (S.drevo < 8 && !has('drevorubec')) return 'Dochází dřevo. Postav dřevorubce u lesa.'; if (this.days < .6) return has('statek') ? 'Jídla je málo. Přidej pole v dosahu statku.' : 'Jídla je málo. Postav statek a pole.';
    if (!has('drevorubec')) return 'Začni dřevorubcem u lesa, dřevo bude potřeba na všechno.'; if (!has('studna')) return 'Lidé potřebují studnu.'; if (!has('statek')) return 'Postav statek a vedle něj pole.'; if (this.beds().length === 0) return this.happy > 45 ? 'Volné postele došly. Nové domy přilákají další lidi.' : 'Nejdřív zvedni spokojenost, pak přijdou další.'; if (site) return 'Stavba stojí, nikdo nemá volné ruce. Zastav provoz méně důležité dílny.';
    if (this.rank && S.nastroje < 3 && !has('kovar')) return 'Nástroje skoro došly. Vyrobí je kovárna, nebo je koupíš od kupců na trhu.'; if (this.season === 2 && S.drevo < n * .34) return `Na zimu se hodí dřevo: ${Math.round(n * .34)}.`; const w = [...this.need].sort((a, b) => (a.v - 1) * a.w - (b.v - 1) * b.w)[0]; if (w && w.v < .7) return w.tip; const g = this.goalList().find(g => g[1] < g[2]); return g ? `K povýšení chybí: ${g[0].toLowerCase()} (${g[1]} z ${g[2]}).` : 'Město vzkvétá.';
  }
  say(title, text, btns) { this.q.push({ title, text, btns }); this.next(); }
  next() { if (this.dialog || !this.q.length) return; this.dialog = this.q.shift(); this.g.ui.camp.event(this.dialog, i => { const f = this.dialog.btns[i]?.[1]; this.dialog = null; f?.(); this.g.dirtySave = true; if (!this.g.ui.camp.busy) this.next(); }); }
}
