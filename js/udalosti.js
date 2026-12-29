// Obtížnost a události, u kterých se hráč rozhoduje. Každá volba něco stojí a je předem napsané co.
import { RES, SD, DAY, PRICE, cost } from './camp.js';
import { clamp } from './util.js';
import { full } from './family.js';
import { PANI, chce, prijd, zmen } from './sousede.js';

/**
 * start = zásoby na začátku, jidlo a teplo = spotřeba, come = o kolik déle se čeká na nové lidi, foes = počet lapků, skill = o kolik jsou zkušenější, gap = o kolik dní chodí dřív,
 * ev = [nejméně dní mezi událostmi, navíc až], k = jak velké jsou škody, fire = šance na požár za den, bad = šance na sucho a tuhou zimu, aid = pomoc od krále nejvýš jednou za tolik let
 */
export const LEVEL = [
  { n: 'Klidná', t: 'Dost zásob, slabší nájezdy a jen občas nějaká událost. Vhodná, když chceš hlavně stavět.', start: 1, jidlo: 1, teplo: 1, come: 1, foes: 1, skill: 0, gap: 0, ev: [5, 2], k: .6, fire: .13, bad: .4, aid: 1 },
  { n: 'Běžná', t: 'Méně zásob na začátku, lidé víc jedí a topí. Lapků je víc a události chodí častěji. Zimu je potřeba plánovat.', start: .75, jidlo: 1.3, teplo: 1.35, come: 1.3, foes: 1.3, skill: 1.5, gap: 1, ev: [3, 2], k: 1, fire: .16, bad: .5, aid: 1 },
  { n: 'Tvrdá', t: 'Začínáš s málem. Dlouhé zimy, velké nájezdy a jedna rána za druhou. Chyba v zásobách bolí.', start: .6, jidlo: 1.45, teplo: 1.6, come: 1.6, foes: 1.6, skill: 3, gap: 2, ev: [2, 2], k: 1.4, fire: .2, bad: .6, aid: 2 },
];
const FOOD = ['obili', 'chleb', 'ryby', 'maso', 'mouka'], cap1 = s => s[0].toUpperCase() + s.slice(1);
/** jídlo ve všech podobách dohromady */
export const food = C => FOOD.reduce((n, k) => n + Math.floor(C.g.sim.res[k] || 0), 0);
/** vezme n jídel, vždy z největší hromady */
export function eat(C, n) { const S = C.g.sim.res; for (n = Math.round(n); n > 0; n--) { const k = FOOD.reduce((a, b) => (S[b] || 0) > (S[a] || 0) ? b : a); if ((S[k] || 0) < 1) { S[k] = 0; break; } S[k]--; } }
const need = o => Object.entries(o).map(([k, n]) => `${k === 'jidlo' ? 'jídlo' : RES[k]} ${n}`).join(', ');
/** co z ceny chybí, nebo prázdný text */
const lack = (C, o) => { const L = []; for (const k in o) { const m = o[k] - (k === 'jidlo' ? food(C) : Math.floor(C.g.sim.res[k] || 0)); if (m > 0) L.push(`${k === 'jidlo' ? 'jídlo' : RES[k]} ${m}`); } return L.length ? 'Chybí: ' + L.join(', ') + '.' : ''; };
const pay = (C, o) => { for (const k in o) k === 'jidlo' ? eat(C, o[k]) : C.g.sim.res[k] = Math.max(0, C.g.sim.res[k] - o[k]); };
const sgn = n => (n < 0 ? '−' : '+') + Math.abs(n), room = C => C.fam.room().length, later = (C, d, k, o) => C.later.push({ d: C.day + d, k, ...o });
export { later, tour };
/** scene = [scéna v krajině, její nastavení], viz deje.js */
/** okno s volbami; volba = {t název, s co to znamená, need cena, off proč nejde, rep pověst, mood nálada, f co se stane, log zápis do kroniky} */
export function ask(C, title, text, opts, scene) {
  C.say(title, text, opts.filter(Boolean).map(o => { const off = o.off || lack(C, o.need || {}); const eff = [o.need && `Cena: ${need(o.need)}.`, o.rep && `Pověst ${sgn(o.rep)}.`, o.mood && `Nálada ${sgn(o.mood)}.`].filter(Boolean).join(' ');
    return [o.t, sc => { pay(C, o.need || {}); if (o.rep) C.fame(o.rep); if (o.mood) C.mood(o.mood); o.f?.(sc); if (o.log) C.fam.write('s', o.log); C.g.changed(); }, { sub: [o.s, eff].filter(Boolean).join(' '), off }]; }), scene);
}
/** přijme n lidí; kdo stál u brány, jde rovnou odtamtud */
export function take(C, n, sc) { const was = new Set(C.g.people.list); C.come(n); sc?.join(C.g.people.list.filter(p => !was.has(p))); }

