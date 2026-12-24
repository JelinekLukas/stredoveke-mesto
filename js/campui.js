// Panely hry Od osady k městu: přehled sídla, úkoly, potřeby lidí, události a obchod.
import { RANK, SEASON, SD, RES, PRICE, cost, lvl } from './camp.js';
const $ = s => document.querySelector(s), el = (t, a = {}, ...k) => { const e = document.createElement(t); for (const q in a) q.startsWith('on') ? e.addEventListener(q.slice(2), a[q]) : q === 'text' ? e.textContent = a[q] : e.setAttribute(q, a[q]); e.append(...k); return e; };
export const MARK = { drevo: '#b07a44', kamen: '#a9adb0', nastroje: '#6f9cc4', grose: '#e2b93b', obili: '#d9c56a' };
/** cena jako řada barevných značek s čísly */
export const priceTag = id => { const c = cost(id), k = Object.keys(c); return el('span', { class: 'cost', 'aria-label': k.length ? 'Cena: ' + k.map(q => `${RES[q]} ${c[q]}`).join(', ') : 'Zdarma' }, ...(k.length ? k.map(q => el('i', { style: `--m:${MARK[q]}`, title: RES[q], text: c[q] })) : [el('i', { class: 'free', text: 'zdarma' })])); };

const STOCK = { sklad: ['drevo', 'kamen', 'nastroje'], sypka: ['obili', 'mouka', 'chleb', 'maso', 'pivo'], tabor: ['drevo', 'kamen', 'nastroje', 'obili', 'mouka', 'chleb', 'maso', 'pivo'] };
const ui_ = { k: '' }, bar = v => el('i', { class: v < .4 ? 'lo' : v < .7 ? 'mi' : '', style: `--v:${Math.round(v * 100)}%`, role: 'img', 'aria-label': `${Math.round(v * 100)} %` });

