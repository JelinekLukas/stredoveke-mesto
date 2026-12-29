// Sousední páni: každý má svou povahu, něco mu přebývá a něco mu chybí. Podle toho, jak se k nim hráč chová, pomáhají, nebo škodí.
import { RES, PRICE as CENY, SD } from './camp.js';
/** cena zboží; mouka se na trhu neprodává, tak se počítá jako obilí */
const PRICE = { ...CENY, mouka: CENY.mouka ?? CENY.obili };
import { ask, food, eat, tour, later } from './udalosti.js';
import { ceny } from './vysady.js';
import { clamp } from './util.js';
import { Raid } from './raid.js';
import { mixOf, mixText } from './foes.js';
import { full } from './family.js';

/**
 * n jméno a jeho pády (kdo, koho, komu, s kym), t povaha jednou větou, znak erb, ma čeho má dost, chce co mu chybí,
 * dar = jak ho potěší [groše, zboží, meč], muzi = kolik mužů pošle na pomoc, boj = jak rychle sáhne ke zbrani, zdravi = co řekne při prvním setkání
 */
export const PANI = {
  kupec: { n: 'Mikuláš z Olešné', koho: 'Mikuláše z Olešné', komu: 'Mikulášovi z Olešné', kym: 'Mikulášem z Olešné', sidlo: 'Olešná', fem: 0, ag: 52, t: 'Bohatý obchodník. Všechno přepočítává na groše a dary v penězích ho potěší nejvíc.', znak: { d: 'cele', a: 'zelena', b: 'zelena', z: 'vahy', c: 'zlata', n: 1 }, cb: '#3d2c1c', ma: ['nastroje', 'pivo'], chce: ['drevo', 'maso'], dar: [1.6, 1, .6], muzi: 2, boj: .6, zdravi: 'Dobrý soused je ten, se kterým se dá vydělat. Tak uvidíme.' },
  valecnice: { n: 'Kunhuta ze Skály', koho: 'Kunhutu ze Skály', komu: 'Kunhutě ze Skály', kym: 'Kunhutou ze Skály', sidlo: 'Skála', fem: 1, ag: 38, t: 'Hrdá válečnice. Peníze bere jako urážku, váží si dobrých zbraní a odvahy.', znak: { d: 'cele', a: 'cerna', b: 'cerna', z: 'mece', c: 'stribrna', n: 1 }, cb: '#6a1f1c', ma: ['kamen', 'nastroje'], chce: ['chleb', 'pivo'], dar: [-.7, 1, 2], muzi: 4, boj: 1.4, zdravi: 'Slyším, že tu někdo staví. Doufám, že to umíte i ubránit.' },
  opat: { n: 'Opat Prokop', koho: 'opata Prokopa', komu: 'opatu Prokopovi', kym: 'opatem Prokopem', sidlo: 'klášter na Vršku', fem: 0, ag: 63, t: 'Zbožný a trpělivý. Staví klášter, zbraně v daru nechce a křivdu odpouští rychleji než ostatní.', znak: { d: 'cele', a: 'stribrna', b: 'stribrna', z: 'dvojkriz', c: 'cervena', n: 1 }, ca: '#d9d3c2', cb: '#3a332b', ma: ['pivo', 'mouka'], chce: ['kamen', 'ryby'], dar: [1.1, 1.3, -.5], muzi: 2, boj: .4, zdravi: 'Pokoj vašemu domu. Kdo pomáhá, tomu bude pomoženo.' },
  intrikanka: { n: 'Eliška z Liščína', koho: 'Elišku z Liščína', komu: 'Elišce z Liščína', kym: 'Eliškou z Liščína', sidlo: 'Liščín', fem: 1, ag: 44, t: 'Lstivá a výřečná. Ráda štve sousedy proti sobě a na vlastní prospěch nezapomíná.', znak: { d: 'cele', a: 'fialova', b: 'fialova', z: 'liska', c: 'zlata', n: 1 }, cb: '#2a2230', ma: ['ryby', 'obili'], chce: ['pivo', 'nastroje'], dar: [1.2, 1, .8], muzi: 3, boj: 1, zdravi: 'Těší mě. O zdejších lidech toho vím hodně, stačí se zeptat.' },
  rytir: { n: 'Vítek z Rákosí', koho: 'Vítka z Rákosí', komu: 'Vítkovi z Rákosí', kym: 'Vítkem z Rákosí', sidlo: 'Rákosí', fem: 0, ag: 29, t: 'Chudý, ale věrný rytíř. Málo má a hodně potřebuje. Pomoc nikdy nezapomene.', znak: { d: 'cele', a: 'modra', b: 'modra', z: 'kohout', c: 'stribrna', n: 1 }, cb: '#5a4a3a', ma: ['ryby', 'drevo'], chce: ['obili', 'nastroje'], dar: [.9, 1.4, 1.6], muzi: 3, boj: .7, zdravi: 'Mám děravou střechu a jednoho koně, ale slovo držím.' },
  lovec: { n: 'Ota z Hlubočin', koho: 'Otu z Hlubočin', komu: 'Otovi z Hlubočin', kym: 'Otou z Hlubočin', sidlo: 'Hlubočiny', fem: 0, ag: 47, t: 'Lovec a samotář. Nemá rád hluk a kácení, groše ho nezajímají.', znak: { d: 'cele', a: 'zlata', b: 'zlata', z: 'parohy', c: 'cerna', n: 1 }, cb: '#3a3a28', ma: ['maso', 'drevo'], chce: ['chleb', 'kamen'], dar: [.4, 1.3, .9], muzi: 3, boj: .9, zdravi: 'Můj les končí u potoka. Dokud to budete vědět, budeme spolu vycházet.' },
};
const POLE = { zlata: '#c9962c', stribrna: '#d5d2c6', cervena: '#8f2620', modra: '#2b4f86', zelena: '#2f6438', fialova: '#5f2f60', cerna: '#2b2a2e' };
for (const p of Object.values(PANI)) p.ca ??= POLE[p.znak.a];
/** meze vztahu: [od, název, značka] */
export const VZTAH = [[55, 'spojenec', 'sp'], [20, 'přátelský', 'pr'], [-15, 'klidný', ''], [-50, 'nevraživý', 'ne'], [-101, 'nepřítel', 'zl']];
export const vztah = r => VZTAH.find(v => r >= v[0]);
const Up = s => s[0].toUpperCase() + s.slice(1), sgn = n => (n < 0 ? '−' : '+') + Math.abs(Math.round(n)), kdyz = (p, m, f) => p.fem ? f : m;

