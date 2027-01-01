// Návrhář: okno, ve kterém si hráč složí vlastní věž, hradbu nebo bránu. Co která stavba umí, říká STAV v js/stavebnice.js. Vlevo živý náhled, kterým se dá otáčet, vpravo volby.
import * as THREE from 'three';
import { el, $, clamp } from './util.js';
import { Bld } from './buildings.js';
import { STAV, ZDIVO, KRYTINA, ZAKLAD, druh, cisti, kod, zKodu } from './stavebnice.js';
import { RES } from './camp.js';
import { vyfot } from './snimek.js';
import { pref } from './save.js';

const MAX = 24, cti = (k, f) => { try { return JSON.parse(pref(k)) ?? f; } catch { return f; } };
const naposled = id => { const s = cti(STAV[id].pamet[0], null); return typeof s === 'string' ? zKodu(s, id) : null; };
export const posledni = id => naposled(id) || zKodu(STAV[id].VZORY[0][1], id);
export const mojeNavrhy = id => cti(STAV[id].pamet[1], []).filter(q => Array.isArray(q) && typeof q[1] === 'string').map(([n, k]) => [String(n).slice(0, 30), kod(zKodu(k, id))]);

/** model jen pro náhled; po použití se hned uklidí z grafické karty. Hradba se ukazuje jako kus zdi o třech dílech. */
export function model(g, R) { const M = new THREE.Group(), K = druh(R); M.vrch = 0; for (const [r, x] of K.rozloz?.(R) || [[R, 0]]) { const b = new Bld(3); K.postav(b, r); for (const k of ['base', 'up1', 'roof']) if (!b.g[k].empty()) { const m = new THREE.Mesh(b.g[k].build(), g.mat); m.position.x = x; M.add(m); } M.vrch = Math.max(M.vrch, b.vrch); } M.uklid = () => M.children.forEach(m => m.geometry.dispose()); return M; }
const KUS = new Map(); // už vyfocené návrhy
/** malý obrázek stavby; usek 'vrsek' ukáže jen horní část, 'dole' jen průjezd */
export function obrazek(g, R, W, H, usek) { const k = (R.id || '') + kod(R) + W + (usek || ''); if (KUS.has(k)) return KUS.get(k); const M = model(g, R), K = druh(R), [h0, v0] = K.ram(R), h = usek === 'dole' ? 3 : usek && R.id === 'hradba' ? 4 : h0, y0 = usek === 'vrsek' ? v0 - 3.2 : 0, y1 = usek === 'dole' ? 5 : Math.min(M.vrch, usek ? v0 + 13 : 99), im = vyfot(g, M, W, H, { k: usek ? 4.1 : 4.4, dir: [.5, .2, .84], box: new THREE.Box3(new THREE.Vector3(-h, y0, -h), new THREE.Vector3(h, Math.max(y1, y0 + (R.id ? 4 : 6)), h)) }); M.uklid(); if (KUS.size > 260) KUS.delete(KUS.keys().next().value); KUS.set(k, im); return im; }

