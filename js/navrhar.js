// Návrhář znaku: okno, ve kterém si hráč složí vlastní znak. Vlevo živý náhled štítu a vlajky, vpravo volby.
import { el, $ } from './util.js';
import { TVARY, DELENI, BARVY, ZNAMENI, ROZLOZENI, cisti, nahodny, splyva, jina, obrazek, nahled, nahledPole, kresba } from './erb.js';
import { pref } from './save.js';

/** naposledy použitý znak, aby ho hráč v další hře nemusel skládat znovu */
export const posledni = () => { try { const o = JSON.parse(pref('znak')); return o ? cisti(o) : null; } catch { return null; } };
export const zapamatuj = o => pref('znak', JSON.stringify(o));

/** otevře návrháře v okně ui.modal; hotovo(znak) dostane výsledek, zpet() se zavolá při zrušení */
export function navrhar(ui, o, { ok = 'Hotovo', zpet = 'Zrušit', text = 'Znak uvidíš na branách a hlavních stavbách, na vlajkách a na praporech.' }, hotovo, zrus) {
  let Z = cisti(o), karta = 'pole'; ui.modal('Znak sídla', text, [[ok, () => { zapamatuj(Z); hotovo(Z); }], [zpet, zrus]]);
  const stit = el('canvas', { role: 'img', 'aria-label': 'Náhled štítu' }), vl = el('canvas', { role: 'img', 'aria-label': 'Náhled vlajky' }), var_ = el('p', { class: 'dim', role: 'status' }), S = el('div', { class: 'nS' });
  const maluj = () => { obrazek(Z, 260, stit); vl.width = 260; vl.height = 156; nahledPole(vl.getContext('2d'), Z, 260, 156); var_.textContent = splyva(Z) ? 'Znamení s polem trochu splývá, z dálky nebude vidět. Zkus světlé na tmavém nebo naopak.' : ''; };
  const zmen = k => { Object.assign(Z, k); if (k.d && Z.a === Z.b) Z.b = jina(Z.a); /* dělení dvou stejných barev by nebylo vidět */ if (!Z.z) Z.y = ''; maluj(); volby(); };
  // jedna řada tlačítek; po změně zůstane vybrané i posunutí seznamu
  const rada = (nazev, klic, polozky, trida, kresli) => el('fieldset', { class: trida, 'data-r': klic }, el('legend', { text: nazev }), el('div', {}, ...polozky.map(([k, jm]) => { const b = el('button', { type: 'button', title: jm, 'aria-label': jm, 'aria-pressed': String(Z[klic] === k), 'data-k': k, onclick: () => zmen({ [klic]: k }) }); kresli(b, k, jm); return b; })));
  const barvy = (nazev, klic) => rada(nazev, klic, Object.entries(BARVY).map(([k, v]) => [k, v[0]]), 'bar', (b, k) => { b.style.setProperty('--c', BARVY[k][1]); });
  const znam = (nazev, klic, prazdne) => rada(nazev, klic, [['', prazdne], ...Object.entries(ZNAMENI)], 'zna', (b, k) => { k ? b.append(nahled((c, w, h) => kresba(c, k, w / 2, h / 2, w * .84, '#efeadc'), 40, 40)) : b.append('–'); });
  const volby = () => {
    const f = document.activeElement?.closest?.('.nS button'), kde = f && [f.closest('fieldset').dataset.r, f.dataset.k], pos = [...S.querySelectorAll('.zna > div')].map(d => d.scrollTop), dve = !['cele'].includes(Z.d);
    S.replaceChildren(...(karta === 'pole' ? [
      rada('Tvar štítu', 't', Object.entries(TVARY).map(([k, v]) => [k, v[0]]), 'tva', (b, k) => b.append(obrazek({ ...Z, t: k, d: 'cele', a: 'stribrna', z: '' }, 60))),
      rada('Dělení', 'd', Object.entries(DELENI), 'del', (b, k) => b.append(nahled((c, w, h) => nahledPole(c, { ...Z, b: Z.a === Z.b ? jina(Z.a) : Z.b, d: k, z: '' }, w, h), 40, 46))),
      barvy(dve ? 'První barva' : 'Barva pole', 'a'), ...(dve ? [barvy('Druhá barva', 'b')] : [])] : [
      znam('Znamení', 'z', 'Bez znamení'), ...(Z.z ? [barvy('Barva znamení', 'c'), rada('Kolik jich bude', 'n', Object.entries(ROZLOZENI).map(([k, v]) => [+k, v]), 'txt', (b, k, jm) => b.append(jm)), ...(Z.n > 1 ? [znam('Druhé znamení, střídá se s prvním', 'y', 'Stejné jako první')] 
        : [])] : []), el('p', { class: 'dim kdo', text: 'Kresby zvířat a staveb: game-icons.net (Lorc, Delapouite, Caro Asercion, DarkZaitzev), licence CC BY 3.0.' })]));
    [...S.querySelectorAll('.zna > div')].forEach((d, i) => { d.scrollTop = pos[i] || 0; }); if (kde) S.querySelector(`[data-r="${kde[0]}"] [data-k="${kde[1]}"]`)?.focus({ preventScroll: true });
  };
  const T = [['pole', 'Štít a barvy'], ['znam', 'Znamení']].map(([k, n]) => el('button', { type: 'button', role: 'tab', 'data-k': k, text: n, onclick: () => { karta = k; T.forEach(b => b.setAttribute('aria-selected', String(b.dataset.k === k))); volby(); } })); T[0].setAttribute('aria-selected', 'true');
  $('#evX').replaceChildren(el('div', { class: 'nav' }, el('div', { class: 'nN' }, stit, vl, el('button', { type: 'button', id: 'nahB', text: 'Náhodný znak', onclick: () => zmen(nahodny()) }), var_), el('div', { class: 'nP' }, el('div', { role: 'tablist', class: 'nT' }, ...T), S)));
  $('#ev').classList.add('siroke'); maluj(); volby();
}
