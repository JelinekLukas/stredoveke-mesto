// Nájezd lapků: útočníci, vojáci z kasáren, střelba z věží, prosekané palisády a poplach.
import * as THREE from 'three';
import { Geo } from './kit.js';
import { NN, cellOf } from './nav.js';
import { clamp, lerp, rng, TAU } from './util.js';

/** co jde prosekat a kolik to vydrží; kamennou hradbu lapkové neprosekají */
const WALL = { palisada: 160, pbrana: 220, brana: 520 };
/** dostřel v metrech a doba mezi výstřely */
export const TOWER = { vez: [52, 3], pvez: [42, 3.2], brana: [38, 3.4] };
export const SOLDIER = new Set(['kasarny', 'tvrz', 'palac']);
const SAFE = new Set(['tvrz', 'palac', 'kostel', 'kostelik']), CHOP = 3, RUN = 1.95, HP = { foe: 90, man: 130, folk: 60 };
const CLOTH = ['#8a6a4a', '#7d3b2c', '#6f6a5c', '#94703f', '#66704c'].map(c => new THREE.Color(c)), TROUS = ['#5d5142', '#6b5a42', '#4f4a44'].map(c => new THREE.Color(c));
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Raid {
  /** o = {n, x, z, test}; při zkoušce se po boji všechno vrátí do původního stavu */
  constructor(camp, o) {
    this.C = camp; this.g = camp.g; this.test = !!o.test; this.n = o.n; this.x = o.x; this.z = o.z; this.r = rng((Date.now() % 99991) + 7); this.t = 0; this.alarm = false; this.over = false; this.stolen = {}; this.away = 0; this.broken = []; this.arrows = []; this.ver = -1; this.sync();
    const r = this.r; this.foes = Array.from({ length: o.n }, (_, i) => { let x = o.x, z = o.z; for (let k = 0; k < 12; k++) { const a = r() * TAU, d = 1.5 + r() * (3 + o.n * .4), X = o.x + Math.sin(a) * d, Z = o.z + Math.cos(a) * d; if (this.g.nav.free(X, Z)) { x = X; z = Z; break; } } const w = [12, 22, 24][i % 3]; return { id: 9000 + i, foe: 1, fem: 0, name: 'Lapka', x, z, y: this.g.world.W(x, z), a: 0, st: 'idle', t: 1, ph: r() * 6, k: r.range(.96, 1.08), v: 1, look: [14, r.pick(CLOTH), r.pick(TROUS)], arm: [i % 2 ? 25 : 0, w], arm0: [i % 2 ? 25 : 0, w], pose: 'stand', hp: HP.foe, cd: r(), wait: r() * 2.5 }; });
    for (const p of this.g.people.list) { p.hp = SOLDIER.has(p.job?.id) ? HP.man : HP.folk; if (p.job && TOWER[p.job.id] && p.in !== p.job && !p.hurt) this.stop(p); }
  }
  // ------------------------------------------------ mapa pro lapky
  /** cesty lapků: zavřená brána a palisáda se dají projít, ale stojí to čas na prosekání */
  sync() {
    const N = this.g.nav; if (this.ver === N.ver) return; this.ver = N.ver; const c = this.fc = N.cost.slice(), W = this.g.world, hard = new Uint8Array(NN * NN); this.wall = new Map();
    for (const s of N.sol) if (!(s.b && WALL[s.b.id] && s.b.def.line)) N.fill(s, .75, k => { hard[k] = 1; });
    const T = hp => hp / (CHOP * Math.min(4, this.n)) * RUN / 2, put = (b, s, m) => N.fill(s, m, k => { if (hard[k] && b.def.line) return; const [x, z] = N.at(k); if (W.H(x, z) < .55 || W.slope(x, z, 1) > .95) return; c[k] = T(b.hp); this.wall.set(k, b); });
    for (const b of this.g.blds) { if (!WALL[b.id] || b.br || (b.pr < 1 && !b.burnt)) continue; b.hp ??= WALL[b.id]; if (b.def.line) { for (const q of N.sol) if (q.b === b) put(b, q, .75); } else put(b, { x: b.x, z: b.z, ry: b.ry, w: (b.proto.gate || [2.6])[0], d: 1.6 }, .75); }
  }
  /** cesta pro lapky; nerozhoduje, jestli je místo zavřené palisádou */
  route(x, z, b) { const N = this.g.nav, c = N.cost; N.cost = this.fc; try { return N.path(x, z, b.x, b.z, true); } finally { N.cost = c; } }
  static size(C) { return C.raidN ? clamp(Math.round(2 + C.rank * 1.6 + C.raidN * .6 + C.pop / 30), 3, 14) : 3; }
  /** najde na okraji místo, odkud se dá k sídlu dojít */
  static spot(C, n) {
    const g = C.g, B = g.blds.filter(b => !b.def.line && !b.def.span && !b.def.field), T = B.filter(b => ['sklad', 'sypka', 'tabor'].includes(b.id)); if (!T.length) return null; const cx = B.reduce((s, b) => s + b.x, 0) / B.length, cz = B.reduce((s, b) => s + b.z, 0) / B.length, r = C.r, probe = new Raid(C, { n: 0, x: cx, z: cz }); probe.n = n; probe.ver = -1; probe.sync();
    for (let i = 0; i < 16; i++) { const a = r() * TAU, u = Math.sin(a), v = Math.cos(a), far = Math.max(...B.map(b => (b.x - cx) * u + (b.z - cz) * v)) + 85, x = clamp(cx + u * far, -286, 286), z = clamp(cz + v * far, -286, 286); if (!g.nav.free(x, z) || B.some(b => Math.hypot(b.x - x, b.z - z) < 55)) continue; if (probe.route(x, z, g.people.exit(T[i % T.length]))) return { x: Math.round(x), z: Math.round(z) }; }
    return null;
  }
  // ------------------------------------------------ lidé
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
    this.t += dt; this.sync(); this.budget = 2; const L = this.live(), P = this.g.people.list; this.men = P.filter(p => p.war === 1 && !p.down);
    if ((this.scan = (this.scan || 0) - dt) <= 0) {
      this.scan = .4; for (const p of P) {
        if (p.down || p.bye || p.hurt || p.arr) continue; const id = p.job?.id; if (p.hp == null) p.hp = SOLDIER.has(id) ? HP.man : HP.folk;
        if (p.war && !this.guard(p)) this.free(p); else if (!p.war && SOLDIER.has(id)) { p.war = 1; p.hide = 0; p.load = 0; if (p.cg) { this.C.put(p.cg[0], p.cg[1]); p.cg = null; } p.raw = null; p.site = null; this.stop(p); p.t = 1; p.rp = null; p.cd = 0; p.wait = this.r() * 1.5; p.arm = [25, 22]; } else if (!p.war && TOWER[id] && p.in === p.job && p.st !== 'walk') { p.war = 2; p.after = null; p.t = 1; p.cd = this.r() * 2; }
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
  hit(u, d) { if (u.down) return; u.hp -= d; if (u.hp > 0) return; u.down = .01; u.pose = 'fall'; u.rp = null; u.st = 'idle'; u.path = null; u.after = null; u.t = 1; if (u.foe) { u.arm = null; if (u.loot) { if (!this.test) this.C.g.sim.res[u.loot[0]] += u.loot[1]; u.loot = null; u.load = 0; } } else { u.war = 1; u.arm = null; u.load = 0; if (u.cg) { this.C.put(u.cg[0], u.cg[1]); u.cg = null; } u.raw = null; u.hide = 0; } }
  /** rána zblízka */
  swing(u, q, dt, dmg) { this.face(u, q.x, q.z, dt * 10); u.pose = 'sword'; u.cd -= dt; if (u.cd <= 0) { u.cd = 1.1; if (this.r() < .8) this.hit(q, dmg * this.r.range(.8, 1.2)); } }
  // ------------------------------------------------ lapka
  foe(f, dt) {
    if (f.wait > 0) { f.wait -= dt; f.pose = 'stand'; return; } const m = this.near(f, this.men, f.load ? 1.9 : 6); if (m && dist(f, m) < 1.9) { f.busy = 0; return this.swing(f, m, dt, 18); }
    if (!f.load && !f.run) { const v = this.near(f, this.g.people.list.filter(p => !p.in && !p.down && !p.war && !p.bye), 1.8); if (v) return this.swing(f, v, dt, 22); }
    if (f.busy > 0) { f.busy -= dt; f.pose = 'fork'; if (f.busy <= 0) this.grab(f); return; }
    if (!f.rp) { if (this.budget <= 0) return; this.budget--; if (!(f.run ? this.home(f) : this.aim(f))) return; }
    const w = this.walk(f, dt, (f.load ? 1.5 : RUN) * f.k); if (w === 'cil') { f.rp = null; if (f.run) { f.gone = 1; this.away++; if (f.loot) this.stolen[f.loot[0]] = (this.stolen[f.loot[0]] || 0) + f.loot[1]; } else if (!this.g.blds.includes(f.goal)) f.goal = null; else { f.busy = 7; this.face(f, f.goal.x, f.goal.z); } } else if (w) this.chop(f, w, dt);
  }
  /** vybere si, co vykrade: nejraději sklad a sýpku, ke kterým je blízko */
  aim(f) {
    const g = this.g, L = g.blds.filter(b => this.C.done(b) && !b.fire && !(f.no || []).includes(b) && (['sklad', 'sypka', 'tabor', 'radnice', 'trznice'].includes(b.id) || b.def.home)).map(b => [dist(b, f) + (['sklad', 'sypka', 'tabor'].includes(b.id) ? 0 : 45) + this.foes.filter(q => q !== f && q.goal === b).length * 14 + this.r() * 25, b]).sort((a, b) => a[0] - b[0]).slice(0, 3); let best = null, m = 1e9;
    for (const [k, b] of L) { const p = this.route(f.x, f.z, g.people.exit(b)), c = p ? g.nav.tot * 2 + k - dist(b, f) : 1e9; if (c < m) { m = c; best = [b, p]; } } if (!best) { this.flee(f); return false; } f.goal = best[0]; f.rp = best[1]; f.pi = 0; return true;
  }
  flee(f) { if (f.run) return; f.run = 1; f.rp = null; f.busy = 0; }
  home(f) { const p = this.route(f.x, f.z, this); if (p) { f.rp = p; f.pi = 0; return true; } f.lost = (f.lost || 0) + 1; f.wait = 2; if (f.lost > 5) { f.gone = 1; this.away++; } return false; }
  chop(f, b, dt) { this.face(f, b.x, b.z, dt * 9); f.pose = 'chop'; if (!b.hurtBy || this.t - b.hurtBy > .5) this.g.ui.hint(b.def.line ? 'Lapkové sekají do palisády!' : 'Lapkové se dobývají do brány!', 1); b.hurtBy = this.t; b.hp -= CHOP * dt; if (b.hp <= 0) this.breach(b); }
  breach(b) { const N = this.g.nav; b.br = 1; this.broken.push(b); for (const [k, q] of this.wall) if (q === b) { this.wall.delete(k); this.fc[k] = 1 / (N.spd[k] || .85); if (!N.cost[k]) N.cost[k] = this.fc[k]; } N.label(); this.g.instances(); this.g.shadowDirty = true; this.g.ui.hint(b.def.line ? 'Palisáda je proražená!' : 'Brána povolila!', 1); }
  grab(f) {
    const S = this.g.sim.res, b = f.goal, K = b.id === 'sklad' ? ['nastroje', 'drevo'] : b.id === 'sypka' ? ['maso', 'chleb', 'pivo', 'obili', 'mouka'] : b.id === 'tabor' ? ['chleb', 'maso', 'obili', 'nastroje', 'drevo'] : ['grose'], k = K.filter(k => S[k] >= 2).sort(() => this.r() - .5)[0];
    if (!k) { (f.no ||= []).push(b); f.goal = null; if (f.no.length > 1) this.flee(f); return; } const n = Math.min(Math.floor(S[k]), clamp(Math.round(S[k] * .09), 2, { nastroje: 3, grose: 12 }[k] || 10)); if (!this.test) S[k] -= n; f.loot = [k, n]; f.load = 10; f.arm = null; this.flee(f);
  }
  // ------------------------------------------------ obránci
  soldier(p, dt, L) {
    if (p.wait > 0) { p.wait -= dt; return; } const f = this.near(p, L, 1e9), d = f ? dist(p, f) : 1e9; if (d < 1.8 && !p.in) { p.rp = null; return this.swing(p, f, dt, 27); }
    const N = this.g.nav, open = f && !p.in && d < 11 && N.time(p.x, p.z, f.x, f.z) < 1e6; if (open) { p.rp = [[f.x, f.z, null]]; p.pi = 0; p.far = 0; }
    else if ((p.re = (p.re || 0) - dt) <= 0 || !p.rp) { if (this.budget <= 0) return; this.budget--; p.re = 2 + this.r(); const chase = f && (d < 95 || this.t > 45); let to = chase ? f : this.g.people.exit(p.job), s = [p.x, p.z], pre = []; if (p.in) { const D = this.g.people, a = D.door(p.in, 0), o = D.door(p.in, 1); pre = [[p.x, p.z, p.in], [a[0], a[1], p.in], [o[0], o[1], null]]; s = o; } if (!chase && !p.in && dist(p, to) < 5) { p.rp = null; p.pose = 'guard'; if (f) this.face(p, f.x, f.z, dt * 5); return; } const q = N.path(...s, to.x, to.z); if (!q && !pre.length) { p.rp = null; p.pose = 'guard'; return; } p.rp = [...pre, ...(q || []).map(e => [e[0], e[1], null])]; p.pi = 0; }
    if (p.rp && this.walk(p, dt, 2.15 * p.k) === 'cil') { p.rp = null; p.pose = 'guard'; }
  }
  /** strážný na věži; z vyvýšeného místa dostřelí dál */
  shoot(p, dt, L) {
    const T = TOWER[p.job?.id]; if (!T) return; p.cd -= dt; let f = null, m = 1e9; for (const q of L) { const d = dist(p, q); if (d < T[0] + clamp((p.job.y - q.y) * 2, -8, 30) && d < m) { m = d; f = q; } } if (!f) { p.pose = 'guard'; p.arm = [0, 13]; return; }
    p.pose = 'bow'; p.arm = [23, 0]; this.face(p, f.x, f.z, dt * 6); if (p.job.id === 'vez') { p.x = p.job.x + Math.sin(p.a) * 2.55; p.z = p.job.z + Math.cos(p.a) * 2.55; } p.pull = 1 - clamp(p.cd / T[1]); if (p.cd > 0) return; p.cd = T[1] * this.r.range(.9, 1.15); const ok = this.r() < clamp(.95 - m / 95, .38, .9), a = this.r() * TAU, e = ok ? 0 : this.r.range(.8, 2.4), t = m / 34, go = f.pose === 'walk' ? RUN * (f.load ? .7 : 1) * (f.v || 1) * t : 0, x = f.x + Math.sin(f.a) * go + Math.sin(a) * e, z = f.z + Math.cos(f.a) * go + Math.cos(a) * e;
    this.arrows.push({ a: [p.x + Math.sin(p.a) * .5, p.y + 1.45, p.z + Math.cos(p.a) * .5], b: [x, ok ? f.y + 1.05 : this.g.world.H(x, z) + .1, z], t: 0, T: Math.max(.15, t), f: ok ? f : null, h: m * .07 });
  }
  fly(dt) { for (const a of this.arrows) { const o = a.t; a.t += dt; if (a.t >= a.T && o < a.T && a.f) { this.hit(a.f, this.r.range(26, 38)); a.x = 1; } } this.arrows = this.arrows.filter(a => !a.x && a.t < a.T + 25); }
  // ------------------------------------------------ konec
  free(p) { p.war = 0; p.arm = null; p.rp = null; p.wait = 0; p.pose = 'stand'; p.tool = 0; this.stop(p); }
  end() {
    this.over = true; const C = this.C, g = this.g, hurt = [], dead = []; for (const p of g.people.list.slice()) { if (p.down) { const sol = p.hp != null && this.guard(p); if (!this.test && this.r() < (sol ? .16 : .08) && C.pop > 6) dead.push(p); else { hurt.push(p); if (!this.test) p.hurt = Math.round(C.dayS * this.r.range(.8, 1.7)); } } if (p.war || p.hide || p.down) { p.hide = 0; this.free(p); } p.down = 0; delete p.hp; }
    if (dead.length) g.people.list = g.people.list.filter(p => !dead.includes(p)); for (const b of this.broken) { b.br = 0; if (this.test || !g.blds.includes(b)) continue; C.damage(b, b.def.line ? .8 : .25); } for (const b of g.blds) if (WALL[b.id]) { delete b.hp; delete b.hurtBy; } if (this.broken.length) g.commit(); else g.changed(); C.raidEnd(this, hurt, dead);
  }
}

/** Šípy a červené značky nad lapky. */
export class RaidFx {
  constructor(scene, mat) {
    const g = new Geo(3); g.beam([0, 0, -.42], [0, 0, .38], .022, .022, 'timber', 1.3); g.beam([0, 0, .36], [0, 0, .47], .04, .03, 'iron', 2); g.beam([0, 0, -.42], [0, 0, -.27], .09, .012, 'cloth', '#e8dcc0'); g.beam([0, 0, -.42], [0, 0, -.27], .012, .09, 'cloth', '#e8dcc0');
    this.a = new THREE.InstancedMesh(g.build(), mat, 80); this.a.castShadow = true; this.k = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.5).scale(.7, 1, .7), new THREE.MeshBasicMaterial({ color: '#ff3b22', depthTest: false, transparent: true, opacity: .92 }), 20); this.k.renderOrder = 8; for (const m of [this.a, this.k]) { m.frustumCulled = false; m.count = 0; m.visible = false; scene.add(m); } this.o = new THREE.Object3D(); this.v = new THREE.Vector3();
  }
  update(R, warn, cam, W, time) {
    const o = this.o; let n = 0; o.scale.setScalar(1); for (const a of R?.arrows || []) { if (n >= 80) break; const at = t => [lerp(a.a[0], a.b[0], t), lerp(a.a[1], a.b[1], t) + 4 * a.h * t * (1 - t), lerp(a.a[2], a.b[2], t)], t = Math.min(1, a.t / a.T), p = at(t), q = at(t + .03); o.position.set(...p); o.lookAt(...q); o.scale.setScalar(1.35); o.updateMatrix(); this.a.setMatrixAt(n++, o.matrix); } this.a.count = n; this.a.visible = n > 0; this.a.instanceMatrix.needsUpdate = true;
    const M = R && !R.over ? R.live().map(f => [f.x, f.y + 2.5, f.z, 1]) : warn ? [[warn.x, W.H(warn.x, warn.z) + 6, warn.z, 3]] : []; n = 0; for (const [x, y, z, s] of M) { if (n >= 20) break; const k = clamp(cam.position.distanceTo(this.v.set(x, y, z)) * .013, .28, 3) * s; o.position.set(x, y + k * .6 + Math.sin(time * 3 + x) * .08, z); o.rotation.set(0, time * 1.5, 0); o.scale.setScalar(k); o.updateMatrix(); this.k.setMatrixAt(n++, o.matrix); } this.k.count = n; this.k.visible = n > 0; this.k.instanceMatrix.needsUpdate = true;
  }
}
