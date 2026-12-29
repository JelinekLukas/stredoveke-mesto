// Návrhář věže: okno, ve kterém si hráč složí vlastní věž. Vlevo živý náhled, kterým se dá otáčet, vpravo volby.
import * as THREE from 'three';
import { el, $, clamp } from './util.js';
import { Bld } from './buildings.js';
import { VOLBY, ZDIVO, KRYTINA, VZORY, ZAKLAD, cisti, kod, zKodu, jde, nahodna, postav, cena, odolnost, strelba, strazni } from './stavebnice.js';
import { RES } from './camp.js';
import { vyfot } from './snimek.js';
import { pref } from './save.js';

const MAX = 24, cti = (k, f) => { try { return JSON.parse(pref(k)) ?? f; } catch { return f; } };
export const posledniVez = () => { const s = cti('vez', null); return typeof s === 'string' ? zKodu(s) : zKodu(VZORY[0][1]); };
export const mojeVeze = () => cti('veze', []).filter(q => Array.isArray(q) && typeof q[1] === 'string').map(([n, k]) => [String(n).slice(0, 30), kod(zKodu(k))]);

/** model věže jen pro náhled; po použití se hned uklidí z grafické karty */
export function model(g, R) { const b = new Bld(3), M = new THREE.Group(); postav(b, R); for (const k of ['base', 'up1', 'roof']) if (!b.g[k].empty()) M.add(new THREE.Mesh(b.g[k].build(), g.mat)); M.vrch = b.vrch; M.uklid = () => M.children.forEach(m => m.geometry.dispose()); return M; }
const KUS = new Map(); // už vyfocené věže
/** malý obrázek věže; usek 'vrsek' ukáže jen horní část */
export function obrazekVeze(g, R, W, H, usek) { const k = kod(R) + W + (usek || ''); if (KUS.has(k)) return KUS.get(k); const M = model(g, R), h = R.s * (R.t === 'obd' ? .72 : .6) + 1.2, y0 = usek ? R.v - 3.2 : 0, y1 = Math.min(M.vrch, usek ? R.v + 13 : 99), im = vyfot(g, M, W, H, { k: usek ? 4.1 : 4.4, dir: [.5, .2, .84], box: new THREE.Box3(new THREE.Vector3(-h, y0, -h), new THREE.Vector3(h, Math.max(y1, y0 + 6), h)) }); M.uklid(); if (KUS.size > 260) KUS.delete(KUS.keys().next().value); KUS.set(k, im); return im; }

const KARTY = [['vzor', 'Předlohy'], ['tvar', 'Tvar', ['t', 's', 'v', 'p']], ['zdi', 'Zdi', ['d', 'q', 'n', 'r', 'o']], ['vrs', 'Vršek', ['h', 'u']], ['str', 'Střecha', ['e', 'k', 'i', 'l']], ['ozd', 'Ozdoby', ['a', 'w', 'x', 'z', 'b']]], FOTO = { t: '', p: '', h: 'vrsek', u: 'vrsek', e: 'vrsek' };

