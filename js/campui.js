// Panely hry Od osady k městu: přehled sídla, úkoly, potřeby lidí, události a obchod.
import { RANK, SEASON, RES, PRICE, cost, lvl } from './camp.js';
const $ = s => document.querySelector(s), el = (t, a = {}, ...k) => { const e = document.createElement(t); for (const q in a) q.startsWith('on') ? e.addEventListener(q.slice(2), a[q]) : q === 'text' ? e.textContent = a[q] : e.setAttribute(q, a[q]); e.append(...k); return e; };
export const MARK = { drevo: '#b07a44', kamen: '#a9adb0', nastroje: '#6f9cc4', grose: '#e2b93b', obili: '#d9c56a' };
/** cena jako řada barevných značek s čísly */
export const priceTag = id => { const c = cost(id), k = Object.keys(c); return el('span', { class: 'cost', 'aria-label': k.length ? 'Cena: ' + k.map(q => `${RES[q]} ${c[q]}`).join(', ') : 'Zdarma' }, ...(k.length ? k.map(q => el('i', { style: `--m:${MARK[q]}`, title: RES[q], text: c[q] })) : [el('i', { class: 'free', text: 'zdarma' })])); };

export class CampUI {
  constructor(ui) {
    this.ui = ui; this.g = ui.g; this.key = ''; this.open = !matchMedia('(max-width:820px)').matches; $('#gB').onclick = () => { this.open = !this.open; this.key = ''; this.draw(); };
    $('#play').onclick = () => { $('#menu').hidden = true; if (this.g.camp) return this.g.free(); this.start(); }; $('#again').onclick = () => ui.ask('Začít hru Od osady k městu znovu? Současná osada se přepíše, jakmile postavíš nový tábor.', () => this.g.campaign());
  }
  start() { const d = this.ui.saved('osada'); d ? (this.g.save(), this.g.select(null), this.g.setTool(null), this.g.load(d), this.resume()) : this.g.campaign(); }
  /** přepne obrazovku podle toho, co se právě hraje */
  mode() { const C = this.g.camp; document.body.classList.toggle('camp', !!C); $('#goal').hidden = !C; for (const s of ['#new', '#demo', '#hour', '#lock']) $(s).hidden = !!C; $('#again').hidden = !C; $('#r-grose').parentNode.hidden = !C; $('#play').textContent = C ? 'Přejít na volné stavění' : 'Hrát Od osady k městu'; this.key = ''; if (!C) this.close(); this.ui.open(this.ui.cat); this.draw(); }
  resume() { this.ui.hint(`Vítej zpět. ${RANK[this.g.camp.rank]}, ${SEASON[this.g.camp.season].toLowerCase()}, ${this.g.camp.year}. rok.`); }
  welcome(had) { this.modal('Středověké město', 'Jak chceš hrát?\n\nOd osady k městu: začneš s osmi lidmi a čtyřmi stany. Staráš se o jídlo, teplo i spokojenost a vedeš sídlo od osady až ke královskému městu.\n\nVolné stavění: všechno je zdarma a hned hotové, stavíš podle sebe.', [['Od osady k městu', () => this.start()], [had ? 'Pokračovat ve volném stavění' : 'Volné stavění', () => { }]], () => this.g.constructor.pref('uvod', '1')); }
  intro() { this.open = !matchMedia('(max-width:820px)').matches; this.ui.hint('Vyber místo pro tábor a klikni. Hodí se rovina blízko lesa.'); }
  tick() { this.draw(); }
  draw() {
    const C = this.g.camp; if (!C) return; const S = this.g.sim.res, G = C.phase ? C.goalList() : [], tip = C.advice(), free = this.g.people.list.filter(p => !p.job && !p.bye).length, h = Math.round(C.happy), k = JSON.stringify([C.rank, C.day, h, G, tip, free, C.trade, C.req, C.need.map(n => Math.round(n.v * 20)), this.open, C.phase, C.req && S[C.req.k] >= C.req.n]); if (k === this.key) return; this.key = k;
    $('#gN').textContent = RANK[C.rank]; $('#gS').textContent = `${SEASON[C.season]}, ${C.year}. rok`; $('#gH').textContent = `${h} %`; $('#gH').className = h < 35 ? 'bad' : ''; $('#gB').setAttribute('aria-expanded', this.open); const b = $('#gX'); b.hidden = !this.open; if (!this.open) return; const o = [el('p', { class: 'tip', text: tip })]; if (!C.phase) return b.replaceChildren(...o);
    if (C.trade) o.push(el('button', { class: 'go', text: 'Obchodovat s kupci', onclick: () => this.shop() }));
    if (C.req) { const q = C.req, ok = S[q.k] >= q.n; o.push(el('div', { class: 'req' }, el('p', { text: `Král žádá: ${RES[q.k]} ${q.n}, do konce období ${SEASON[q.until % 4].toLowerCase()}.` }), el('button', { ...(ok ? { class: 'go' } : { disabled: '' }), text: ok ? 'Odevzdat králi' : `Máš zatím ${Math.floor(S[q.k])}`, onclick: () => { C.give(); this.draw(); } }))); }
    if (G.length) o.push(el('h3', { text: ['Aby z osady byla ves', 'Aby ze vsi bylo městečko', 'Aby z městečka bylo město'][C.rank] }), el('ul', { class: 'gl' }, ...G.map(([t, a, n]) => el('li', { class: a >= n ? 'ok' : '' }, el('span', { text: t }), el('b', { text: a >= n && n === 1 ? 'hotovo' : `${a} / ${n}` })))));
    o.push(el('h3', { text: 'Co lidé potřebují' }), el('ul', { class: 'nd' }, ...C.need.map(n => el('li', { title: n.tip }, el('span', { text: n.name }), el('i', { class: n.v < .4 ? 'lo' : n.v < .7 ? 'mi' : '', style: `--v:${Math.round(n.v * 100)}%`, role: 'img', 'aria-label': `${Math.round(n.v * 100)} %` })))), el('p', { class: 'dim', text: `Volné ruce: ${free}` })); b.replaceChildren(...o);
  }
  // ------------------------------------------------ okna
  modal(title, text, btns, after) { const m = $('#ev'); $('#evN').textContent = title; $('#evT').replaceChildren(...text.split('\n\n').map(t => el('p', { text: t }))); $('#evX').replaceChildren(); $('#evB').replaceChildren(...btns.map(([t, f], i) => el('button', { ...(i ? {} : { class: 'go' }), text: t, onclick: () => { this.close(); after?.(i); f?.(i); } }))); m.hidden = $('#shade').hidden = false; $('#evB').firstChild.focus(); }
  close() { $('#ev').hidden = $('#shade').hidden = true; this.busy = false; }
  event(d, done) { this.modal(d.title, d.text, d.btns.map(([t]) => [t]), i => done(i)); }
  shop() {
    const C = this.g.camp, S = this.g.sim.res; this.busy = true; C.dialog ||= { btns: [], shop: 1 }; this.modal('Obchod s kupci', 'Kupci prodávají za dvojnásobek toho, co ti dají.', [['Hotovo', () => { if (C.dialog?.shop) C.dialog = null; C.next(); }]]); this.busy = true;
    const draw = f => { const s = f && [f.dataset.q, f.dataset.d]; $('#evX').replaceChildren(el('p', { class: 'cash', text: `Tvoje groše: ${Math.floor(S.grose)}` }), el('table', {}, el('thead', {}, el('tr', {}, ...['Zboží', 'Máš', 'Prodat 5', 'Koupit 5'].map(t => el('th', { text: t })))), el('tbody', {}, ...Object.keys(PRICE).map(k => el('tr', {}, el('td', { text: RES[k][0].toUpperCase() + RES[k].slice(1) }), el('td', { text: `${Math.floor(S[k])} / ${C.cap(k)}` }), ...[-5, 5].map(n => { const no = n < 0 ? S[k] < 1 : S.grose < PRICE[k] * 2 || S[k] + 1 > C.cap(k); return el('td', {}, el('button', { 'data-q': k, 'data-d': n, ...(no ? { disabled: '' } : {}), 'aria-label': `${n < 0 ? 'Prodat' : 'Koupit'} ${RES[k]}`, text: n < 0 ? `+${PRICE[k] * 5}` : `−${PRICE[k] * 10}`, onclick: e => { C.swap(k, n); draw(e.currentTarget); this.ui.refresh(); } })); })))))); if (s) $(`#evX [data-q="${s[0]}"][data-d="${s[1]}"]`)?.focus(); }; draw();
  }
  card(id, c) { const C = this.g.camp, L = C.locked(id); c.append(priceTag(id)); if (L) { c.classList.add('lock'); c.setAttribute('aria-disabled', 'true'); c.lastChild.replaceChildren(el('i', { class: 'free', text: L > 3 ? '' : RANK[lvl(id)] })); c.title = 'Odemkne se, až sídlo povýší: ' + RANK[L]; } }
  /** doplní panel vybrané stavby; vrací true, když se ještě staví */
  side(b) {
    const C = this.g.camp, A = $('#sA'), L = $('#sL'); if (!C.done(b)) { const n = C.crew(b); L.replaceChildren(el('li', { text: `${b.burnt ? 'Opravuje se' : 'Staví se'}: ${Math.round(b.pr * 100)} %` }), el('li', { text: n ? `Pracuje na ní lidí: ${n}` : 'Čeká na volné ruce. Staví se jen ve dne.' })); $('#sF').hidden = true; for (const x of [...A.children]) if (x.textContent === 'Jiný vzhled') x.remove(); return true; }
    if (b.def.jobs) { A.prepend(el('button', { text: b.off ? 'Obnovit provoz' : 'Zastavit provoz', onclick: () => { b.off = !b.off; this.g.changed(); } })); if (b.off) L.prepend(el('li', { class: 'bad', text: 'Provoz stojí, lidé pomáhají jinde.' })); } if (b.id === 'sklad') L.prepend(el('li', { text: 'Každý sklad přidá místo pro 80 kusů všeho kromě grošů.' })); return false;
  }
}
