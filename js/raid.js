// Nájezd lapků: útočníci, vojáci z kasáren, střelba z věží, prosekané palisády a poplach.
import * as THREE from 'three';
import { Geo } from './kit.js';
import { NN, cellOf, GATE, barred, barRect } from './nav.js';
import { clamp, lerp, rng, TAU } from './util.js';
import { WEAPON, BLOCK, LIFE, TRADE, ARMOR, ITEM, MAKE, ROOM, soak, force, melee, aimed, hands, outfit, pieces } from './arms.js';

/** Co jde prosekat a kolik to vydrží. Brána je vždycky slabší místo než zeď vedle ní; kamennou hradbu lapkové neprosekají. */
export const WALL = { palisada: 320, pbrana: 220, brana: 520 };
/** o kolik neradši se lapkové pouštějí do zdi než do vrat */
const SHY = 2.2;
/** dostřel v metrech, doba mezi výstřely a základní šance na zásah; z kamenné věže se míří nejlíp */
export const TOWER = { vez: [52, 3, .74], brana: [38, 3.4, .64], pvez: [42, 3.2, .54] };
/** dostřel k místu: z výšky dál, do kopce blíž; by = výška paty věže, y = výška cíle */
export const reachTo = (id, by, y) => TOWER[id][0] + clamp((by - y) * 2, -8, 30);
export const SOLDIER = new Set(['kasarny', 'tvrz', 'palac']);
const SAFE = new Set(['tvrz', 'palac', 'kostel', 'kostelik']), CHOP = 3, RUN = 1.95;
const CLOTH = ['#8a6a4a', '#7d3b2c', '#6f6a5c', '#94703f', '#66704c'].map(c => new THREE.Color(c)), TROUS = ['#5d5142', '#6b5a42', '#4f4a44'].map(c => new THREE.Color(c));
const NICK = ['Křivák', 'Hrdlořez', 'Bezzubý', 'Rezek', 'Jednooký', 'Kostra', 'Vlkoun', 'Štěrba', 'Mlynářův Vít', 'Dlouhý', 'Čertík', 'Bručoun', 'Sekáč', 'Krkavec', 'Zrzek', 'Hluchý', 'Šedivák', 'Tichý'];
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Raid {
  /** o = {n, x, z, test}; při zkoušce se po boji všechno vrátí do původního stavu */
  constructor(camp, o) {
    this.C = camp; this.g = camp.g; this.test = !!o.test; this.n = o.n; this.x = o.x; this.z = o.z; this.r = rng((Date.now() % 99991) + 7); this.t = 0; this.alarm = false; this.over = false; this.stolen = {}; this.away = 0; this.broken = []; this.arrows = []; this.texts = []; this.shots = {}; this.lvl = camp.raidN + camp.rank * 1.5; this.ver = -1; this.sync();
    const r = this.r; this.foes = Array.from({ length: o.n }, (_, i) => { let x = o.x, z = o.z; for (let k = 0; k < 12; k++) { const a = r() * TAU, d = 1.5 + r() * (3 + o.n * .4), X = o.x + Math.sin(a) * d, Z = o.z + Math.cos(a) * d; if (this.g.nav.free(X, Z)) { x = X; z = Z; break; } } const gear = outfit(r, this.lvl); return { id: 9000 + i, foe: 1, fem: 0, name: NICK[(Math.floor(this.r() * 99) + i * 3) % NICK.length], x, z, y: this.g.world.W(x, z), a: 0, st: 'idle', t: 1, ph: r() * 6, k: r.range(.96, 1.08), v: 1, look: [14, r.pick(CLOTH), r.pick(TROUS)], gear, arm: hands(gear, 1), pose: 'stand', hp: LIFE.foe, mx: LIFE.foe, sk: { m: clamp(8 + this.lvl * 5 + r() * 14, 0, 75), b: clamp(8 + this.lvl * 5 + r() * 14, 0, 75) }, cd: r(), wait: r() * 2.5 }; });
    for (const p of this.g.people.list) { this.ready(p); if (p.job && TOWER[p.job.id] && p.in !== p.job && !p.hurt) this.stop(p); }
  }
  // ------------------------------------------------ mapa pro lapky
  /** cesty lapků: otevřenou bránou se projde, zavřená a palisáda stojí čas na prosekání */
  sync() {
    const N = this.g.nav; if (this.ver === N.ver) return; this.ver = N.ver; for (const f of this.foes || []) f.rp = null; const c = this.fc = N.cost.slice(), W = this.g.world, hard = new Uint8Array(NN * NN); this.wall = new Map();
    for (const s of N.sol) if (!(s.b && WALL[s.b.id] && s.b.def.line)) N.fill(s, .75, k => { hard[k] = 1; });
    const T = hp => hp / (CHOP * Math.min(4, this.n)) * RUN / 2, put = (b, s, m) => N.fill(s, m, k => { if (hard[k] && b.def.line) return; const [x, z] = N.at(k); if (W.H(x, z) < .55 || W.slope(x, z, 1) > .95) return; c[k] = T(b.hp) * (b.def.line ? SHY : 1); this.wall.set(k, b); });
    for (const b of this.g.blds) { if (!WALL[b.id] || b.br || (b.pr < 1 && !b.burnt) || (GATE.has(b.id) && !barred(b))) continue; b.hp ??= b.mh = WALL[b.id]; if (b.def.line) { for (const q of N.sol) if (q.b === b) put(b, q, .75); } else put(b, barRect(b), .75); }
  }
  /** Cesta pro lapky. Když se dá projít volně, třeba otevřenou bránou, jdou tudy. Sekat začnou, až když volný průchod není. */
  route(x, z, b) { const N = this.g.nav, c = N.cost; if (N.link({ x, z }, b)) return N.path(x, z, b.x, b.z); N.cost = this.fc; try { return N.path(x, z, b.x, b.z, true); } finally { N.cost = c; } }
  static size(C) { return C.raidN ? clamp(Math.round(2 + C.rank * 1.6 + C.raidN * .6 + C.pop / 30), 3, 14) : 3; }
  /** najde na okraji místo, odkud se dá k sídlu dojít */
  static spot(C, n) {
    const g = C.g, B = g.blds.filter(b => !b.def.line && !b.def.span && !b.def.field), T = B.filter(b => ['sklad', 'sypka', 'tabor'].includes(b.id)); if (!T.length) return null; const cx = B.reduce((s, b) => s + b.x, 0) / B.length, cz = B.reduce((s, b) => s + b.z, 0) / B.length, r = C.r, probe = new Raid(C, { n: 0, x: cx, z: cz }); probe.n = n; probe.ver = -1; probe.sync();
    for (let i = 0; i < 16; i++) { const a = r() * TAU, u = Math.sin(a), v = Math.cos(a), far = Math.max(...B.map(b => (b.x - cx) * u + (b.z - cz) * v)) + 85, x = clamp(cx + u * far, -286, 286), z = clamp(cz + v * far, -286, 286); if (!g.nav.free(x, z) || B.some(b => Math.hypot(b.x - x, b.z - z) < 55)) continue; if (probe.route(x, z, g.people.exit(T[i % T.length]))) return { x: Math.round(x), z: Math.round(z) }; }
    return null;
  }
  /** Je opevnění zavřené? Od zásob se hledá cesta ven, která nevede přes zeď ani bránu. Vrací null, když žádná není. */
  static gap(C) {
    const g = C.g, N = g.nav, B = g.blds, W = B.filter(b => (b.def.line && (b.id === 'palisada' || b.id === 'hradba')) || b.id === 'pbrana' || b.id === 'brana'), G = B.filter(b => ['sklad', 'sypka', 'tabor'].includes(b.id) && C.done(b)); if (W.length < 5) return { few: 1 }; if (!G.length) return null;
    const c = N.cost.slice(); for (const b of W) if (b.proto.gate && !b.def.line) N.fill(barRect(b), .75, k => { c[k] = 0; }); const cx = W.reduce((s, b) => s + b.x, 0) / W.length, cz = W.reduce((s, b) => s + b.z, 0) / W.length, far = Math.max(...W.map(b => Math.hypot(b.x - cx, b.z - cz))) + 14, from = new Int32Array(c.length), Q = [], ends = [];
    for (const b of G) {
      from.fill(-1); const e = g.people.exit(b), s = N.near(e.x, e.z); if (s < 0) continue; Q.length = 0; Q.push(s); from[s] = s; let hit = -1; for (let a = 0; a < Q.length && hit < 0; a++) { const k = Q[a], i = k % NN, j = (k / NN) | 0, [x, z] = N.at(k); if (Math.hypot(x - cx, z - cz) > far) { hit = k; break; } for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const u = i + di, v = j + dj, q = v * NN + u; if ((!di && !dj) || u < 0 || v < 0 || u >= NN || v >= NN || !c[q] || from[q] >= 0) continue; if (di && dj && (!c[j * NN + u] || !c[v * NN + i])) continue; from[q] = k; Q.push(q); } }
      if (hit < 0) continue; const P = []; for (let k = hit; ; k = from[k]) { P.push(k); if (from[k] === k) break; } // nejužší místo cesty blízko zdi
      const near = (x, z) => W.reduce((m, b) => Math.min(m, Math.hypot(b.x - x, b.z - z)), 1e9), clear = k => { const i = k % NN, j = (k / NN) | 0; let m = 9; for (let dj = -5; dj <= 5; dj++) for (let di = -5; di <= 5; di++) { const q = (j + dj) * NN + i + di; if (q >= 0 && q < c.length && !c[q]) m = Math.min(m, Math.hypot(di, dj)); } return m; }; let best = null; for (const k of P) { const [x, z] = N.at(k), d = near(x, z); if (d > 11) continue; const v = clear(k) + d * .12; if (!best || v < best.v) best = { v, x, z }; } const o = { b, path: P.map(k => N.at(k)), at: best }; if (best) return o; ends.push(o);
    } return ends[0] || null;
  }
  // ------------------------------------------------ lidé
  /** životy a dovednosti na začátku; kdo je ještě pohmožděný z minula, začíná s méně */
  ready(p) { const m = this.C.life(p); p.mx = m; p.hp = Math.min(m, p.hp ?? m); p.cd = this.r(); p.hitT = 0; this.C.skill(p); }
  /** čím se člověk bije */
  weap(p) { return p.gear?.w || TRADE[p.job?.id] || (p.fem ? 'ruce' : 'lopata'); }
  /** troufne si na lapku i bez výzbroje? */
  brave(p) { return !p.fem && !!TRADE[p.job?.id] && (p.id * 13) % 10 < 7; }
  stop(p) { p.st = 'idle'; p.path = null; p.after = null; p.then = null; p.t = this.r() * .5; }
  guard(p) { return !!(p.job && (TOWER[p.job.id] || SOLDIER.has(p.job.id))); }
  ring(on) { this.alarm = on; for (const p of this.g.people.list) if (!this.guard(p) && !p.down && !p.bye) { if (!!p.hide !== on) { p.hide = on ? 1 : 0; this.stop(p); } } }
  /** nejbližší bezpečné místo: tvrz, kostel nebo domov */
  shelter(p) { let b = p.home, d = b ? dist(b, p) : 1e9; for (const q of this.g.blds) if (SAFE.has(q.id) && this.C.done(q) && !q.fire) { const e = dist(q, p); if (e < d && this.C.link(p, q)) { d = e; b = q; } } return b; }
  live() { return this.foes.filter(f => !f.down && !f.gone); }
  near(u, L, m) { let b = null; for (const q of L) { const d = dist(u, q); if (d < m) { m = d; b = q; } } return b; }
  // ------------------------------------------------ průběh
  update(dt) { if (this.over) return; const n = Math.ceil(dt / .2); for (let i = 0; i < n && !this.over; i++) this.tick(dt / n); }
  tick(dt) {
    this.t += dt; this.sync(); this.budget = 2; const L = this.live(), P = this.g.people.list; this.men = P.filter(p => p.war === 1 && !p.down); for (const x of this.texts) x.t += dt; if (this.texts.length) this.texts = this.texts.filter(x => x.t < 1.3); for (const u of P) if (u.hitT > 0) u.hitT -= dt; for (const u of this.foes) if (u.hitT > 0) u.hitT -= dt;
    if ((this.scan = (this.scan || 0) - dt) <= 0) {
      this.scan = .4; for (const p of P) {
        if (p.down || p.bye || p.hurt || p.arr) continue; const id = p.job?.id; if (p.hp == null || p.mx == null) this.ready(p);
        if (p.war === 1 && p.mil) { const f = this.near(p, L, 17); if (!f || p.hp < p.mx * .4) { p.mil = 0; this.free(p); p.hide = 1; } } else if (p.war && !this.guard(p)) this.free(p); else if (!p.war && SOLDIER.has(id)) { p.gear ||= { w: 'kyj', f: 1 }; p.war = 1; p.hide = 0; p.load = 0; if (p.cg) { this.C.put(p.cg[0], p.cg[1]); p.cg = null; } p.raw = null; p.site = null; this.stop(p); p.t = 1; p.rp = null; p.cd = 0; p.wait = this.r() * 1.5; p.arm = hands(p.gear, 1); } else if (!p.war && TOWER[id] && p.in === p.job && p.st !== 'walk') { p.war = 2; p.after = null; p.t = 1; p.cd = this.r() * 2; }
        else if (!p.war && !p.hide && !this.guard(p) && !p.in && !this.alarm && this.brave(p) && p.hp > p.mx * .6 && this.near(p, L, 10)) { p.war = 1; p.mil = 1; p.load = 0; if (p.cg) { this.C.put(p.cg[0], p.cg[1]); p.cg = null; } p.raw = null; p.site = null; this.stop(p); p.t = 1; p.rp = null; p.wait = .2; p.arm = [0, WEAPON[this.weap(p)].tool]; }
        else if (!p.war && !p.hide && !this.guard(p) && !p.in && this.near(p, L, 13)) { p.hide = 1; this.stop(p); p.t = 0; }
      }
      const dn = this.foes.filter(f => f.down).length; if (!this.fled && (dn >= this.n * .6 || this.t > 260)) { this.fled = 1; for (const f of L) this.flee(f); if (dn) this.g.ui.hint('Lapkové utíkají!'); }
    }
    for (const f of this.foes) if (f.down) f.down += dt; else if (!f.gone) this.foe(f, dt); for (const p of P) if (p.down) p.down += dt; else if (p.war === 1) this.soldier(p, dt, L); else if (p.war === 2) this.shoot(p, dt, L); this.fly(dt); if (!this.live().length && !this.arrows.some(a => a.t < a.T)) this.end();
  }
  /** posun po trase; vrací překážku, 'cil' na konci, jinak nic */
  walk(u, dt, v) {
    const N = this.g.nav, P = u.rp; if (!P) return 'cil'; u.v = u.in ? 1 : N.pace(u.x, u.z); let s = v * u.v * dt; while (s > 0 && u.pi < P.length) { const [x, z, b] = P[u.pi], d = Math.hypot(x - u.x, z - u.z), k = d <= s ? 1 : s / d, X = u.x + (x - u.x) * k, Z = u.z + (z - u.z) * k; if (u.foe) { const w = this.wall.get(cellOf(X, Z)); if (w && !w.br) return w; } this.face(u, x, z, dt * 9); u.x = X; u.z = Z; if (k === 1) { u.in = b || null; u.pi++; } s -= d; }
    const y = u.in ? u.y : this.g.world.W(u.x, u.z); u.y += (y - u.y) * Math.min(1, dt * 9); u.pose = 'walk'; return u.pi >= P.length ? 'cil' : null;
  }
  face(u, x, z, k = 1) { const a = Math.atan2(x - u.x, z - u.z), e = ((a - u.a + Math.PI) % TAU + TAU) % TAU - Math.PI; if (Math.hypot(x - u.x, z - u.z) > .05) u.a += e * Math.min(1, k); }
  say(u, t, k) { if (this.texts.length < 24) this.texts.push({ x: u.x, y: u.y + 2.05, z: u.z, t: 0, s: t, k, d: this.r.range(-.4, .4) }); }
  snd(n, x, z, v) { this.g.snd?.at(n, x, z, v); }
  /** zásah zbraní w: štít ho může zastavit, zbroj ubere část síly */
  hit(u, w, by) {
    if (u.down) return; const g = u.gear, up = !g?.s || WEAPON[g.w]?.two ? 0 : BLOCK + (u.sk?.m || 0) * .001; if (this.r() < up) { this.say(u, 'štít', 'miss'); this.snd('stit', u.x, u.z); return; }
    const d = force(w, g); u.hp -= d; u.hitT = .28; this.say(u, '−' + Math.round(d), u.foe ? 'foe' : 'us'); this.snd(pieces(g).length ? 'zbroj' : 'zasah', u.x, u.z); if (by && !by.foe && by.sk && !this.test) { const k = WEAPON[w].bow ? 'b' : 'm'; by.sk[k] = Math.min(100, by.sk[k] + .8); } if (u.hp > .01) return;
    if (u.war === 2) this.g.ui.hint(`${u.name} na stanovišti padl${u.fem ? 'a' : ''}, ${u.job.def.n.toLowerCase()} teď nestřílí!`, 1); u.hp = 0; u.down = .01; u.pose = 'fall'; u.rp = null; u.st = 'idle'; u.path = null; u.after = null; u.t = 1; u.sw = null; this.snd('pad', u.x, u.z); if (by) by.kills = (by.kills || 0) + 1; if (u.foe) { u.arm = null; if (u.loot) { if (!this.test) this.C.g.sim.res[u.loot[0]] += u.loot[1]; u.loot = null; u.load = 0; } } else { u.war = 1; u.mil = 0; u.arm = null; u.load = 0; if (u.cg) { this.C.put(u.cg[0], u.cg[1]); u.cg = null; } u.raw = null; u.hide = 0; }
  }
  /** souboj zblízka zbraní w: nápřah a rána, šance podle výcviku obou */
  swing(u, q, dt, w) { const W = WEAPON[w]; this.face(u, q.x, q.z, dt * 10); u.pose = W.bow ? 'sword' : W.pose; u.arm = W.bow ? [23, 0] : u.gear ? hands(u.gear) : [0, W.tool]; u.cd -= dt; const T = W.bow ? 1.2 : W.t; u.sw = clamp(1 - u.cd / T); if (u.cd > 0) return; u.cd = T * this.r.range(.92, 1.1); u.sw = 0; if (this.r() < melee(u.sk?.m || 0, q.sk?.m || 0)) { this.snd(W.tool === 22 || W.tool === 29 ? 'mec' : 'rana', u.x, u.z); this.hit(q, W.bow ? 'ruce' : w, u); } else { this.say(q, 'vedle', 'miss'); this.snd('svih', u.x, u.z); } }
  /** výstřel z luku; ok = šíp letí přesně na cíl */
  loose(u, f, ch, y = 1.45) { const m = dist(u, f), ok = this.r() < ch, a = this.r() * TAU, e = ok ? 0 : this.r.range(.8, 2.4), t = m / 34, go = f.pose === 'walk' ? (f.foe ? RUN * (f.load ? .7 : 1) : 2) * (f.v || 1) * t : 0, x = f.x + Math.sin(f.a) * go + Math.sin(a) * e, z = f.z + Math.cos(f.a) * go + Math.cos(a) * e; this.snd('luk', u.x, u.z); this.arrows.push({ a: [u.x + Math.sin(u.a) * .5, u.y + y, u.z + Math.cos(u.a) * .5], b: [x, ok ? f.y + 1.05 : Math.max(0, this.g.world.H(x, z)) + .1, z], t: 0, T: Math.max(.15, t), f: ok ? f : null, h: m * .07, by: u, m: ok ? null : f }); return ok; }
  // ------------------------------------------------ lapka
  foe(f, dt) {
    if (f.wait > 0) { f.wait -= dt; f.pose = 'stand'; return; } const w0 = f.gear.w, W = WEAPON[w0], rc = W.bow ? 1.8 : W.r; const m = this.near(f, this.men, f.load ? rc : 7); if (m && dist(f, m) < rc) { f.busy = 0; return this.swing(f, m, dt, w0); }
    if (!f.load && !f.run) { const v = this.near(f, this.g.people.list.filter(p => !p.in && !p.down && !p.war && !p.bye), rc); if (v) return this.swing(f, v, dt, w0); if (W.bow && this.bowman(f, dt)) return; } f.sw = null; if (!f.load) f.arm = hands(f.gear, 1);
    if (f.busy > 0) { f.busy -= dt; f.pose = 'fork'; if (f.busy <= 0) this.grab(f); return; }
    if (!f.rp) { if (this.budget <= 0) return; this.budget--; if (!(f.run ? this.home(f) : this.aim(f))) return; }
    const w = this.walk(f, dt, (f.load ? 1.5 : RUN) * f.k); if (w === 'cil') { f.rp = null; if (f.run) { f.gone = 1; this.away++; if (f.loot) this.stolen[f.loot[0]] = (this.stolen[f.loot[0]] || 0) + f.loot[1]; } else if (!this.g.blds.includes(f.goal)) f.goal = null; else { f.busy = 7; this.face(f, f.goal.x, f.goal.z); } } else if (w) this.chop(f, w, dt);
  }
  /** lučištník mezi lapky: zastaví se a střílí po obráncích, i po strážných na věžích */
  bowman(f, dt) {
    const R = WEAPON.luk.r; f.look1 = (f.look1 || 0) - dt; if (f.look1 <= 0) { f.look1 = .6; f.tg = this.near(f, this.g.people.list.filter(p => !p.down && !p.bye && (p.war || !p.in)), f.quiver === 0 ? 0 : R); } const q = f.tg; if (!q || q.down || dist(f, q) > R + 3) { f.tg = null; return false; }
    f.quiver ??= 9; this.face(f, q.x, q.z, dt * 6); f.pose = 'bow'; f.arm = [23, 0]; f.cd -= dt; f.pull = clamp(1 - f.cd / WEAPON.luk.t); if (f.cd > 0) return true; f.cd = WEAPON.luk.t * this.r.range(.95, 1.25); f.quiver--; this.loose(f, q, aimed(.5, dist(f, q), R, f.sk.b) * (q.war === 2 ? .55 : 1)); if (!f.quiver) f.tg = null; return true;
  }
  /** vybere si, co vykrade: nejraději sklad a sýpku, ke kterým je blízko */
  aim(f) {
    const g = this.g, L = g.blds.filter(b => this.C.done(b) && !b.fire && !(f.no || []).includes(b) && (['sklad', 'sypka', 'tabor', 'radnice', 'trznice'].includes(b.id) || b.def.home)).map(b => [dist(b, f) + (['sklad', 'sypka', 'tabor'].includes(b.id) ? 0 : 45) + this.foes.filter(q => q !== f && q.goal === b).length * 14 + this.r() * 25, b]).sort((a, b) => a[0] - b[0]).slice(0, 3); let best = null, m = 1e9;
    for (const [k, b] of L) { const p = this.route(f.x, f.z, g.people.exit(b)), c = p ? g.nav.tot * 2 + k - dist(b, f) : 1e9; if (c < m) { m = c; best = [b, p]; } } if (!best) { this.flee(f); return false; } f.goal = best[0]; f.rp = best[1]; f.pi = 0; return true;
  }
  flee(f) { if (f.run) return; f.run = 1; f.rp = null; f.busy = 0; }
  home(f) { const p = this.route(f.x, f.z, this); if (p) { f.rp = p; f.pi = 0; return true; } f.lost = (f.lost || 0) + 1; f.wait = 2; if (f.lost > 5) { f.gone = 1; this.away++; } return false; }
  chop(f, b, dt) { this.face(f, b.x, b.z, dt * 9); f.pose = 'chop'; f.arm = hands(f.gear); if ((f.ct = (f.ct || 0) - dt) <= 0) { f.ct = 1.7; this.snd('drevo', f.x, f.z); } if (!b.hurtBy || this.t - b.hurtBy > .5) this.g.ui.hint(b.def.line ? 'Lapkové sekají do palisády!' : 'Lapkové se dobývají do brány!', 1); b.hurtBy = this.t; b.hp -= CHOP * dt; if (b.hp <= 0) this.breach(b); }
  breach(b) { const N = this.g.nav; b.br = 1; this.broken.push(b); for (const [k, q] of this.wall) if (q === b) { this.wall.delete(k); this.fc[k] = 1 / (N.spd[k] || .85); if (!N.cost[k]) N.cost[k] = this.fc[k]; } N.label(); this.g.instances(); this.g.shadowDirty = true; this.g.ui.hint(b.def.line ? 'Palisáda je proražená!' : 'Brána povolila!', 1); }
  grab(f) {
    const S = this.g.sim.res, b = f.goal, K = b.id === 'sklad' ? ['nastroje', 'drevo'] : b.id === 'sypka' ? ['maso', 'ryby', 'chleb', 'pivo', 'obili', 'mouka'] : b.id === 'tabor' ? ['chleb', 'maso', 'ryby', 'obili', 'nastroje', 'drevo'] : ['grose'], k = K.filter(k => S[k] >= 2).sort(() => this.r() - .5)[0];
    if (!k) { (f.no ||= []).push(b); f.goal = null; if (f.no.length > 1) this.flee(f); return; } const n = Math.min(Math.floor(S[k]), clamp(Math.round(S[k] * .09), 2, { nastroje: 3, grose: 12 }[k] || 10)); if (!this.test) S[k] -= n; f.loot = [k, n]; f.load = 10; f.arm = null; this.flee(f);
  }
  // ------------------------------------------------ obránci
  soldier(p, dt, L) {
    if (p.wait > 0) { p.wait -= dt; return; } const f = this.near(p, L, 1e9), d = f ? dist(p, f) : 1e9; const w0 = this.weap(p), W = WEAPON[w0]; if (d < (W.bow ? 1.9 : W.r) && !p.in) { p.rp = null; return this.swing(p, f, dt, w0); } p.sw = null; if (f && W.bow && !p.in && d < W.r) { p.rp = null; this.face(p, f.x, f.z, dt * 6); p.pose = 'bow'; p.arm = [23, 0]; p.cd -= dt; p.pull = clamp(1 - p.cd / W.t); if (p.cd <= 0) { p.cd = W.t * this.r.range(.92, 1.15); this.count(p.job, this.loose(p, f, aimed(.6, d, W.r, p.sk?.b || 0))); } return; } if (!p.mil) p.arm = hands(p.gear, d > 9);
    const N = this.g.nav, open = f && !p.in && d < 11 && N.time(p.x, p.z, f.x, f.z) < 1e6; if (open) { p.rp = [[f.x, f.z, null]]; p.pi = 0; p.far = 0; }
    else if ((p.re = (p.re || 0) - dt) <= 0 || !p.rp) { if (this.budget <= 0) return; this.budget--; p.re = 2 + this.r(); const chase = f && (d < 95 || this.t > 45); let to = chase ? f : this.g.people.exit(p.job), s = [p.x, p.z], pre = []; if (p.in) { const D = this.g.people, a = D.door(p.in, 0), o = D.door(p.in, 1); pre = [[p.x, p.z, p.in], [a[0], a[1], p.in], [o[0], o[1], null]]; s = o; } if (!chase && !p.in && dist(p, to) < 5) { p.rp = null; p.pose = 'guard'; if (f) this.face(p, f.x, f.z, dt * 5); return; } const q = N.path(...s, to.x, to.z) || this.post(s); if (!q && !pre.length) { p.rp = null; p.pose = 'guard'; return; } p.rp = [...pre, ...(q || []).map(e => [e[0], e[1], null])]; p.pi = 0; }
    if (p.rp && this.walk(p, dt, 2.15 * p.k) === 'cil') { p.rp = null; p.pose = 'guard'; }
  }
  /** k lapkům nevede cesta: vojáci se postaví za bránu nebo palisádu, do které se právě seká */
  post(s) { const N = this.g.nav, b = this.g.blds.filter(b => b.hurtBy && !b.br).sort((a, c) => c.hurtBy - a.hurtBy)[0]; if (!b) return null; const o = { x: s[0], z: s[1] }; for (const m of [4.5, -4.5]) { const q = { x: b.x + Math.sin(b.ry) * m, z: b.z + Math.cos(b.ry) * m }; if (N.free(q.x, q.z) && N.link(o, q)) return N.path(...s, q.x, q.z); } return null; }
  count(b, ok) { const s = this.shots[b.uid] ||= [0, 0]; s[0]++; if (ok) s[1]++; }
  /** strážný na věži; z vyvýšeného místa dostřelí dál */
  shoot(p, dt, L) {
    const J = p.job, T = TOWER[J?.id]; if (!T) return; p.cd -= dt; let f = null, m = 1e9, R = 0; for (const q of L) { const d = dist(p, q), r = reachTo(J.id, J.y, q.y); if (d < r && d < m) { m = d; f = q; R = r; } } p.arm = [23, 0]; if (!f) { p.pose = 'guard'; p.cd = Math.max(p.cd, .6); return; }
    p.pose = 'bow'; this.face(p, f.x, f.z, dt * 6); if (J.id === 'vez') { p.x = J.x + Math.sin(p.a) * 2.55; p.z = J.z + Math.cos(p.a) * 2.55; } p.pull = 1 - clamp(p.cd / T[1]); if (p.cd > 0) return; p.cd = T[1] * this.r.range(.9, 1.15); this.count(J, this.loose(p, f, aimed(T[2], m, R, p.sk?.b || 0)));
  }
  fly(dt) { for (const a of this.arrows) { const o = a.t; a.t += dt; if (a.t >= a.T && o < a.T) { if (a.f) { this.hit(a.f, 'luk', a.by); a.x = 1; } else { if (a.m && !a.m.down) this.say(a.m, 'vedle', 'miss'); this.snd('sip', a.b[0], a.b[2]); } } } this.arrows = this.arrows.filter(a => !a.x && a.t < a.T + 25); }
  // ------------------------------------------------ konec
  free(p) { p.war = 0; p.mil = 0; p.sw = null; p.pull = null; p.arm = null; p.rp = null; p.wait = 0; p.pose = 'stand'; p.tool = 0; this.stop(p); }
  end() {
    this.over = true; const C = this.C, g = this.g, hurt = [], dead = []; for (const p of g.people.list.slice()) { if (p.down) { const sol = p.hp != null && this.guard(p); if (!this.test && this.r() < (sol ? .16 : .08) && C.pop > 6) dead.push(p); else { hurt.push(p); if (!this.test) p.hurt = Math.round(C.dayS * this.r.range(.8, 1.7)); } } if (p.war || p.hide || p.down) { p.hide = 0; this.free(p); } p.hitT = 0; if (this.test) { delete p.hp; delete p.kills; } else if (p.down || p.hp >= p.mx) delete p.hp; delete p.mx; p.down = 0; }
    this.gain = {}; if (!this.test) { for (const p of dead) C.back_(p); for (const f of this.foes) if (f.down) { const g = f.gear; for (const [k, y] of [[g.w, 1], ['stit', g.s], ['helma', g.h], ['kyrys', g.b], ['nohavice', g.l]]) if (y && MAKE[k] && this.r() < .4 && (C.arm[k] || 0) < ROOM) { C.arm[k] = (C.arm[k] || 0) + 1; this.gain[k] = (this.gain[k] || 0) + 1; } } }
    if (dead.length) g.people.list = g.people.list.filter(p => !dead.includes(p)); for (const b of this.broken) { b.br = 0; if (this.test || !g.blds.includes(b)) continue; C.damage(b, b.def.line ? .8 : .25); } for (const b of g.blds) if (WALL[b.id]) { delete b.hp; delete b.mh; delete b.hurtBy; } const re = g.blds.filter(b => b.shut === 2); for (const b of re) delete b.shut; if (this.broken.length || re.length) g.commit(); else g.changed(); C.raidEnd(this, hurt, dead);
  }
}

