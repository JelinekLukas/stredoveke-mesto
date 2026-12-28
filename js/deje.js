// Co se u událostí děje v krajině: hosté u brány, vozy, krysy, slavnost a počasí. Na pravidla to nemá vliv.
import { HALF } from './kraje.js';
import * as THREE from 'three';
import { G } from './mats.js';
import { Geo } from './kit.js';
import { cart as cartGeo, stool } from './props.js';
import { Flames, Rain } from './weather.js';
import { clamp, rng, TAU } from './util.js';
import { Kapela, HRACI } from './kapela.js';
import { PANI } from './sousede.js';

const col = h => new THREE.Color(h), RAGS = ['#6b5a45', '#7a6a52', '#59503f', '#6d5148', '#4f5a4c'].map(col), DARK = ['#3b3228', '#463a2c', '#33302a'].map(col), KING = [15, col('#2f58b8'), col('#c9a24a')], RICH = [17, col('#7a2f3a'), col('#3a2a30')], ELDER = [17, col('#4f5e3a'), col('#4a3a2a')], hash = n => { const v = Math.sin(n * 91.7 + 13.1) * 43758.5453; return v - Math.floor(v); };
/** díl v ruce nebo na zádech: 35 ranec, 36 královský praporec; hudební nástroje viz kapela.js */
export const PROP = { bundle: 35, flag: 36 };