export const znami = C => C.sous.filter(s => s.zn);
export const soused = (C, k) => C.sous.find(s => s.k === k);
/** s kým se tenhle pán nesnáší, nebo undefined */
export const sok = (C, k) => C.riv.includes(k) ? C.riv.find(q => q !== k) : undefined;
const spojenci = C => znami(C).filter(s => s.r >= 55), nepratele = C => znami(C).filter(s => s.r < -50);
/** přátelé zlevňují zboží kupců, nepřátelé je zdržují na cestách */
export const sync = C => { ceny.k = clamp(1 - .05 * znami(C).filter(s => s.r >= 20).length + .09 * nepratele(C).length, .8, 1.3); };
/** změní vztah; když se jeden potěší, jeho sok to nese nelibě */
export function zmen(C, k, d, sam) { const s = soused(C, k); if (!s) return; const o = vztah(s.r); s.r = clamp(s.r + d, -100, 100); const q = !sam && d > 0 && sok(C, k), t = q && soused(C, q); if (t?.zn) t.r = clamp(t.r - d * .4, -100, 100); const v = vztah(s.r); if (o !== v && s.zn) { const p = PANI[k]; C.g.ui.hint(`${p.n}: teď je to ${v[1]}.`, d < 0 ? 1 : 0); if (v[2] === 'sp' || v[2] === 'zl') C.fam.write('s', `${p.n} je teď ${v[2] === 'sp' ? kdyz(p, 'spojenec', 'spojenkyně') : kdyz(p, 'nepřítel', 'nepřítelkyně')} sídla.`); } sync(C); C.g.dirtySave = true; }

