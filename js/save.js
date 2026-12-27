// Ukládání: hned do prohlížeče, a pokud to stránka dovolí, i k účtu hráče.
// Každá hra má své číslo (id) a jméno. Nová hra dostane nové číslo, takže nikdy nepřepíše starou.
// 'mesto' a 'osada' jsou čísla dvou původních pozic z doby, kdy si hra pamatovala jen jedno město a jednu osadu.
const OLD = { mesto: 'stredovek.mesto.v1', osada: 'stredovek.osada.v1' }, PRE = 'stredovek.hra.', key = id => OLD[id] || PRE + id;
export const MAX = 20;
let col = null, busy = false; const last = {}, wait = new Map();
export const pref = (k, v) => { try { if (v === undefined) return localStorage.getItem('stredovek.' + k); localStorage.setItem('stredovek.' + k, v); } catch { return null; } };
// když prohlížeč ukládání zakáže nebo je plný, drží se hry aspoň v paměti a posílají se k účtu
const mem = new Map(), read = id => mem.get(id) ?? (() => { try { return localStorage.getItem(key(id)); } catch { return null; } })();
const parse = s => { try { const d = JSON.parse(s); return d && Array.isArray(d.b) && Array.isArray(d.r) ? d : null; } catch { return null; } };
export const local = id => id ? parse(read(id)) : null;
export const kindOf = d => d.camp ? 'osada' : 'mesto';
export const newId = () => 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
/** všechny uložené hry, naposledy hraná první */
export function list() {
  const ids = new Set([...Object.keys(OLD), ...mem.keys()]), L = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(PRE)) ids.add(k.slice(PRE.length)); } } catch { /* zakázané úložiště */ }
  for (const id of ids) { const d = local(id); if (d) L.push({ id, d, kind: kindOf(d), nm: nameOf(d) }); }
  return L.sort((a, b) => (b.d.hr || b.d.ts || 0) - (a.d.hr || a.d.ts || 0));
}
export const latest = kind => list().find(q => !kind || q.kind === kind);
export const clean = s => typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, 40) : '';
export const nameOf = d => clean(d.nm) || (d.camp ? 'Moje osada' : 'Moje město');
/** jméno, které ještě žádná hra nemá */
export function freeName(want) { const has = new Set(list().map(q => q.nm)); if (!has.has(want)) return want; const b = want.replace(/ \d+$/, '').slice(0, 36); let i = 2; while (has.has(`${b} ${i}`)) i++; return `${b} ${i}`; }
const put = (id, d) => { const t = JSON.stringify(d); try { localStorage.setItem(key(id), t); mem.delete(id); return true; } catch { mem.set(id, t); return false; } }, drop = id => { mem.delete(id); try { localStorage.removeItem(key(id)); } catch { /* nic */ } };
/** uloží hru; vrátí false, když se nikam neuložila */
export function store(id, d, now) { const ok = put(id, d), p = send(id, d, now); return ok || !!p; }
export function rename(id, nm) { const d = local(id); if (!d || !clean(nm)) return false; d.nm = clean(nm); d.hr ||= d.ts; d.ts = Date.now(); return store(id, d, true); }
// smazané hry si pamatujeme, aby se nevrátily z účtu nebo z druhého počítače
let dead = {}; const graves = () => { try { return { ...dead, ...JSON.parse(pref('smazane')) }; } catch { return dead; } };
export function remove(id) { const t = Date.now(); drop(id); dead = { ...graves(), [id]: t }; pref('smazane', JSON.stringify(dead)); send(id, { ts: t, del: true }, true); }
/** pošle hru k účtu; ukládá se nejvýš jednou za 15 s, při přechodu mezi hrami hned */
function send(id, d, now) { if (!col) return false; if (!now && Date.now() - (last[id] || 0) < 15000) return true; last[id] = Date.now(); wait.set(id, d); pump(); return true; }
async function pump() { if (busy) return; busy = true; while (wait.size) { const [id, d] = wait.entries().next().value; wait.delete(id); try { await col.doc(id).set(d.del ? { ts: d.ts, del: true } : { ts: d.ts, json: JSON.stringify(d) }); } catch (e) { last[id] = 0; console.warn('Uložení k účtu selhalo', e); } } busy = false; }
/** všechny hry u účtu; neúplný seznam (fromCache) zkusí znovu a pak se zeptá na známé hry po jedné */
async function all(c) {
  for (let i = 0; i < 3; i++) { if (i) await new Promise(r => setTimeout(r, window.__opts ? 5 : 3000)); const s = await c.get(); if (!s.metadata?.fromCache) return new Map(s.docs.map(q => [q.id, q.data()])); }
  const M = new Map(); for (const id of new Set([...Object.keys(OLD), ...list().map(q => q.id), ...Object.keys(graves())])) { const d = await c.doc(id).get(); if (d.metadata?.fromCache) return null; if (d.exists) M.set(id, d.data()); } return M;
}
export async function cloud(game) {
  try {
    const C = window.claude; if (!C?.use) return; const [db, u] = await Promise.all([C.use('db'), C.use('user')]); if (!db || !u) return; const uid = await u.id(); if (!uid) return; const c = db.collection('data/users/' + uid);
    const there = await all(c); if (!there) return; const G = graves(), had = list().length; let got = 0, shown = null;
    for (const [id, v] of there) {
      const mine = local(id), t = v.ts || 0; if ((G[id] || 0) >= t) continue;
      if (v.del) { if (mine && id !== game.gid && mine.ts <= t) drop(id); continue; }
      const D = parse(v.json); if (!D || (mine && t <= mine.ts + 5000)) continue;
      if (id === game.gid) { // na obrazovce je starší podoba téže hry
        if (game.touched) { game.gid = newId(); game.gname = freeName(game.gname); game.dirtySave = true; put(id, D); got++; game.ui.hint(`U účtu byla novější podoba téhle hry. Nech si, kterou chceš: tahle se teď jmenuje ${game.gname}, druhá je v Uložených hrách.`); } else { put(id, D); shown = { id, d: D }; }
        continue;
      }
      put(id, D); got++;
    }
    col = c; for (const [id, t] of Object.entries(G)) { const v = there.get(id); if (v && !v.del && v.ts <= t) send(id, { ts: t, del: true }, true); }
    for (const q of list()) { const v = there.get(q.id); if (!v || (!v.del && q.d.ts > (v.ts || 0) + 5000) || (v.del && q.d.ts > v.ts)) send(q.id, q.d, true); }
    // nový počítač: na obrazovce je jen ukázka, tak rovnou ukaž poslední volné město
    if (!shown && !had && !game.gid && !game.camp && !game.touched) { const q = latest('mesto'); if (q) shown = q; }
    if (shown) { game.show(shown.id, shown.d); game.ui.hint('Načtena hra uložená u tvého účtu.'); } else if (got) game.ui.camp.games(1);
  } catch (e) { console.warn('Úložiště u účtu není dostupné', e); }
}
