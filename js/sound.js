// Zvuky hry. Krátké zvuky se skládají přímo v prohlížeči ze šumu a několika tónů, hudba v krčmě, její hosté a požár jsou z nahrávek (js/nahravky.js).
import { clamp, lerp } from './util.js';
import { G } from './mats.js';
import * as Save from './save.js';
import { DELKA } from './kapela.js';

const TAU = Math.PI * 2, noise = new WeakMap();
const nb = c => { let b = noise.get(c); if (!b) { b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; noise.set(c, b); } return b; };
/** obálka hlasitosti: náběh a, dozvuk d */
const env = (c, t, v, a, d) => { const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0004, t + a + d); g.gain.linearRampToValueAtTime(0, t + a + d + .01); return g; };
/** tón: kmitočet f sklouzne na f2 */
const tone = (c, o, t, f, f2, v, a, d, type = 'sine') => { const s = c.createOscillator(), g = env(c, t, v, a, d); s.type = type; s.frequency.setValueAtTime(f, t); if (f2 !== f) s.frequency.exponentialRampToValueAtTime(f2, t + a + d); s.connect(g).connect(o); s.start(t); s.stop(t + a + d + .03); };
/** šum přes filtr */
const hiss = (c, o, t, type, f, f2, q, v, a, d) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = env(c, t, v, a, d); s.buffer = nb(c); b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (f2 !== f) b.frequency.exponentialRampToValueAtTime(f2, t + a + d); s.connect(b).connect(g).connect(o); s.start(t, Math.random() * 1.5); s.stop(t + a + d + .03); };
/** kov: několik neladících tónů, které různě rychle doznívají */
const metal = (c, o, t, f, v, d, p = [1, 1.51, 2.32, 3.37, 4.61]) => p.forEach((k, i) => tone(c, o, t, f * k, f * k * .997, v / (1 + i * .7), .002, d / (1 + i * .55), i < 2 ? 'triangle' : 'sine'));
const R = (a, b) => a + Math.random() * (b - a);