/** vybere pro tuhle hru tři pány a dva z nich znepřátelí */
function losuj(C) { const L = Object.keys(PANI), r = C.r, V = []; while (V.length < 3) V.push(L.splice(Math.floor(r() * L.length), 1)[0]); C.sous = V.map(k => ({ k, r: Math.round(r.range(-8, 8)), zn: 0, sm: 0, dd: -9, pd: -9 })); C.riv = [V[1], V[2]]; }
const scena = (k, o = {}) => ['soused', { k, ...o }];
/** první soused přijde se vsí, další dva s městečkem; do rozehrané hry přijdou hned ráno */
function predstav(C) {
  if (!C.sous.length) losuj(C); const L = C.sous.filter(s => !s.zn); if (C.sous[0].zn ? C.rank < 2 || !L.length : C.rank < 1) return false; const N = C.sous[0].zn ? L : [C.sous[0]]; for (const s of N) s.zn = 1; C.nsous = C.day + 2; sync(C);
  if (N.length === 1) { const p = PANI[N[0].k]; C.say('Soused se představuje', `Do vsi přijel posel s cizím praporem. Kousek za kopcem leží ${p.sidlo} a ${p.n} posílá pozdrav: „${p.zdravi}“\n\n${p.t}\n\nMá dost: ${p.ma.map(k => RES[k]).join(', ')}. Chybí ${kdyz(p, 'mu', 'jí')}: ${p.chce.map(k => RES[k]).join(', ')}.\n\nVztahy najdeš v levém panelu pod tlačítkem Sousedé. Můžeš posílat dary, uzavřít smlouvu nebo poprosit o pomoc.`, [['Pozdravovat']], scena(N[0].k)); }
  else { const [a, b] = N.map(s => PANI[s.k]); C.say('Městečka si všímají další páni', `Přijeli poslové od dvou pánů najednou a na sebe se ani nepodívali.\n\n${N.map(s => { const p = PANI[s.k]; return `${p.n}. ${p.t} Má dost: ${p.ma.map(k => RES[k]).join(', ')}. Chybí: ${p.chce.map(k => RES[k]).join(', ')}.`; }).join('\n\n')}\n\nTi dva se nesnášejí. Co udělá radost jednomu, to se druhému nelíbí, a vyhovět oběma nejde.`, [['Uvidíme']], scena(N[0].k, { k2: N[1].k })); }
  C.fam.write('s', N.length === 1 ? `Ohlásil se soused: ${PANI[N[0].k].n}.` : `Ohlásili se další sousedé: ${N.map(s => PANI[s.k].n).join(' a ')}.`); return true;
}

// ------------------------------------------------ smlouva: každý třetí den se vymění zboží
const DNI = 3, jeden = (C, L) => L[Math.floor(C.r() * L.length)];
/** co by se podle smlouvy vyměňovalo: [dám, kolik, dostanu, kolik] */
export function vymena(C, k) { const p = PANI[k], S = C.g.sim.res, v = clamp(9 + C.pop * .14, 10, 26), a = [...p.chce].sort((x, y) => (S[y] || 0) * PRICE[y] - (S[x] || 0) * PRICE[x])[0], b = [...p.ma].sort((x, y) => (S[x] || 0) / C.cap(x) - (S[y] || 0) / C.cap(y))[0]; return [a, Math.round(v / PRICE[a]), b, Math.round(v * 1.3 / PRICE[b])]; }
function smlouvy(C) {
  const S = C.g.sim.res; for (const s of C.sous) {
    if (!s.sm || C.day < s.sm.d) continue; const p = PANI[s.k], [a, n, b, m] = s.sm.v; s.sm.d = C.day + DNI;
    if ((S[a] || 0) < n) { s.sm.x = (s.sm.x || 0) + 1; zmen(C, s.k, -5); if (s.sm.x > 1) { s.sm = 0; C.say('Smlouva padla', `${p.n} už podruhé nedostal${p.fem ? 'a' : ''} slíbené zboží (${RES[a]} ${n}) a smlouvu ${kdyz(p, 'zrušil', 'zrušila')}.`, [['Mrzí nás to']]); } else C.g.ui.hint(`Na výměnu, kterou čeká ${p.n}, chybí ${RES[a]} ${n}. Když to nebude ani za ${DNI} dny, smlouva padne.`, 1); continue; }
    s.sm.x = 0; S[a] -= n; const was = S[b] || 0; C.put(b, m); zmen(C, s.k, 1.5); C.g.deje?.vuzSouseda(s.k); C.g.ui.hint(`Přijel vůz, ${p.n}: ${RES[a]} −${n}, ${RES[b]} +${Math.round((S[b] || 0) - was)}.`);
  }
}

