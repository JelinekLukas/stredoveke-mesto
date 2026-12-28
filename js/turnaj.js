// Rytířský turnaj: hráč ho vyhlásí na kolbišti, sousední páni pošlou své rytíře a vybraný voják se s nimi utká na dřevce.
import * as THREE from 'three';
import { clamp, TAU } from './util.js';
import { PANI, znami, zmen, soused } from './sousede.js';
import { SOLDIER } from './raid.js';
import { WEAPON } from './arms.js';
import { full } from './family.js';

export const GAP = 7;
const barva = h => new THREE.Color(h);
/** jak dobrý je rytíř kterého pána a jak se jmenuje */
const RYTIR = { kupec: ['Hynek, najatý jezdec', 34], opat: ['Bratr Matěj, bývalý rytíř', 44], intrikanka: ['Zikmund z Liščína', 52], lovec: ['Ondra z Hlubočin', 50], rytir: ['Vítek z Rákosí', 62], valecnice: ['Kunhuta ze Skály', 70] };
export const cena = C => ({ grose: Math.round(25 + C.pop * .35), jidlo: Math.round(12 + C.pop * .35), pivo: 8 });
const kolbiste = C => C.g.blds.find(b => b.id === 'kolbiste' && C.done(b) && !b.fire), jidlo = S => ['chleb', 'maso', 'ryby', 'obili'].reduce((a, k) => a + S[k], 0), hoste = C => znami(C).filter(s => s.r >= -50);
/** proč teď turnaj vyhlásit nejde, nebo '' */
export function proc(C) { const S = C.g.sim.res, c = cena(C); return C.turnaj ? 'Turnaj už je vyhlášený.' : C.day - (C.turL ?? -99) < GAP ? `Další turnaj až za ${GAP - C.day + C.turL} dní.`.replace(/za 1 dní/, 'zítra').replace(/za ([234]) dní/, 'za $1 dny') : C.season === 3 ? 'V zimě se turnaje nejezdí.' : !hoste(C).length ? 'Nemá kdo přijet, se všemi sousedy jsi ve sporu.' : C.rw ? 'Teď hrozí nájezd.' : S.grose < c.grose ? 'Chybí groše.' : jidlo(S) < c.jidlo ? 'Chybí jídlo na hostinu.' : S.pivo < c.pivo ? 'Chybí pivo.' : ''; }
export function vyhlas(C) { if (proc(C)) return; const S = C.g.sim.res, c = cena(C); S.grose -= c.grose; S.pivo -= c.pivo; let n = c.jidlo; for (const k of ['chleb', 'ryby', 'maso', 'obili']) { const v = Math.min(n, S[k]); S[k] -= v; n -= v; } C.turnaj = { day: C.day + 1, k: hoste(C).map(s => s.k) }; C.turL = C.day; C.g.dirtySave = true; C.g.ui.hint('Hlasatelé vyrazili k sousedům. Rytíři přijedou zítra po poledni.'); C.fam.write('s', 'Sídlo vyhlásilo rytířský turnaj.'); }

const misto = (b, x, z) => { const c = Math.cos(b.ry), s = Math.sin(b.ry); return { x: b.x + x * c + z * s, z: b.z - x * s + z * c }; };
/** šance trefit při jednom rozjezdu; d = rozdíl v umění */
const sance = (d, helma, soupHelma) => clamp((helma ? .40 : .64) + d * .006 + (soupHelma ? .08 : 0), .12, .92);
export const odhad = (me, he, h) => { const a = sance(me - he, h, 0), b = sance(he - me, 0, h), sa = a * (h ? .30 : .12), sb = b * .12, A = a * (h ? 2 : 1), B = b * 1.15; return clamp(.5 + (A - B) * .55 + (sa - sb) * 1.1, .05, .95); };

