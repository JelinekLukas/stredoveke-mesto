// Život lidí: věk, rodiny, svatby, děti, škola, stáří, pohřby a kronika sídla.
import * as THREE from 'three';
import { Geo } from './kit.js';
import { clamp, TAU } from './util.js';

/** kde pracují jen ženy */
export const WOMEN = new Set(['lazne']);
/** Každé ráno zestárne člověk o rok. Dospělý je od ADULT, od OLD už nepracuje. */
export const ADULT = 14, OLD = 60, BABY = 2, PUPIL = 6, WED = [17, 48], MOTHER = [17, 42], KIDS = 4, CLASS = 12, WALK = 110;
const frac = v => v - Math.floor(v), hash = (id, n) => frac(Math.sin(id * 91.7 + n * 47.3) * 24634.6345);
/** věk, ve kterém člověk zemře stářím: 62 až 76 let, nejčastěji kolem 69 */
export const lifespan = id => 62 + Math.floor((hash(id, 1) + hash(id, 2)) / 2 * 15);
/** výška postavy podle věku proti dospělému */
const TALL = [[0, .34], [2, .5], [5, .63], [8, .74], [11, .84], [14, .94], [17, 1]];
export const tall = a => { for (let i = 1; i < TALL.length; i++) if (a < TALL[i][0]) { const [a0, h0] = TALL[i - 1], [a1, h1] = TALL[i]; return h0 + (h1 - h0) * (a - a0) / (a1 - a0); } return 1; };
/** 0 dítě, 1 dospělý, 2 starý */
export const stageOf = a => a < ADULT ? 0 : a < OLD ? 1 : 2;
export const years = a => { a = Math.floor(a); return a < 1 ? 'miminko' : a === 1 ? '1 rok' : a > 1 && a < 5 ? `${a} roky` : `${a} let`; };
/** nevěsta: věnec a světlé šaty */
const BRIDE = [18, new THREE.Color('#e6dcc0'), new THREE.Color('#c9b98a')];
/** nastaví podobu a sílu podle věku */
export function grow(p, a) { p.ag = a; p.cl = stageOf(a); p.kb ??= p.k; p.k = p.kb * tall(a) * (a > 66 ? .97 : 1); p.vis = null; }

// příjmení v mužské a ženské podobě
const SUR = 'Vrba/Vrbová Kolář/Kolářová Dub/Dubová Holub/Holubová Beran/Beranová Sýkora/Sýkorová Kos/Kosová Hájek/Hájková Mlynář/Mlynářová Potok/Potoková Skála/Skálová Zeman/Zemanová Bednář/Bednářová Liška/Lišková Zajíc/Zajícová Vlček/Vlčková Buk/Buková Jelen/Jelenová Lípa/Lípová Kadlec/Kadlecová Hrnčíř/Hrnčířová Tesař/Tesařová Mráz/Mrázová Sokol/Sokolová Kučera/Kučerová Louka/Louková Krejčí/Krejčí Rybář/Rybářová Hora/Horová Javor/Javorová Ptáček/Ptáčková Koval/Kovalová Pivoňka/Pivoňková Novosad/Novosadová Brázda/Brázdová Hruška/Hrušková Slavík/Slavíková Kopřiva/Kopřivová Medek/Medková Chmel/Chmelová Straka/Straková Vávra/Vávrová Žito/Žitová Kovařík/Kovaříková'.split(' ').map(s => s.split('/'));
export const surOf = (i, fem) => SUR[i % SUR.length][fem ? 1 : 0];
export const SURS = SUR.length;
export const full = p => p.sur == null ? p.name : `${p.name} ${surOf(p.sur, p.fem)}`;
const kin = (a, b) => a.mom === b.id || a.dad === b.id || b.mom === a.id || b.dad === a.id || (a.mom && a.mom === b.mom) || (a.dad && a.dad === b.dad);
export const mateOf = (p, L) => p.mate ? L.find(q => q.id === p.mate && !q.bye) || null : null;
export const kidsOf = (p, L) => L.filter(q => (q.mom === p.id || q.dad === p.id) && !q.bye).sort((a, b) => b.ag - a.ag);