// ------------------------------------------------ okna, která otevírá hráč
const zpet = C => () => C.g.ui.camp.sousede(), unava = (C, s) => C.day - s.dd < 4 ? .5 : 1;
export function dary(C, k) {
  const s = soused(C, k), p = PANI[k], f = unava(C, s), g = Math.round((14 + C.pop * .2) / 5) * 5, Z = zpet(C), zisk = m => Math.round(8 * m * f), veta = m => m < 0 ? 'Tohle asi nepotěší.' : m < .7 ? 'Velkou radost to neudělá.' : m > 1.3 ? 'Tím potěšíš nejvíc.' : '', dej = m => () => { s.dd = C.day; const d = zisk(m); zmen(C, k, d); C.g.ui.hint(d < 0 ? `${p.n} dar ${kdyz(p, 'vrátil', 'vrátila')} a cítí se ${kdyz(p, 'uražený', 'uražená')}. Vztah ${sgn(d)}.` : `${p.n} děkuje. Vztah ${sgn(d)}.`); Z(); };
  ask(C, `Dar: ${p.n}`, `${p.t}${f < 1 ? '\n\nDar tam šel nedávno. Další teď potěší jen napůl.' : ''}${sok(C, k) && soused(C, sok(C, k)).zn ? `\n\n${PANI[sok(C, k)].n} se o tom dozví a radost mít nebude.` : ''}`, [
    { t: `Měšec grošů (${g})`, s: veta(p.dar[0]), need: { grose: g }, f: dej(p.dar[0]) },
    ...p.chce.map(q => { const n = Math.max(3, Math.round(g / PRICE[q] * .9)); return { t: `${Up(RES[q])} (${n})`, s: veta(p.dar[1]), need: { [q]: n }, f: dej(p.dar[1]) }; }),
    { t: 'Meč z vlastní zbrojnice', s: veta(p.dar[2]), off: (C.arm.mec || 0) < 1 ? 'Ve zbrojnici není volný meč.' : '', f: () => { C.arm.mec--; dej(p.dar[2])(); } },
    { t: 'Teď nic neposílat', f: Z }], null);
}
export function smlouva(C, k) {
  const s = soused(C, k), p = PANI[k], Z = zpet(C); if (s.sm) { const [a, n, b, m] = s.sm.v; return ask(C, `Smlouva: ${p.n}`, `Každé ${DNI} dny dáš ${RES[a]} ${n} a dostaneš ${RES[b]} ${m}. Další vůz přijede ${s.sm.d - C.day > 1 ? `za ${s.sm.d - C.day} dny` : 'zítra'}.`, [{ t: 'Nechat platit', f: Z }, { t: 'Vypovědět smlouvu', s: `Vztah ${sgn(-12)}.`, f: () => { s.sm = 0; zmen(C, k, -12); Z(); } }]); }
  const v = vymena(C, k), [a, n, b, m] = v; ask(C, `Smlouva: ${p.n}`, `Každé ${DNI} dny by přijel vůz. Dáš ${RES[a]} ${n} a dostaneš ${RES[b]} ${m}. Vztah se tím pomalu zlepšuje. Když zboží dvakrát chybí, smlouva padne.`, [{ t: 'Uzavřít smlouvu', off: s.r < 10 ? `${p.n} ti zatím nevěří. Vztah musí být aspoň 10.` : '', f: () => { s.sm = { v, d: C.day + 1, x: 0 }; zmen(C, k, 4); Z(); }, log: `Uzavřená smlouva o výměně zboží: ${p.n}.` }, { t: 'Teď ne', f: Z }]);
}
/** kolik mužů pošle pán na pomoc a co to stojí */
const pomoc = (C, s) => { const w = C.rw, sp = s.r >= 55; return { n: PANI[s.k].muzi + (sp ? 1 : 0), za: sp ? 5 : 10, off: !w ? 'Teď žádný nájezd nehrozí.' : w.test ? 'Teď ne.' : (w.spoj || []).some(q => q.k === s.k) ? 'Muži už jsou na cestě.' : w.pan === s.k ? 'Ten sám táhne proti tobě.' : s.r < 20 ? 'Vztah musí být aspoň 20.' : (w.spoj || []).reduce((q, e) => q + e.n, 0) > 7 ? 'Víc cizích mužů už by se sem nevešlo.' : '' }; };
export function prosit(C, k) {
  const s = soused(C, k), p = PANI[k], Z = zpet(C), P = pomoc(C, s), brzo = C.day - s.pd < 6 ? `Prosba tam šla nedávno. Další až za ${6 - C.day + s.pd} dní.`.replace('za 1 dní', 'zítra').replace(/za ([234]) dní/, 'za $1 dny') : '', j = Math.round(9 + C.pop * .3), b = vymena(C, k)[2], m = Math.round(clamp(12 + C.pop * .25, 14, 40) / PRICE[b]), malo = s.r < 10 ? 'Vztah musí být aspoň 10.' : '', dej = (q, n) => () => { s.pd = C.day; C.put(q, n); zmen(C, k, -8); C.g.deje?.vuzSouseda(k); C.g.ui.hint(`${p.n} posílá vůz: ${RES[q]} ${n}.`); Z(); };
  ask(C, `Prosba: ${p.n}`, 'Každá prosba vztah trochu zhorší. Kdo jen bere, brzy přijde o přátele.', [
    { t: `O jídlo (obilí ${j})`, s: 'Vztah −8.', off: malo || brzo, f: dej('obili', j) }, { t: `O materiál (${RES[b]} ${m})`, s: 'Vztah −8.', off: malo || brzo, f: dej(b, m) },
    { t: `O vojáky proti nájezdu (${P.n})`, s: `Přijdou před bojem a po něm odejdou. Vztah −${P.za}.`, off: P.off, f: () => { (C.rw.spoj ||= []).push({ k, n: P.n }); zmen(C, k, -P.za); C.g.ui.hint(`${p.n} posílá na pomoc mužů: ${P.n}.`); Z(); } },
    { t: 'O nic nežádat', f: Z }]);
}

