// Ukládání: hned do prohlížeče, a pokud to stránka dovolí, i k účtu hráče.
// Volné stavění (mesto) a hra Od osady k městu (osada) mají každá svou pozici, nepřepisují se.
const KEY = { mesto: 'stredovek.mesto.v1', osada: 'stredovek.osada.v1' }; let db = null, base = null; const st = { mesto: { on: false, last: 0 }, osada: { on: false, last: 0 } }; let busy = false;
export const slotOf = d => d.camp ? 'osada' : 'mesto';
export const pref = (k, v) => { try { if (v === undefined) return localStorage.getItem('stredovek.' + k); localStorage.setItem('stredovek.' + k, v); } catch { return null; } };
export const local = (slot = 'mesto') => { try { const d = JSON.parse(localStorage.getItem(KEY[slot])); return d && d.b ? d : null; } catch { return null; } };
export function store(d) { const s = slotOf(d); let ok = false; try { localStorage.setItem(KEY[s], JSON.stringify(d)); ok = true; } catch { /* zakázané úložiště */ } push(d, s); return ok || st[s].on; }
async function push(d, s) { const q = st[s]; if (!q.on || busy || Date.now() - q.last < 15000) return; busy = true; q.last = Date.now(); try { await db.doc(base + s).set({ ts: d.ts, json: JSON.stringify(d) }); } catch (e) { console.warn('Uložení k účtu selhalo', e); } busy = false; }
export async function cloud(game) {
  try {
    const C = window.claude; if (!C?.use) return; const [d, u] = await Promise.all([C.use('db'), C.use('user')]); if (!d || !u) return; const id = await u.id(); if (!id) return; const root = `data/users/${id}/`;
    for (const slot of ['mesto', 'osada']) {
      const s = await d.doc(root + slot).get(); if (s.metadata?.fromCache) continue; const mine = local(slot), v = s.exists ? s.data() : null, on = () => { db = d; base = root; st[slot].on = true; };
      if (!v?.json || (mine && v.ts <= mine.ts + 5000)) { on(); continue; } const D = JSON.parse(v.json);
      if (slot !== game.slot) { try { localStorage.setItem(KEY[slot], v.json); } catch { continue; } on(); continue; } // druhá pozice není na obrazovce, stačí ji stáhnout
      const get = () => { game.load(D); on(); game.ui.hint('Načteno město uložené u tvého účtu.'); };
      // hráč už mezitím staví: nic nepřepisovat, dokud si nevybere
      if (game.touched) game.ui.ask('U účtu máš uložené jiné, novější město. Načíst ho místo toho, které máš teď na obrazovce? Když zvolíš Zrušit, zůstane to současné a uloží se místo něj.', () => { if (!D.camp) game.snapshot(); get(); }, on); else get();
    }
  } catch (e) { console.warn('Úložiště u účtu není dostupné', e); }
}
