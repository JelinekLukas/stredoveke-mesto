// Ruce na nářadí a nákladu: kloub ramene a lokte se dopočítá tak, aby dlaň opravdu ležela na násadě, kládě nebo kameni.
// Tři soustavy: „trup“ (počátek u nohou, před předklonem a otočením trupu), „nohy“ (země je y = 0) a osa nářadí (l = metry od pravé dlaně k ostří).
import { clamp, lerp, sstep } from './util.js';

export const SH = 1.4, LEN = .28, HX = [.235, .205], REACH = .555;
const { cos, sin, atan2, hypot, acos, asin } = Math;

/** ohyb paže s (0 levá strana −x, 1 pravá +x) tak, aby dlaň byla v bodě x, y, z trupu; vrací, kolik chybí */
export function reach(o, s, hx, x, y, z) {
  const dx = x - (s ? hx : -hx), dy = y - SH, back = z < -.03 && Math.abs(dx) < .2, r = back ? -hypot(dx, z) : hypot(dx, z), l = hypot(r, dy), d = clamp(l, .08, REACH + .004), e = 2 * acos(d / (2 * LEN)), f = atan2(r, -dy);
  o.A[s] = f - e / 2; o.A[s + 2] = e; o.Y[s] = back ? atan2(-dx, -z) : atan2(dx, z); return Math.max(0, l - d);
}
/** kde má postava dlaň podle úhlů; stejný výpočet jako ve shaderu, slouží testu */
export function palm(o, s, hx) { const a = o.A[s], e = a + o.A[s + 2], r = LEN * (sin(a) + sin(e)), y = SH - LEN * (cos(a) + cos(e)), Y = o.Y[s]; return [(s ? hx : -hx) + sin(Y) * r, y, cos(Y) * r]; }
/** směr osy nářadí v trupu */
export const axis = (th, ps) => [sin(ps) * cos(th), -sin(th), cos(ps) * cos(th)];
/** z polohy vůči nohám do trupu: vrátí zpátky podřep a předklon */
const back = (v, lean, dy) => { const y = v[1] - dy - .92, c = cos(lean), s = sin(lean); return [v[0], c * y + s * v[2] + .92, c * v[2] - s * y]; }, turn = (v, lean) => { const c = cos(lean), s = sin(lean); return [v[0], c * v[1] + s * v[2], c * v[2] - s * v[1]]; };

/** Obě ruce na násadě. H = pravá dlaň, th a ps = sklon a natočení násady, sep = vzdálenost levé dlaně směrem k topůrku, sl = posun nářadí v pravé dlani. */
export function grip(o, hx, H, th, ps, sep, sl = 0) {
  const d = axis(th, ps), h = [...H]; for (let i = 0; i < 4; i++) for (const s of [1, 0]) { const q = s ? 0 : sep, vx = h[0] - d[0] * q - (s ? hx : -hx), vy = h[1] - d[1] * q - SH, vz = h[2] - d[2] * q, l = hypot(vx, vy, vz); if (l > REACH) { const k = 1 - REACH / l; h[0] -= vx * k; h[1] -= vy * k; h[2] -= vz * k; } }
  reach(o, 1, hx, ...h); reach(o, 0, hx, h[0] - d[0] * sep, h[1] - d[1] * sep, h[2] - d[2] * sep); o.G = [th, ps, sl]; o.S = sep; return o;
}
/** násada zadaná horní rukou T a směrem D vůči nohám */
const stick = (o, hx, T, D, sep, sl) => { const t = back(T, o.lean, o.dy), n = hypot(...D), d = turn(D.map(v => v / n), o.lean); return grip(o, hx, t.map((v, i) => v + d[i] * sep), -asin(clamp(d[1], -1, 1)), atan2(d[0], d[2]), sep, sl); };
/** noha s: chodidlo na místě z, výška y nad zemí */
const leg = (o, s, z, y = 0) => { const h = .87 + o.dy - y, d = Math.min(.868, hypot(z, h)), e = 2 * acos(d / .87); o.L[s] = -(atan2(z, h) + e / 2); o.L[s + 2] = e; };
const mix = (a, b, u) => a.map((v, i) => lerp(v, b[i], u)), New = () => ({ A: [0, 0, 0, 0], Y: [0, 0], L: null, G: null, lean: 0, head: 0, dy: 0, tw: 0, x: 0 });

/** Nářadí, se kterým se chodí do práce na rameni, a posun v dlani */
export const CARRY = { 14: .1, 19: .2, 20: -.2, 37: .22, 38: .26 };