/** Otevře návrháře. co = {ok, stara: recept přestavované věže}; hotovo(recept) po potvrzení, zrus() při zavření. */
export function navrharVeze(ui, R0, { ok = 'Postavit', stara = null, plati = cena, mel = {}, nadpis = 'Vlastní věž' }, hotovo, zrus) {
  const g = ui.g, C = g.camp; let R = cisti(R0), karta = stara ? 'tvar' : 'vzor', yaw = .55, sklon = .16, fronta = [], M = null, zivy = true;
  const konec = f => () => { zivy = false; fronta = []; M?.uklid(); M = null; f(); }; ui.camp.modal(nadpis, 'Skládej věž z dílů. Náhledem můžeš otáčet tažením.', [[ok, konec(() => { pref('vez', JSON.stringify(kod(R))); hotovo(R); })], ['Zrušit', konec(() => zrus?.())]]);
  const cv = el('canvas', { width: 300, height: 400, role: 'img', 'aria-label': 'Náhled věže', class: 'vK' }), info = el('p', { class: 'vI', role: 'status' }), S = el('div', { class: 'nS' });
  const foto = ss => { if (!M) return; const c = Math.cos(sklon), h = R.s * (R.t === 'obd' ? .72 : .58) + 1; cv.getContext('2d').putImageData(vyfot(g, M, 300, 400, { ss, yaw, k: 5, dir: [Math.sin(yaw) * c, Math.sin(sklon), Math.cos(yaw) * c], box: new THREE.Box3(new THREE.Vector3(-h, -1, -h), new THREE.Vector3(h, Math.max(M.vrch + 1.5, 14), h)) }), 0, 0); };
  const cenik = () => { if (!C) return info.replaceChildren(`Zdarma. ${strazni(R) > 1 ? 'Dva strážní.' : 'Jeden strážný.'}`); const c = plati(R), o = {}; for (const k in c) if (c[k] > (mel[k] || 0)) o[k] = c[k] - (mel[k] || 0); const no = C.lack(o), t = Object.keys(o).length ? Object.keys(o).map(k => `${RES[k].toLowerCase()} ${o[k]}`).join(', ') : 'nic'; info.replaceChildren(el('b', { text: `${stara ? 'Doplatek' : 'Cena'}: ${t}` }), ...(no ? [el('span', { class: 'bad', text: no })] : []), el('span', { text: `Dostřel ${strelba(R)[0]} m, odolnost ${odolnost(R)}, ${strazni(R) > 1 ? 'dva strážní' : 'jeden strážný'}.` })); $('#evB button').disabled = !!(stara && no); };
  const maluj = () => { M?.uklid(); M = model(g, R); foto(2); cenik(); };
  const zmen = o => { const n = cisti({ ...R, ...o }); R = n; maluj(); volby(); };
  // obrázky na tlačítkách se fotí postupně, aby okno neškubalo
  const dalsi = () => { if (!zivy || !fronta.length) return; const [c, r, u] = fronta.shift(); if (c.isConnected) c.getContext('2d').putImageData(obrazekVeze(g, r, c.width, c.height, u), 0, 0); setTimeout(dalsi, 0); };
  const tlac = (r, jm, stisk, f, u, w = 84, h = 104) => { const c = el('canvas', { width: w, height: h }); fronta.push([c, r, u]); return el('button', { type: 'button', title: jm, 'aria-pressed': String(stisk), onclick: f }, c, el('span', { text: jm })); };
  const rada = f => {
    const [n, L] = VOLBY[f], O = L.filter(([k]) => jde(R, f, k)); if (O.length < 2) return null; const t = 'vyber ' + (f in FOTO ? 'fot' : ['d', 'q', 'k'].includes(f) ? 'lat' : 'txt');
    return el('fieldset', { class: t, 'data-r': f }, el('legend', { text: n }), el('div', {}, ...O.map(([k, jm]) => { let b; if (f in FOTO) b = tlac(cisti({ ...R, [f]: k }), jm, R[f] === k, () => zmen({ [f]: k }), FOTO[f]); else { b = el('button', { type: 'button', title: jm, 'aria-pressed': String(R[f] === k), onclick: () => zmen({ [f]: k }) }); const z = f === 'k' ? KRYTINA[k] : f === 'd' || f === 'q' ? ZDIVO[k] : null; if (z) { const o = el('i', { style: `background-image:url(textures/${z[1]}_c.jpg)` }), q = z[2]; o.append(el('i', { style: `background:${typeof q === 'string' ? q : `rgb(${(Array.isArray(q) ? q : [q, q, q]).map(x => Math.round(clamp(x / 1.55) * 255)).join()})`}` })); b.append(o); } b.append(el('span', { text: jm })); } b.dataset.k = k; return b; })));
  };
  const seznam = () => { const L = mojeVeze(), jm = el('input', { type: 'text', maxlength: 30, value: `Moje věž ${L.length + 1}`, 'aria-label': 'Jméno návrhu' }), k = kod(R), je = L.some(q => q[1] === k); return [
    el('fieldset', { class: 'vyber fot', 'data-r': 'moje' }, el('legend', { text: 'Moje návrhy' }), el('div', {}, ...L.map(([n, c], i) => el('div', { class: 'muj' }, tlac(zKodu(c), n, c === k, () => zmen(zKodu(c))), el('button', { type: 'button', class: 'x', 'aria-label': `Smazat návrh ${n}`, title: 'Smazat návrh', text: '×', onclick: () => { pref('veze', JSON.stringify(mojeVeze().filter((_, j) => j !== i))); volby(); } })))), ...(je ? [] : L.length >= MAX ? [el('p', { class: 'dim', text: `Víc než ${MAX} návrhů se neuloží. Nejdřív nějaký smaž.` })] : [el('form', { class: 'ulo', onsubmit: e => { e.preventDefault(); pref('veze', JSON.stringify([...mojeVeze(), [jm.value.trim() || `Moje věž ${L.length + 1}`, k]])); volby(); } }, jm, el('button', { text: 'Uložit tenhle návrh' }))])),
    el('fieldset', { class: 'vyber fot', 'data-r': 'vzor' }, el('legend', { text: 'Podle skutečných hradů' }), el('div', {}, ...VZORY.map(([n, c]) => tlac(zKodu(c), n, c === k, () => zmen(zKodu(c))))))]; };
  const volby = () => {
    const a = document.activeElement?.closest?.('.nS button'), kde = a?.dataset.k && [a.closest('fieldset').dataset.r, a.dataset.k], y = S.scrollTop; const bezi = fronta.length; fronta = []; const P = KARTY.find(q => q[0] === karta)[2]; S.replaceChildren(...(P ? P.map(rada).filter(Boolean) : seznam())); if (P) { fronta.sort((p, q) => (kod(p[1]) === kod(R) ? 0 : 1) - (kod(q[1]) === kod(R) ? 0 : 1)); } S.scrollTop = y; if (kde) S.querySelector(`[data-r="${kde[0]}"] [data-k="${kde[1]}"]`)?.focus({ preventScroll: true }); if (!bezi) setTimeout(dalsi, 0);
  };
  const T = KARTY.map(([k, n]) => el('button', { type: 'button', role: 'tab', 'aria-selected': String(k === karta), text: n, onclick: () => { karta = k; T.forEach((b, i) => b.setAttribute('aria-selected', String(KARTY[i][0] === k))); S.scrollTop = 0; volby(); } }));
  let tah = null; cv.onpointerdown = e => { tah = [e.clientX, e.clientY]; cv.setPointerCapture?.(e.pointerId); }; cv.onpointermove = e => { if (!tah) return; yaw -= (e.clientX - tah[0]) * .012; sklon = clamp(sklon + (e.clientY - tah[1]) * .006, -.05, .9); tah = [e.clientX, e.clientY]; if (cv.ceka) return; cv.ceka = 1; setTimeout(() => { cv.ceka = 0; foto(tah ? 1 : 2); }, 16); }; cv.onpointerup = cv.onpointercancel = () => { tah = null; foto(2); };
  const toc = d => el('button', { type: 'button', 'aria-label': d > 0 ? 'Otočit doprava' : 'Otočit doleva', text: d > 0 ? '↻' : '↺', onclick: () => { yaw += d * Math.PI / 4; foto(2); } });
  $('#evX').replaceChildren(el('div', { class: 'nav veznav' }, el('div', { class: 'vN' }, cv, el('div', { class: 'vT' }, toc(-1), el('button', { type: 'button', id: 'nahV', text: 'Náhodná věž', onclick: () => zmen(nahodna()) }), toc(1)), info), el('div', { class: 'nP' }, el('div', { role: 'tablist', class: 'nT' }, ...T), S))); $('#ev').classList.add('siroke', 'vez'); maluj(); volby(); return { get R() { return R; } };
}
export { ZAKLAD };