/** úder na kovadlinu: tupá rána do žhavého železa, zvonění kovadliny a občas kladivo dvakrát poskočí naprázdno */
const kov = (c, o, t, f, v, d, p, rana, skok) => { tone(c, o, t, R(170, 200), 110, .34 * rana, .001, .07, 'triangle'); metal(c, o, t, f, v, d, p); hiss(c, o, t, 'bandpass', 3400, 2300, .9, .26, .001, .035); if (Math.random() < skok) for (let i = 0, T = t + R(.17, .21); i < 2; i++, T += R(.10, .13)) metal(c, o, T, f * 1.004, v * (.34 - i * .16), d * .6, p); };
export const BANK = {
  kopyto: (c, o, t) => { tone(c, o, t, R(120, 160), 60, .5, .001, .06, 'sine'); hiss(c, o, t, 'lowpass', R(700, 1000), 260, 1, .32, .002, .05); },
  luk: (c, o, t) => { tone(c, o, t, R(190, 230), 95, .5, .002, .16, 'triangle'); hiss(c, o, t, 'bandpass', 2600, 900, 1.2, .35, .004, .16); },
  sip: (c, o, t) => { hiss(c, o, t, 'lowpass', 1500, 300, 1, .5, .002, .06); tone(c, o, t, R(280, 340), 150, .35, .001, .08, 'triangle'); },
  svih: (c, o, t) => hiss(c, o, t, 'bandpass', 500, 1500, 1.6, .5, .07, .13),
  mec: (c, o, t) => { metal(c, o, t, R(880, 1200), .26, R(.35, .6)); hiss(c, o, t, 'highpass', 4200, 4200, .7, .3, .001, .05); },
  zbroj: (c, o, t) => { metal(c, o, t, R(360, 480), .3, .22, [1, 1.7, 2.6, 3.9]); hiss(c, o, t, 'bandpass', 1300, 700, 1, .4, .001, .09); },
  stit: (c, o, t) => { tone(c, o, t, R(170, 210), 110, .7, .001, .13, 'triangle'); hiss(c, o, t, 'bandpass', 900, 400, 1.4, .55, .001, .08); },
  rana: (c, o, t) => { tone(c, o, t, R(130, 160), 70, .6, .002, .13); hiss(c, o, t, 'lowpass', 900, 260, .8, .5, .002, .09); },
  zasah: (c, o, t) => { tone(c, o, t, R(105, 130), 58, .75, .002, .15); hiss(c, o, t, 'lowpass', 620, 200, .8, .5, .002, .1); },
  pad: (c, o, t) => { tone(c, o, t, 84, 40, .9, .004, .28); hiss(c, o, t, 'lowpass', 420, 140, .7, .7, .01, .26); hiss(c, o, t + .12, 'lowpass', 700, 200, .7, .3, .01, .16); },
  drevo: (c, o, t) => { tone(c, o, t, R(230, 290), 135, .55, .001, .09, 'triangle'); hiss(c, o, t, 'bandpass', R(1000, 1400), 520, 1.4, .6, .001, .07); },
  vrata: (c, o, t) => { hiss(c, o, t, 'bandpass', 420, 760, 5, .45, .1, .45); tone(c, o, t + .5, 105, 52, .8, .002, .24); hiss(c, o, t + .5, 'lowpass', 800, 220, .8, .6, .002, .16); metal(c, o, t + .62, R(560, 640), .14, .25); },
  beran: (c, o, t) => { tone(c, o, t, 92, 38, 1, .002, .42); hiss(c, o, t, 'lowpass', 900, 160, .8, .8, .002, .24); tone(c, o, t + .02, R(210, 240), 120, .5, .001, .16, 'triangle'); hiss(c, o, t + .1, 'bandpass', 1500, 600, 1.2, .3, .01, .2); },
  tluk: (c, o, t) => { tone(c, o, t, R(420, 520), 300, .4, .001, .06, 'triangle'); hiss(c, o, t, 'bandpass', 1700, 900, 1.6, .35, .001, .04); },
  kovadlina: (c, o, t) => kov(c, o, t, R(905, 935), .20, .75, [1, 2.03, 2.76, 4.12, 5.4], 1, .3), // kovář: těžké kladivo a dlouhé zvonění
  cepel: (c, o, t) => kov(c, o, t, R(1380, 1440), .16, .95, [1, 1.58, 2.76, 3.9], .7, .2), // zbrojíř: čepel zvoní výš a déle
  plech: (c, o, t) => { kov(c, o, t, R(560, 640), .20, .26, [1, 1.71, 2.34, 3.85], .8, 0); if (Math.random() < .6) kov(c, o, t + R(.24, .3), R(600, 680), .11, .18, [1, 1.71, 2.34], .4, 0); }, // platnéř: plát jen zaduní, bije lehčeji a dvakrát
  korbel: (c, o, t) => { for (let i = 0, n = Math.random() < .4 ? 2 : 1; i < n; i++) { tone(c, o, t + i * .05, R(300, 380), 210, .5, .001, .07, 'triangle'); hiss(c, o, t + i * .05, 'bandpass', 1500, 800, 1.5, .3, .001, .04); } },
  kamen: (c, o, t) => { metal(c, o, t, R(1900, 2300), .14, .09, [1, 1.43]); hiss(c, o, t, 'bandpass', 2600, 1600, 1.6, .55, .001, .05); },
  pila: (c, o, t) => hiss(c, o, t, 'bandpass', 1500, 2300, 2.2, .35, .09, .25),
  hlina: (c, o, t) => hiss(c, o, t, 'lowpass', 1300, 380, .8, .5, .008, .13),
  srp: (c, o, t) => hiss(c, o, t, 'highpass', 3400, 5200, .8, .22, .05, .16),
  zblunk: (c, o, t) => { for (let i = 0; i < 3; i++) tone(c, o, t + i * R(.05, .09), R(340, 420), R(700, 900), .28 - i * .07, .008, .07); hiss(c, o, t, 'bandpass', 1300, 600, 1, .3, .01, .22); },
  krok: (c, o, t) => hiss(c, o, t, 'lowpass', 700, 260, .7, .3, .004, .07),
  roh: (c, o, t) => { for (const [d, l, f] of [[0, .75, 196], [.95, 1.5, 233]]) for (const [k, v, ty] of [[1, .3, 'sawtooth'], [1.004, .22, 'sawtooth'], [2, .09, 'triangle']]) { const s = c.createOscillator(), b = c.createBiquadFilter(), g = c.createGain(), T = t + d; s.type = ty; s.frequency.setValueAtTime(f * k * .93, T); s.frequency.linearRampToValueAtTime(f * k, T + .12); b.type = 'lowpass'; b.frequency.setValueAtTime(350, T); b.frequency.linearRampToValueAtTime(1100, T + .2); b.frequency.linearRampToValueAtTime(500, T + l); g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(v, T + .09); g.gain.setValueAtTime(v, T + l - .3); g.gain.linearRampToValueAtTime(0, T + l); s.connect(b).connect(g).connect(o); s.start(T); s.stop(T + l + .02); } },
  zvon: (c, o, t) => metal(c, o, t, 392, .34, 3.4, [.5, 1, 1.19, 1.56, 2, 2.67, 4.1]),
  vyhra: (c, o, t) => [[0, 392], [.16, 523], [.32, 659], [.52, 784]].forEach(([d, f]) => { tone(c, o, t + d, f, f, .26, .015, .55, 'triangle'); tone(c, o, t + d, f * 2, f * 2, .06, .01, .3); }),
  prohra: (c, o, t) => [[0, 330], [.24, 294], [.5, 220]].forEach(([d, f]) => tone(c, o, t + d, f, f * .985, .28, .03, .7, 'triangle')),
  mince: (c, o, t) => { for (let i = 0; i < 3; i++) metal(c, o, t + i * .06, R(2300, 3100), .11, .14, [1, 1.62]); },
  stavba: (c, o, t) => { BANK.tluk(c, o, t); BANK.drevo(c, o, t + .1); BANK.tluk(c, o, t + .24); },
  klik: (c, o, t) => { tone(c, o, t, 620, 430, .2, .001, .035, 'triangle'); hiss(c, o, t, 'bandpass', 2200, 1700, 1, .1, .001, .018); },
  ne: (c, o, t) => tone(c, o, t, 190, 150, .3, .004, .13, 'triangle'),
  ptak: (c, o, t) => { const f = R(2300, 4300), n = 2 + Math.floor(Math.random() * 5), up = Math.random() < .5 ? 1.25 : .8; for (let i = 0; i < n; i++) tone(c, o, t + i * R(.09, .15), f * R(.94, 1.06), f * up * R(.94, 1.06), .16, .012, R(.05, .1)); },
  sova: (c, o, t) => [[0, .22], [.36, .12], [.55, .5]].forEach(([d, l]) => tone(c, o, t + d, 372, 348, .2, .05, l)),
  cvrcek: (c, o, t) => { const f = R(4100, 4700); for (let i = 0; i < 3; i++) tone(c, o, t + i * .045, f, f, .07, .008, .025); },
  ovce: (c, o, t) => { const f = R(300, 390), s = c.createOscillator(), l = c.createOscillator(), m = c.createGain(), b = c.createBiquadFilter(), g = env(c, t, .3, .06, .6); s.type = 'sawtooth'; s.frequency.setValueAtTime(f, t); s.frequency.linearRampToValueAtTime(f * .86, t + .6); l.frequency.value = 9; m.gain.value = f * .06; l.connect(m).connect(s.frequency); b.type = 'bandpass'; b.frequency.value = 950; b.Q.value = 1.4; s.connect(b).connect(g).connect(o); s.start(t); l.start(t); s.stop(t + .72); l.stop(t + .72); },
  kohout: (c, o, t) => [[0, .1, 620, 760], [.15, .1, 700, 820], [.32, .5, 900, 560]].forEach(([d, l, f, h]) => { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = 1500; b.Q.value = .8; b.connect(o); tone(c, b, t + d, f, h, .28, .03, l, 'sawtooth'); }),
};
/** nejkratší rozestup stejného zvuku, aby se bitva nebo kovárna neslila v rachot */
const GAP = { ptak: .4, cvrcek: .1, krok: .07, kovadlina: .1, cepel: .1, plech: .1, korbel: .5, tluk: .12, drevo: .08, hlina: .15, srp: .2, kamen: .12, pila: .2, ovce: 2, kohout: 20 };