const WORK = {
  /** rýč: horní ruka na držadle, dolní na násadě, noha na listu, zatlačit, vypáčit, zvednout a odhodit stranou */
  dig(k, hx) {
    const t = (k * .3) % 1, dn = sstep(0, .16, t) - sstep(.3, .46, t), up = sstep(.32, .52, t) - sstep(.7, .93, t), o = New(); o.tw = (sstep(.44, .62, t) - sstep(.74, .96, t)) * .85; o.lean = .5 + dn * .12 - up * .2; o.head = .22 - up * .1; o.dy = -.07 - dn * .05; o.L = [0, 0, 0, 0]; leg(o, 0, -.16); leg(o, 1, .14 + dn * .24, dn * .15);
    let T = mix([-.12, 1.12, .3], [-.09, .94, .33], dn), D = mix([.16, -.9, .42], [.13, -.93, .33], dn); T = mix(T, [-.16, 1.06, .2], up); D = mix(D, [.3, -.45, .84], up); o.x = up > .45 && t < .7 ? 41 : 0; return stick(o, hx, T, D, .36, 0);
  },
  /** motyka: zvednout před hrudník a kopnout do země */
  hoe(k, hx) { const t = (k * .5) % 1, u = t < .6 ? sstep(0, .6, t) : Math.max(0, 1 - (t - .6) / .13), o = New(); o.lean = .42 - u * .24; o.head = .26 - u * .12; o.dy = -.04; o.L = [0, 0, 0, 0]; leg(o, 0, .16); leg(o, 1, -.16); return stick(o, hx, mix([-.1, 1.1, .24], [-.08, 1.08, .28], u), mix([.1, -.74, .66], [.08, .4, .92], u), .34, 0); },
  /** krumpáč a sekera na špalku: přes hlavu, přední ruka při nápřahu vyjede k hlavici a při úderu sjede k druhé */
  swing(k, hx, tool) { const t = (k * .6) % 1, u = t < .65 ? sstep(0, .65, t) : Math.max(0, 1 - (t - .65) / .14), P = tool === 19, o = New(); o.lean = .36 - u * .42; o.head = .16 - u * .06; o.dy = -.05; o.L = [0, 0, 0, 0]; leg(o, 0, .2); leg(o, 1, -.18); return grip(o, hx, mix([.04, 1.0, .5], [.09, 1.72, .33], u), lerp(P ? .42 : .3, -2.2, u), lerp(-.05, .12, u), lerp(.17, .34, u), lerp(.06, -.12, u)); },
  /** kácení: sekera jde do kmene z boku */
  fell(k, hx) { const t = (k * .6) % 1, u = t < .6 ? sstep(0, .6, t) : t < .65 ? 1 : Math.max(0, 1 - (t - .65) / .14), o = New(); o.tw = -.1 + u * 1.25; o.lean = .24 - u * .08; o.head = .12; o.dy = -.05; o.L = [0, 0, 0, 0]; leg(o, 0, .22); leg(o, 1, -.2); return grip(o, hx, mix([.03, 1.05, .42], [.16, 1.14, .38], u), lerp(.1, -.35, u), lerp(-.12, 1.15, u), lerp(.18, .34, u), lerp(0, -.14, u)); },
  /** vidle: nabrat a přehodit */
  fork(k, hx) { const u = .5 + .5 * sin(k * 2.2), o = New(); o.lean = .34 - u * .16; o.head = .2; o.tw = (u - .5) * .5; o.dy = -.04; o.L = [0, 0, 0, 0]; leg(o, 0, .17); leg(o, 1, -.15); return grip(o, hx, mix([.12, .98, .46], [.13, 1.14, .46], u), lerp(.62, .02, u), .5, .36, .1); },
  /** prut: spodní konec u boku, druhá ruka vpředu */
  fish(k, hx) { const t = Math.max(0, sin(k * .35) - .86) / .14, o = New(); o.lean = .02 - t * .1; o.head = .12; o.L = [-.06, .08, .04, .02]; return grip(o, hx, [.1, 1.02 + t * .1, .4], -.5 - t * .75, -.08, .25); },
  /** žínka po zádech: lazebnice stojí za kádí, jednou rukou drží rameno, druhou myje */
  wash(k, hx) { const o = New(), a = k * 2.6; o.lean = .5 + sin(k * .7) * .03; o.head = .22; o.x = 0; const l = back([-.13, .9, .4], o.lean, 0), r = back([.06 + cos(a) * .07, .83 + sin(a) * .055, .45], o.lean, 0); reach(o, 0, hx, ...l); reach(o, 1, hx, ...r); return o; },
  /** v kádi: sedí po prsa ve vodě, při mytí zad se předkloní, jinak si občas opláchne obličej */
  bath(k, hx, tool, p) { const o = New(), w = p.wz > 0 ? 1 : 0, u = w ? 0 : Math.max(0, sin(k * .5 + p.id) - .72) / .28, b = sin(k * 9) * .02 * u; o.dy = -.56; o.L = [-1.42, -1.36, .75, .62]; o.lean = w ? .24 : -.04 + u * .12; o.head = w ? .3 + sin(k * .9) * .04 : u * .3 - .06; for (const s of [0, 1]) { const e = s ? 1 : -1; reach(o, s, hx, lerp(e * .2, e * .05, u), lerp(1.12, 1.53, u) + b, lerp(.36, .19, u)); } return o; },
};
/** korbel: stojí na stole, zvedne se k ústům a nakloní */
function drink(k, hx, p) {
  const t = (k * .17 + p.id * .37) % 1, u = sstep(.08, .19, t) - sstep(.38, .5, t), l = sstep(.16, .22, t) - sstep(.35, .41, t), o = New(), tw = o.tw = (1 - u) * sin(k * .37 + p.id * 2) * .16, c = cos(tw), s = sin(tw), at = v => [c * v[0] - s * v[2], v[1], s * v[0] + c * v[2]]; o.dy = -.44; o.L = [-1.5, -1.5, 1.5, 1.5]; o.head = .05 - l * .2 + (1 - u) * sin(k * .5 + p.id) * .05;
  reach(o, 1, hx, ...at(mix([.185, 1.276, .43], [.088, 1.553 - l * .005, .215], u))); reach(o, 0, hx, ...at([-.17, 1.245, .38])); o.G = [-.1 * u - 1.0 * l, -tw, 0]; return o;
}
/** boj halapartnou oběma rukama; up = nápřah 0–1 */
function heavy(up, hx) { const o = New(); o.lean = .32 - up * .42; o.head = .05; o.dy = -.05; o.L = [-.36, .34, .3, .08]; return grip(o, hx, mix([.08, 1.06, .48], [.12, 1.66, .3], up), lerp(.1, -1.95, up), lerp(.1, -.1, up), .36, .3); }

