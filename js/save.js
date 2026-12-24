// Ukládání: hned do prohlížeče, a pokud to stránka dovolí, i k účtu hráče.
const K = 'stredovek.mesto.v1'; let db = null, path = null, last = 0, busy = false;
export const pref = (k, v) => { try { if (v === undefined) return localStorage.getItem('stredovek.' + k); localStorage.setItem('stredovek.' + k, v); } catch { return null; } };
export const local = () => { try { const d = JSON.parse(localStorage.getItem(K)); return d && d.b ? d : null; } catch { return null; } };
export function store(d) { let ok = false; try { localStorage.setItem(K, JSON.stringify(d)); ok = true; } catch { /* zakázané úložiště */ } push(d); return ok || !!db; }
async function push(d) { if (!db || busy || Date.now() - last < 15000) return; busy = true; last = Date.now(); try { await db.doc(path).set({ ts: d.ts, json: JSON.stringify(d) }); } catch (e) { console.warn('Uložení k účtu selhalo', e); } busy = false; }
export async function cloud(game) {
  try { const C = window.claude; if (!C?.use) return; const [d, u] = await Promise.all([C.use('db'), C.use('user')]); if (!d || !u) return; const id = await u.id(); if (!id) return; const p = `data/users/${id}/mesto`, s = await d.doc(p).get(); if (s.metadata?.fromCache) return; const mine = local(), v = s.exists ? s.data() : null; const on = () => { db = d; path = p; };
    if (v?.json && (!mine || v.ts > mine.ts + 5000)) {
      const get = () => { game.load(JSON.parse(v.json)); on(); game.ui.hint('Načteno město uložené u tvého účtu.'); };
      // hráč už mezitím staví: nic nepřepisovat, dokud si nevybere
      if (game.undoS.length) game.ui.ask('U účtu máš uložené jiné, novější město. Načíst ho místo toho, které máš teď na obrazovce? Když zvolíš Zrušit, zůstane to současné a uloží se místo něj.', () => { game.snapshot(); get(); }, on); else get();
    } else on(); } catch (e) { console.warn('Úložiště u účtu není dostupné', e); }
}
