// Stavebnice věží: kód tam a zpátky, žádná vadná geometrie, cena a síla v mezích.
import { registerHooks } from 'node:module';
const three = new URL('../vendor/three.module.min.js', import.meta.url).href;
registerHooks({ resolve: (s, c, next) => s === 'three' ? { url: three, shortCircuit: true } : next(s, c) });
const { proto, defOf } = await import('../js/buildings.js'); const S = await import('../js/stavebnice.js');
let bad = 0, n = 0; const ok = (c, t) => { if (!c) { bad++; console.log('CHYBA', t); } };
let q = 5; const r = () => (q = (q * 16807) % 2147483647) / 2147483647, L = [...S.VZORY.map(v => S.zKodu(v[1])), S.cisti(S.ZAKLAD), S.zeStare(0), S.zeStare(1)];
// každá možnost každé volby aspoň na čtyřech půdorysech a k tomu náhodné věže
for (const f in S.VOLBY) for (const [k] of S.VOLBY[f][1]) for (const t of ['kruh', 'ctv', 'obd', 'osm']) L.push(S.cisti({ ...S.ZAKLAD, t, s: 8, v: 14.5, e: 'spi', [f]: k, ...(f === 't' ? {} : { t }) }));
for (let i = 0; i < +(process.argv[2] || 150); i++) L.push(S.nahodna(r));
let mt = 0, mv = 0, st = 0; const big = [];
for (const R of L) { const k = S.kod(R), v = S.podoba(k); ok(S.kod(S.zKodu(k)) === k, 'kód ' + k); ok(S.podoba(k) === v, 'podoba'); ok(JSON.stringify(S.cisti(R)) === JSON.stringify(R), 'cisti není stálé ' + k); let p, t0 = performance.now(); try { p = proto('vez', v); } catch (e) { bad++; console.log('CHYBA', k, e.stack.split('\n').slice(0, 3).join(' | ')); continue; } const ms = performance.now() - t0; let t = 0, e = 0; for (const g of Object.values(p.geo)) { t += g.index.count / 3; for (const a of ['position', 'normal']) for (const x of g.attributes[a].array) if (!isFinite(x)) e++; }
  ok(!e, 'NaN ' + k + ' ' + e); ok(p.h > R.v, 'výška ' + k); ok(p.straz || p.okna?.length, 'strážný ' + k); const d = defOf('vez', v); ok(d.w > R.s && d.jobs >= 1, 'def ' + k); if (p.okna) for (const o of p.okna) ok(Math.hypot(o[0], o[1]) < d.w && Math.hypot(o[0], o[1]) > .8, 'stání ' + k); const c = S.cena(R); ok(c.kamen > 6 && c.kamen < 160 && c.drevo < 90, 'cena ' + JSON.stringify(c)); ok(S.odolnost(R) > 400 && S.odolnost(R) < 2600, 'odolnost'); mt = Math.max(mt, t); mv += ms; st += t; big.push([t | 0, ms | 0, k]); n++; }
big.sort((a, b) => b[0] - a[0]); console.log('největší', big.slice(0, 4).map(b => b.join(' ')).join(', ')); console.log('stará věž', Object.values(proto('vez', 0).geo).reduce((s, g) => s + g.index.count / 3, 0) | 0, 'trojúhelníků; průměr', st / n | 0, 'stavba', (mv / n).toFixed(1), 'ms');
for (const [j, k] of S.VZORY) { const R = S.zKodu(k); console.log(j, k, JSON.stringify(S.cena(R)), S.odolnost(R), S.strelba(R)[0]); } console.log('základ', JSON.stringify(S.cena(S.zeStare(0))), S.odolnost(S.zeStare(0)), S.strelba(S.zeStare(0))[0]);
console.log(`${n} věží, chyb ${bad}`); process.exitCode = bad ? 1 : 0;