// ------------------------------------------------ žádosti, se kterými přicházejí oni
const vyrob = { drevo: ['drevorubec'], kamen: ['kamenik'], nastroje: ['kovar'], obili: ['statek'], chleb: ['pekar'], maso: ['reznik'], ryby: ['rybar'], pivo: ['pivovar'] }, silak = C => [...C.troop].sort((a, b) => (b.sk?.m || 0) - (a.sk?.m || 0));
const PROSBY = {
  zbozi: { w: 3, ok: (C, s) => PANI[s.k].chce.some(k => C.n(vyrob[k][0])), run(C, s) {
    const p = PANI[s.k], a = p.chce.filter(k => C.n(vyrob[k][0])).sort((x, y) => C.g.sim.res[y] - C.g.sim.res[x])[0], n = Math.round(clamp(10 + C.pop * .22, 12, 34) / PRICE[a]), g = Math.round(n * PRICE[a] * 1.2);
    ask(C, `${p.n} má nouzi`, `Posel prosí o zboží: ${RES[a]} ${n}. ${kdyz(p, 'Jeho', 'Její')} lidem došlo a kupci jsou daleko.`, [{ t: 'Darovat', s: `Vztah ${sgn(11)}.`, need: { [a]: n }, f: () => zmen(C, s.k, 11) }, { t: 'Prodat za slušnou cenu', s: `Dostaneš groše: ${g}. Vztah ${sgn(3)}.`, need: { [a]: n }, f: () => { C.g.sim.res.grose += g; zmen(C, s.k, 3); } }, { t: 'Odmítnout', s: `Vztah ${sgn(-6)}.`, f: () => zmen(C, s.k, -6) }], scena(s.k)); } },
  spor: { w: 2.5, ok: C => C.riv.every(k => soused(C, k)?.zn), run(C) {
    const [a, b] = C.riv, A = PANI[a], B = PANI[b], co = jeden(C, ['o mlýn na hraničním potoce', 'o louku, na které se pásla obě stáda', 'o to, kdo smí vybírat mýto na mostě', 'o hraniční kámen, který se prý v noci přestěhoval']), g = Math.round(20 + C.pop * .35);
    ask(C, 'Spor dvou sousedů', `${A.n} a ${B.n} se přou ${co}. Každý posílá posla a chce, aby se tvoje slovo přidalo na jeho stranu.`, [{ t: `Pravdu má ${A.n}`, s: `Vztah ${sgn(10)}, ${B.n}: ${sgn(-12)}.`, f: () => { zmen(C, a, 10, 1); zmen(C, b, -12, 1); } }, { t: `Pravdu má ${B.n}`, s: `Vztah ${sgn(10)}, ${A.n}: ${sgn(-12)}.`, f: () => { zmen(C, b, 10, 1); zmen(C, a, -12, 1); } }, { t: 'Zaplatit písaře a rozsoudit to napůl', s: 'Oba budou trochu spokojení. Vztah s oběma +4.', need: { grose: g }, off: C.rep < 50 ? 'Na rozhodčího potřebuješ pověst u krále aspoň 50.' : '', f: () => { zmen(C, a, 4, 1); zmen(C, b, 4, 1); } }, { t: 'Neplést se do toho', s: 'Vztah s oběma −4.', f: () => { zmen(C, a, -4, 1); zmen(C, b, -4, 1); } }], scena(a, { k2: b })); } },
  vojaci: { w: 2, ok: (C, s) => C.troop.length >= 3 && s.r > -30 && !C.rw, run(C, s) {
    const p = PANI[s.k], T = silak(C), m = clamp(Math.round(T.length / 3), 1, 4), L = T.slice(0, m), risk = ['malé', 'střední', 'velké'][C.diff];
    ask(C, `${p.n} prosí o vojáky`, `Lapkové obsadili hrad, kde sídlí ${p.n}. Bez pomoci se nevrátí domů. Šli by: ${L.map(q => q.name).join(', ')}. Vrátí se za čtyři dny.`, [{ t: `Poslat vojáky (${m})`, s: `Vztah ${sgn(16)}. Čtyři dny ti budou chybět. Nebezpečí, že někdo padne: ${risk}.`, f: sc => { const M = C.g.deje.march(sc, L); for (const q of L) tour(q, M); later(C, 4, 'navrat', { ids: L.map(q => q.id), pan: s.k }); zmen(C, s.k, 16); }, log: `Na pomoc, ${p.n}, odešli: ${L.map(full).join(', ')}.` }, { t: 'Poslat aspoň peníze', s: `Vztah ${sgn(5)}.`, need: { grose: m * 16 }, f: () => zmen(C, s.k, 5) }, { t: 'Odmítnout', s: `Vztah ${sgn(-9)}.`, f: () => zmen(C, s.k, -9) }], scena(s.k)); } },
  zradce: { w: 2, ok: (C, s) => { const q = sok(C, s.k); return q && soused(C, q)?.sm; }, run(C, s) {
    const q = sok(C, s.k), p = PANI[s.k], o = PANI[q]; ask(C, 'Buď já, nebo druhá strana', `${p.n} ví, že máš smlouvu, kterou podepsal${o.fem ? 'a' : ''} ${o.n}. Chce, aby skončila.`, [{ t: 'Smlouvu vypovědět', s: `Vztah ${sgn(12)}, ${o.n}: ${sgn(-16)}.`, f: () => { soused(C, q).sm = 0; zmen(C, s.k, 12, 1); zmen(C, q, -16, 1); } }, { t: 'Smlouva platí dál', s: `Vztah ${sgn(-10)}, ${o.n}: ${sgn(4)}.`, f: () => { zmen(C, s.k, -10, 1); zmen(C, q, 4, 1); } }], scena(s.k)); } },
  povaha: { w: 2.5, ok: C => C.day > 8, run: (C, s) => POVAHA[s.k](C, s, PANI[s.k]) },
  radost: { w: 2, ok: (C, s) => s.r >= 20, run(C, s) { const p = PANI[s.k], b = vymena(C, s.k)[2], n = Math.round(clamp(10 + C.pop * .2, 12, 30) / PRICE[b]); C.say('Dar od souseda', `${p.n} posílá vůz, protože přátelé si mají pomáhat: ${RES[b]} ${n}.`, [['Poděkovat', () => { C.put(b, n); }]], ['vuzsouseda', { k: s.k }]); } },
};
/** co napadne jen člověka téhle povahy */
const POVAHA = {
  kupec(C, s, p) { const g = clamp(Math.round(C.g.sim.res.grose * .35 / 5) * 5, 20, 120), z = Math.round(g * 1.4); ask(C, 'Mikuláš si chce půjčit', `Na sever vypravuje vozy a chybí mu hotovost. Slibuje, že za čtyři dny vrátí ${z} grošů. Dluhy prý vždycky platí.`, [{ t: `Půjčit ${g} grošů`, s: `Vrátí ${z}. Vztah ${sgn(6)}.`, need: { grose: g }, f: () => { zmen(C, s.k, 6); later(C, 4, 'dluh', { n: z, pan: s.k }); } }, { t: 'Nepůjčit', s: `Vztah ${sgn(-5)}.`, f: () => zmen(C, s.k, -5) }], scena(s.k)); },
  valecnice(C, s, p) { const T = silak(C), v = T[0], g = v && (v.sk?.m || 0), q = v && clamp(.3 + g * .006, .3, .85); ask(C, 'Kunhuta vyzývá na souboj', `Její nejlepší bojovník se chce utkat s tvým. Tupými zbraněmi, jen o čest.${v ? ` Šel by ${full(v)}, boj zblízka ${Math.floor(g)} ze 100.` : ''}`, [{ t: 'Přijmout výzvu', off: v ? '' : 'Nemáš žádného vojáka.', s: 'Odvahu ocení, ať to dopadne jakkoliv. Voják se při tom něco naučí.', f: () => { const w = C.r() < q; C.skill(v); v.sk.m = Math.min(100, v.sk.m + 7); if (w) { C.mood(3); zmen(C, s.k, 12); } else zmen(C, s.k, 7); C.say(w ? 'Vyhraný souboj' : 'Prohraný souboj', w ? `${full(v)} po dlouhém boji ${v.fem ? 'srazila' : 'srazil'} soupeře na kolena. Kunhuta uznale kývla a lidé jásají. Vztah +12, nálada +3.` : `${full(v)} ${v.fem ? 'prohrála' : 'prohrál'}, ale ${v.fem ? 'držela' : 'držel'} se statečně. Kunhuta si toho váží. Vztah +7.`, [['Dobrý souboj']]); } }, { t: 'Odmítnout', s: `Vztah ${sgn(-8)}.`, f: () => zmen(C, s.k, -8) }], scena(s.k, { zbroj: 1 })); },
  opat(C, s, p) { const n = Math.round(6 + C.pop * .12), g = Math.round(16 + C.pop * .3); ask(C, 'Opat staví klášter', 'Zdi už stojí, ale chybí kámen na klenbu. Kdo přispěje, za toho se tam budou modlit.', [{ t: 'Poslat kámen', s: `Vztah ${sgn(11)}.`, need: { kamen: n }, mood: 2, f: () => zmen(C, s.k, 11) }, { t: 'Přispět groši', s: `Vztah ${sgn(9)}.`, need: { grose: g }, mood: 1, f: () => zmen(C, s.k, 9) }, { t: 'Nepřispět', s: `Vztah ${sgn(-3)}. Opat to odpustí.`, f: () => zmen(C, s.k, -3) }], scena(s.k)); },
  intrikanka(C, s, p) { const o = C.sous.filter(q => q.zn && q !== s).sort(() => C.r() - .5)[0]; if (!o) return PROSBY.zbozi.run(C, s); const q = PANI[o.k]; ask(C, 'Eliška nabízí tajemství', `Šeptá, že ví něco ošklivého: týká se to souseda jménem ${q.n}. Stačí, když to budeš vyprávět dál na trhu. Prý ti za to zaplatí.`, [{ t: 'Rozhlásit to', s: `Dostaneš groše: 30. Vztah ${sgn(10)}, ${q.n}: ${sgn(-18)}.`, f: () => { C.g.sim.res.grose += 30; zmen(C, s.k, 10, 1); zmen(C, o.k, -18, 1); } }, { t: 'Nechat si to pro sebe', s: `Vztah ${sgn(-4)}.`, f: () => zmen(C, s.k, -4) }, { t: `Varovat: ${q.n}`, s: `Vztah ${sgn(-14)}, ${q.n}: ${sgn(12)}.`, f: () => { zmen(C, s.k, -14, 1); zmen(C, o.k, 12, 1); } }], scena(s.k)); },
  rytir(C, s, p) { const n = Math.round(12 + C.pop * .2); ask(C, 'Vítkovi vyhořel statek', 'Přišel sám a prosí o dřevo na střechu. Zaplatit nemá čím, ale nabízí svůj meč, až bude zle.', [{ t: 'Dát mu dřevo', s: `Vztah ${sgn(13)}. Při příštím nájezdu přijde na pomoc sám od sebe.`, need: { drevo: n }, f: () => { s.dl = 1; zmen(C, s.k, 13); } }, { t: 'Dát mu polovinu', s: `Vztah ${sgn(6)}.`, need: { drevo: Math.ceil(n / 2) }, f: () => zmen(C, s.k, 6) }, { t: 'Odmítnout', s: `Vztah ${sgn(-5)}.`, f: () => zmen(C, s.k, -5) }], scena(s.k)); },
  lovec(C, s, p) { const n = Math.round(6 + C.pop * .1); ask(C, 'Ota chce lovit ve tvých lesích', 'Vysoká prý přešla potok na tvou stranu. Ota nabízí část úlovku.', [{ t: 'Povolit lov', s: `Dostaneš maso: ${n}. Vztah ${sgn(9)}. Dřevorubci do zítřka zůstanou doma, práce půjde pomaleji.`, f: () => { C.put('maso', n); C.slow = Math.max(C.slow, C.day + 1); zmen(C, s.k, 9); } }, { t: 'Chtít za to groše', s: `Dostaneš groše: 25. Vztah ${sgn(1)}.`, f: () => { C.g.sim.res.grose += 25; zmen(C, s.k, 1); } }, { t: 'Zakázat', s: `Vztah ${sgn(-8)}.`, f: () => zmen(C, s.k, -8) }], scena(s.k)); },
};
/** jednou za tři až čtyři dny přijde některý z nich; volá to daily() v udalosti.js */
export const chce = C => znami(C).length && C.day >= (C.nsous || 0);
export function prijd(C) {
  const L = []; for (const s of znami(C)) for (const [k, q] of Object.entries(PROSBY)) if (s.lp !== k && q.ok(C, s)) L.push([q.w / znami(C).length * (C.lsous === s.k ? .5 : 1), s, k]); if (!L.length) return false; let q = C.r() * L.reduce((a, e) => a + e[0], 0), i = 0; while ((q -= L[i][0]) >= 0 && i < L.length - 1) i++;
  const [, s, k] = L[i]; s.lp = k; C.lsous = s.k; C.nsous = C.day + 3 + Math.floor(C.r() * 2); C.nev = Math.max(C.nev, C.day + 2); PROSBY[k].run(C, s); return true;
}

