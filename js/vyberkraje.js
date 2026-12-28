// Výběr krajiny při zakládání nové hry: mapky všech krajin, vlevo velká mapa té vybrané.
import { el, $ } from './util.js';
import { TYPY, kraj, novaPodoba, mapka } from './kraje.js';
import { pref, list } from './save.js';

/** podoby zůstanou stejné, i když se hráč v zakládání hry vrátí o krok zpátky */
let P = null, typ = '';
/** při první hře nabídne údolí, potom pokaždé jinou krajinu než minule */
const navrh = () => { if (!list().length && !pref('kraj')) return 'udoli'; const L = Object.keys(TYPY).filter(k => k !== (pref('kraj') || 'udoli')); return L[Math.floor(Math.random() * L.length)]; };
/** hra začala: další nová hra dostane jiné podoby */
export const zapomen = () => { pref('kraj', typ); P = null; };

/** otevře výběr v okně ui.modal; dal([krajina, semínko]) dostane výsledek */
export function vyberKraje(ui, dal, zpet) {
  P ||= (typ = navrh(), {}); ui.modal('Krajina', 'Kde chceš stavět? Údolí je vždycky stejné, ostatní mapy vypadají v každé hře jinak.', [['Pokračovat', () => { dal([typ, P[typ]]); }], ['Zpět', zpet]]);
  const velka = el('canvas', { role: 'img' }), jmeno = el('b'), popis = el('p', { role: 'status' }), jina = el('button', { type: 'button', id: 'jinaB', text: 'Jiná podoba', title: 'Stejný druh krajiny, ale jinak rozložená', onclick: () => { delete P[typ]; podoba(typ); mapka(kraj(typ, P[typ]), male[typ]); ukaz(); } });
  const podoba = k => P[k] ??= novaPodoba(k), male = {}, karty = Object.entries(TYPY).map(([k, T]) => { const c = male[k] = el('canvas', { 'aria-hidden': 'true' }); c.width = c.height = 96; return el('button', { type: 'button', 'data-k': k, 'aria-pressed': 'false', onclick: () => { typ = k; ukaz(); } }, c, el('span', { text: T.n })); });
  const ukaz = () => { mapka(kraj(typ, podoba(typ)), velka, 220); velka.setAttribute('aria-label', `Mapa: ${TYPY[typ].n}`); jmeno.textContent = TYPY[typ].n; popis.textContent = TYPY[typ].t; jina.hidden = typ === 'udoli'; for (const b of karty) b.setAttribute('aria-pressed', String(b.dataset.k === typ)); };
  const okno = el('div', { class: 'kraj' }, el('div', { class: 'kV' }, velka, el('div', {}, jmeno, popis, el('p', { class: 'dim leg' }, ...[['#2c545f', 'voda'], ['#263e22', 'les'], ['#808c3e', 'dobrá půda'], ['#d8d5cc', 'kámen']].map(([c, t]) => el('span', { style: `--c:${c}`, text: t }))), jina)), el('div', { class: 'kM' }, ...karty));
  $('#evX').replaceChildren(okno); $('#ev').classList.add('siroke'); ukaz();
  const L = Object.keys(TYPY); (function kresli() { const k = L.shift(); if (!k || !okno.isConnected || !P) return; mapka(kraj(k, podoba(k)), male[k]); setTimeout(kresli, 0); })(); // mapky přibývají postupně, aby okno neseklo
}
