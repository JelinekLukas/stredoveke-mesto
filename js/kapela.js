// Kapela: loutnista, flétnistka a bubeník. Přijdou do sídla pěšky, bydlí v krčmě v patře a hrají tam hostům; na slavnosti hrají na návsi.
// Nepatří mezi obyvatele, takže nic nejedí ani neplatí. Hudba zní, jen když opravdu hrají, a jejich ruce jdou s nahrávkou.
import * as THREE from 'three';

/** Rozvrh nahrávky „hudba“ (tools/zvuky/hudba.py): saltarello na tři doby třikrát dokola, chvíle ticha a pavana na dvě doby dvakrát. */
const Q1 = 60 / 178, Q2 = 60 / 126, A0 = .3, A1 = A0 + 288 * Q1, B0 = A1 + 2.9, B1 = B0 + 128 * Q2; export const DELKA = B1 + 3;
/** co se v čase t (s) hraje: q doba od začátku skladby, m dob v taktu, d délka doby, kdo právě hraje */
export function takt(t) {
  if (t >= A0 && t < A1) { const q = (t - A0) / Q1, r = Math.floor(q / 96), z = Math.floor(q / 3) % 4 === 3; return { q, m: 3, d: Q1, lute: 1, pipe: r > 0 ? 1 : 0, drum: r > 0 || q >= 48 ? 1 : 0, P: [0], V: z ? [1.5, 2, 2.5] : [2] }; }
  if (t >= B0 && t < B1) return { q: (t - B0) / Q2, m: 2, d: Q2, lute: 1, pipe: 1, drum: 1, P: [0], V: [1, 1.5] }; return { q: 0, m: 3, d: Q1, lute: 0, pipe: 0, drum: 0, P: [0], V: [2] };
}
const c = q => new THREE.Color(q);
/** nástroj při hraní, nástroj na cestě (na zádech), jméno a oblečení */
export const HRACI = [
  { pose: 'lute', arm: [42, 0], nes: [44, 0], fem: 0, n: 'Loutnista', look: [12, c('#a8762a'), c('#7d2f2a')] },
  { pose: 'pipe', arm: [33, 0], nes: [33, 0], fem: 1, n: 'Flétnistka', look: [2, c('#7b3f63'), c('#6b3656')] },
  { pose: 'drum', arm: [34, 43], nes: [45, 0], fem: 0, n: 'Bubeník', look: [2, c('#35607a'), c('#4a4436')] }];
const MAX = 3; // víc kapel naráz ve městě nebude

