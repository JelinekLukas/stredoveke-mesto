// Katapult útočníků: obsluha ho dotlačí na dostřel, staví se a hází kameny na zdi, věže a domy.
import * as THREE from 'three';
import { Geo } from './kit.js';
import { clamp, lerp, TAU } from './util.js';
import { PRAK } from './foes.js';
import { WALL, ZED, TOWER } from './raid.js'; import { recept, odolnost } from './stavebnice.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), pevnost = b => WALL[b.id] || (b.id === 'vez' && b.v > 1 ? odolnost(recept(b.v)) : ZED[b.id]);
/** co má katapult rozbít: nejdřív zeď nebo bránu v cestě, potom věže se strážným, nakonec domy */
function cil(R) {
  const M = R.prak, u = M.u, C = R.C, ok = b => b && !(b.pr < 1) && !(b.br > 0) && !b.vyr && dist(b, u) < PRAK.r && dist(b, u) > 15, prvni = M.zed0; if (ok(prvni)) return prvni; if (!R.broken.length || !prvni) { const L = R.g.blds.filter(b => pevnost(b) && ok(b)).sort((a, b) => dist(a, u) - dist(b, u)); if (L[0]) return L[0]; }
  const T = R.g.blds.filter(b => TOWER[b.id] && ok(b) && R.g.people.list.some(p => p.job === b && p.war === 2 && !p.down)).sort((a, b) => dist(a, u) - dist(b, u)); if (T[0]) return T[0]; const D = C.burnable().filter(b => ok(b) && !b.fire); return D.length ? R.r.pick(D.sort((a, b) => dist(a, u) - dist(b, u)).slice(0, 5)) : null;
}
/** rozestaví obsluhu kolem stroje; jede = tlačí ho */
function posadka(R, jede) { const M = R.prak, u = M.u, s = Math.sin(u.a), c = Math.cos(u.a); M.men.forEach((f, i) => { if (f.down || f.gone || !f.ram) return; const [x, z] = PRAK.men[i % 3]; f.x = u.x + c * x + s * z; f.z = u.z - s * x + c * z; f.y = R.g.world.W(f.x, f.z); f.a = u.a; f.mv = jede; f.v = u.v; f.wait = 0; f.arm = [0, 0]; f.load = !jede && i === 2 && M.sw > .1 && M.sw < .8 ? 18 : 0; f.pose = f.load ? 'stand' : jede || M.sw < .75 ? 'push' : 'guard'; }); }
export function prakGo(R, dt) {
  for (const s of R.kamen) { s.t += dt; if (s.t >= s.T) dopad(R, s); } if (R.kamen.length) R.kamen = R.kamen.filter(s => s.t < s.T); if (R.trisky?.length) { for (const q of R.trisky) q.t += dt; R.trisky = R.trisky.filter(q => q.t < 1.6); }
  const M = R.prak; if (!M || M.off) return; const u = M.u, A = M.men.filter(f => !f.down && !f.gone), at = R.men && A.some(f => R.near(f, R.men, 3)); if (!A.length || R.fled || at) { if (at) R.g.ui.hint('Obsluha opustila katapult!'); for (const f of A) f.load = 0; return R.ramOff(M); } if (u.wait > 0) { u.wait -= dt; return posadka(R, 0); }
  if (!M.stoji) {
    if (!u.rp) { if (R.budget <= 0) return; R.budget--; if (!R.aim(u)) return R.ramOff(M); M.zed0 = null; for (const q of u.rp) { const w = R.cellW(q[0], q[1]); if (w) { M.zed0 = w; break; } } }
    const blizko = M.zed0 ? dist(M.zed0, u) < PRAK.r - 5 : R.g.blds.some(b => (pevnost(b) || b.def.home || b.def.jobs) && !b.def.field && dist(b, u) < 50); if (blizko || R.walk(u, dt, PRAK.v[A.length]) != null) { M.stoji = 1; M.cil = cil(R); if (!M.cil) return R.ramOff(M); R.g.ui.hint('Katapult se staví na místo a bude házet kameny!', 1); return posadka(R, 0); } const o = M.ox ?? u.x, p = M.oz ?? u.z; M.way += Math.hypot(u.x - o, u.z - p); M.ox = u.x; M.oz = u.z; return posadka(R, 1);
  }
  const b = M.cil; if (!b || b.br > 0 || b.vyr || b.fire || !R.g.blds.includes(b) || (!pevnost(b) && (b.kam || 0) >= 4)) { M.cil = cil(R); if (!M.cil) return R.ramOff(M); return; } R.face(u, b.x, b.z, dt * 1.2); M.cd -= dt * A.length / 3; M.sw = clamp(1 - M.cd / PRAK.t); posadka(R, 0); if (M.cd > 0) return;
  M.cd = PRAK.t * R.r.range(.92, 1.15); M.sw = 0; M.hod = R.t; const d = dist(b, u), ok = R.r() < .72 - .2 * d / PRAK.r, a = R.r() * TAU, e = ok ? 0 : R.r.range(3, 7), x = b.x + Math.sin(a) * e, z = b.z + Math.cos(a) * e, T = Math.max(1, d / PRAK.let); R.snd('beran', u.x, u.z, 1);
  R.kamen.push({ a: [u.x, u.y + 3, u.z], b: [x, ok ? b.y + Math.min(2.4, (b.proto.h || 3) * .5) : Math.max(0, R.g.world.H(x, z)), z], t: 0, T, h: d * .3, cil: ok ? b : null }); if (--M.n <= 0) { R.g.ui.hint('Katapultu došly kameny.'); for (const f of A) f.load = 0; R.ramOff(M); }
}
/** kámen dopadl */
function dopad(R, s) {
  const [x, y, z] = s.b, g = R.g, b = s.cil && g.blds.includes(s.cil) ? s.cil : g.blds.find(q => !q.def.field && !q.def.tilt && q.proto.h > 1 && g.nearB(q, x, z, .4)); R.snd('beran', x, z, 1); for (let i = 0; i < 16; i++) (R.trisky ||= []).push({ x, y: y + .2, z, t: 0, vx: R.r.range(-3, 3), vy: R.r.range(2, 6), vz: R.r.range(-3, 3), s: R.r.range(.08, .26) }); if (R.trisky.length > 60) R.trisky.splice(0, R.trisky.length - 60);
  for (const p of [...g.people.list, ...R.spoj, ...R.foes]) if (!p.down && !p.gone && !p.bye && (p.in ? s.cil === p.in && p.in.id !== 'brana' && R.r() < .16 && p.war === 2 : Math.hypot(p.x - x, p.z - z) < 2.4)) { if (p.hp == null) R.ready(p); R.hit(p, 'kamen', null); }
  if (!b || b.pr < 1) return; if (!R.zed.includes(b)) R.zed.push(b); if (!pevnost(b)) { b.kam = (b.kam || 0) + 1; if (b.kam === 1) g.ui.hint(`Kámen zasáhl stavbu: ${b.def.n.toLowerCase()}!`, 1); return; }
  b.hp ??= b.mh = pevnost(b); b.hurtBy = R.t; R.hotW = b; b.hp -= PRAK.sila * R.r.range(.8, 1.2); if (b.hp > 0) { if (!(R.kh > R.t - 14)) { R.kh = R.t; g.ui.hint(`Katapult bije do zdi: ${b.def.n.toLowerCase()}, zbývá ${Math.round(b.hp / b.mh * 100)} %.`, 1); } return; }
  if (WALL[b.id]) return b.br ? 0 : R.breach(b); R.broken.push(b); if (b.def.line) { b.br = 1; g.mesh(); g.instances(); g.shadowDirty = true; g.ui.hint('Kameny prorazily hradbu!', 1); return; } b.vyr = 1; for (const p of g.people.list) if (p.job === b && p.in === b && !p.down) R.hit(p, 'kamen', null, 3); g.ui.hint(`${b.def.n} je rozstřílená, nikdo z ní už nestřílí!`, 1);
}