class Turnaj {
  constructor(C, b, ch) {
    this.C = C; this.b = b; this.t = 0; this.W = []; this.K = []; this.D = null; this.por = 0; this.log = []; this.drzi = null; const D = C.g.deje; [this.L, this.z] = b.proto.draha || [13.2, 1.25];
    C.turnaj.k.filter(k => soused(C, k)).sort((a, q) => RYTIR[a][1] - RYTIR[q][1]).forEach((k, i) => { const P = PANI[k], m = misto(b, (i % 2 ? 1 : -1) * (13.9 - (i >> 1) * 2.2), 3.05), vlastni = k === 'rytir' || k === 'valecnice', p = D.guest({ ...m, a: b.ry + Math.PI, fem: k === 'valecnice' ? 1 : 0, k: 1, name: RYTIR[k][0], look: [15, barva(P.ca), barva(P.cb)], gear: { w: 'mec', s: 1, h: 1, b: 1, l: 1 }, arm: [25, 0], jk: 1, rytir: k, drevec: .001, pose: 'stand', guest: vlastni ? 'Přijel na turnaj' : `Jede za svého pána: ${P.n}`, tur: 1 }); if (k === 'valecnice') p.guest = 'Přijela na turnaj'; this.K.push({ p, k, sk: RYTIR[k][1] + C.r.range(-4, 4), n: RYTIR[k][0] }); });
    if (ch) { const m = misto(b, -13.9, -1.9); C.raid || (ch.war = 3); ch.in = null; ch.path = null; ch.st = 'idle'; ch.dst = null; ch.after = null; ch.load = 0; ch.tool = 0; ch.x = m.x; ch.z = m.z; ch.a = b.ry + Math.PI / 2; ch.y = C.g.world.W(m.x, m.z); ch.jk = 1; ch.arm = [25, 0]; ch.drevec = .001; ch.pose = 'stand'; ch.tur = 1; ch.stul = ch.gear; ch.gear = { ...ch.gear, h: 1, b: 1, l: 1, s: 1 }; this.H = { p: ch, k: '', sk: ch.sk.m, n: ch.name, my: 1 }; } else this.H = this.K.shift();
    this.ch = this.H.my ? this.H : null; this.divaci(); C.g.ui.hint('Turnaj začíná, lidé se sbíhají ke kolbišti.'); C.g.snd?.play('roh', .8);
  }
  /** lidé si najdou místo na tribuně a u zábradlí */
  divaci() {
    const { C, b } = this, nn = this.W.length, P = C.g.people, SP = b.proto.spots, T = SP.filter(s => s.tri), Z = SP.filter(s => s.zab), M = [...SP.filter(s => s.loze), ...T.slice(0, 12).flatMap((s, i) => [T[i * 7 % 36], Z[i]]), ...T.map((s, i) => T[i * 7 % 36]).slice(12), ...Z.slice(12)], F = C.g.deje.folk(C, b).filter(p => p !== this.ch?.p && !(p.sk && C.mil(p) && p.gear?.w === 'luk')).slice(0, clamp(Math.round(C.pop * .65), 8, M.length) - nn), S = [...F.filter(p => p.cl === 2), ...F.filter(p => p.cl !== 2)]; S.forEach((p, i) => { const s = M[i + nn]; if (!s) return; const w = P.put(b, s); p.ev = { go: 0, tur: 1, x: w.x, z: w.z, ry: w.ry, pose: p.cl === 0 && s.zab ? 'jump' : s.pose, p0: s.pose, why: 'jde se podívat na turnaj', ...(s.zab ? {} : { b, y: w.y }) }; this.W.push(p); if (!p.cg && !p.raw && p.st !== 'walk') { p.after = null; p.t = Math.min(p.t, .5); } });
  }
  jasot(t = 3) { this.jas = this.t + t; for (const p of this.W) if (p.ev?.tur && p.ev.on && p.pose !== 'sit') p.pose = p.cl === 0 ? 'jump' : 'cheer'; this.C.g.snd?.at('vyhra', this.b.x, this.b.z, .35); }
  /** další dvojice; u hráčova rytíře se nejdřív ptá, kam mířit */
  dalsi() {
    const n = this.K.shift(); if (!n) return this.konec(); this.por++; const start = h => { this.D = { A: this.H, B: n, a: 0, b: 0, j: 0, ph: 'nastup', t: 0, h }; [[this.H, 1], [n, -1]].forEach(([r, s]) => { r.s = s; r.x = -s * this.L; r.zz = s * this.z; r.v = 0; }); };
    if (!this.H.my) return start(0); const m = this.H.sk, q = h => `${Math.round(odhad(m, n.sk, h) * 100)} %`; this.drzi = 1;
    this.C.say(`${this.por}. souboj: ${n.n}`, `${n.k === 'valecnice' ? 'Soupeřka' : 'Soupeř'} umí ${Math.round(n.sk)} ze 100, ${full(this.H.p)} ${Math.round(m)}. Jedou proti sobě třikrát. Zásah do štítu je jeden bod, do helmy dva a kdo spadne, prohrál.`, [['Mířit na štít', () => { this.drzi = 0; start(0); }, { sub: `Jistější rána. Odhad výhry: ${q(0)}.`, go: 1 }], ['Mířit na helmu', () => { this.drzi = 0; start(1); }, { sub: `Těžší zásah, ale za dva body a snáz soupeře shodí. Sám se víc odkryješ. Odhad výhry: ${q(1)}.` }]]);
  }
  /** jezdec r pojede; vrací true, když je na konci dráhy */
  jed(r, dt, t) {
    const e = this.L - r.s * r.x, za = r.x * r.s + this.L; const cil = e < 4.5 ? Math.max(1.2, e * 1.55) : 7.6; r.v += clamp(cil - r.v, -11 * dt, 4.4 * dt); r.x = clamp(r.x + r.s * r.v * dt, -this.L - .2, this.L + .2); const k = Math.abs(r.x), p = r.p; p.drevec = clamp(r.x * r.s < 1 ? clamp((za - 1.5) / 6) : 1 - (r.x * r.s - 1) / 4, .001, 1); this.poloz(r, r.s > 0 ? Math.PI / 2 : -Math.PI / 2); p.pose = 'walk'; return e < .25;
  }
  poloz(r, h) { const m = misto(this.b, r.x, r.zz), p = r.p; p.x = m.x; p.z = m.z; p.a = this.b.ry + h; }
  /** objede konec hrazení na druhou stranu */
  otoc(r, dt) { r.u = (r.u || 0) + dt * 1.15; const u = Math.min(r.u, Math.PI), z0 = r.s * this.z; r.x = r.s * (this.L + Math.sin(u) * 1.7); r.zz = z0 * Math.cos(u); this.poloz(r, r.s * (Math.PI / 2 + (r.s > 0 ? 0 : 0)) + u); r.p.pose = 'walk'; r.p.drevec = .001; if (u >= Math.PI) { r.u = 0; r.s = -r.s; r.zz = r.s * this.z; r.x = -r.s * this.L; r.v = 0; r.p.pose = 'stand'; return true; } return false; }
  /** jezdci se potkali: zásahy a pády */
  stret() {
    const D = this.D, r = this.C.r, { A, B } = D, d = A.sk - B.sk, ha = A.my ? D.h : r() < .35 ? 1 : 0, hb = r() < .3 ? 1 : 0, za = r() < sance(d, ha, hb), zb = r() < sance(-d, hb, ha), pb = za && r() < (ha ? .30 : .12) + d * .002, pa = zb && !pb && r() < (hb ? .30 : .12) - d * .002, S = this.C.g.snd, m = misto(this.b, 0, 0); if (za) { D.a += ha ? 2 : 1; A.p.zlom = 1; B.p.hitT = .5; } if (zb) { D.b += hb ? 2 : 1; B.p.zlom = 1; A.p.hitT = .5; } if (za || zb) { S?.at('stit', m.x, m.z, 1); S?.at('drevo', m.x, m.z, .9); this.jasot(); } else S?.at('svih', m.x, m.z, .7);
    const co = (h, z) => z ? h ? 'helma' : 'štít' : 'vedle', pad = pb ? B : pa ? A : null; if (pad) { D.pad = pad; pad.p.down = .001; pad.p.pose = 'fall'; pad.p.arm = null; pad.p.hitT = 0; pad.p.kam = { L: [misto(this.b, pad.s * this.L, pad.zz)].map(q => [q.x, q.z]), drz: () => this.C.tur === this }; S?.at('pad', m.x, m.z, 1); this.jasot(5); } this.C.g.ui.hint(pad ? `${pad.n} letí ze sedla!` : `${A.n}: ${co(ha, za)}. ${B.n}: ${co(hb, zb)}. Body ${D.a} : ${D.b}.`);
  }
  tik(dt) {
    this.t += dt; if ((this.poz = (this.poz ?? 8) - dt) < 0) { this.poz = 8; this.divaci(); } for (const r of [this.H, ...this.K, ...(this.D ? [this.D.B] : []), ...(this.ven || [])]) { const p = r.p; if (p.hitT > 0) p.hitT = Math.max(0, p.hitT - dt); if (p.down) { p.down += dt; if (p.down > 4.5 && p.jk) { p.jk = 0; p.down = 0; p.pose = 'stand'; p.st = 'idle'; p.drevec = 0; p.y = this.C.g.world.W(p.x, p.z); r.pesky = 1; } } }
    if (this.jas && this.t > this.jas) { this.jas = 0; for (const p of this.W) if (p.ev?.tur && p.ev.on) p.pose = p.ev.pose; } if (this.drzi) return; const D = this.D; if (!D) { if (this.t > (this.por ? this.pauza : this.W.filter(p => p.ev?.on).length > this.W.length * .7 ? 14 : 46)) this.dalsi(); return; } D.t += dt;
    if (D.ph === 'nastup') { let ok = 1; for (const r of [D.A, D.B]) { const c = misto(this.b, r.x, r.zz), p = r.p, dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz); if (d < .15) { this.poloz(r, r.s > 0 ? Math.PI / 2 : -Math.PI / 2); p.pose = 'stand'; continue; } ok = 0; if (D.t > 9) { p.x = c.x; p.z = c.z; continue; } const s = Math.min(d, 2.3 * dt); p.x += dx / d * s; p.z += dz / d * s; let e = Math.atan2(dx, dz) - p.a; e -= TAU * Math.round(e / TAU); p.a += e * Math.min(1, dt * 4); p.pose = 'walk'; } if (ok && D.t > 1.5) { D.ph = 'jede'; D.t = 0; D.j++; D.st = 0; D.A.p.zlom = D.B.p.zlom = 0; this.C.g.snd?.at('roh', this.b.x, this.b.z, .5); } }
    else if (D.ph === 'jede') { const L = [D.A, D.B].filter(r => !r.p.down && !r.pesky && !r.kon); for (const r of L) if (this.jed(r, dt)) { r.kon = 1; r.p.pose = 'stand'; } if (!D.st && D.A.x * D.A.s > -.4) { D.st = 1; this.stret(); } if (D.pad ? D.t > 9 : D.A.kon && D.B.kon) { D.A.kon = D.B.kon = 0; if (D.pad || (D.j >= 3 && D.a !== D.b) || D.j >= 5) return this.hotovo(); D.ph = 'otoc'; D.t = 0; } }
    else if (D.ph === 'otoc') { let ok = 1; for (const r of [D.A, D.B]) if (!r.ok) { r.ok = this.otoc(r, dt); if (!r.ok) ok = 0; } if (ok && D.t > 4) { D.A.ok = D.B.ok = 0; D.ph = 'jede'; D.t = 0; D.j++; D.st = 0; D.A.p.zlom = D.B.p.zlom = 0; } }
  }
  hotovo() { const D = this.D, a = D.pad ? D.pad !== D.A : D.a === D.b ? D.A.sk >= D.B.sk : D.a > D.b, w = a ? D.A : D.B, l = a ? D.B : D.A; this.log.push([w.n, l.n, D.pad ? 'srazil/a soupeře ze sedla' : `na body ${Math.max(D.a, D.b)} : ${Math.min(D.a, D.b)}`]); if (l.my) this.prohra = 1; w.vyh = (w.vyh || 0) + 1; this.H = w; (this.ven ||= []).push(l); l.p.drevec = 0; if (!l.p.down && !l.pesky) { const m = misto(this.b, l.x > 0 ? 15 : -15, 3.1); l.p.x = m.x; l.p.z = m.z; } this.D = null; this.pauza = this.t + 5; this.jasot(4); this.C.g.ui.hint(`${w.n} vyhrává ${this.por}. souboj.`); }
  konec() {
    const { C, H } = this, my = this.ch, p = my?.p, n = my ? my.vyh || 0 : 0, L = C.turnaj?.k || [], cenaP = Math.round(30 + C.pop * .4); this.uklid(); C.turnaj = null; const vse = my && !this.prohra; for (const k of L) if (soused(C, k)) zmen(C, k, k === H.k ? 8 : 4, 1); C.fame(vse ? 6 : 3); C.mood(vse ? 8 : 5); if (p) { C.skill(p); p.sk.m = Math.min(100, p.sk.m + 3 + n * 2); } if (vse) C.g.sim.res.grose += cenaP;
    C.fam.write('s', `Rytířský turnaj ${vse ? `${p.fem ? 'vyhrála' : 'vyhrál'} ${full(p)}` : `skončil, zvítězil${H.k === 'valecnice' ? 'a' : ''} ${H.n}`}.`, p ? [p.id] : undefined);
    C.say(vse ? 'Turnaj je tvůj!' : 'Turnaj skončil', `${this.log.map(([w, l, t], i) => `${i + 1}. souboj: ${w} proti ${l}. Výhra: ${w}, ${t.replace('srazil/a soupeře ze sedla', 'pádem ze sedla')}.`).join('\n\n')}\n\n${vse ? `${full(p)} neprohrál${p.fem ? 'a' : ''} ani jednou. Cena pro vítěze: groše ${cenaP}. Pověst +6.` : my ? `${full(p)} se drž${p.fem ? 'ela' : 'el'} statečně, cenu si ale odváží ${H.n}. Pověst +3.` : `Cenu si odváží ${H.n}. Pověst +3.`}\n\nLidé o tom budou dlouho vyprávět. Vztah se všemi, kdo přijeli, se zlepšil.`, [['Sláva!']]); C.g.snd?.play('vyhra', .8);
  }
  uklid() { const C = this.C, g = C.g; C.tur = null; for (const p of this.W) if (p.ev?.tur) { p.ev = null; if (p.st !== 'walk') { p.pose = 'stand'; p.t = Math.min(p.t, 1 + C.r() * 5); } } const c = this.ch?.p; if (c) { c.war = 0; c.tur = 0; c.gear = c.stul; delete c.stul; c.drevec = 0; c.zlom = 0; c.down = 0; c.hitT = 0; c.arm = null; c.pose = 'stand'; c.st = 'idle'; c.t = 1; c.path = null; c.in = null; c.dst = null; if (!c.gear?.k) c.jk = 0; c.hl = 0; } const Q = [...this.K, ...(this.ven || []), this.H, ...(this.D ? [this.D.A, this.D.B] : [])].filter(r => r && !r.my).map(r => r.p); for (const p of Q) { p.down = 0; p.drevec = 0; p.pose = 'stand'; } g.deje.leave([...new Set(Q)]); }
}