export class CampUI {
  constructor(ui) {
    this.ui = ui; this.g = ui.g; this.key = ''; this.open = !matchMedia('(max-width:820px)').matches; $('#gB').onclick = () => { this.open = !this.open; this.key = ''; this.draw(); };
    $('#play').onclick = () => { $('#menu').hidden = true; if (this.g.camp) return this.g.free(); this.start(); }; $('#again').onclick = () => ui.ask('Začít hru Od osady k městu znovu? Současná osada se přepíše, jakmile postavíš nový tábor.', () => this.g.campaign());
  }
  start() { const d = this.ui.saved('osada'); d ? (this.g.save(), this.g.select(null), this.g.setTool(null), this.g.load(d), this.resume()) : this.g.campaign(); }
  /** přepne obrazovku podle toho, co se právě hraje */
  mode() { const C = this.g.camp; document.body.classList.toggle('camp', !!C); $('#goal').hidden = !C; for (const s of ['#new', '#demo', '#hour', '#lock']) $(s).hidden = !!C; $('#again').hidden = !C; $('#r-grose').parentNode.hidden = $('#r-pivo').parentNode.hidden = $('#fert').hidden = !C; $('#fert').setAttribute('aria-pressed', false); $('#play').textContent = C ? 'Přejít na volné stavění' : 'Hrát Od osady k městu'; this.key = ''; if (!C) this.close(); this.ui.open(this.ui.cat); this.draw(); }
  resume() { this.ui.hint(`Vítej zpět. ${RANK[this.g.camp.rank]}, ${SEASON[this.g.camp.season].toLowerCase()}, ${this.g.camp.year}. rok.`); }
  welcome(had) { this.modal('Středověké město', 'Jak chceš hrát?\n\nOd osady k městu: začneš s osmi lidmi a čtyřmi stany. Staráš se o jídlo, teplo i spokojenost a vedeš sídlo od osady až ke královskému městu.\n\nVolné stavění: všechno je zdarma a hned hotové, stavíš podle sebe.', [['Od osady k městu', () => this.start()], [had ? 'Pokračovat ve volném stavění' : 'Volné stavění', () => { }]], () => this.g.constructor.pref('uvod', '1')); }
  intro() { this.open = !matchMedia('(max-width:820px)').matches; this.ui.hint('Vyber místo pro tábor a klikni. Hodí se rovina blízko lesa.'); }
  tick() { this.draw(); }
  draw() {
    const C = this.g.camp; if (!C) return; const S = this.g.sim.res, G = C.phase ? C.goalList() : [], tip = C.advice(), free = this.g.people.list.filter(p => !p.job && !p.bye).length, rep = Math.round(C.rep), h = Math.round(C.happy), k = JSON.stringify([C.rank, C.day, h, rep, G, tip, free, C.trade, C.req, C.need.map(n => Math.round(n.v * 20)), this.open, C.phase, C.req && S[C.req.k] >= C.req.n]); if (k === this.key) return; this.key = k;
    $('#gN').textContent = RANK[C.rank]; $('#gS').textContent = `${SEASON[C.season]} ${C.dd + 1}/${SD}, ${C.year}. rok`; $('#gS').title = `${SEASON[C.season]}, den ${C.dd + 1} ze ${SD}`; $('#gH').textContent = `${h} %`; $('#gH').className = h < 35 ? 'bad' : ''; $('#gB').setAttribute('aria-expanded', this.open); const b = $('#gX'); b.hidden = !this.open; if (!this.open) return; const o = [el('p', { class: 'tip', text: tip })]; if (!C.phase) return b.replaceChildren(...o);
    if (C.trade) o.push(el('button', { class: 'go', text: 'Obchodovat s kupci', onclick: () => this.shop() }));
    if (C.req) { const q = C.req, ok = S[q.k] >= q.n; o.push(el('div', { class: 'req' }, el('p', { text: `Slib králi: ${RES[q.k]} ${q.n}. ${q.until - C.day > 0 ? `Zbývá dní: ${q.until - C.day}.` : 'Dnes je poslední den!'}` }), el('button', { ...(ok ? { class: 'go' } : { disabled: '' }), text: ok ? 'Odevzdat králi' : `Máš zatím ${Math.floor(S[q.k])}`, onclick: () => { C.give(); this.draw(); } }))); }
    if (G.length) o.push(el('h3', { text: ['Aby z osady byla ves', 'Aby ze vsi bylo městečko', 'Aby z městečka bylo město'][C.rank] }), el('ul', { class: 'gl' }, ...G.map(([t, a, n]) => el('li', { class: a >= n ? 'ok' : '' }, el('span', { text: t }), el('b', { text: a >= n && n === 1 ? 'hotovo' : `${a} / ${n}` })))));
    o.push(el('h3', { text: 'Co lidé potřebují' }), el('ul', { class: 'nd' }, ...C.need.map(n => el('li', { title: n.tip }, el('span', { text: n.name }), bar(n.v)))), el('p', { class: 'dim', text: `Volné ruce: ${free}` }), el('p', { class: 'dim', title: 'Roste za splněné královy žádosti a za spokojené lidi. Klesá, když slib nedodržíš nebo nezaplatíš daň.', text: `Pověst u krále: ${rep} ze 100` })); b.replaceChildren(...o);
  }
  // ------------------------------------------------ okna
  modal(title, text, btns, after) { const m = $('#ev'); $('#evN').textContent = title; $('#evT').replaceChildren(...text.split('\n\n').map(t => el('p', { text: t }))); $('#evX').replaceChildren(); $('#evB').replaceChildren(...btns.map(([t, f], i) => el('button', { ...(i ? {} : { class: 'go' }), text: t, onclick: () => { this.close(); after?.(i); f?.(i); } }))); m.hidden = $('#shade').hidden = false; $('#evB').firstChild.focus(); }
  close() { $('#ev').hidden = $('#shade').hidden = true; this.busy = false; }
  event(d, done) { this.modal(d.title, d.text, d.btns.map(([t]) => [t]), i => done(i)); }
  /** Obchod: výběr se jen skládá do košíku a platí až po stisku Hotovo. */
  shop() {
    const C = this.g.camp, S = this.g.sim.res, big = k => RES[k][0].toUpperCase() + RES[k].slice(1); let B = {}; C.dialog ||= { btns: [], shop: 1 };
    this.modal('Obchod s kupci', 'Vyber, co prodáš a co koupíš. Nic neplatí, dokud nestiskneš Hotovo. Kupci prodávají za dvojnásobek toho, co ti dají, a mají jen omezenou hotovost.', [['Hotovo', () => { C.settleDeal(B); this.ui.refresh(); if (C.dialog?.shop) C.dialog = null; C.next(); }], ['Odejít bez obchodu', () => { if (C.dialog?.shop) C.dialog = null; C.next(); }]]); this.busy = true;
    const back = el('button', { text: 'Vrátit výběr', onclick: () => { B = {}; draw(); } }); $('#evB').insertBefore(back, $('#evB').lastChild);
    const draw = f => {
      const s = f && [f.dataset.q, f.dataset.d], d = C.deal(B); back.disabled = !Object.values(B).some(Boolean); $('#evX').replaceChildren(el('p', { class: 'cash', text: `Tvoje groše: ${Math.floor(S.grose)}` + (back.disabled ? '' : `, po obchodu ${Math.floor(d.grose)}`) }), el('p', { class: 'dim', text: `Hotovost kupců: ${Math.floor(d.purse)}` }), el('table', {}, el('thead', {}, el('tr', {}, ...['Zboží', 'Máš', 'Prodat', 'Výběr', 'Koupit'].map(t => el('th', { text: t })))), el('tbody', {}, ...Object.keys(PRICE).map(k => { const b = B[k] || 0; return el('tr', {}, el('td', { text: big(k) }), el('td', { text: `${Math.floor(S[k] || 0)} / ${C.cap(k)}` }), ...[-1, 0, 1].map(m => { if (!m) return el('td', { class: b ? 'pick' : 'dim', text: b > 0 ? `+${b}` : b < 0 ? `−${-b}` : '0' }); let n = m * 5; while (n && !C.canDeal(B, k, n)) n -= m; return el('td', {}, el('button', { 'data-q': k, 'data-d': m, ...(n ? {} : { disabled: '' }), 'aria-label': `${m < 0 ? 'Prodat' : 'Koupit'}: ${RES[k]}`, text: m < 0 ? `−5 za ${PRICE[k] * 5}` : `+5 za ${PRICE[k] * 10}`, onclick: e => { B[k] = b + n; draw(e.currentTarget); } })); })); })))); if (s) $(`#evX [data-q="${s[0]}"][data-d="${s[1]}"]`)?.focus();
    }; draw();
  }
  /** co je ve skladu, v sýpce nebo na táborovém voze */
  stock() {
    const g = this.g, C = g.camp, b = g.sel, M = $('#sM'), L = b && !(b.pr < 1) && STOCK[b.id]; if (!L) { if (M.firstChild) M.replaceChildren(); this.sk = ''; return; }
    const S = g.sim.res, v = L.map(k => [k, Math.floor(S[k] || 0), C ? C.cap(k) : 0]), food = b.id !== 'sklad' && C?.pop ? Math.floor(C.days) : -1, key = JSON.stringify([b.uid, v, food]); if (key === this.sk && M.firstChild) return; this.sk = key;
    const n = id => g.blds.filter(q => q.id === id && !(q.pr < 1)).length, all = b.id === 'tabor' ? n('sklad') + n('sypka') + n('tabor') : n(b.id) + n('tabor');
    M.replaceChildren(el('h3', { text: 'Co je uvnitř' }), el('table', { class: 'st' }, el('tbody', {}, ...v.map(([k, a, c]) => el('tr', {}, el('td', { text: RES[k][0].toUpperCase() + RES[k].slice(1) }), el('td', {}, el('b', { text: a }), ...(c ? [el('small', { text: ` z ${c}` })] : [])), ...(c ? [el('td', {}, el('i', { class: a >= c ? 'lo' : a > c * .85 ? 'mi' : '', style: `--v:${Math.round(Math.min(1, a / c) * 100)}%`, title: a >= c ? 'Plno, víc se nevejde' : `Vejde se ještě ${c - a}` }))] : []))))),
      ...(food >= 0 ? [el('p', { class: food < 2 ? 'bad' : '', text: food < 1 ? 'Jídlo dojde ještě dnes.' : `Jídlo vydrží asi ${food} ${food === 1 ? 'den' : food < 5 ? 'dny' : 'dní'}.` })] : []), ...(all > 1 ? [el('p', { text: b.id === 'sypka' ? 'Zásoby jsou společné pro všechny sýpky a tábor.' : b.id === 'sklad' ? 'Zásoby jsou společné pro všechny sklady a tábor.' : 'Zásoby jsou společné se sklady a sýpkami.' })] : []));
  }
  card(id, c) { const C = this.g.camp, L = C.locked(id); c.append(priceTag(id)); if (L) { c.classList.add('lock'); c.setAttribute('aria-disabled', 'true'); c.lastChild.replaceChildren(el('i', { class: 'free', text: L > 3 ? '' : RANK[lvl(id)] })); c.title = 'Odemkne se, až sídlo povýší: ' + RANK[L]; } }
  /** doplní panel vybrané stavby; vrací true, když se ještě staví */
  side(b) {
    const C = this.g.camp, A = $('#sA'), L = $('#sL'); if (!C.done(b)) { const n = C.crew(b); L.replaceChildren(el('li', { text: `${b.burnt ? 'Opravuje se po požáru' : 'Staví se'}: ${Math.round(b.pr * 100)} %` }), el('li', b.owe ? { class: 'bad', text: `Na opravu chybí: ${C.bill(b.owe)}. Vezme se ze zásob, jakmile tam bude.` } : { text: n ? `Pracuje na ní lidí: ${n}` : 'Čeká na volné ruce. Staví se jen ve dne.' })); $('#sF').hidden = true; for (const x of [...A.children]) if (x.textContent === 'Jiný vzhled') x.remove(); return true; }
    if (b.def.jobs) { A.prepend(el('button', { text: b.off ? 'Obnovit provoz' : 'Zastavit provoz', onclick: () => { b.off = !b.off; b.note = ''; this.g.changed(); } })); if (b.off) L.prepend(el('li', { class: 'bad', text: 'Provoz stojí, lidé pomáhají jinde.' })); else if (C.why(b)) L.prepend(el('li', { class: 'bad', text: C.why(b) })); }
    if (b.id === 'kamenik') { const q = C.quarry(b); if (q) L.append(el('li', { text: `Ložisko: zbývá kamene ${C.left(q)}.` })); } if (b.id === 'drevorubec' || b.id === 'hajovna') L.append(el('li', { text: C.spotInfo(b) })); if (b.id === 'krcma') L.append(el('li', { text: `Piva v zásobě: ${Math.floor(this.g.sim.res.pivo || 0)}.` })); if (['krcma', 'kostel', 'kostelik', 'studna', 'kasna', 'trznice', 'stanek', 'lazne', 'kriz'].includes(b.id)) L.append(el('li', { text: C.spotInfo(b) })); return false;
  }
  /** kdo ve stavbě pracuje, a volná místa, která může hráč obsadit */
  workers(b, W, P) {
    const g = this.g, C = g.camp, ui = this.ui, n = b.def.jobs; P.push(el('h3', { text: `Pracuje tu ${W.length} z ${n}` }), el('ul', {}, ...W.map(q => ui.who(q, b.def.job + (q.pin === b.uid ? ', dosazen tebou' : ''), C && el('button', { class: 'x', title: 'Uvolnit z práce', 'aria-label': `Uvolnit: ${q.name}`, text: '×', onclick: () => C.release(q) })))));
    if (!C || W.length >= n || b.off) return; if (!ui.choose) { P.push(el('button', { class: 'add', text: 'Dosadit člověka', onclick: () => { ui.choose = true; ui.select(b); } })); return; }
    const L = g.people.list.filter(q => !q.bye && q.job !== b && q.home).sort((a, c) => (a.job ? 1 : 0) - (c.job ? 1 : 0) || Math.hypot(a.home.x - b.x, a.home.z - b.z) - Math.hypot(c.home.x - b.x, c.home.z - b.z)).slice(0, 14); P.push(el('h3', { text: 'Koho dosadit?' }), el('ul', {}, ...L.map(q => el('li', { class: 'who' }, el('button', { class: 'nm', onclick: () => { ui.choose = false; C.assign(q, b); } }, el('b', { text: q.name }), el('span', { text: q.job ? `teď ${q.job.def.job}` : 'bez práce' }))))), el('button', { class: 'add', text: 'Zpět', onclick: () => { ui.choose = false; ui.select(b); } }));
  }
  /** ukazatele potřeb u vybraného člověka nebo domu, překreslí se jen při změně */
  live() {
    const g = this.g, C = g.camp, p = g.selP, b = g.sel, B = $('#sB'); if (!C?.phase || !(p || b?.def.home)) return; const who = p ? [p] : g.people.list.filter(q => q.home === b && !q.bye); if (!who.length) return; const M = new Map(); for (const q of who) for (const e of C.wants(q)) { const o = M.get(e.k); if (o) { o.v += e.v / who.length; if (e.v < o.lo) { o.lo = e.v; o.tip = e.tip; } } else M.set(e.k, { ...e, lo: e.v, v: e.v / who.length }); }
    const N = [...M.values()], h = Math.round(who.reduce((a, q) => a + (q.h ?? 60), 0) / who.length), low = N.filter(e => e.v < .7).sort((a, c) => (a.v - 1) * a.w - (c.v - 1) * c.w).slice(0, 3), key = JSON.stringify([h, N.map(e => Math.round(e.v * 25)), low.map(e => e.tip)]); if (key === ui_.k && B.firstChild) return; ui_.k = key;
    B.replaceChildren(el('h3', { text: `${p ? 'Spokojenost' : 'Spokojenost domu'}: ${h} %` }), el('ul', { class: 'nd' }, ...N.map(e => el('li', { title: e.tip }, el('span', { text: e.name }), bar(e.v)))), ...low.map(e => el('p', { class: 'tipl', text: `${e.name}: ${e.tip}` })), ...(h < 40 ? [el('p', { class: 'tipl bad', text: 'Kdo je dlouho nespokojený, pracuje pomalu a nakonec odejde.' })] : []));
  }
}