/** Model katapultu: vůz z trámů, svazek provazů, rameno se lžící a příčka, o kterou se rameno zastaví. */
export class PrakFx {
  constructor(scene, mat) {
    const g = new Geo(31), l = new Geo(32), w = new Geo(33), W = 'timber'; for (const x of [-.62, .62]) { g.beam([x, .55, -1.9], [x, .55, 1.7], .17, .22, W, .85); g.beam([x, .6, .35], [x, 2.15, .55], .15, .2, W, .9); g.beam([x, .62, 1.55], [x, 1.95, .6], .11, .13, W, .85); g.beam([x, .62, -.75], [x, 1.35, .42], .1, .12, W, .85); g.box(x, 2.17, .56, .22, .1, .28, 'iron', 1.3, { skip: '' }); }
    for (const z of [-1.75, -.6, 1.55]) g.beam([-.75, .55, z], [.75, .55, z], .14, .16, W, .8); g.at(0, 2.02, .54, 0, () => g.cyl(.12, .12, 1.5, 10, W, .95, { cap: 'rings' }), 0, Math.PI / 2); g.at(0, 2.02, .54, 0, () => g.cyl(.17, .17, .5, 10, 'cloth', '#7a5a3a'), 0, Math.PI / 2);
    for (const x of [-.72, .72]) { g.at(x, .78, .05, 0, () => g.cyl(.2, .2, .1, 12, 'iron', 1.2, { cap: 'iron' }), 0, Math.PI / 2); } g.at(-.6, .78, .05, 0, () => { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.beam([Math.cos(a) * .08, 0, Math.sin(a) * .08], [Math.cos(a + .7) * .08, 1.2, Math.sin(a + .7) * .08], .055, .055, 'straw', .9); } }, 0, -Math.PI / 2); g.at(0, .72, -1.72, 0, () => g.cyl(.11, .11, 1.3, 10, W, .8, { cap: 'rings' }), 0, Math.PI / 2); for (const x of [-.8, .8]) for (const a of [0, Math.PI / 2]) g.beam([x, .72 - Math.cos(a) * .34, -1.72 - Math.sin(a) * .34], [x, .72 + Math.cos(a) * .34, -1.72 + Math.sin(a) * .34], .04, .05, W, 1.1);
    l.beam([0, 0, .25], [0, .05, -2.15], .15, .13, W, 1.05); for (const z of [-.35, -.9, -1.45]) l.box(0, .02, z, .2, .17, .07, 'straw', .85, { skip: '' }); l.at(0, .06, -2.35, 0, () => l.lathe([[.06, -.06], [.24, 0], [.33, .14], [.29, .15], [.2, .04], [0, .02]], 12, W, 1.0)); const k = new Geo(34); k.blob(0, 0, 0, .23, .21, .24, 'rock', 1.1, 9);
    w.at(0, 0, 0, Math.PI / 2, () => { w.torus(.42, .07, W, .75, 18); w.torus(.45, .025, 'iron', 1.1, 18); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; w.beam([Math.sin(a) * -.4, Math.cos(a) * -.4, 0], [Math.sin(a) * .4, Math.cos(a) * .4, 0], .06, .05, W, .9); } w.blob(0, 0, 0, .1, .1, .13, 'iron', 1, 8); });
    const M = q => { const m = new THREE.Mesh(q.build(), mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; }; this.g = new THREE.Group(); this.g.add(M(g)); this.l = M(l); this.l.position.set(0, .8, .05); this.g.add(this.l); this.k = M(k); this.k.position.set(0, .25, -2.35); this.l.add(this.k); const wg = M(w); this.w = [[-.92, -1.35], [.92, -1.35], [-.92, 1.2], [.92, 1.2]].map(([x, z]) => { const m = wg.clone(); m.position.set(x, .44, z); this.g.add(m); return m; }); this.g.visible = false; this.g.rotation.order = 'YXZ'; scene.add(this.g);
    this.s = new THREE.InstancedMesh(this.k.geometry, mat, 72); this.s.castShadow = true; this.s.frustumCulled = false; this.s.count = 0; this.s.visible = false; scene.add(this.s); this.o = new THREE.Object3D();
  }
  update(R, W) {
    const M = R && !R.over && R.prak; this.g.visible = !!M; let n = 0; const o = this.o; if (R && !R.over) { for (const s of R.kamen) { const t = Math.min(1, s.t / s.T); o.position.set(lerp(s.a[0], s.b[0], t), lerp(s.a[1], s.b[1], t) + 4 * s.h * t * (1 - t), lerp(s.a[2], s.b[2], t)); o.rotation.set(t * 9, t * 5, 0); o.scale.setScalar(1.25); o.updateMatrix(); if (n < 72) this.s.setMatrixAt(n++, o.matrix); } for (const q of R.trisky || []) { if (n >= 72) break; o.position.set(q.x + q.vx * q.t, Math.max(W.H(q.x + q.vx * q.t, q.z + q.vz * q.t) + .05, q.y + q.vy * q.t - 6 * q.t * q.t), q.z + q.vz * q.t); o.rotation.set(q.t * q.vx * 3, q.t * q.vz * 3, 0); o.scale.setScalar(q.s * 4 * clamp((1.6 - q.t) * 2)); o.updateMatrix(); this.s.setMatrixAt(n++, o.matrix); } } this.s.count = n; this.s.visible = n > 0; if (n) this.s.instanceMatrix.needsUpdate = true;
    if (!M) return; const u = M.u, s = Math.sin(u.a), c = Math.cos(u.a), y = z => W.W(u.x + s * z, u.z + c * z), a = y(-1.35), b = y(1.2); this.g.position.set(u.x, (a + b) / 2, u.z); this.g.rotation.set(-Math.atan2(b - a, 2.55), u.a, 0); for (const q of this.w) q.rotation.x = (M.way || 0) / .44;
    // po výstřelu rameno vyletí k příčce, pak se navijákem zase stahuje dolů
    const h = M.hod == null ? 9 : R.t - M.hod, d = .08, up = 1.42; this.l.rotation.x = M.off ? up : M.hod == null ? d : h < .28 ? lerp(d, up, clamp(h / .28) ** 2) : h > 90 ? d : lerp(up, d, clamp((M.sw - .08) / .5)); this.k.visible = !M.off && (M.hod == null || M.sw > .8);
  }
}