/** ok = kdy může přijít, w = jak často oproti ostatním */
export const EVENTS = {
  utecenci: {
    w: 1.2, ok: C => C.day > 4 && C.season !== 3 && C.pop >= 8 && room(C) >= 2, run(C) {
      const n = 3 + Math.floor(C.r() * 3), m = Math.max(4, Math.round(n * 2.5 * C.D.k)), r = room(C), chase = C.raids && C.rank && C.nraid > C.day + 2;
      ask(C, 'Uprchlíci u brány', `Lapkové vypálili ves za hranicemi. Přišlo odtamtud ${n} lidí, jsou hladoví a nemají nic než to, co unesou.`, [
        { t: `Přijmout všechny (${n})`, s: `Zůstanou tu bydlet a hned se najedí.${chase ? ' Lapkové jdou po jejich stopě a přijdou dřív.' : ''}`, need: { jidlo: m }, off: r < n ? `Volných postelí: ${r}.` : '', f: sc => { take(C, n, sc); if (chase) C.nraid = C.day + 2; }, log: `Osada přijala uprchlíky: ${n}.` },
        { t: 'Vzít jen dva', s: 'Ostatní půjdou dál.', need: { jidlo: Math.ceil(m / 2) }, off: r < 2 ? `Volných postelí: ${r}.` : '', mood: -1, f: sc => take(C, 2, sc) },
        { t: 'Dát jim jídlo na cestu', s: 'Král se o tom dozví.', need: { jidlo: m * 2 }, rep: 3 },
        { t: 'Poslat je pryč', s: 'Lidé se na to nedívají rádi.', rep: -3, mood: -4 }], ['utecenci', { n }]);
    } },
  kupec: {
    w: 1, ok: C => C.day > 5 && C.g.sim.res.grose >= 25, run(C) {
      const S = C.g.sim.res, g = clamp(Math.round(S.grose * .4 / 5) * 5, 20, 150), h = Math.max(10, Math.round(g / 10) * 5), good = C.r() < .5, p = (good ? .85 : .45) - C.D.skill * .03, win = 2.2, go = n => later(C, 3, 'kupec', { n, ok: C.r() < p ? 1 : 0, win: Math.round(n * win) });
      ask(C, 'Kupec s velkým plánem', `Cizí kupec shání peníze na vůz soli. Za tři dny prý vrátí víc než dvojnásobek.\n\n${good ? 'Ukazuje pečetě několika měst a místní forman ho zná.' : 'Listiny nemá, spěchá a na otázky odpovídá vyhýbavě.'}`, [
        { t: `Půjčit ${g} grošů`, s: `Když se vrátí, dostaneš ${Math.round(g * win)}. Jinak nic.`, need: { grose: g }, f: () => go(g) },
        { t: `Půjčit jen ${h} grošů`, s: `Když se vrátí, dostaneš ${Math.round(h * win)}.`, need: { grose: h }, f: () => go(h) },
        { t: 'Nepůjčit nic', s: 'Nic nezískáš a o nic nepřijdeš.' }], ['kupec']);
    } },
  vojaci: {
    w: 1.3, ok: C => C.rank >= 1 && C.troop.length >= 2, run(C) {
      const T = C.troop, m = Math.min(T.length, Math.max(1, Math.ceil(T.length / 3)) + (C.D.skill > 2 ? 1 : 0)), L = [...T].sort((a, b) => (b.sk?.m || 0) - (a.sk?.m || 0)).slice(0, m), g = m * 18, risk = ['malé', 'střední', 'velké'][C.diff];
      ask(C, 'Král sbírá vojsko', `Král táhne proti odbojnému pánovi a chce od tebe vojáky: ${m}. Vybral si ${m > 1 ? 'nejlepší' : 'nejlepšího'}: ${L.map(p => p.name).join(', ')}. Vrátí se za čtyři dny.`, [
        { t: 'Poslat vojáky', s: `Čtyři dny ti budou chybět v obraně. Vrátí se zkušenější a s žoldem. Nebezpečí, že někdo padne: ${risk}.`, rep: 6, f: sc => { const M = C.g.deje.march(sc, L); for (const p of L) tour(p, M); later(C, 4, 'navrat', { ids: L.map(p => p.id) }); }, log: `Do královského vojska odešli: ${L.map(full).join(', ')}.` },
        { t: 'Zaplatit žoldnéře', s: 'Král si najme jiné.', need: { grose: g }, rep: 1 },
        { t: 'Odmítnout', s: 'Král to nezapomene.', rep: -12 }], ['vojaci']);
    } },
  krysy: {
    w: 1, ok: C => food(C) > 40, run(C) {
      const f = food(C), a = Math.round(f * .35 * C.D.k), b = Math.max(2, Math.round(a * .35)), g = Math.round(10 + C.pop * .3);
      ask(C, 'Krysy v zásobách', `V obilí se přemnožily krysy. Jídla je tam teď ${f} a každý den ho ubývá.`, [
        { t: 'Koupit kočky a pasti', s: 'Zásoby zůstanou celé.', need: { grose: g } },
        { t: 'Přebrat zásoby ručně', s: `Zkazí se jídlo: ${b}. Do zítřka půjde práce pomaleji.`, f: () => { eat(C, b); slow(C, 1); } },
        { t: 'Nechat to být', s: `Krysy sežerou jídlo: ${a}.`, f: () => eat(C, a) }], ['krysy']);
    } },
  slavnost: {
    w: .9, ok: C => C.day > 5 && C.season !== 3 && C.pop >= 10, run(C) {
      const P = C.pop, f = Math.round(P * .9), b = Math.round(P * .35), g = Math.round(P * .5 + 4);
      ask(C, 'Lidé chtějí slavit', 'Práce je dost a radosti málo. Lidé by chtěli na návsi hudbu, tanec a pořádné jídlo.', [
        { t: 'Velká hostina', s: 'Budou o ní mluvit dlouho. Začne odpoledne ve čtyři a práce se nechá na zítra.', f: () => { C.feast = { day: C.day }; }, need: C.rank ? { jidlo: f, pivo: b } : { jidlo: f }, mood: 10, log: 'Na návsi byla velká hostina.' },
        { t: 'Jen muzikanti', s: 'Zahrají odpoledne na návsi a tančit se bude do večera.', f: () => { C.feast = { day: C.day }; }, need: { grose: g }, mood: 5 },
        { t: 'Není čas slavit', s: 'Lidé budou reptat.', mood: -Math.round(3 + 3 * C.D.k) }], ['naves']);
    } },
  zlodej: {
    w: .8, ok: C => C.rank >= 1 && C.pop >= 14 && room(C) >= 1, run(C) {
      const fem = C.r() < .4 ? 1 : 0, g = 12;
      ask(C, fem ? 'Chycená zlodějka' : 'Chycený zloděj', `Hlídač ve skladu chytil ${fem ? 'cizí ženu' : 'cizího muže'} s pytlem pod kabátem. Prý ${fem ? 'kradla' : 'kradl'} z hladu a chce si trest odpracovat.`, [
        { t: 'Nechat si trest odpracovat', s: 'Získáš člověka na práci. Může ale v noci zmizet i s penězi.', off: room(C) < 1 ? 'Není volná postel.' : '', f: sc => { const h = C.fam.room()[0], p = h && C.fam.arrive(C.g.people.add(h, fem, 1)); if (p) { C.born++; sc?.join([p]); later(C, 3, 'zlodej', { id: p.id, ok: C.r() > .2 + C.D.k * .15 ? 1 : 0 }); } } },
        { t: 'Předat královým mužům', s: 'Zaplatíš stráž na cestu.', need: { grose: g }, rep: 3 },
        { t: 'Pustit', s: 'Okradeným se to nelíbí.', mood: -3 }], ['zlodej', { fem }]);
    } },
  vichrice: {
    w: 1, ok: C => C.day > 5 && C.season !== 1 && hit(C).length > 7, run(C) {
      const L = hit(C), B = [], k = clamp(.22 * C.D.k + .05, .15, .4); for (let i = Math.min(4, 2 + (C.D.k > 1 ? 1 : 0) + (L.length > 40 ? 1 : 0)); i > 0; i--) B.push(L.splice(Math.floor(C.r() * L.length), 1)[0]);
      const o = {}; for (const b of B) { const c = cost(b.id, b); for (const q of ['drevo', 'kamen']) if (c[q]) o[q] = (o[q] || 0) + Math.max(1, Math.round(c[q] * k)); } const now = Object.fromEntries(Object.entries(o).map(([q, n]) => [q, Math.ceil(n * 1.4)])), g = Math.round(Object.entries(o).reduce((s, [q, n]) => s + n * PRICE[q], 0) * 1.6 + 6);
      C.storm = C.day; ask(C, 'Vichřice', `Od rána zuří vichřice a bere střechy. Nejhůř jsou na tom: ${B.map(b => b.def.n.toLowerCase()).join(', ')}.`, [
        { t: 'Zajistit střechy hned', s: 'Spotřebuje se víc materiálu, ale všechno bude dál sloužit.', need: now },
        { t: 'Zaplatit cizí tesaře', s: 'Opraví to a vezmou si vlastní materiál.', need: { grose: g } },
        { t: 'Opravit to postupně', s: `Materiál na opravu: ${need(o)}. Do opravy se v těch stavbách nepracuje.`, f: () => { for (const b of B) if (C.g.blds.includes(b)) C.damage(b, k); } }], ['dum', { x: B[0].x, z: B[0].z }]);
    } },
  sousede: {
    w: 1, ok: C => !C.sous.length && C.day > 6 && food(C) > 24 + C.pop * .7, run(C) {
      const n = Math.round(8 + C.pop * .3), d = Math.round(n * 1.6), g = n * 2;
      ask(C, 'Hlad u sousedů', 'Ze sousední vsi přišel rychtář. Pole jim potloukly kroupy a do sklizně nemají co jíst.', [
        { t: 'Poslat jim jídlo', s: 'Slibují, že se za čas odvděčí.', need: { jidlo: n }, rep: 3, f: () => later(C, 5, 'sousede', { n: d }) },
        { t: 'Prodat jídlo draho', s: `Dostaneš groše: ${g}. Povídat se o tom bude až u krále.`, need: { jidlo: n }, rep: -5, f: () => { C.g.sim.res.grose += g; } },
        { t: 'Odmítnout', s: 'Nech si zásoby pro své lidi.', rep: -2, mood: -2 }], ['sousede']);
    } },
};
const hit = C => C.burnable().filter(b => !b.fire && !b.owe && b.upg == null);
/** do kdy půjde práce pomaleji */
const slow = (C, d) => { C.slow = Math.max(C.slow, C.day + d); };
/** voják odchází s královským vojskem; p.tour: 3 a víc = odchází, 2 = je pryč. Zatím se počítá jako zraněný: nepracuje a nebrání */
function tour(p, M) { p.tour = 3; p.tm = M; p.tmOk = 0; p.hurt = 1e7; p.st = 'idle'; p.t = 0; p.path = null; p.after = null; p.pose = 'stand'; p.tool = 0; p.drl = null; }

