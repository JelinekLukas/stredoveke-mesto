// Výroba: pole rostou, stromy se kácejí a dorůstají, sklad města.
import { clamp } from './util.js';
import { has } from './vysady.js';
export class Sim {
  constructor() { this.res = { obili: 0, mouka: 0, chleb: 6, drevo: 0, nastroje: 0, zver: 0, maso: 0, ryby: 0, kamen: 0 }; this.speed = 1; this.b = []; this.places = []; this.forest = null; this.cropT = 0; this.growK = 1; this.crop = 3; this.bake = 4; this.timber = 4; this.stone = 1; this.time = 0; this.camp = null; }
  sync(b) { this.b = b; this.places = b.filter(q => ['studna', 'stanek', 'lavicka', 'ohniste', 'kriz', 'pranyr', 'pekar', 'krcma', 'krcma', 'kostel', 'kostelik', 'katedrala', 'lazne', 'trznice', 'radnice', 'kasna', 'socha', 'hrbitov', 'zvonice', 'ohniste', 'altan', 'stul', 'stul', 'jezirko', 'majka', 'bozimuka'].includes(q.id)); for (const f of b) if (f.def.field) { f.growth ??= .35 + ((f.x * 7.3 + f.z * 3.1) % 1 + 1) % 1 * .6; f.cut ??= 0; } this.cropsDirty = true; }
  fields() { return this.b.filter(f => f.def.field); }
  wrap(f) { return { b: f, pt: r => { const u = f.cut > 0 || f.growth >= 1 ? (f.cut - .5) * f.def.w + .6 : r.range(-.42, .42) * f.def.w, v = r.range(-.42, .42) * f.def.d, c = Math.cos(f.ry), s = Math.sin(f.ry); return [f.x + u * c + v * s, f.z - u * s + v * c]; } }; }
  get far() { return this.camp ? 90 : 130; }
  fieldsOf(j) { return this.fields().filter(f => Math.hypot(f.x - j.x, f.z - j.z) < this.far).map(f => this.wrap(f)); }
  ripe(j) { let b = null, d = this.far; for (const f of this.fields()) if (f.growth >= 1) { const q = Math.hypot(f.x - j.x, f.z - j.z); if (q < d && (!this.camp || this.camp.link(j, f))) { d = q; b = f; } } return b && this.wrap(b); }
  harvest(f) { if (f.growth < 1) return false; f.cut += .125; if (f.cut >= .999) { f.cut = 0; f.growth = 0; } this.cropsDirty = true; return true; }
  near(id, j) { let b = null, d = 260; for (const q of this.b) if (q.id === id) { const e = Math.hypot(q.x - j.x, q.z - j.z); if (e < d) { d = e; b = q; } } return b; }
  tree(j, r = 110) { let b = null, d = r; for (const t of this.forest.trees) { if (t.sp === 3 || (t.res && this.time - t.res < 200) || t.hide || t.fallT != null || t.g < .9) continue; const e = Math.hypot(t.x - j.x, t.z - j.z); if (e < d && (!this.camp || this.camp.link(j, t))) { d = e; b = t; } } return b; }
  fell(t) { t.fallT = 0; if (!this.zive?.includes(t)) (this.zive ||= []).push(t); }
  update(dt) {
    this.time += dt; const C = this.camp, slow = C ? C.treeT / (has('lesni') ? 2 : 1) : 420, base = C ? C.fieldT : 260; let gone = null;
    let grow = false; for (const f of this.b) if (f.def.field && f.growth < 1 && this.growK) { f.growth = Math.min(1, f.growth + dt / base * this.growK); grow = true; } this.cropT -= dt; if (grow && this.cropT <= 0) { this.cropT = 7; this.cropsDirty = true; }
    // rostoucí a padající stromy; ostatní se neprocházejí, v hlubokém lese jich jsou tisíce
    if (this.les !== this.forest.trees || (this.lesT = (this.lesT || 0) - dt) < 0) { this.les = this.forest.trees; this.lesT = 5; this.zive = this.les.filter(t => t.fallT != null || t.g < 1); }
    for (const t of this.zive) { if (t.fallT != null) { t.fallT += dt; t.fall = Math.min(Math.PI / 2 * .97, Math.pow(t.fallT / 2.2, 3) * 1.55); if (t.fallT > 6 && C) (gone ||= []).push(t); else if (t.fallT > 6) { t.fallT = null; t.fall = 0; t.g = .12; t.res = 0; } this.forest.dirty = true; } else if (t.g < 1) { const o = t.g; t.g = Math.min(1, t.g + dt / slow); if (Math.floor(o * 20) !== Math.floor(t.g * 20)) this.forest.dirty = true; } }
    if (gone) C.felled(gone);
  }
}