/** Otevře návrháře. co = {ok, stara: recept přestavované stavby, rozsah: [[popis, plati(recept), mel]] – co všechno se má přestavět}; hotovo(recept, který rozsah) po potvrzení, zrus() při zavření. */
export function navrhar(ui, R0, { ok = 'Postavit', stara = null, plati, mel = {}, nadpis, rozsah }, hotovo, zrus) {
  const g = ui.g, C = g.camp, K = druh(R0), id = R0.id || 'vez', { VOLBY, VZORY, FOTO, jde, nahodna, jm: JM } = K, KARTY = [['vzor', 'Předlohy'], ...K.KARTY], [PM, PS] = K.pamet; let roz = 0, R = cisti(R0), karta = stara ? 'tvar' : 'vzor', yaw = .55, sklon = .16, fronta = [], M = null, zivy = true;
  const konec = f => () => { zivy = false; fronta = []; M?.uklid(); M = null; f(); }; ui.camp.modal(nadpis || JM.okno, JM.skladej + ' Náhledem můžeš otáčet tažením.', [[ok, konec(() => { pref(PM, JSON.stringify(kod(R))); hotovo(R, roz); })], ['Zrušit', konec(() => zrus?.())]]);
  const cv = el('canvas', { width: 300, height: 400, role: 'img', 'aria-label': `Náhled ${JM.ceho}`, class: 'vK' }), info = el('p', { class: 'vI', role: 'status' }), S = el('div', { class: 'nS' });
  const foto = ss => { if (!M) return; const c = Math.cos(sklon), h = K.ram(R)[0]; cv.getContext('2d').putImageData(vyfot(g, M, 300, 400, { ss, yaw, k: 5, dir: [Math.sin(yaw) * c, Math.sin(sklon), Math.cos(yaw) * c], box: new THREE.Box3(new THREE.Vector3(-h, -1, -h), new THREE.Vector3(h, Math.max(M.vrch + 1.5, id === 'vez' ? 14 : 8), h)) }), 0, 0); };
  const cenik = () => { if (!C) return info.replaceChildren(`Zdarma. ${K.info(R)[1]}`); const [, pl, me] = rozsah?.[roz] || [0, plati, mel], c = pl(R), o = {}; for (const k in c) if (c[k] > (me[k] || 0)) o[k] = c[k] - (me[k] || 0); const no = C.lack(o), t = Object.keys(o).length ? Object.keys(o).map(k => `${RES[k].toLowerCase()} ${o[k]}`).join(', ') : 'nic'; info.replaceChildren(el('b', { text: `${stara ? 'Doplatek' : 'Cena'}: ${t}` }), ...(no ? [el('span', { class: 'bad', text: no })] : []), el('span', { text: K.info(R)[0] })); $('#evB button').disabled = !!(stara && no); };
  const maluj = () => { M?.uklid(); M = model(g, R); foto(2); cenik(); };
  const zmen = o => { const n = cisti({ ...R, ...o }); R = n; maluj(); volby(); };
  // obrázky na tlačítkách se fotí postupně, aby okno neškubalo
  const dalsi = () => { if (!zivy || !fronta.length) return; const [c, r, u] = fronta.shift(); if (c.isConnected) c.getContext('2d').putImageData(obrazek(g, r, c.width, c.height, u), 0, 0); setTimeout(dalsi, 0); };
  const tlac = (r, jm, stisk, f, u, w = 84, h = 104) => { const c = el('canvas', { width: w, height: h }); fronta.push([c, r, u]); return el('button', { type: 'button', title: jm, 'aria-pressed': String(stisk), onclick: f }, c, el('span', { text: jm })); };
  const rada = f => {
    const [n, L] = VOLBY[f], O = L.filter(([k]) => jde(R, f, k)); if (O.length < 2) return null; const t = 'vyber ' + (f in FOTO ? 'fot' : ['d', 'q', 'k'].includes(f) ? 'lat' : 'txt');
    return el('fieldset', { class: t, 'data-r': f }, el('legend', { text: n }), el('div', {}, ...O.map(([k, jm]) => { let b; if (f in FOTO) b = tlac(cisti({ ...R, [f]: k }), jm, R[f] === k, () => zmen({ [f]: k }), FOTO[f]); else { b = el('button', { type: 'button', title: jm, 'aria-pressed': String(R[f] === k), onclick: () => zmen({ [f]: k }) }); const z = f === 'k' ? KRYTINA[k] : f === 'd' || f === 'q' ? ZDIVO[k] : null; if (z) { const o = el('i', { style: `background-image:url(textures/${z[1]}_c.jpg)` }), q = z[2]; o.append(el('i', { style: `background:${typeof q === 'string' ? q : `rgb(${(Array.isArray(q) ? q : [q, q, q]).map(x => Math.round(clamp(x / 1.55) * 255)).join()})`}` })); b.append(o); } b.append(el('span', { text: jm })); } b.dataset.k = k; return b; })));
  };
  /** převezme zdivo a krytinu z naposledy navržené stavby jiného druhu */
  const sladit = () => { const L = Object.keys(STAV).filter(k => k !== id).map(k => [k, naposled(k)]).filter(q => q[1]); if (!L.length) return []; return [el('fieldset', { class: 'vyber txt', 'data-r': 'sladit' }, el('legend', { text: 'Sladit zdivo a krytinu s posledním návrhem' }), el('div', {}, ...L.map(([k, r]) => { const b = el('button', { type: 'button', onclick: () => zmen({ d: r.d, q: r.q, k: r.k }) }, el('span', { text: { vez: 'Jako věž', hradba: 'Jako hradba', brana: 'Jako brána' }[k] })); b.dataset.k = k; return b; })))]; };
  const seznam = () => { const L = mojeNavrhy(id), jm = el('input', { type: 'text', maxlength: 30, value: `${JM.moje} ${L.length + 1}`, 'aria-label': 'Jméno návrhu' }), k = kod(R), je = L.some(q => q[1] === k); return [
    el('fieldset', { class: 'vyber fot', 'data-r': 'moje' }, el('legend', { text: 'Moje návrhy' }), el('div', {}, ...L.map(([n, c], i) => el('div', { class: 'muj' }, tlac(zKodu(c, id), n, c === k, () => zmen(zKodu(c, id))), el('button', { type: 'button', class: 'x', 'aria-label': `Smazat návrh ${n}`, title: 'Smazat návrh', text: '×', onclick: () => { pref(PS, JSON.stringify(mojeNavrhy(id).filter((_, j) => j !== i))); volby(); } })))), ...(je ? [] : L.length >= MAX ? [el('p', { class: 'dim', text: `Víc než ${MAX} návrhů se neuloží. Nejdřív nějaký smaž.` })] : [el('form', { class: 'ulo', onsubmit: e => { e.preventDefault(); pref(PS, JSON.stringify([...mojeNavrhy(id), [jm.value.trim() || `${JM.moje} ${L.length + 1}`, k]])); volby(); } }, jm, el('button', { text: 'Uložit návrh' }))])),
    el('fieldset', { class: 'vyber fot', 'data-r': 'vzor' }, el('legend', { text: JM.vzory }), el('div', {}, ...VZORY.map(([n, c]) => tlac(zKodu(c, id), n, c === k, () => zmen(zKodu(c, id))))))]; };
  const volby = () => {
    const a = document.activeElement?.closest?.('.nS button'), kde = a?.dataset.k && [a.closest('fieldset').dataset.r, a.dataset.k], y = S.scrollTop; const bezi = fronta.length; fronta = []; const P = KARTY.find(q => q[0] === karta)[2]; S.replaceChildren(...(P ? [...P.map(rada).filter(Boolean), ...(karta === 'zdi' ? sladit() : [])] : seznam())); if (P) { fronta.sort((p, q) => (kod(p[1]) === kod(R) ? 0 : 1) - (kod(q[1]) === kod(R) ? 0 : 1)); } S.scrollTop = y; if (kde) S.querySelector(`[data-r="${kde[0]}"] [data-k="${kde[1]}"]`)?.focus({ preventScroll: true }); if (!bezi) setTimeout(dalsi, 0);
  };
  const T = KARTY.map(([k, n]) => el('button', { type: 'button', role: 'tab', 'aria-selected': String(k === karta), text: n, onclick: () => { karta = k; T.forEach((b, i) => b.setAttribute('aria-selected', String(KARTY[i][0] === k))); S.scrollTop = 0; volby(); } }));
  let tah = null; cv.onpointerdown = e => { tah = [e.clientX, e.clientY]; cv.setPointerCapture?.(e.pointerId); }; cv.onpointermove = e => { if (!tah) return; yaw -= (e.clientX - tah[0]) * .012; sklon = clamp(sklon + (e.clientY - tah[1]) * .006, -.05, .9); tah = [e.clientX, e.clientY]; if (cv.ceka) return; cv.ceka = 1; setTimeout(() => { cv.ceka = 0; foto(tah ? 1 : 2); }, 16); }; cv.onpointerup = cv.onpointercancel = () => { tah = null; foto(2); };
  const toc = d => el('button', { type: 'button', 'aria-label': d > 0 ? 'Otočit doprava' : 'Otočit doleva', text: d > 0 ? '↻' : '↺', onclick: () => { yaw += d * Math.PI / 4; foto(2); } });
  const kolik = rozsah?.length > 1 ? el('div', { class: 'vR', role: 'group', 'aria-label': 'Co přestavět' }) : null, kol = () => kolik?.replaceChildren(...rozsah.map(([t], i) => el('button', { type: 'button', 'aria-pressed': String(i === roz), text: t, onclick: () => { roz = i; kol(); cenik(); } }))); kol();
  $('#evX').replaceChildren(el('div', { class: 'nav veznav' }, el('div', { class: 'vN' }, cv, el('div', { class: 'vT' }, toc(-1), el('button', { type: 'button', id: 'nahV', text: JM.nahoda, onclick: () => zmen(nahodna()) }), toc(1)), ...(kolik ? [kolik] : []), info), el('div', { class: 'nP' }, el('div', { role: 'tablist', class: 'nT' }, ...T), S))); $('#ev').classList.add('siroke', 'vez'); maluj(); volby(); return { get R() { return R; } };
}
export { ZAKLAD };