/** dílny, které je slyšet jen zblízka: čím se v nich buší */
const DILNY = { kovar: 'kovadlina', zbrojir: 'cepel', platner: 'plech' };

export class Sound {
  constructor(g) {
    this.g = g; const v = Save.pref('vol'); this.vol = v == null || !isFinite(+v) ? .7 : clamp(+v); this.on = Save.pref('snd') !== '0'; this.last = {}; this.n = 0; this.log = {}; this.scan = 0; this.bt = 3; this.P = {}; this.pust = {};
    const go = () => this.start(); for (const e of ['pointerdown', 'keydown']) addEventListener(e, go, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (this.c) document.hidden ? this.c.suspend() : this.on && this.c.resume(); });
    addEventListener('click', e => { const b = e.target.closest?.('button'); if (b) this.play(b.id === 'ok' ? 'stavba' : 'klik', .5); });
  }
  /** prohlížeč dovolí zvuk až po prvním kliknutí */
  start() {
    if (!this.on) return; if (this.c) { if (this.c.state === 'suspended' && !document.hidden) this.c.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; try { const c = this.c = new A(); this.wire(c); } catch { this.c = null; }
  }
  wire(c) {
    const m = this.m = c.createGain(), k = c.createDynamicsCompressor(); k.threshold.value = -16; k.ratio.value = 5; m.gain.value = this.vol; m.connect(k).connect(c.destination);
    const bed = (type, f, q, lfo, dep) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = nb(c); s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; if (lfo) { const l = c.createOscillator(), d = c.createGain(); l.frequency.value = lfo; d.gain.value = dep; l.connect(d).connect(b.frequency); l.start(); } s.connect(b).connect(g).connect(m); s.start(0, Math.random()); return g.gain; };
    this.wind = bed('lowpass', 330, .6, .09, 130); this.water = bed('bandpass', 850, .5, .23, 190); this.rain = bed('highpass', 1900, .3);
  }
  set(on, vol) { this.on = on; if (vol != null) this.vol = clamp(vol); Save.pref('snd', on ? '1' : '0'); Save.pref('vol', this.vol); if (on) this.start(); if (this.c) { on ? this.c.resume() : this.c.suspend(); this.m.gain.setTargetAtTime(this.vol, this.c.currentTime, .05); } }
  /** zvuk bez místa: tlačítka, hlášení */
  play(n, v = 1, pan = 0, tlum = 0) {
    const c = this.c, now = performance.now() / 1000; if (!this.on || !BANK[n] || this.n > 26 || now - (this.last[n] ?? -99) < (GAP[n] ?? .035) || v < .012) return false; this.log[n] = (this.log[n] || 0) + 1; this.last[n] = now; if (!c || c.state !== 'running') return false;
    const g = c.createGain(); g.gain.value = v; let o = g; if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -.85, .85); g.connect(p); o = p; } if (tlum) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = tlum; f.Q.value = .4; o.connect(f); o = f; } /* přes zeď */ o.connect(this.m); this.n++; BANK[n](c, g, c.currentTime + .005); setTimeout(() => { this.n--; o.disconnect(); }, n === 'zvon' ? 4200 : 3400); return true;
  }
  /** zvuk na mapě: zeslábne se vzdáleností kamery a zazní zleva nebo zprava */
  at(n, x, z, v = 1) {
    const C = this.g.cam, p = C.position, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz, p.y - this.g.world.H(x, z)); if (d > 190) return false; const e = C.matrixWorld.elements;
    return this.play(n, v / (1 + Math.pow(d / 24, 1.7)), (dx * e[0] + dz * e[2]) / Math.max(8, d) * .8);
  }
  /** ruce lidí u práce: volá se ve chvíli, kdy nástroj dopadne */
  beat(p) {
    const j = p.job?.id, n = p.pose === 'hammer' ? p.tool === 11 ? 'tluk' : DILNY[j] ? '' : j === 'kamenik' ? 'kamen' : 'tluk' : p.pose === 'chop' || p.pose === 'fell' ? 'drevo' : p.pose === 'saw' ? 'pila' : p.pose === 'reap' ? 'srp' : p.pose === 'fish' ? 'zblunk' : 'hlina';
    if (!n) { p.uder = performance.now(); return this.uvnitr(DILNY[j], p, p.in || p.job, .8); } this.at(n, p.x, p.z, .45);
  }
  /** Nahrávky se načtou, až když jsou poprvé potřeba. Rozbalené jen na 24 kHz, aby hudba nezabrala moc paměti. */
  async nahraj(jm) {
    const P = this.P[jm] ||= {}; if (P.b || P.nc) return; P.nc = 1; try { const t = (await import('./nahravky.js'))[jm], d = Uint8Array.from(atob(t), q => q.charCodeAt(0)); P.b = await new OfflineAudioContext(1, 1, 24000).decodeAudioData(d.buffer); } catch (e) { console.warn('Nahrávka se nenačetla:', jm, e); }
  }
  /** Nahrávka, která hraje dokola: v hlasitost, pan strana, lp nejvyšší propuštěný kmitočet (přes zeď). Hlasitost se mění plynule. */
  smycka(jm, { v = 0, pan = 0, lp = 15000, na = .25 } = {}) {
    const c = this.c, P = this.P[jm] ||= {}; P.v = v; if (v > 0) this.nahraj(jm); if (!c || c.state !== 'running') return; const t = c.currentTime;
    if (v > 0 && P.b && !P.s) { P.s = c.createBufferSource(); P.s.buffer = P.b; P.s.loop = true; P.g = c.createGain(); P.g.gain.value = 0; P.f = c.createBiquadFilter(); P.f.type = 'lowpass'; P.f.Q.value = .4; P.f.frequency.value = lp; P.p = c.createStereoPanner?.(); P.s.connect(P.f).connect(P.g); if (P.p) P.g.connect(P.p).connect(this.m); else P.g.connect(this.m); P.t0 = t; P.od = performance.now() / 1000 % P.b.duration; P.s.start(t, P.od); } // muzikanti hrají dál, i když je zrovna neslyšíš
    if (!P.s) return; P.g.gain.setTargetAtTime(v, t, v ? na : .5); if (v > 0) { P.ko = t; P.f.frequency.setTargetAtTime(Math.min(lp, 11500), t, .2); P.p?.pan.setTargetAtTime(clamp(pan, -.8, .8), t, .2); } else if (t - (P.ko || 0) > 4) { P.s.stop(); P.s.disconnect(); (P.p || P.g).disconnect(); P.s = null; }
  }
  /** kde v nahrávce hudba právě je (s); podle toho muzikanti hýbou rukama */
  takt() { const P = this.P.hudba, c = this.c, D = P?.b?.duration || DELKA; return P?.s && c ? (P.od + c.currentTime - P.t0) % D : performance.now() / 1000 % D; }
  strana(x, z, m = .7) { const C = this.g.cam, e = C.matrixWorld.elements, dx = x - C.position.x, dz = z - C.position.z; return (dx * e[0] + dz * e[2]) / Math.max(8, Math.hypot(dx, dz)) * m; }
  /** jak dobře je slyšet dovnitř stavby: s odkrytou střechou naplno, přes zeď jen zblízka a tlumeně, jinak vůbec */
  slyset(b) { const p = this.g.cam.position, d = Math.hypot(b.x - p.x, b.z - p.z, b.y + 1 - p.y), o = b.open != null, k = o ? clamp((75 - d) / 45) : clamp((38 - d) / 20) * .5; return { k, d, o }; }
  uvnitr(n, q, b, v) { let { k, d: d0, o } = this.slyset(b); if (!o && q.dst?.out) { o = true; k = clamp((48 - d0) / 24); } /* host na lavici před krčmou */ if (k <= 0) return false; const C = this.g.cam, p = C.position, e = C.matrixWorld.elements, dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); return this.play(n, v * k, (dx * e[0] + dz * e[2]) / Math.max(8, d) * .7, o || b.def.open ? 0 : 1500); }
  /** Kovárna buší, jen když v ní kovář opravdu kove, v krčmě je slyšet hosty a kapelu, jen když tam opravdu jsou. */
  dilny(dt) {
    this.krcma = null; const g = this.g; if (!this.on || !g.speed || g.camp?.hold) return; if ((this.dt = (this.dt || 0) - dt) <= 0) { this.dt = .5; this.blizko = g.blds.filter(b => (DILNY[b.id] || b.id === 'krcma') && !b.fire && !(b.pr < 1) && (this.slyset(b).k > 0 || this.slyset(b).d < 48)); } const L = this.blizko; if (!L?.length) return; const t = performance.now(), raid = g.camp?.raid && !g.camp.raid.over;
    for (const b of L) {
      if (DILNY[b.id]) { for (const p of g.people.list) if (p.job === b && p.in === b && p.pose === 'hammer' && p.st !== 'walk' && t - (p.uder ?? -9e3) > 1800) { p.buch = (p.buch ?? .3) - dt; if (p.buch <= 0) { p.buch = R(.86, .96); this.uvnitr(DILNY[b.id], p, b, .8); } } continue; } // za zavřenými dveřmi člověk není vidět, ale kladivo bije dál
      if (raid) continue; const H = g.people.list.filter(p => p.in === b && p.job !== b && p.st !== 'walk' && !p.hurt && !(p.cl === 0) && p.pose !== 'sleep'), n = H.length; b.host = n; const S = this.slyset(b), hr = g.deje?.kap.v(b)?.hraje; if (S.k > 0 && (n || hr) && !(this.krcma?.v > S.k)) this.krcma = { v: S.k, n, hr, pan: this.strana(b.x, b.z, .5), lp: S.o ? 15000 : 750 };
      if (!n) { b.rec = .6; continue; } if ((b.rec = (b.rec ?? .4) - dt) > 0) continue; b.rec = R(1.6, 5) * Math.max(.4, 2.5 / n); this.uvnitr('korbel', H[Math.floor(Math.random() * n)], b, .3);
    }
  }
  /** okolí: vítr, voda, oheň, ptáci přes den, cvrčci a sova v noci */
  update(dt) {
    this.dilny(dt); if ((this.kt = (this.kt || 0) - dt) <= 0) { this.kt = .15; const K = this.on && this.krcma, s = this.on && this.g.speed && !this.g.camp?.hold && this.g.deje?.kap.slavnost(); let H = K && K.hr ? K : null; if (s) { const p = this.g.cam.position, v = clamp((105 - Math.hypot(s.x - p.x, s.z - p.z, this.g.world.H(s.x, s.z) - p.y)) / 70); if (v > 0 && !(H?.v > v)) H = { v, pan: this.strana(s.x, s.z), lp: 4000 + 11000 * v }; } /* na slavnosti venku */ this.smycka('hudba', H ? { v: H.v * .42, pan: H.pan, lp: H.lp, na: .5 } : {}); this.smycka('hoste', K && K.n > 2 ? { v: K.v * .085 * clamp(K.n / 7, .4, 1), pan: K.pan, lp: Math.min(K.lp, 2600), na: .8 } : {}); }
    const g = this.g, c = this.c; if (!this.on || (this.scan -= dt) > 0) return; this.scan = .3; const h = g.hour, n = G.uNight.value, w = g.camp?.season === 3 ? 1 : 0, far = g.cur?.dist || 60, near = clamp(1.25 - far / 150), T = g.tgt || g.view, W = g.world;
    if (c && c.state === 'running') {
      const t = c.currentTime; const D = g.deje, st = D?.storm || 0; this.wind.setTargetAtTime(lerp(.05, .16, clamp(far / 220)) * (1 + w * .5 + st * 2.4), t, .8); this.rain.setTargetAtTime((D?.rain || 0) * .075 * (.5 + near * .5), t, .8); let k = 0; if (near > .05) for (let i = 0; i < 24; i++) { const a = i * TAU / 8, r = 6 + (i >> 3) * 16; if (W.H(T.x + Math.sin(a) * r, T.z + Math.cos(a) * r) < -.15) k += [.09, .045, .02][i >> 3]; } this.water.setTargetAtTime(Math.min(.24, k * .4) * near * (w ? .45 : 1), t, .7);
      let f = 0, m = 0, F = null; for (const b of g.blds) if (b.fire > 0) { const v = (.45 + .55 * clamp(b.fire)) / (1 + Math.hypot(b.x - T.x, b.z - T.z) / 30); f += v * v; if (v > m) { m = v; F = b; } } f = Math.min(1, Math.sqrt(f)); this.smycka('ohen', F && near > 0 ? { v: f * .58 * near, pan: this.strana(F.x, F.z), lp: lerp(3200, 15000, near), na: .5 } : {}); // z dálky zbude hlavně dunění
      this.k = { k, near, f };
    }
    if ((this.bt -= .3) > 0) return; const day = n < .35, a = Math.random() * TAU, q = R(12, 55), x = T.x + Math.sin(a) * q, z = T.z + Math.cos(a) * q, fight = g.camp?.raid && !g.camp.raid.over; this.bt = fight ? 4 : day ? R(1, w ? 14 : 4.5) : w ? R(9, 20) : R(.35, 1.1); if (fight || g.deje?.rain > .3) return;
    if (!day) { if (Math.random() < (w ? .5 : .03)) this.at('sova', x, z, .5); else if (!w) this.at('cvrcek', x, z, .6); return; }
    if (h > 4.8 && h < 6.6 && Math.random() < .3 && g.blds.some(b => b.id === 'statek' || b.id === 'dobytek')) return this.at('kohout', x, z, .6); const O = Math.random() < .12 && g.blds.find(b => b.id === 'ovce'); if (O) this.at('ovce', O.x, O.z, .5); else this.at('ptak', x, z, h < 9 ? .8 : .55);
  }
}