/** Kůň zapřažený do vozu. Nohy a kola se při jízdě hýbou. */
class Cart {
  constructor(g, load) {
    const M = q => { const m = new THREE.Mesh(q.build(), g.mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; }, k = new Geo(41), b = new Geo(42), l = new Geo(43), c = '#6b4327', d = '#1e1713'; this.o = new THREE.Group(); cartGeo(k, 0, 0, 0, 0, load); const box = M(k);
    b.blob(0, 1.28, 0, .3, .34, .82, 'plain', c, 14); b.blob(0, 1.34, -.56, .3, .34, .36, 'plain', c, 12); b.blob(0, 1.32, .56, .26, .36, .32, 'plain', c, 12); for (let i = 0; i < 4; i++) b.beam([(i - 1.5) * .03, 1.5, -.86], [(i - 1.5) * .05, .65, -1.08], .06, .06, 'plain', d); b.at(0, 1.38, .68, 0, () => b.lathe([[.23, 0], [.17, .45], [.13, .82]], 9, 'plain', c), .62); b.blob(0, 2.02, 1.24, .115, .14, .19, 'plain', c, 10); b.blob(0, 1.9, 1.43, .08, .09, .2, 'plain', c, 9); for (const s of [-1, 1]) { b.blob(s * .06, 2.17, 1.16, .025, .07, .03, 'plain', c, 6); b.blob(s * .1, 2.05, 1.3, .018, .02, .02, 'plain', d, 6); } for (let i = 0; i < 6; i++) b.blob(0, 1.62 + i * .1, .72 + i * .075, .035, .1, .06, 'plain', d, 6);
    b.at(0, 1.36, .5, 0, () => b.torus(.32, .05, 'cloth', '#4a2d1a', 16), .25); for (const s of [-1, 1]) b.beam([s * .3, 1.25, .45], [s * .42, .72, -.9], .03, .03, 'cloth', '#4a2d1a');
    l.lathe([[.075, -.98], [.07, -.9]], 7, 'plain', '#2b2420'); l.lathe([[.05, -.92], [.048, -.55], [.075, -.45], [.1, -.05], [.09, .05]], 7, 'plain', c); const hb = M(b), leg = M(l); this.h = new THREE.Group(); this.h.add(hb); this.legs = [[-.18, .55], [.18, .55], [-.18, -.6], [.18, -.6]].map(([x, z]) => { const m = leg.clone(); m.position.set(x, .98, z); this.h.add(m); return m; }); this.h.position.z = 2.75; this.o.add(box, this.h); this.scene = g.scene; this.scene.add(this.o);
  }
  put(a, W) { const s = Math.sin(a.a), c = Math.cos(a.a), y = z => W.W(a.x + s * z, a.z + c * z), p = y(-1), q = y(3); this.o.position.set(a.x, (p * 3 + q) / 4, a.z); this.o.rotation.set(-Math.atan2(q - p, 4), a.a, 0, 'YXZ'); const w = a.st === 'walk', t = a.way * 2.6; this.legs.forEach((m, i) => { m.rotation.x = w ? Math.sin(t + (i === 1 || i === 2 ? Math.PI : 0)) * .42 : 0; }); this.h.position.y = w ? Math.abs(Math.sin(t)) * .03 : 0; }
  drop() { this.scene.remove(this.o); this.o.traverse(m => m.geometry?.dispose()); }
}

export class Deje {
  constructor(g) { this.g = g; this.guests = []; this.carts = []; this.rats = null; this.F = null; this.lights = []; this.n = 0; this.r = rng(7); this.rain = 0; this.storm = 0; this.rainM = new Rain(g.scene, g.q?.shadow > 1024 ? 4200 : 2200); g.people.guests = this.guests; this.kap = new Kapela(g, this); }
  clear() { this.M = null; this.guests.length = 0; this.kap.clear(); for (const c of this.carts) c.cart.drop(); this.carts = []; this.endFeast(); this.noRats(); this.rain = this.storm = 0; this.trade = 0; }
  // ------------------------------------------------ místa
  mid() { const B = this.g.blds.filter(b => !b.def.line && !b.def.span && !b.def.field), n = B.length || 1; return { x: B.reduce((s, b) => s + b.x, 0) / n, z: B.reduce((s, b) => s + b.z, 0) / n, B }; }
  open(x, z, r) { const N = this.g.nav, W = this.g.world; if (Math.max(Math.abs(x), Math.abs(z)) > HALF - 30) return false; const y = W.H(x, z); if (y < .7) return false; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r; if (!N.free(X, Z) || Math.abs(W.H(X, Z) - y) > r * .3) return false; } return N.free(x, z); }
  /** kde čekají hosté: před branou, jinak u cesty na kraji sídla */
  gate() {
    const { x, z, B } = this.mid(), W = this.g.world; for (const b of [...this.g.gateList].sort((a, c) => (a.shut || 0) - (c.shut || 0))) { const u = Math.sin(b.ry), v = Math.cos(b.ry), s = (b.x - x) * u + (b.z - z) * v > 0 ? 1 : -1; for (const d of [8, 11, 14]) { const X = b.x + u * s * d, Z = b.z + v * s * d; if (this.open(X, Z, 2.6)) return { x: X, z: Z, a: Math.atan2(b.x - X, b.z - Z) }; } }
    let o = null, bd = 1e9; const a0 = hash(B.length) * TAU; for (let i = 0; i < 36; i++) { const a = a0 + i / 36 * TAU, u = Math.sin(a), v = Math.cos(a); for (let r = 14; r < 190; r += 5) { const X = x + u * r, Z = z + v * r; if (B.some(b => Math.hypot(b.x - X, b.z - Z) < 9 + Math.max(b.def.w, b.def.d) / 2)) continue; if (!this.open(X, Z, 2.6) || !this.g.nav.link({ x: X, z: Z }, this.g.people.exit(B[0] || { x: X, z: Z }))) continue; const e = r - (W.roadAt(X, Z) > .3 ? 45 : 0); if (e < bd) { bd = e; o = { x: X, z: Z, a: a + Math.PI }; } break; } } return o || { x: x + 14, z, a: 0 };
  }
  /** volné místo o poloměru r co nejblíž k bodu */
  near(p, r, from = 0) { const B = this.g.blds.filter(b => !b.def.field && Math.hypot(b.x - p.x, b.z - p.z) < 70); for (let i = 0; i < 90; i++) { const a = i * 2.4, d = from + Math.sqrt(i) * 2.2, x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; if (B.some(b => Math.hypot(b.x - x, b.z - z) < r + Math.min(b.def.w, b.def.d) / 2)) continue; if (this.open(x, z, r) && (r < 3 || this.open(x, z, r * .5))) return { x, z, a: Math.atan2(p.x - x, p.z - z) }; } return null; }
  /** odkud se na místo dívat, aby před kamerou nestál dům */
  angle(p, d) { const y = p.a ?? this.g.view.yaw, B = this.g.blds.filter(b => !b.def.field && !b.def.span && b.proto.h > 1.6); for (const o of [.45, -.45, 1.1, -1.1, 1.8, -1.8, 2.5, -2.5, 3.1]) { const s = Math.sin(y + o), c = Math.cos(y + o); let ok = true; for (let t = 3; t <= d && ok; t += 2) { const x = p.x + s * t, z = p.z + c * t; if (B.some(b => Math.hypot(b.x - x, b.z - z) < Math.max(b.def.w, b.def.d) / 2 + .5)) ok = false; } if (ok) return y + o; } return y + .45; }
  far(p) { const m = this.mid(), a = Math.atan2(p.x - m.x, p.z - m.z); for (let i = 0; i < 22; i++) { const b = a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .28, d = 95 - i * 2, x = clamp(p.x + Math.sin(b) * d, 30 - HALF, HALF - 30), z = clamp(p.z + Math.cos(b) * d, 30 - HALF, HALF - 30); if (this.g.nav.free(x, z) && this.g.nav.link(p, { x, z })) return { x, z, ry: b, pose: 'stand' }; } return null; }
  // ------------------------------------------------ hosté
  guest(o) { const id = 7000 + this.n++ % 900, r = rng(id * 31), fem = o.fem ?? (r() < .45 ? 1 : 0), p = { id, fem, cl: 1, st: 'idle', t: 1e9, ph: r() * 6, k: r.range(.94, 1.04) * (fem ? .95 : 1), v: 1, hat: r.int(0, 2), ca: r.pick(RAGS), cb: r.pick(DARK), tool: 0, load: 0, pose: 'stand', in: null, r, guest: 'Host', y: this.g.world.W(o.x, o.z), a: 0, ...o }; this.guests.push(p); return p; }
  walkTo(p, d, then) { const P = this.g.people, b = P.budget; P.budget = 1; const ok = P.go(p, d, then); P.budget = b; if (!ok) then(); }
  /** skupina kolem místa m */
  group(m, n, f) { return Array.from({ length: n }, (_, i) => { const a = i * 2.4 + 1, d = i ? .7 + Math.sqrt(i) * .62 : 0; return this.guest({ x: m.x + Math.sin(a) * d, z: m.z + Math.cos(a) * d, a: m.a + (this.r() - .5) * .7, ...f(i) }); }); }
  wagon(m, load, who, more = {}) { const c = { id: 6900 + this.n++ % 90, x: m.x, z: m.z, y: 0, a: m.a + 1.1, st: 'idle', way: 0, k: 1, in: null, cart: new Cart(this.g, load) }; c.man = who && this.guest({ fem: 0, look: RICH, x: c.x, z: c.z, a: m.a, pose: 'talk', ...who }); Object.assign(c, more); this.carts.push(c); this.seat(c); return c; }
  seat(c) { const p = c.man; if (!p) return; const s = Math.sin(c.a), k = Math.cos(c.a), w = c.st === 'walk', u = w ? .95 : 1.35, v = w ? 3.6 : 2.2; p.x = c.x + u * k + v * s; p.z = c.z - u * s + v * k; p.y = this.g.world.W(p.x, p.z); if (w) { p.a = c.a; p.pose = 'walk'; } }
  leave(L, C = [], to) { for (const p of L) if (!p.off) { p.off = 1; const d = to ? { ...to, x: to.x + (p.id % 3) * 1.2, z: to.z + 2 } : this.far(p); d ? this.walkTo(p, d, () => { p.gone = 1; }) : p.gone = 1; } for (const c of C) if (!c.off) { c.off = 1; const d = this.far(c); d ? this.walkTo(c, d, () => { c.gone = 1; }) : c.gone = 1; } }
  /**
   * Scéna k oknu události. Vrací { at: kam se podívat, leave(): hosté odejdou, join(P): z hostů se stanou obyvatelé P }.
   */
  scene(k, o = {}) {
    if (!this.g.blds.length) return null; const m = this.gate(), S = { at: m, L: [], C: [], leave: () => this.leave(S.L, S.C), join: P => { for (const p of P) { const q = S.L.find(q => !q.off); if (!q || !p.arr) continue; q.off = q.gone = 1; p.x = q.x; p.z = q.z; p.y = q.y; p.a = q.a; p.t = .3 + this.r() * 2; } this.leave(S.L, S.C); } };
    if (k === 'utecenci') S.L = this.group(m, o.n, i => ({ cl: i > 1 && i % 3 === 2 ? 0 : 1, ...(i > 1 && i % 3 === 2 ? { k: .62, ag: 7 } : { arm: [PROP.bundle, 0] }), fem: i % 2, pose: i % 3 ? 'stand' : 'mourn', guest: 'Uprchlík' }));
    else if (k === 'poutnici') S.L = this.group(m, o.n, i => ({ fem: i % 2, arm: [PROP.bundle, 32], ca: RAGS[i % 5], guest: 'Poutník' }));
    else if (k === 'kupec') S.C = [this.wagon(m, 'sacks', { guest: 'Kupec s velkým plánem' })];
    else if (k === 'posel') S.L = [this.guest({ ...m, fem: 0, look: KING, arm: [PROP.flag, 0], pose: 'stand', guest: 'Královský posel' })];
    else if (k === 'vojaci') S.L = [this.guest({ ...m, fem: 0, look: KING, arm: [PROP.flag, 0], guest: 'Královský posel' }), ...[-1.1, 1.1].map(s => this.guest({ x: m.x + Math.cos(m.a) * s, z: m.z - Math.sin(m.a) * s, a: m.a, fem: 0, look: KING, arm: [27, 25], gear: { w: 'halapartna', s: 1, h: 1 }, pose: 'guard', guest: 'Králův voják' }))];
    else if (k === 'sousede') S.L = this.group(m, 2, i => ({ fem: i, look: i ? undefined : ELDER, ag: i ? 30 : 58, pose: i ? 'mourn' : 'talk', guest: i ? 'Žena ze sousední vsi' : 'Rychtář ze sousední vsi' }));
    else if (k === 'soused') { const p = PANI[o.k], q = o.k2 && PANI[o.k2]; S.L = [this.posel(o.k, m, 0, o.zbroj), ...(q ? [this.posel(o.k2, m, 2.2)] : [this.guest({ x: m.x + Math.cos(m.a) * 1.3, z: m.z - Math.sin(m.a) * 1.3, a: m.a, ...(o.zbroj ? { fem: 0, arm: [27, 25], gear: { w: 'halapartna', s: 1, h: 1 }, pose: 'guard' } : { pose: 'stand' }), look: [o.zbroj ? 15 : 17, col(p.ca), col(p.cb)], guest: `${p.n}: doprovod` })])]; }
    else if (k === 'vuzsouseda') { const c = this.vuz(o.k, m); S.C = [c]; }
    else if (k === 'vuzdreva') { S.C = [this.wagon(m, 'logs', { look: ELDER, guest: 'Vozka ze sousední vsi' })]; }
    else if (k === 'zlodej') { const b = this.g.blds.find(b => b.id === 'sklad' && !(b.pr < 1)) || this.g.blds.find(b => b.id === 'tabor') || this.g.blds[0], e = this.g.people.exit(b), q = this.near(e, 1.2, 1.5) || m; S.at = q; q.a += Math.PI; S.L = [this.guest({ ...q, fem: o.fem, pose: 'mourn', guest: o.fem ? 'Chycená zlodějka' : 'Chycený zloděj' })]; }
    else if (k === 'krysy') { const b = this.g.blds.find(b => b.id === 'sypka' && !(b.pr < 1)) || this.g.blds.find(b => b.id === 'tabor'); if (!b) return null; S.at = { x: b.x, z: b.z, a: b.ry, d: 24 }; this.addRats(b); S.leave = () => { if (this.rats) this.rats.left = 25; }; }
    else if (k === 'kralvuz') S.C = [this.wagon(m, 'sacks', { look: KING, guest: 'Královský vozka' })];
    else if (k === 'dum') S.at = { ...o, d: 34 }; else if (k === 'naves') { const q = this.green(); S.at = q ? { ...q, d: 34 } : null; } return S;
  }
  /** posel souseda s jeho praporem */
  posel(k, m, u = 0, zbroj) { const p = PANI[k]; return this.guest({ x: m.x + Math.cos(m.a) * u, z: m.z - Math.sin(m.a) * u, a: m.a, fem: 0, look: [15, col(p.ca), col(p.cb)], arm: [46, 0], prapor: k, pose: 'stand', guest: `Posel: ${p.n}` }); }
  vuz(k, m, more) { const p = PANI[k], c = this.wagon(m, p.ma.includes('drevo') ? 'logs' : p.ma.includes('pivo') ? 'barrels' : 'sacks', { look: [17, col(p.ca), col(p.cb)], guest: `Vozka: ${p.n}` }, more); return c; }
  /** vůz ze smlouvy přijede, chvíli stojí a zase odjede */
  vuzSouseda(k) { if (!this.g.blds.length || this.carts.length > 3) return; const m = this.gate(), q = this.near(m, 3, 0) || m, c = this.vuz(k, q, { stay: 45 }), f = this.guest({ x: q.x + 1.5, z: q.z + 1, a: q.a, fem: 0, look: [15, col(PANI[k].ca), col(PANI[k].cb)], arm: [46, 0], prapor: k, pose: 'stand', guest: `Posel: ${PANI[k].n}` }); f.s_ = c; }
  /** muži souseda po boji odcházejí domů */
  odchod(L) { const m = this.gate(), Q = []; for (const p of L) if (!p.down) Q.push(this.guest({ x: p.x, z: p.z, a: p.a, fem: 0, k: p.k, look: p.look, arm: p.arm, gear: p.gear, name: p.name, guest: `Muž, kterého poslal soused: ${PANI[p.spo].n}`, ...(p.jk ? { jk: 1, kunO: p.kunO } : {}) })); this.leave(Q); }
  /** vojáci odejdou společně s poslem: M.m = kde se sejdou, M.out = kam jdou */
  march(S, L) { const m = S?.at || this.gate(), M = { m, out: this.far(m), L, n: 0, go: 0 }; if (S) { S.leave = () => { }; this.M = { M, S }; } return M; }
  /** odkud se lidé vracejí z cest */
  road() { return this.g.blds.length ? this.far(this.gate()) : null; }
  // ------------------------------------------------ krysy
  addRats(b) {
    this.noRats(); const g = new Geo(9), c = '#3b3029'; g.blob(0, .06, 0, .055, .055, .11, 'plain', c, 8); g.blob(0, .065, .12, .035, .035, .055, 'plain', c, 7); for (const s of [-1, 1]) g.blob(s * .03, .1, .1, .018, .018, .008, 'plain', '#7a5a50', 6); g.beam([0, .04, -.1], [.03, .02, -.3], .012, .012, 'plain', '#7a5a50');
    const m = new THREE.InstancedMesh(g.build(), this.g.mat, 22); m.castShadow = true; m.frustumCulled = false; this.g.scene.add(m); const R = Math.max(b.def.w, b.def.d) / 2; this.rats = { m, b, R, left: 1e9, L: Array.from({ length: 22 }, () => { const a = this.r() * TAU, d = R + .6 + this.r() * 3; return { x: b.x + Math.sin(a) * d, z: b.z + Math.cos(a) * d, a, t: this.r() * 2, k: 1.1 + this.r() * .5 }; }) };
  }
  noRats() { if (this.rats) { this.g.scene.remove(this.rats.m); this.rats.m.geometry.dispose(); this.rats = null; } }
  runRats(dt) {
    const Q = this.rats, o = this.o ||= new THREE.Object3D(); Q.left -= dt; if (Q.left < 0 || !this.g.blds.includes(Q.b)) return this.noRats(); Q.L.forEach((q, i) => {
      if (q.to) { const dx = q.to[0] - q.x, dz = q.to[1] - q.z, d = Math.hypot(dx, dz), s = 2.6 * dt; q.a = Math.atan2(dx, dz); if (d <= s) { q.to = null; q.t = this.r() * 1.6; } else { q.x += dx / d * s; q.z += dz / d * s; } } else if ((q.t -= dt) < 0) { const a = Math.atan2(q.x - Q.b.x, q.z - Q.b.z) + (this.r() - .5) * 1.5, d = Q.R + .5 + this.r() * 3.4, x = Q.b.x + Math.sin(a) * d, z = Q.b.z + Math.cos(a) * d; if (this.g.nav.free(x, z)) q.to = [x, z]; q.t = .4; }
      o.position.set(q.x, this.g.world.W(q.x, q.z), q.z); o.rotation.set(0, q.a, 0); o.scale.setScalar(Q.left < 20 ? q.k * clamp(Q.left / 20 * 3 - i / 11) : q.k); o.updateMatrix(); Q.m.setMatrixAt(i, o.matrix);
    }); Q.m.instanceMatrix.needsUpdate = true;
  }
  // ------------------------------------------------ slavnost
  /** tábořiště slavnosti: blízko májky, altánu, trhu nebo uprostřed vsi */
  green() { const B = this.g.blds.filter(b => !(b.pr < 1)), m = this.mid(), b = ['majka', 'altan', 'ohniste', 'trznice', 'stul', 'krcma', 'stanek', 'studna'].map(k => B.find(b => b.id === k)).find(Boolean) || m; for (const r of [6.5, 5, 4]) for (const p of [b, m]) { const q = this.near(p, r, 3); if (q && Math.hypot(q.x - p.x, q.z - p.z) < 45) return { ...q, r }; } return null; }
  /** kdo má na slavnost čas */
  folk(C, at) { return this.g.people.list.filter(p => !p.bye && !p.hurt && !p.tour && !p.arr && !p.war && !p.ff && !p.ev && (p.ag ?? 30) >= 4 && (p.job?.id === 'kasarny' || !C.mil(p)) && Math.hypot(p.x - at.x, p.z - at.z) < 190).sort((a, b) => hash(a.id + C.day) - hash(b.id + C.day)); }
  /** i-té místo diváka v řadách kolem tanečníků */
  seatAt(at, i, p) { for (let t = 0; t < 40; t++) { const n = i + t, row = Math.floor(n / 13), a = at.a + .7 + ((n * 5) % 13 + (row & 1) * .5) / 13 * (TAU - 1.4), d = at.r + .2 + row * 1.05, x = at.x + Math.sin(a) * d, z = at.z + Math.cos(a) * d; if (this.g.nav.free(x, z) && !this.F?.W.some(q => q.ev?.role === 'look' && Math.hypot(q.ev.x - x, q.ev.z - z) < .6)) return { role: 'look', x, z, ry: a + Math.PI, pose: p.cl === 0 ? 'jump' : i % 3 ? 'cheer' : 'talk' }; } return null; }
  startFeast(C) {
    const at = this.green(); if (!at) { C.feast = null; return; } const P = this.folk(C, at).slice(0, clamp(Math.round(C.pop * .6), 6, 44)), W = [], g = this.g, r1 = Math.min(3.1, at.r - .9), put = (p, o) => { if (!p || !o) return; p.ev = { go: 0, feast: 1, why: 'jde na slavnost', ...o }; W.push(p); if (!p.cg && !p.raw && p.st !== 'walk') { p.after = null; p.t = Math.min(p.t, .5); } };
    const A = P.filter(p => p.cl === 1), rest = P.filter(p => p.cl !== 1), m = this.kap.L.length || A.length < 5 ? 0 : 3; A.splice(0, m).forEach((p, i) => { const a = at.a + (i - (m - 1) / 2) * .34, d = at.r - .35; put(p, { role: 'music', x: at.x + Math.sin(a) * d, z: at.z + Math.cos(a) * d, ry: a + Math.PI, pose: HRACI[i].pose, arm: HRACI[i].arm }); });
    const nd = Math.min(12, Math.ceil(A.length * .55)); A.splice(0, nd).forEach((p, i) => { const a = i / nd * TAU; put(p, { role: 'dance', i, n: nd, x: at.x + Math.sin(a) * r1, z: at.z + Math.cos(a) * r1, ry: a - Math.PI / 2, pose: 'dance' }); });
    const Q = [...A, ...rest]; Q.forEach((p, i) => put(p, this.seatAt(at, i, p)));
    const k = new Geo(23); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; k.beam([Math.sin(a) * .62, .02, Math.cos(a) * .62], [Math.sin(a + .4) * .06, .85, Math.cos(a + .4) * .06], .11, .11, 'timber', .55); } for (let i = 0; i < 11; i++) { const a = i / 11 * TAU; k.blob(Math.sin(a) * .95, .05, Math.cos(a) * .95, .17, .13, .15, 'rock', 1, 7); } const y = g.world.H(at.x, at.z); { const a = at.a - .34, d = at.r - .35, x = Math.sin(a) * d, z = Math.cos(a) * d; stool(k, x, g.world.W(at.x + x, at.z + z) - y, z); } const M = new THREE.Mesh(k.build(), g.mat); M.position.set(at.x, y, at.z); M.castShadow = M.receiveShadow = true; g.scene.add(M); this.fl ||= new Flames(g.scene, 16); this.fl.set([0, 1, 2, 3, 4, 5].map(i => ({ x: at.x + Math.sin(i * 2.1) * .28, y: y + .12 + (i % 3) * .16, z: at.z + Math.cos(i * 2.1) * .28, s: 1.15 - (i % 3) * .16 })));
    this.lights = [{ x: at.x, y: y + 1.5, z: at.z, k: 3.2, fl: 1, b: {} }]; this.F = { at, W, M, r1, t: 0, day: C.day, put, late: 8 }; g.shadowDirty = true; g.ui.hint('Na návsi začíná slavnost.');
  }
  endFeast() { const F = this.F; if (!F) return; this.F = null; for (const p of F.W) if (p.ev?.feast) { p.ev = null; if (p.st !== 'walk') { p.pose = 'stand'; p.t = Math.min(p.t, 1 + this.r() * 5); } } this.g.scene.remove(F.M); F.M.geometry.dispose(); this.fl.set([]); this.lights = []; }
  feast(C, sd) {
    const g = this.g, f = C?.feast, h = g.hour, on = f && f.day === C.day && h >= 16 && h < 21.3 && !(C.raid && !C.raid.over); if (!on) { if (this.F) this.endFeast(); if (f && (f.day < C.day || (f.day === C.day && h >= 21.3))) C.feast = null; return; } if (!this.F) return this.startFeast(C); const F = this.F; if ((F.late -= sd) < 0) { F.late = 8; if (h < 20.4) for (const p of this.folk(C, F.at).slice(0, Math.max(0, Math.min(3, clamp(Math.round(C.pop * .7), 6, 48) - F.W.length)))) F.put(p, this.seatAt(F.at, F.W.length, p)); } F.t += sd * .42; 
    for (const p of F.W) { const E = p.ev; if (!E?.feast) continue; if (E.role === 'dance') { const a = E.i / E.n * TAU + F.t, r = F.r1 + Math.sin(F.t * 5) * .18; E.x = F.at.x + Math.sin(a) * r; E.z = F.at.z + Math.cos(a) * r; E.ry = a + Math.PI / 2; if (E.on && p.st !== 'walk') { const k = Math.min(1, sd * 2.5), dx = E.x - p.x, dz = E.z - p.z; if (Math.hypot(dx, dz) > .5) { p.x += dx * k; p.z += dz * k; } else { p.x = E.x; p.z = E.z; } p.a = E.ry; p.y = this.g.world.W(p.x, p.z); if (p.dst) { p.dst.x = p.x; p.dst.z = p.z; } } } }
  }
  // ------------------------------------------------ počasí
  /** jak moc prší a fouká: [déšť, vichřice] */
  sky(C, h) { if (!C || !C.phase) return [0, 0]; if (C.storm === C.day && h < 15) return [1, 1]; if (C.hot?.fire || C.fireAt >= 0) return [0, 0]; const s = C.season; if (s === 3 || C.snow > .15 || C.mod === 'sucho' || C.mod === 'zavlaha' || C.day < 1) return [0, 0]; const q = hash(C.day * 3.3 + 7); if (q > [.3, .16, .36][s]) return [0, 0]; const a = 7 + hash(C.day + .5) * 9, l = 2 + hash(C.day * 1.7) * 3.5; return h > a && h < a + l ? [.45 + hash(C.day * 2.9) * .4, 0] : [0, 0]; }
  weather(dt, sd) {
    const g = this.g, [r, s] = this.sky(g.camp, g.hour), k = Math.min(1, Math.max(dt * .15, sd * .12)); this.rain += clamp(r - this.rain, -k, k); this.storm += clamp(s - this.storm, -k, k); const gl = clamp(this.rain * 1.15), S = g.sky; if (Math.abs((S.gloom || 0) - gl) > .02 || (gl === 0 && S.gloom)) { S.gloom = gl; g.lastSky = -9; if (Math.abs((S.gloomE || 0) - gl) > .12 || !gl) { S.gloomE = gl; S.lastEnv = -99; } }
    G.uWind.value = 1 + this.rain * .5 + this.storm * 2.2; G.uFogDen.value = (1 + gl * 1.6 + this.storm * .8) / 1900; this.rainM.update(dt, g.tgt, g.cur.dist, this.rain, this.storm);
  }
  // ------------------------------------------------ smyčka
  update(dt, sd) {
    const g = this.g, C = g.camp, P = g.people; if (this.C !== C) { this.clear(); this.C = C; } this.weather(dt, sd); this.feast(C, sd); this.kap.update(dt, sd); if (this.M?.M.go) { const { M, S } = this.M; this.M = null; this.leave(S.L, S.C, M.out); } if (this.rats) this.runRats(dt * Math.min(3, g.speed || 0)); if (C) this.market(C);
    const v = Math.min(dt * 4, sd), idle = C?.hold ? dt : 0; for (const p of this.guests) { if (p.st === 'walk') P.walk(p, v * 1.15); p.ph += idle; } for (const c of this.carts) { if (c.st === 'walk') { const x = c.x, z = c.z; P.walk(c, v * 1.05); c.way += Math.hypot(c.x - x, c.z - z); } else if (c.stay != null && (c.stay -= sd) < 0 && !c.off) this.leave(this.guests.filter(p => p.s_ === c), [c]); this.seat(c); c.cart.put(c, g.world); if (c.gone) { c.cart.drop(); if (c.man) c.man.gone = 1; } }
    if (this.carts.some(c => c.gone)) this.carts = this.carts.filter(c => !c.gone); if (this.guests.some(p => p.gone)) { const L = this.guests.filter(p => !p.gone); this.guests.length = 0; this.guests.push(...L); } if (this.carts.length || this.rats) g.shadowDirty = true;
  }
  /** v den trhu stojí u stánků vozy kupců */
  market(C) {
    const on = C.trade && !(C.raid && !C.raid.over); if (on && this.trade !== C.day) { this.trade = C.day; const b = this.g.blds.find(b => b.id === 'trznice' && !(b.pr < 1)) || this.g.blds.find(b => b.id === 'stanek' && !(b.pr < 1)); if (!b) return; ['sacks', 'barrels'].forEach((l, i) => { const m = this.near(b, 3.2, Math.max(b.def.w, b.def.d) / 2 + 2 + i * 5); if (m && !this.carts.some(c => Math.hypot(c.x - m.x, c.z - m.z) < 5)) this.wagon(m, l, { guest: 'Kupec na trhu', pose: 'sell' }, { trade: 1 }); }); }
    if (!on && this.trade) { this.trade = 0; this.leave([], this.carts.filter(c => c.trade)); }
  }
}