export class Kapela {
  constructor(g, deje) { this.g = g; this.D = deje; this.L = []; this.t = 0; this.vek = 0; this.f = null; }
  clear() { this.L = []; this.vek = 0; this.t = 0; this.f = null; }
  /** kdo je z krčmy b */
  v(b) { return this.L.find(k => k.b === b); }
  /** hraje se teď na slavnosti? vrací místo */
  slavnost() { return this.f?.hraje ? this.f.at : null; }
  /** místo ve stavbě: i 0–2 hráč, spi = v patře */
  misto(b, i, spi) { const L = b.proto.kapela, s = L && L[i + (spi ? 3 : 0)]; return s ? this.g.people.put(b, s) : null; }
  prijde(b) {
    const D = this.D, o = this.vek < 4 ? null : D.far(this.g.people.exit(b)), doma = !o, k = { b, P: [], hraje: 0, ticho: 9 };
    HRACI.forEach((h, i) => { const s = this.misto(b, i), a = o ? { x: o.x + (i - 1) * .9, z: o.z + i * .7, a: o.ry + Math.PI } : { x: s.x, z: s.z, a: s.ry }, p = D.guest({ ...a, fem: h.fem, ag: 26 + i * 8, look: h.look, guest: h.n, name: h.n, kap: k, hrac: i, arm: h.nes }); if (doma) this.sedni(p, s); k.P.push(p); });
    this.L.push(k); if (!doma) this.g.ui?.hint('Do krčmy jdou muzikanti.');
  }
  sedni(p, s) { p.st = 'idle'; p.path = null; p.dst = s; p.x = s.x; p.z = s.z; p.a = s.ry; p.in = s.b || null; p.y = s.b ? s.y : this.g.world.W(s.x, s.z); p.pose = s.pose; }
  /** po schodech mezi patry: dole dojde ke schodům, nahoře si lehne; ze shora vyjde u schodů */
  schody(p, s) {
    const b = s.b, L = b.proto.kapela[6], q = this.g.people.put(b, L); if (!s.f) { p.x = q.x; p.z = q.z; p.y = b.y + L.y; } p.path = s.f ? [[p.x, p.z, b], [q.x, q.z, b]] : [[q.x, q.z, b], [s.x, s.z, b]]; p.pi = 0; p.dst = s; p.st = 'walk'; p.pose = 'walk'; p.then = () => this.sedni(p, s);
  }
  odejde(k) { this.L = this.L.filter(q => q !== k); for (const p of k.P) { p.kap = null; p.hr = null; p.arm = HRACI[p.hrac].nes; if (p.st !== 'walk') p.pose = 'stand'; } this.D.leave(k.P); }
  /** kam má hráč teď jít */
  cil(k, i, at) {
    const h = this.g.hour, b = k.b, C = this.g.camp, raid = C?.raid && !C.raid.over; if (b.fire) { const e = this.g.people.exit(b), s = Math.sin(b.ry), q = Math.cos(b.ry); return { x: e.x + s * 6 + q * (i - 1) * 1.1, z: e.z + q * 6 - s * (i - 1) * 1.1, ry: b.ry + Math.PI, pose: 'stand' }; }
    if (at && !raid) { const a = at.a + (i - 1) * .34, d = at.r - .35; return { x: at.x + Math.sin(a) * d, z: at.z + Math.cos(a) * d, ry: a + Math.PI, pose: HRACI[i].pose }; }
    return this.misto(b, i, raid || h < 9.5 || h > 22.6);
  }
  update(dt, sd) {
    const g = this.g, D = this.D, C = g.camp, P = g.people; this.vek += dt; if ((this.t -= dt) <= 0) {
      this.t = .4; const T = g.blds.filter(b => b.id === 'krcma' && b.proto.kapela && !(b.pr < 1)), je = b => P.list.some(q => q.job === b); for (const k of [...this.L]) if (!T.includes(k.b)) { const n = T.find(b => b.uid === k.b.uid); n ? k.b = n : this.odejde(k); } else if (!je(k.b)) { if ((k.pryc = (k.pryc || 0) + 1) > 60 && sd) this.odejde(k); } else k.pryc = 0;
      if (this.L.length < MAX && (sd || this.vek < 4) && !(C?.raid && !C.raid.over)) { const b = T.find(b => !b.fire && !this.v(b) && je(b)); if (b) this.prijde(b); }
    }
    const F = D.F, at = F?.at, f = at ? this.L.filter(k => Math.hypot(k.b.x - at.x, k.b.z - at.z) < 160).sort((a, b) => Math.hypot(a.b.x - at.x, a.b.z - at.z) - Math.hypot(b.b.x - at.x, b.b.z - at.z))[0] : null, R = takt(g.snd ? g.snd.takt() : 0), hr = (h, on) => ({ ...R, on: on && R[h.pose] });
    for (const k of this.L) {
      const ven = f === k ? at : null; let na = 0; k.P.forEach((p, i) => {
        if (p.st === 'walk') { p.arm = HRACI[i].nes; return; } const s = this.cil(k, i, ven); if (!s) return; const q = p.dst; if (!q || q.b !== s.b || q.pose !== s.pose || Math.hypot(q.x - s.x, q.z - s.z) > .05 || Math.abs((q.y ?? 0) - (s.y ?? 0)) > .02 || Math.abs(q.ry - s.ry) > .01) {
          if (!sd && this.vek < 4 || q?.b && q.b.uid === s.b?.uid && (!!q.f === !!s.f || q.b !== s.b)) this.sedni(p, s); else if (sd && q?.b && q.b === s.b) return this.schody(p, s); else if (sd) { p.pose = 'stand'; const b_ = P.budget; P.budget = 1; const ok = P.go(p, s, () => this.sedni(p, s)); P.budget = b_; if (!ok) this.sedni(p, s); return; }
        } p.arm = s.pose === 'sleep' ? null : s.pose === 'stand' ? HRACI[i].nes : HRACI[i].arm; if (s.pose === HRACI[i].pose) na++;
      });
      const b = k.b, H = na === 3 && !ven ? P.list.some(p => p.in === b && p.job !== b && p.st !== 'walk' && !p.hurt && p.cl !== 0 && p.pose !== 'sleep') : 0; if (H) k.ticho = 0; else k.ticho += sd; /* pro prázdné stoly nehrají, ale skladbu kvůli jednomu odchodu nepřeruší */
      k.hraje = na === 3 && (ven || k.ticho < 9) ? 1 : 0; if (g.speed) for (const p of k.P) p.hr = hr(HRACI[p.hrac], k.hraje);
    }
    // vesnice bez krčmy: na slavnosti hrají tři osadníci
    const W = F ? F.W.filter(p => p.ev?.role === 'music' && p.ev.on && p.st !== 'walk') : [], n = f ? f.hraje : W.length === 3; if (g.speed) for (const p of W) p.hr = hr({ pose: p.ev.pose }, n); this.f = F ? { at, hraje: n } : null;
  }
  /** popis do panelu */
  popis(p) { const k = p.kap; if (!k) return 'odchází ze sídla'; if (p.st === 'walk') return p.dst?.b ? 'jde do krčmy' : p.dst?.pose === 'stand' ? 'utíká z hořící krčmy' : 'jde hrát na slavnost'; if (p.pose === 'sleep') return this.g.camp?.raid && !this.g.camp.raid.over ? 'schovává se v patře krčmy' : 'spí v pokoji nad krčmou'; if (p.pose === 'stand') return 'čeká, až krčmu uhasí'; return k.hraje ? p.dst?.b ? 'hraje hostům v krčmě' : 'hraje na slavnosti' : p.dst?.b ? 'čeká v krčmě na hosty' : 'čeká, až začne slavnost'; }
}