/** Kdo spí na které posteli: páry na dvoulůžku, ostatní na zbylých. */
export function berths(h, L) {
  const S = h.proto.spots.filter(s => s.pose === 'sleep'), H = L.filter(p => p.home === h && !p.bye).sort((a, b) => a.id - b.id), M = new Map(), free = new Set(S), take = (p, s) => { if (s) { M.set(p, s); free.delete(s); } };
  for (const p of H) { const m = !M.has(p) && mateOf(p, H); if (!m || M.has(m)) continue; const t = [...free].filter(s => s.two); if (t.length > 1) { take(p, t[0]); take(m, t[1]); } }
  for (const p of H) if (!M.has(p)) take(p, [...free].sort((a, b) => (a.two ? 1 : 0) - (b.two ? 1 : 0))[0]); return M;
}
/** Volné stavění: v každém domě rodina, která nestárne. */
export function household(h, L) {
  const H = L.filter(p => p.home === h), r = n => hash(h.uid, n), [a, b] = [H.find(p => !p.fem), H.find(p => p.fem)], s = Math.floor(r(0) * SURS); if (H.every(p => p.ag != null)) return;
  H.forEach((p, i) => { if (p.ag != null) return; p.sur = s; if (p === a || p === b) { grow(p, 24 + Math.floor(r(1) * 18) + (p === a ? 2 : 0)); if (a && b) p.mate = (p === a ? b : a).id; } else if (a && b && r(i + 3) < .6) { grow(p, 3 + Math.floor(r(i + 9) * 10)); p.mom = b.id; p.dad = a.id; } else { p.sur = Math.floor(r(i + 5) * SURS); grow(p, r(i + 7) < .25 ? 63 : 18 + Math.floor(r(i + 8) * 30)); } });
}