const LOAD = {
  /** pytel leží na rameni a přes záda, obě ruce ho drží za přední konec */
  10: [[.12, 1.5, .37], [.36, 1.615, .2], .14, .06],
  /** kláda leží v těžišti na rameni, ruce shora */
  16: [[.075, 1.67, .36], [.3, 1.665, .2], .08, .02],
  /** koš za ucha */
  17: [[-.2, 1.04, .34], [.2, 1.04, .34], -.02, .04],
  /** kámen zespodu v náručí, tělo se zakloní */
  18: [[-.135, .965, .32], [.135, .965, .32], -.1, .1],
};
/** ruce při nesení nákladu; nohy a krok zůstávají */
export function haul(ld, fem) { const q = LOAD[ld]; if (!q) return null; const o = New(), hx = HX[fem ? 1 : 0]; reach(o, 0, hx, ...q[0]); reach(o, 1, hx, ...q[1]); o.lean = q[2]; o.head = q[3]; return o; }
/** pravá ruka drží nářadí přes rameno, levá se houpe s krokem */
export function shoulder(tool, fem, sw) { const o = New(), hx = HX[fem ? 1 : 0]; reach(o, 1, hx, hx - .05, 1.17, .25); o.A[0] = sw * .4; o.A[2] = .3; o.G = [-2.2, -.17, CARRY[tool]]; return o; }
/** Pohyb podle práce, nářadí a času; null = nic zvláštního, platí obyčejný postoj. */
export function work(pose, tool, k, fem, p, up) {
  const hx = HX[fem ? 1 : 0]; switch (pose) {
    case 'dig': return tool === 38 ? WORK.dig(k, hx) : null; case 'garden': return tool === 20 ? WORK.hoe(k, hx) : null; case 'chop': return tool === 19 || tool === 12 ? WORK.swing(k, hx, tool) : null;
    case 'fell': return WORK.fell(k, hx); case 'fork': case 'reap': return tool === 14 ? WORK.fork(k, hx) : null; case 'fish': return WORK.fish(k, hx); case 'wash': return WORK.wash(k, hx); case 'bath': return WORK.bath(k, hx, 0, p); case 'drink': return drink(k, hx, p); case 'heavy': return tool === 29 ? heavy(up, hx) : null;
  } return null;
}