// ------------------------------------------------ nepřátelství
/** lapků je víc, když jim někdo platí; vrací toho, kdo to dělá */
export const plati = C => C.diff ? nepratele(C)[0] : null;
/** kdo přijde na pomoc sám: spojenec a ten, kdo dluží vděk */
export function sami(C) { const w = C.rw; if (!w) return ''; const L = []; for (const s of znami(C)) if (w.pan !== s.k && (s.r >= 55 || s.dl)) { const n = Math.max(2, PANI[s.k].muzi - 1); delete s.dl; (w.spoj ||= []).push({ k: s.k, n }); L.push(`${PANI[s.k].n} (${n})`); } return L.length ? `Na pomoc posílá své muže: ${L.join(', ')}.` : ''; }
/** nepřítel nejdřív pohrozí, potom přitáhne; vrací true, když dnes něco udělal */
export function valka(C) {
  if (!C.diff || C.rank < 2 || !C.raids || C.rw || C.raid || C.dialog) return false; const s = nepratele(C).sort((a, b) => a.r - b.r)[0]; if (!s) { C.valkaD = 0; return false; } const p = PANI[s.k]; if (!C.valkaD) { C.valkaD = C.day + Math.round(clamp(4 / p.boj, 2, 8)); return false; } if (C.day < C.valkaD || Math.floor((C.day + 2) / SD) % 4 === 3) return false;
  const g = Math.round(40 + C.pop * .9), tahne = () => pritahni(C, s); C.valkaD = C.day + 14;
  ask(C, `${p.n} hrozí válkou`, `Posel čte nahlas, aby to slyšel každý: ${p.n} už má dost a žádá odškodné. Když nepřijde, za dva dny přitáhne s vojskem.`, [{ t: 'Zaplatit odškodné', s: 'Vztah +20. Na čas bude klid.', need: { grose: g }, rep: -2, f: () => zmen(C, s.k, 20) }, { t: 'Ať přitáhne', s: 'Za dva dny přijde s vojáky ve svých barvách. Když ho odrazíš, dá pokoj a zaplatí.', mood: 1, f: tahne }], scena(s.k, { zbroj: 1 })); return true;
}
export function pritahni(C, s) {
  const p = PANI[s.k], n = Math.round(Raid.size(C) * 1.15) + 1, at = Raid.spot(C, n); if (!at) { zmen(C, s.k, 10); return; } const mix = mixOf(C, n, 2, at); C.rw = { ...at, n, mix, pan: s.k, day: C.day + 2, h: +C.r.range(9, 12).toFixed(1), pay: 0 }; const T = sami(C);
  C.fam.write('s', `${p.n} vypověděl${p.fem ? 'a' : ''} sídlu válku.`); C.say(`${p.n} sbírá vojsko`, `Zvědové napočítali ${n} mužů. Jsou lépe vyzbrojení než lapkové.${mixText(mix, 1).map(t => '\n\n' + t).join('')}${T ? '\n\n' + T : ''}\n\nPřátelé ti můžou poslat vojáky, řekni si o ně v okně Sousedé.`, [['Připravíme se'], ['Ukázat, odkud přijdou', () => C.g.ui.camp.look(at.x, at.z, 120)]]); C.g.snd?.play('roh', .8);
}
/** jak bitva změnila vztahy; vrací věty do hlášení */
export function poBoji(C, R, won) {
  const T = []; if (R.pan0) { const s = soused(C, R.pan0), p = PANI[R.pan0]; if (s) { const g = won ? Math.round(30 + C.pop * .5) : 0; s.r = Math.max(s.r, won ? -20 : -35); s.sm = 0; C.valkaD = C.day + 10; if (g) C.g.sim.res.grose += g; T.push(won ? `${p.n} žádá o mír a platí odškodné: groše ${g}. Vztah je teď nevraživý, ale válka skončila.` : `${p.n} má, co ${kdyz(p, 'chtěl', 'chtěla')}, a táhne domů. Nějaký čas bude klid.`); C.fam.write('s', won ? `Vojsko, které ${kdyz(p, 'přivedl', 'přivedla')} ${p.n}, bylo poražené.` : `${p.n} sídlo ${kdyz(p, 'vyplenil', 'vyplenila')}.`); } }
  for (const q of R.pomoc || []) { const p = PANI[q.k], z = q.n - q.pad; if (q.pad) zmen(C, q.k, -Math.min(6, q.pad * 2)); else zmen(C, q.k, 3); T.push(`${p.n}: z ${q.n} mužů se vrací ${z}.${q.pad ? ' Za padlé čeká, že na to nezapomeneš.' : ''}`); } sync(C); return T;
}

/** každé ráno; vrací true, když přišlo něco důležitého a další zprávy mají počkat */
export function rano(C) {
  for (const s of C.sous) if (s.zn) s.r -= Math.sign(s.r) * Math.min(Math.abs(s.r), s.k === 'opat' && s.r < 0 ? 1 : .35); if (globalThis.__opts?.sous === 0) return false; if (C.rank && predstav(C)) return true; smlouvy(C); sync(C); return valka(C);
}