/** volá se při každém kroku kampaně */
export function tik(C, dt) {
  const T = C.turnaj, h = C.g.hour; if (C.raid && !C.raid.over) { if (C.tur) { C.tur.uklid(); C.turnaj = null; C.g.ui.hint('Turnaj přerušil útok, rytíři odjeli domů.', 1); } return; } if (C.tur) { for (let t = dt; t > 1e-6; t -= .05) if (C.tur) C.tur.tik(Math.min(.05, t)); return; } if (!T || C.day < T.day || C.dialog || C.q.length) return; if (T.st) { C.turnaj = null; for (const k of T.k) if (soused(C, k)) zmen(C, k, 4, 1); C.fame(3); C.mood(4); return; }
  if (h > 15.5) { T.day = C.day + 1; return; } if (h < 12.5) return; if (C.rw) { T.day = C.rw.day + 1; C.g.ui.hint('Turnaj se kvůli hrozícímu nájezdu odkládá.', 1); return; } const b = kolbiste(C); if (!b) { C.turnaj = null; C.g.ui.hint('Kolbiště nestojí, rytíři se vrátili domů.', 1); return; } T.k = T.k.filter(k => soused(C, k) && soused(C, k).r >= -50); if (!T.k.length) { C.turnaj = null; return; }
  const V = C.troop.filter(p => !p.hurt && !p.tour && !p.down && p.gear && !WEAPON[p.gear.w]?.bow).sort((a, q) => (q.sk?.m || 0) - (a.sk?.m || 0)).slice(0, 3), zac = p => { T.st = 1; if (p) { C.skill(p); C.g.people.list.includes(p); } C.tur = new Turnaj(C, b, p); };
  C.say('Rytíři přijeli na turnaj', `Na kolbišti stojí stany a přijeli: ${T.k.map(k => RYTIR[k][0]).join('; ')}. Kdo pojede za tvoje sídlo?`, [...V.map((p, i) => [full(p), () => zac(p), { sub: `Boj zblízka ${Math.floor(C.skill(p).m)} ze 100.${p.gear.k ? '' : ' Pojede na půjčeném koni.'}`, ...(i ? {} : { go: 1 }) }]), [V.length ? 'Nikdo, jen se budeme dívat' : 'Budeme se jen dívat', () => zac(null), { sub: V.length ? 'Rytíři se utkají mezi sebou.' : 'Nemáš vojáka, který by mohl jet.' }]]);
}