/** co se vrátí o pár dní později */
const LATER = {
  kupec(C, o) { if (o.ok) { C.g.sim.res.grose += o.win; C.say('Kupec se vrátil', `Sůl prodal dobře a drží slovo. Přivezl groše: ${o.win}.`, [['Výborně']], ['kupec']); } else C.say('Kupec nepřijel', `Měl tu být dnes ráno. Nepřijel on ani tvých ${o.n} grošů. ${C.r() < .5 ? 'Formani říkají, že ho v lese přepadli.' : 'Formani říkají, že ho viděli mířit k moři.'}`, [['Příště opatrněji']]); },
  dluh(C, o) { C.g.sim.res.grose += o.n; C.say('Dluh je splacený', `${PANI[o.pan].n} drží slovo a posílá groše: ${o.n}.`, [['Děkujeme']], ['soused', { k: o.pan }]); },
  sousede(C, o) { const n = Math.min(o.n, Math.max(0, Math.floor(C.cap('drevo') - C.g.sim.res.drevo))); C.put('drevo', n); C.fame(1); C.say('Sousedé se odvděčili', `Ves, kterou tvoje jídlo zachránilo, sklidila první obilí a posílá vozy se dřevem: ${n}.${n < o.n ? ' Víc se do skladu nevešlo.' : ''} Pověst +1.`, [['Poděkovat']], ['vuzdreva']); },
  zlodej(C, o) { const p = C.fam.by(o.id); if (!p) return; if (o.ok) { p.em = 8; C.mood(2); C.say('Trest je odpracovaný', `${full(p)} poctivě ${p.fem ? 'pracovala' : 'pracoval'} a chce tu zůstat natrvalo. Lidé to ocenili.`, [['Vítej mezi námi']]); return; } const S = C.g.sim.res, n = Math.round(Math.min(S.grose, 10 + S.grose * .2 * C.D.k)); S.grose -= n; C.bye(p); C.fam.write('r', `${full(p)} v noci ${p.fem ? 'zmizela' : 'zmizel'} i s penězi.`, [p.id]); C.say('Postel je prázdná', `${full(p)} v noci ${p.fem ? 'zmizela' : 'zmizel'}. Z pokladny chybí groše: ${n}.`, [['To se dalo čekat']]); },
  navrat(C, o) {
    const at = C.g.deje.road(), L = o.ids.map(id => C.fam.by(id)).filter(p => p?.tour), dead = [], hurt = []; if (!L.length) return; const D = [.03, .08, .16][C.diff], W = [.15, .25, .35][C.diff];
    for (const p of L) { p.hurt = 0; if (C.r() < D && C.pop > 6) { dead.push(p); continue; } back(C, p, at); C.skill(p); p.sk.m = Math.min(100, p.sk.m + 12); p.sk.b = Math.min(100, p.sk.b + 5); p.em = 6; if (C.r() < W) { hurt.push(p); p.hurt = Math.round(DAY * .9); } }
    const N = L.length - dead.length, g = N * (o.pan ? 7 : 12), kdo = o.pan ? PANI[o.pan].n : 'Král'; if (o.pan && dead.length) zmen(C, o.pan, 4); C.g.sim.res.grose += g; for (const p of dead) { delete p.tour; C.fam.die(p, `${p.fem ? 'padla' : 'padl'} ${o.pan ? 'na pomoc sousedovi' : 'v králově vojsku'}`); } C.g.people.sync(C.g.blds);
    C.say('Vojsko se vrací', [N ? `${o.pan ? `Hrad je zpátky: ${kdo} děkuje` : 'Král zvítězil'}. Domů se ${N === 1 ? 'vrací' : 'vracejí'}: ${L.filter(p => !dead.includes(p)).map(full).join(', ')}. ${N === 1 ? 'Umí' : 'Umějí'} teď lépe bojovat a ${N === 1 ? 'nese' : 'nesou'} žold: groše ${g}.` : `${o.pan ? 'Hrad je dobytý zpátky' : 'Král zvítězil'}, ale z tvých lidí se nevrátil nikdo.`, hurt.length && `Zranění: ${hurt.map(full).join(', ')}. Den se budou léčit doma.`, dead.length && `V bitvě ${dead.length > 1 ? 'padli' : dead[0].fem ? 'padla' : 'padl'}: ${dead.map(full).join(', ')}.`].filter(Boolean).join('\n\n'), [['Vítejte doma']]);
  },
};
/** voják přichází z cest zpátky domů */
function back(C, p, at) { const P = C.g.people, x = p.x, z = p.z; delete p.tour; delete p.tm; p.st = 'idle'; p.path = null; p.in = null; p.t = 1 + C.r() * 2; p.tool = 0; p.load = 0; p.pose = 'stand'; P.edge(p, p.home); if (p.arr && at) { const n = p.id % 5, X = at.x + (n - 2) * 1.2, Z = at.z + (n % 2) * 1.3; if (C.g.nav.free(X, Z)) { p.x = X; p.z = Z; p.y = C.g.world.H(X, Z); } p.t = 1; } if (!p.arr) { p.x = x; p.z = z; P.spawn(p); } }