/** Šípy, červené značky nad lapky, ukazatele životů a čísla zásahů. */
export class RaidFx {
  constructor(scene, mat) {
    const g = new Geo(3); g.beam([0, 0, -.42], [0, 0, .38], .022, .022, 'timber', 1.3); g.beam([0, 0, .36], [0, 0, .47], .04, .03, 'iron', 2); g.beam([0, 0, -.42], [0, 0, -.27], .09, .012, 'cloth', '#e8dcc0'); g.beam([0, 0, -.42], [0, 0, -.27], .012, .09, 'cloth', '#e8dcc0');
    this.a = new THREE.InstancedMesh(g.build(), mat, 110); this.a.castShadow = true; this.k = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.5).scale(.7, 1, .7), new THREE.MeshBasicMaterial({ color: '#ff3b22', depthTest: false, transparent: true, opacity: .92 }), 20); this.k.renderOrder = 8;
    this.b = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ depthTest: false, transparent: true, toneMapped: false }), 160); this.b.renderOrder = 9; this.b.setColorAt(0, new THREE.Color()); for (const m of [this.a, this.k, this.b]) { m.frustumCulled = false; m.count = 0; m.visible = false; scene.add(m); } this.o = new THREE.Object3D(); this.v = new THREE.Vector3(); this.c = new THREE.Color(); this.el = document.querySelector('#fx'); this.lab = [];
  }
  update(R, warn, cam, W, time, C, sel) {
    const o = this.o; let n = 0; o.scale.setScalar(1); for (const a of [...(R?.arrows || []), ...(C?.shots || [])]) { if (n >= 110) break; const at = t => [lerp(a.a[0], a.b[0], t), lerp(a.a[1], a.b[1], t) + 4 * a.h * t * (1 - t), lerp(a.a[2], a.b[2], t)], t = Math.min(1, a.t / a.T), p = at(t), q = at(t + .03); o.position.set(...p); o.lookAt(...q); o.scale.setScalar(a.t < a.T ? 1.7 : 1.2); o.updateMatrix(); this.a.setMatrixAt(n++, o.matrix); } this.a.count = n; this.a.visible = n > 0; this.a.instanceMatrix.needsUpdate = true;
    const on = R && !R.over, M = on ? R.live().map(f => [f.x, f.y + 2.75, f.z, f === sel ? 1.5 : 1]) : warn ? [[warn.x, W.H(warn.x, warn.z) + (warn.up ?? 6), warn.z, warn.s ?? 3]] : []; n = 0; for (const [x, y, z, s] of M) { if (n >= 20) break; const k = clamp(cam.position.distanceTo(this.v.set(x, y, z)) * .013, .22, 3) * s; o.position.set(x, y + k * .6 + Math.sin(time * 3 + x) * .08, z); o.rotation.set(0, time * 1.5, 0); o.scale.setScalar(k); o.updateMatrix(); this.k.setMatrixAt(n++, o.matrix); } this.k.count = n; this.k.visible = n > 0; this.k.instanceMatrix.needsUpdate = true;
    // životy nad bojovníky: lapkové pořád, naši jen v boji nebo po zranění
    n = 0; if (on) { const U = [...R.live(), ...R.g.people.list.filter(p => !p.down && p.mx && (p.war || p.hp < p.mx))]; for (const u of U) { if (n > 156) break; const v = clamp(u.hp / u.mx), k = clamp(cam.position.distanceTo(this.v.set(u.x, u.y + 2.2, u.z)) * .03, .75, 2.6), put = (w, h, dx, c, dz) => { o.position.set(u.x, u.y + 2.1 + k * .12, u.z); o.quaternion.copy(cam.quaternion); o.translateX(dx * k); o.translateZ(dz); o.scale.set(w * k, h * k, 1); o.updateMatrix(); this.b.setMatrixAt(n, o.matrix); this.b.setColorAt(n++, this.c.set(c)); }; put(1.06, .19, 0, u === sel ? '#f4ecd2' : '#14100c', 0); if (v > 0) put(v, .12, (v - 1) / 2, u.foe ? '#e2452c' : v > .5 ? '#6fbf57' : '#e0a63a', .01); } } this.b.count = n; this.b.visible = n > 0; if (n) { this.b.instanceMatrix.needsUpdate = true; this.b.instanceColor.needsUpdate = true; }
    // čísla zásahů
    const T = on ? R.texts : []; if (!T.length && !this.used) return; let i = 0; const w = innerWidth, h = innerHeight; for (const x of T) { if (i >= 18) break; const d = cam.position.distanceTo(this.v.set(x.x + x.d, x.y + x.t * .9, x.z)); if (d > 170) continue; this.v.project(cam); if (this.v.z > 1 || Math.abs(this.v.x) > 1 || Math.abs(this.v.y) > 1) continue; const e = this.lab[i] ||= this.el.appendChild(document.createElement('b')); i++; if (e.textContent !== x.s) e.textContent = x.s; e.className = x.k; e.style.transform = `translate(${((this.v.x + 1) / 2 * w).toFixed(1)}px,${((1 - this.v.y) / 2 * h).toFixed(1)}px) translate(-50%,-50%) scale(${clamp(34 / d, .75, 1.3).toFixed(2)})`; e.style.opacity = clamp((1.3 - x.t) * 2.5).toFixed(2); } for (let q = i; q < this.lab.length; q++) this.lab[q].style.opacity = 0; this.used = i;
  }
}