export class Family {
  constructor(C, d) { this.C = C; this.g = C.g; this.log = d?.log || []; this.dead = d?.dead || []; this.todo = d?.todo || []; this.births = d?.births || 0; this.weds = d?.weds || 0; this.lost = d?.lost || 0; this.ev = null; this.pupils = new Map(); this.ct = 0; }
  data() { return { log: this.log, dead: this.dead, todo: this.todo, births: this.births, weds: this.weds, lost: this.lost }; }
  get L() { return this.g.people.list; }
  get live() { return this.L.filter(p => !p.bye); }
  by(id) { return id ? this.L.find(p => p.id === id && !p.bye) || null : null; }
  /** kolik je dětí, dospělých a starých */
  count() { const n = [0, 0, 0]; for (const p of this.L) if (!p.bye) n[p.cl ?? 1]++; return n; }
  /** Zápis do kroniky: k = r rodina, s sídlo. ids = koho se týká. */
  write(k, text, ids = []) { this.log.push([this.C.day, k, text, ...(ids.length ? [ids] : [])]); if (this.log.length > 420) { const i = this.log.findIndex(e => e[1] === 'r'); this.log.splice(Math.max(0, i), 1); } this.g.dirtySave = true; }
  // ------------------------------------------------ kdo je kdo
  /** nový dospělý, který přišel zvenku */
  arrive(p, a) { grow(p, a ?? 16 + Math.floor(this.C.r() * 17)); p.sur = this.surname(); p.since = this.C.day; return p; }
  /** příjmení, které tu zatím má nejmíň lidí */
  surname() { const n = Array(SURS).fill(0); for (const p of this.L) if (p.sur != null) n[p.sur]++; let m = 1e9, B = []; n.forEach((v, i) => { if (v < m) { m = v; B = []; } if (v === m) B.push(i); }); return B[Math.floor(this.C.r() * B.length)]; }
  /** spojí dva lidi bez obřadu: přišli už jako manželé */
  pair(a, b) { a.mate = b.id; b.mate = a.id; const m = a.fem ? b : a, f = a.fem ? a : b; f.sur = m.sur; }
  /** První osadníci, nebo lidé ze starší uložené hry: dostanou věk, příjmení a část z nich i partnera. */
  seed(L, share = .5) {
    const N = L.filter(p => p.ag == null); for (const p of N) { this.arrive(p, 17 + Math.floor(hash(p.id, 5) * (share < 1 ? 14 : 26))); p.since = 0; }
    const B = new Map(); for (const p of N) if (!p.mate) (B.get(p.home) || B.set(p.home, []).get(p.home)).push(p); for (const H of B.values()) { const M = H.filter(p => !p.fem), F = H.filter(p => p.fem), n = Math.min(M.length, F.length); for (let i = 0; i < n; i++) if (n > 2 ? i < n * share : hash(M[i].id, 6) < share) { this.pair(M[i], F[i]); F[i].ag = clamp(M[i].ag - 2, 17, 40); grow(F[i], F[i].ag); } }
  }
  // ------------------------------------------------ bydlení
  occupied() { const n = new Map(); for (const p of this.L) if (!p.bye && p.home) n.set(p.home, (n.get(p.home) || 0) + 1); return n; }
  minors(p) { return this.L.filter(q => !q.bye && q.cl === 0 && (q.mom === p.id || q.dad === p.id)); }
  /** pár, který ještě může mít děti */
  fertile(f) { if (!f.fem || f.bye || f.ag < MOTHER[0] || f.ag > MOTHER[1]) return null; const m = mateOf(f, this.L); return m && m.home === f.home && this.minors(f).length < KIDS ? m : null; }
  /** Postele, které si rodiny drží pro děti: přistěhovalci je neobsadí. */
  kept() { const M = new Map(); for (const f of this.L) if (this.fertile(f) && this.minors(f).length < 2) M.set(f.home, (M.get(f.home) || 0) + 1); return M; }
  /** páry, které chtějí dítě, ale mají plný dům */
  waiting() { const O = this.occupied(); return this.live.filter(f => this.fertile(f) && this.minors(f).length < 2 && ((O.get(f.home) || 0) >= f.home.def.home || f.home.id === 'tabor')).length; }
  /** podnájemník, který by se mohl přestěhovat, aby páru uvolnil postel pro dítě */
  lodger(f) { const m = this.by(f.mate); return this.L.find(q => !q.bye && q !== f && q !== m && q.home === f.home && q.cl === 1 && !this.by(q.mate) && !kin(q, f) && !(m && kin(q, m)) && !this.minors(q).length) || null; }
  /** volné postele, které zrovna nedrží konkrétní rodina */
  spare() { const K = this.kept(), o = []; for (const h of this.C.beds()) { const k = K.get(h) || 0; if (k) K.set(h, k - 1); else o.push(h); } return o; }
  /** Volná místa pro nové lidi. Pár postelí zbude podnájemníkům, kteří ustoupí dětem. */
  room() { const o = this.spare(), n = this.live.length; if (n < 14 || !o.length) return o; const O = this.occupied(), H = new Set(); for (const f of this.live) if (this.fertile(f) && this.minors(f).length < 2 && f.home.id !== 'tabor' && (O.get(f.home) || 0) >= f.home.def.home && this.lodger(f)) H.add(f.home); return o.slice(Math.min(H.size, 3)); }
  homes() { return this.g.blds.filter(b => b.def.home && b.id !== 'tabor' && this.C.done(b)); }
  move(p, h) { if (p.home === h) return; p.home = h; if (p.st !== 'walk') p.t = Math.min(p.t, 1); }
  /** Dům, kam se vejde celá skupina G; spare = kolik má zbýt volných míst navíc. */
  nest(G, spare = 0) { const O = this.occupied(); let b = null, m = -1e9; for (const h of this.homes()) { const f = h.def.home - (O.get(h) || 0) + G.filter(p => p.home === h).length - G.length; if (f < spare) continue; const v = Math.min(f, 2) * 30 + (G.some(p => p.home === h) ? 25 : 0) - Math.hypot(h.x - G[0].home.x, h.z - G[0].home.z) * .1; if (v > m) { m = v; b = h; } } return b; }
  /** Když není volný dům, vymění si místo se svobodným, který bydlí u jednoho z nich. */
  swap(a, b) { for (const [u, v] of [[a, b], [b, a]]) { if (u.home.id === 'tabor') continue; const x = this.L.find(q => !q.bye && q !== u && q.home === u.home && q.cl === 1 && !q.mate && !kin(q, u) && !this.minors(q).length); if (x) { const h = v.home; this.move(v, u.home); this.move(x, h); return true; } } return false; }
  /** ráno se rodiny přestěhují k sobě a do většího, dospělé děti do svého */
  settle() {
    const L = this.live; let n = 3; for (const p of L) { const m = mateOf(p, L); if (!m || p.id > m.id || p.home === m.home) continue; const G = [p, m, ...new Set([...this.minors(p), ...this.minors(m)])], h = this.nest(G); if (h) for (const q of G) this.move(q, h); else this.swap(p, m); }
    for (const p of L) if (p.cl === 0) { const e = this.by(p.mom) || this.by(p.dad); if (e && e.home !== p.home && this.nest([p]) && (this.occupied().get(e.home) || 0) < e.home.def.home) this.move(p, e.home); }
    for (const f of L) { if (n <= 0) break; if (!this.fertile(f) || (this.occupied().get(f.home) || 0) < f.home.def.home) continue; const x = this.lodger(f), h = x && this.spare().find(h => h !== f.home); if (h) { this.move(x, h); n--; } } // podnájemník uvolní postel pro dítě
    for (const f of L) { if (n <= 0) break; const m = this.fertile(f); if (!m || (this.occupied().get(f.home) || 0) < f.home.def.home) continue; const G = [f, m, ...new Set([...this.minors(f), ...this.minors(m)])], h = this.nest(G, 1); if (h && h !== f.home) { for (const q of G) this.move(q, h); n--; } }
    for (const p of L) { if (n <= 0) break; if (p.cl !== 1 || p.mate || !L.some(q => (q.id === p.mom || q.id === p.dad) && q.home === p.home) || (this.occupied().get(p.home) || 0) < p.home.def.home) continue; const F = this.spare().filter(h => h !== p.home); if (F.length) { this.move(p, F[0]); n--; } }
  }
  // ------------------------------------------------ běh života
  /** Nový den: všichni zestárnou o rok. news = řádky ranní zprávy. */
  morning(news) {
    const C = this.C, L = this.live, say = [], N = p => full(p);
    for (const p of L) { const o = p.cl; grow(p, p.ag + 1); p.em = Math.abs(p.em || 0) < 2 ? 0 : p.em * .5; if (o === 0 && p.cl === 1) { this.write('r', `${N(p)} je dospěl${p.fem ? 'á' : 'ý'} a hledá si práci${p.edu >= 1 ? '. Má za sebou školu' : ''}.`, [p.id]); say.push(`${p.name} dospěl${p.fem ? 'a' : ''}.`); } if (o === 1 && p.cl === 2) { const j = p.job?.def.job; if (p.job && C.mil(p)) C.back_(p); p.pin = 0; this.write('r', `${N(p)} už nepracuje a odpočívá${j ? `. Naposledy: ${j}` : ''}.`, [p.id]); if (j) say.push(`${p.name} (${j}) už nepracuje, ${p.fem ? 'je jí' : 'je mu'} ${years(p.ag)}.`); } }
    for (const p of L) if (p.ag >= lifespan(p.id) && !p.down && !(C.raid && !C.raid.over)) { this.die(p, 'stáří'); say.push(`Zemřel${p.fem ? 'a' : ''} ${N(p)}, ${years(p.ag)}.`); }
    this.settle(); this.births_(say); this.match(); if (say.length) news.push(say.length > 3 ? say.slice(0, 3).join(' ') + ` A další: ${say.length - 3}, najdeš je v kronice.` : say.join(' '));
  }
  births_(say) {
    const C = this.C, O = this.occupied(); if (C.days < 1.6 && C.day > 1) return; for (const f of this.live) { const m = this.fertile(f); if (!m || f.home.id === 'tabor' || (O.get(f.home) || 0) >= f.home.def.home || (f.lb != null && C.day - f.lb < 4) || Math.min(f.h ?? 60, m.h ?? 60) < 48 || C.r() > .42) continue; O.set(f.home, (O.get(f.home) || 0) + 1); const p = this.born(f, m); say.push(`${f.name} a ${m.name} mají ${p.fem ? 'dceru' : 'syna'}: ${p.name}.`); }
  }
  born(f, m) { const P = this.L, boys = P.filter(p => !p.fem).length, fem = this.C.r() < clamp(.5 + (boys * 2 - P.length) / P.length * .8, .2, .8) ? 1 : 0, p = this.g.people.add(f.home, fem, 0); grow(p, 0); Object.assign(p, { sur: m.sur, mom: f.id, dad: m.id, since: this.C.day, nat: 1, f: 1, h: 70, em: 0, edu: 0 }); f.lb = this.C.day; this.births++; this.g.people.cot(p); for (const q of [f, m]) q.em = Math.max(q.em || 0, 0) + 10; this.write('r', `Narodil${fem ? 'a' : ''} se ${full(p)}. Rodiče: ${f.name} a ${m.name}.`, [p.id, f.id, m.id]); return p; }
  /** Najde dvojici, která se má ráda a má kde bydlet, a naplánuje svatbu. */
  match() {
    const C = this.C, S = this.live.filter(p => p.cl === 1 && !this.by(p.mate) && p.ag >= WED[0] && p.ag <= WED[1] && !p.arr && !p.hurt && (p.h ?? 60) > 45 && !(p.wid > C.day) && !this.todo.some(t => t.a === p.id || t.b === p.id)); let n = 1 + Math.floor(C.pop / 50) - this.todo.length;
    const M = S.filter(p => !p.fem).sort((a, b) => b.ag - a.ag), F = new Set(S.filter(p => p.fem)); for (const m of M) { if (n <= 0) break; let b = null, d = 1e9; for (const f of F) { const y = m.ag - f.ag; if (y < -7 || y > 13 || kin(m, f)) continue; const e = Math.hypot(m.home.x - f.home.x, m.home.z - f.home.z) * .5 + Math.abs(y - 2) * 6 + (m.job && m.job === f.job ? -25 : 0); if (e < d) { d = e; b = f; } } if (!b || C.r() > .6) continue; if (!this.nest([m, b, ...this.minors(m), ...this.minors(b)]) && !(m.home.id !== 'tabor' || b.home.id !== 'tabor')) continue; F.delete(b); n--; this.todo.push({ k: 'svatba', a: m.id, b: b.id }); }
  }
  wed(a, b) { const m = a.fem ? b : a, f = a.fem ? a : b, was = full(f); this.pair(m, f); const G = [m, f, ...new Set([...this.minors(m), ...this.minors(f)])], h = this.nest(G); if (h) for (const q of G) this.move(q, h); else this.swap(m, f); this.weds++; for (const q of G) q.em = Math.max(q.em || 0, 0) + 12; for (const q of [m, f]) for (const e of [this.by(q.mom), this.by(q.dad)]) if (e) e.em = (e.em || 0) + 6; this.write('r', `Svatba: ${full(m)} a ${was}.`, [m.id, f.id]); this.g.ui.hint(`${m.name} a ${f.name} jsou manželé.`); }
  /** Konec života. Blízcí truchlí a chystá se pohřeb. */
  die(p, how) {
    const g = this.g, C = this.C, near = [this.by(p.mate), this.by(p.mom), this.by(p.dad), ...kidsOf(p, this.L)].filter(Boolean); C.back_(p); p.bye = 1; p.gone = 1; p.st = 'gone'; g.people.list = g.people.list.filter(q => q !== p); if (this.ev && (this.ev.a === p.id || this.ev.b === p.id)) this.stop(1); this.todo = this.todo.filter(t => t.a !== p.id && t.b !== p.id);
    this.lost++; this.dead.push({ i: p.id, n: p.name, s: p.sur, f: p.fem ? 1 : 0, a: Math.floor(p.ag ?? 30), d: C.day, m: p.mom || 0, t: p.dad || 0, w: p.mate || 0, h: how }); if (this.dead.length > 160) this.dead.shift(); for (const q of near) { q.em = Math.min(q.em || 0, 0) - 14; if (q.mate === p.id) { q.mate = 0; q.wid = C.day + 4; } }
    this.write('r', `Zemřel${p.fem ? 'a' : ''} ${full(p)}, ${years(p.ag ?? 30)}${how === 'stáří' ? '' : `, ${how}`}.${p.nat ? '' : p.since ? ` Přišel${p.fem ? 'a' : ''} ${p.since + 1}. den.` : ` Patřil${p.fem ? 'a' : ''} k prvním osadníkům.`}`, [p.id, ...near.map(q => q.id)]); this.todo.push({ k: 'pohreb', a: p.id }); g.dirtySave = true;
  }
  /** Kdo odchází ze sídla, bere s sebou partnera a malé děti. */
  leave(p) { const G = [p], m = this.by(p.mate); if (m) G.push(m); for (const q of [...G]) for (const k of this.minors(q)) if (!G.includes(k)) G.push(k); for (const q of G) this.C.bye(q); this.write('r', G.length > 1 ? `Odstěhovala se rodina: ${G.map(full).join(', ')}.` : `Odešel${p.fem ? 'a' : ''} ${full(p)}.`, G.map(q => q.id)); return G; }
  // ------------------------------------------------ svatby a pohřby
  /** místo obřadu: kostel, jinak kříž nebo dům; pro pohřeb hřbitov */
  place(k, p) { const C = this.C, B = this.g.blds.filter(b => C.done(b) && !b.fire), near = L => L.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0], b = k === 'pohreb' ? near(B.filter(b => b.id === 'hrbitov')) : (C.stage >= 4 && B.find(b => b.id === 'katedrala')) || near(B.filter(b => b.id === 'kostel' || b.id === 'kostelik')) || near(B.filter(b => b.id === 'kriz')) || p.home; return b || null; }
  start(t) {
    const C = this.C, P = this.g.people, a = t.k === 'svatba' ? this.by(t.a) : this.dead.find(d => d.i === t.a), b = t.k === 'svatba' ? this.by(t.b) : null; if (!a || (t.k === 'svatba' && (!b || a.mate || b.mate))) return this.drop(t);
    const kinL = t.k === 'svatba' ? [a, b].flatMap(p => [this.by(p.mom), this.by(p.dad), ...this.L.filter(q => kin(q, p))]) : [this.by(a.w), this.by(a.m), this.by(a.t), ...this.L.filter(q => q.mom === a.i || q.dad === a.i || (a.m && q.mom === a.m))], at = this.place(t.k, a.home ? a : kinL.find(Boolean) || C.g.blds.find(q => q.def.home) || { x: 0, z: 0 });
    if (!at) { if (C.rank >= 1) { for (const q of kinL) if (q) q.em = (q.em || 0) - 10; this.write('r', `Sídlo nemá hřbitov, ${full({ name: a.n, sur: a.s, fem: a.f })} odpočívá na louce za domy.`, [a.i]); this.g.ui.hint('Zemřelého pohřbili na louce. Lidem chybí hřbitov.', 1); } return this.drop(t); }
    const yard = at.id === 'hrbitov', [ox, oz] = P.door(at, 1), ux = Math.sin(at.ry), uz = Math.cos(at.ry), cx = yard ? at.x + ux * 1.1 : ox + ux * 1.2, cz = yard ? at.z + uz * 1.1 : oz + uz * 1.2, ry = at.ry + Math.PI, S = (r, f) => ({ x: cx + ux * f + Math.cos(at.ry) * r, z: cz + uz * f - Math.sin(at.ry) * r, ry });
    const E = this.ev = { ...t, t: 0, s: 0, at, x: cx, z: cz, ry, who: [], priest: null }, free = q => q && !q.bye && !q.hurt && !q.arr && !q.war && !q.ff && q.ag >= BABY && !E.who.includes(q); const put = (q, s, pose) => { q.ev = { ...s, pose, go: 0 }; E.who.push(q); if (!q.cg && !q.raw && q.st !== 'walk') { q.after = null; q.t = Math.min(q.t, .5); } };
    if (t.k === 'svatba') { put(a, { ...S(-.42, 0), ry: ry - .5 }, 'stand'); put(b, { ...S(.42, 0), ry: ry + .5 }, 'stand'); (a.fem ? a : b).ev.look = BRIDE; }
    const pr = this.L.find(q => !q.bye && ['kostel', 'kostelik'].includes(q.job?.id)); if (free(pr)) { put(pr, { ...S(0, yard ? -1.2 : -1.1), ry: ry + Math.PI }, 'talk'); }
    const W = kinL.filter(free).filter((q, i, A) => A.indexOf(q) === i).slice(0, 9), O = this.L.filter(q => free(q) && !W.includes(q) && (!q.job || q.cl !== 1) && q.home && Math.hypot(q.x - cx, q.z - cz) < 75).slice(0, Math.max(0, 9 - W.length)), Q = [...W, ...O], cap = yard ? 3 : 4; Q.forEach((q, i) => { const row = Math.floor(i / cap), n = Math.min(cap, Q.length - row * cap); put(q, S((i % cap - (n - 1) / 2) * 1.05 + (row & 1 ? .3 : 0), (yard ? 2.3 : 1.7) + row * 1.05), t.k === 'svatba' ? 'cheer' : 'mourn'); });
    if (t.k === 'pohreb') this.coffin(E); return E;
  }
  drop(t) { this.todo = this.todo.filter(q => q !== t && !(q.k === t.k && q.a === t.a)); this.ev = null; }
  coffin(E) {
    if (!this.box) { const g = new Geo(77); g.at(0, 0, 0, Math.PI / 2, () => { for (const x of [-.6, .6]) g.box(x, 0, 0, .09, .34, .7, 'timber', .8); g.poly && g.box(0, .34, 0, 1.85, .34, .56, 'planks', .78, { grain: 'x', skip: '' }); g.box(0, .68, 0, 1.75, .07, .42, 'planks', .7, { grain: 'x' }); g.box(0, .752, 0, 1.0, .02, .07, 'plain', '#d9cfae'); g.box(-.2, .753, 0, .07, .02, .34, 'plain', '#d9cfae'); }); this.box = new THREE.Mesh(g.build(), this.g.mat); this.box.castShadow = this.box.receiveShadow = true; }
    this.box.position.set(E.x, this.g.world.W(E.x, E.z), E.z); this.box.rotation.y = E.ry + Math.PI / 2; this.g.scene.add(this.box); this.g.shadowDirty = true;
  }
  stop(cancel) { const E = this.ev; if (!E) return; this.ev = null; for (const q of E.who) { q.ev = null; if (!q.war && q.st !== 'walk') q.t = Math.min(q.t, 1); } if (this.box) this.g.scene.remove(this.box); if (cancel && (E.k === 'pohreb' || (this.by(E.a) && this.by(E.b)))) return; this.drop({ k: E.k, a: E.a }); }
  /** průběh obřadu: sejdou se, chvíli stojí a pak se rozejdou */
  tick(dt, hour) {
    const C = this.C; if ((this.ct -= dt) < 0) { this.ct = 5; this.classes(); }
    const E = this.ev, war = C.raid && !C.raid.over; if (!E) { if (!war && this.todo.length && hour > 9 && hour < 15.5 && !(C.rw && C.rw.day === C.day)) this.start(this.todo.find(t => t.k === 'pohreb') || this.todo[0]); return; } if (war) return this.stop(1);
    E.t += dt; if (!E.s) { const M = E.k === 'svatba' ? E.who.slice(0, 2) : E.who.filter(q => q.ev?.pose === 'mourn'), here = M.filter(q => q.ev?.on).length; if (here >= M.length * (E.k === 'svatba' ? 1 : .7) || E.t > 110) { E.s = 1; E.t = 0; this.g.snd?.play('zvon', E.k === 'svatba' ? .5 : .3); } return; }
    if (E.t < 24) return; const a = this.by(E.a), b = this.by(E.b); if (E.k === 'svatba' && a && b) this.wed(a, b); if (E.k === 'pohreb') { const d = this.dead.find(q => q.i === E.a); if (d) { d.g = E.at.uid; this.write('r', `Pohřeb: ${full({ name: d.n, sur: d.s, fem: d.f })}.`, [d.i]); } for (const q of E.who) if (q.em < 0) q.em *= .6; } this.stop();
  }
  // ------------------------------------------------ škola
  /** rozdělí děti do škol v dochozí vzdálenosti */
  classes() { const C = this.C, M = this.pupils = new Map(); for (const b of this.g.blds) if (b.id === 'skola' && C.done(b) && !b.off && !b.fire && this.L.some(p => p.job === b && !p.hurt)) { const K = this.L.filter(p => !p.bye && p.cl === 0 && p.ag >= PUPIL && !M.has(p) && p.home && Math.hypot(p.home.x - b.x, p.home.z - b.z) < WALK).sort((a, c) => c.ag - a.ag || a.id - c.id).slice(0, CLASS); K.forEach((p, i) => M.set(p, { b, i })); } }
  /** děti ve školním věku a kolik z nich do školy chodí */
  school() { let n = 0; for (const p of this.L) if (!p.bye && p.cl === 0 && p.ag >= PUPIL) n++; return [this.pupils.size, n]; }
  learn(p, dt) { if (!(p.edu >= 1)) { p.edu = Math.min(1, (p.edu || 0) + dt / 420); if (p.edu >= 1) this.write('r', `${full(p)} se ve škole naučil${p.fem ? 'a' : ''} číst a počítat.`, [p.id]); } }
  /** o kolik déle trvá práce staršímu a o kolik kratší je po škole */
  pace(p) { return (p.ag > 50 ? 1.12 : 1) * (1 - .15 * (p.edu >= 1 ? 1 : 0)); }
}