/** ráno: vyřídí, co mělo přijít, a občas přidá novou událost */
export function daily(C) {
  const now = C.later.filter(o => o.d <= C.day); C.later = C.later.filter(o => o.d > C.day); for (const o of now) LATER[o.k]?.(C, o);
  if (chce(C) && !C.dialog && !C.q.length && !C.raid && !(C.rw && C.rw.day <= C.day + 1) && prijd(C)) return;
  if (!C.nev) { C.nev = C.day + C.D.ev[0]; return; } if (C.day < C.nev || C.dialog || C.q.length || C.raid || (C.rw && C.rw.day <= C.day + 1)) return;
  const L = Object.entries(EVENTS).filter(([k, e]) => C.day - (C.evs[k] ?? -99) >= 9 && e.ok(C)); if (!L.length) return; let q = C.r() * L.reduce((s, [, e]) => s + e.w, 0), i = 0; while ((q -= L[i][1].w) >= 0 && i < L.length - 1) i++; start(C, L[i][0]);
}
export function start(C, k) { C.evs[k] = C.day; C.nev = C.day + C.D.ev[0] + Math.floor(C.r() * (C.D.ev[1] + 1)); EVENTS[k].run(C); }

// ------------------------------------------------ počasí a oheň: hlásí je kampaň sama
/** suché léto */
export function sucho(C) {
  const S = C.g.sim.res, n = Math.min(Math.round(C.pop * 1.6), Math.max(0, Math.floor(C.cap('obili') - S.obili))), g = Math.round(n * 1.4);
  C.mod = 'sucho'; ask(C, 'Suché léto', 'Neprší už týdny a obilí roste pomalu. Bez pomoci bude sklizeň slabá.', [
    { t: 'Nosit vodu na pole', s: 'Obilí poroste skoro normálně, ale až do podzimu půjde všechna práce pomaleji.', f: () => { C.mod = 'zavlaha'; slow(C, SD); }, log: 'Suché léto, lidé nosili vodu na pole.' },
    n >= 8 && { t: 'Koupit obilí, než zdraží', s: `Přibude obilí: ${n}. Sklizeň bude slabá.`, need: { grose: g }, f: () => C.put('obili', n), log: 'Suché léto, obilí se kupovalo.' },
    { t: 'Šetřit a čekat na déšť', s: 'Nic neplatíš. Sklizeň bude slabá.', log: 'Suché léto, úroda je slabá.' }]);
}
/** varování před tuhou zimou */
export function zima(C, w) {
  const S = C.g.sim.res, n = Math.min(Math.round(C.pop * 1.4), Math.max(0, Math.floor(C.cap('drevo') - S.drevo))), g = Math.round(n * 1.3), hard = Math.round(w * 1.6);
  C.mod = 'mraz'; ask(C, 'Přijde tuhá zima', `Staří pastevci čtou z letu ptáků krutou zimu. Na topení bude do jara potřeba dřevo: ${hard}. Teď ho máš ${Math.floor(S.drevo)}.`, [
    { t: 'Topit naplno', s: `Připrav si dřevo: ${hard}. Když dojde, lidé budou mrznout.`, log: 'Přichází tuhá zima.' },
    { t: 'Šetřit dřevem', s: `Stačí dřevo: ${w}. V domech ale bude celou zimu chladno a nálada klesne.`, f: () => { C.mod = 'setri'; }, log: 'Přichází tuhá zima, dřevem se šetří.' },
    n >= 8 && { t: 'Přikoupit dřevo', s: `Přibude dřevo: ${n}. Pak se bude topit naplno.`, need: { grose: g }, f: () => C.put('drevo', n), log: 'Přichází tuhá zima, dřevo se kupovalo.' }]);
}
/** hoří: jak moc se do toho lidé pustí */
export function pozar(C, b) {
  const c = cost(b.id, b), o = {}, k = .4; for (const q of ['drevo', 'kamen']) if (c[q]) o[q] = Math.max(1, Math.round(c[q] * k)); const wet = C.wet(b);
  ask(C, 'Hoří!', `Oheň chytil ve stavbě: ${b.def.n}. ${wet ? 'Voda je blízko.' : 'Studna je daleko, než lidé doběhnou s vědry, oheň se rozhoří.'}`, [
    { t: 'Ať hasí, kdo je nejblíž', s: 'Přiběhne nejvýš deset lidí, ostatní pracují dál.' },
    { t: 'Svolat celé sídlo', s: 'Přiběhne až třicet lidí. Do rána pak půjde práce pomaleji.', f: () => { C.muster(b, 30); slow(C, 1); } },
    { t: 'Strhnout střechu', s: `Oheň zhasne hned, ale oprava spotřebuje: ${need(Object.keys(o).length ? o : { drevo: 1 })}.`, f: () => { if (!b.fire) return; b.fire = 0; C.hot = null; C.damage(b, k); C.g.instances(); }, log: `${b.def.n}: lidé strhli střechu a zastavili požár.` }], ['dum', { x: b.x, z: b.z }]);
}
