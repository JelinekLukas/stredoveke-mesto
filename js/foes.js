// Druhy nepřátel: žhář, náčelník a posádka beranidla. Pohyb a souboje mají společné s lapky v raid.js.
import * as THREE from 'three';
import { Geo } from './kit.js';
import { clamp } from './util.js';

export const KIND = {
  zhar: { n: 'Žhář', many: 'žháři', t: 'Nese pochodeň a zapaluje domy a dílny. Hoří rychle, ale studna do 65 m a lidé s vědry oheň uhasí. Během poplachu nehasí nikdo.', w: 'Někteří nesou pochodně a budou zapalovat domy. Když je klid a studna blízko, lidé oheň uhasí. V poplachu ale nehasí nikdo.' },
  beran: { n: 'Lapka u beranidla', many: 'beranidlo', t: 'Tlačí beranidlo k bráně. Střecha je před šípy zčásti chrání. Jakmile se k nim dostane voják, beranidlo pustí a jdou se bít.', w: 'Vezou beranidlo a brána pod ním povolí za chvilku. Výpad vojáků je donutí ho pustit, padací most u kamenné brány je zdrží.' },
  pan: { n: 'Náčelník', many: 'náčelník', t: 'Drží se vzadu a ostatní se vedle něj bijí líp. Když padne, zbytek uteče. Při obléhání čeká před městem, dokud mu nezačnou docházet lidé.', w: 'Vede je náčelník v plné zbroji. Když padne, ostatní utečou.' },
};
KIND.prak = { n: 'Obsluha katapultu', many: 'katapult', t: 'Hází kameny na hradby, věže a domy ze vzdálenosti, kam věže nedostřelí. Jakmile se k obsluze dostane voják, stroj opustí.', w: 'Vezou katapult. Kameny shodí i zeď a stojí dál, než kam dostřelí věže. Zastaví ho jen výpad vojáků, nejrychleji na koních.' };
KIND.jezdec = { n: 'Jezdec', many: 'jezdci', t: 'Bojuje ze sedla: je rychlý, rána v trysku má větší sílu a vydrží víc. Kopí a halapartny trysk zastaví.', w: 'Část jich přijede na koních. Trysk nejlíp zastaví vojáci s kopím a halapartnou.' };
/** dostřel katapultu, doba nabíjení, obsluha, síla kamene na stavby, kolik má kamenů */
export const PRAK = { r: 64, t: 9, men: [[-.85, -1.5], [.85, -1.5], [0, -2.5]], v: [0, .7, 1, 1.25], sila: 120, n: 14, let: 21 };
export const RAM = { hit: 90, t: 2.4, men: [[-.52, .35], [.52, .35], [-.52, -1.55], [.52, -1.55]], v: [0, 0, .95, 1.2, 1.45], roof: .45 };

/** kolik koho přijde podle zkušenosti lapků (l), počtu a toho, jestli je co prorážet */
export function mixOf(C, n, siege, at) { const m = smes(C, n, siege); if (at?.zed) { delete m.r; m.k = 1; } return m; }
function smes(C, n, siege) {
  const l = C.raidN + C.rank * 1.5, r = C.r, wall = C.g.blds.filter(b => (b.id === 'palisada' || b.id === 'hradba') && C.done(b)).length >= 8 && C.g.gateList.length > 0, m = {};
  if (siege === 1) return { v: 1, z: 3, ...(wall ? { r: 1, k: 1 } : {}), j: 2 };
  if (siege === 2) return { v: 1, ...(wall ? r() < .5 ? { r: 1 } : { k: 1 } : {}), j: n > 8 ? 2 : 1 };
  // od městečka chodí s beranidlem často
  if (l >= 4.5 && n >= 6 && r() < .75) m.v = 1; if (wall && n >= 6 && (C.rank >= 2 ? r() < [.45, .7, .85][C.diff ?? 1] : l >= 6 && r() < .4)) m.r = 1; if (l >= 3.5 && n >= 5 && r() < .7) m.z = n >= 10 ? 2 : 1;
  // katapult vozí až velké tlupy a nikdy zároveň s beranidlem
  if (wall && C.rank >= 2 && n >= 9 && C.diff && r() < [0, .22, .4][C.diff]) { delete m.r; m.k = 1; } return m;
}
/** role i-tého útočníka */
export const kindOf = (m, i) => { if (!m) return ''; if (m.v && i-- === 0) return 'pan'; if (m.r) { if (i < 4) return 'beran'; i -= 4; } if (m.k) { if (i < 3) return 'prak'; i -= 3; } if (i < (m.j || 0)) return 'jezdec'; i -= m.j || 0; return i < (m.z || 0) ? 'zhar' : ''; };
export const DRUHY = [['r', 'beran'], ['k', 'prak'], ['j', 'jezdec'], ['z', 'zhar'], ['v', 'pan']];
/** pan = vede je sousední pán, o tom se píše zvlášť */
export const mixText = (m, pan) => DRUHY.filter(([k]) => m?.[k] && !(pan && k === 'v')).map(([, k]) => KIND[k].w);

/** Model beranidla: vůz se střechou z prken a kůží, uvnitř zavěšená kláda s kovanou hlavou. */
export class RamFx {
  constructor(scene, mat) {
    const g = new Geo(11), l = new Geo(12), w = new Geo(13), W = 'timber';
    for (const x of [-.95, .95]) { g.beam([x, .45, -2.6], [x, .45, 1.2], .16, .18, W, .85); for (const z of [-2.4, -.7, 1]) g.beam([x, .45, z], [x, 1.95, z], .12, .12, W, .9); g.beam([x, 1.95, -2.6], [x, 1.95, 1.2], .12, .12, W, .9); }
    for (const z of [-2.4, -.7, 1]) { g.beam([-.95, 1.95, z], [0, 2.6, z], .1, .1, W, .9); g.beam([.95, 1.95, z], [0, 2.6, z], .1, .1, W, .9); g.beam([-.95, .45, z], [.95, .45, z], .1, .1, W, .8); } g.beam([0, 2.6, -2.7], [0, 2.6, 1.3], .14, .14, W, .85);
    for (const s of [-1, 1]) g.at(s * .56, 2.27, -.7, 0, () => { for (let i = 0; i < 9; i++) g.box(0, 0, -1.8 + i * .45, 1.3, .06, .43, 'planks', g.r.range(.7, .95), { skip: '' }); g.box(0, .07, -.2, 1.2, .04, 2.6, 'cloth', '#5a4231', { skip: '' }); }, 0, -s * .6);
    l.at(0, 1.12, -.8, 0, () => l.cyl(.21, .23, 3.9, 12, 'bark', 1, { cap: 'rings' }), Math.PI / 2); for (const z of [.9, 2.75]) l.at(0, 1.12, z, 0, () => l.cyl(.26, .26, .16, 12, 'iron', 1.3), Math.PI / 2); l.at(0, 1.12, 2.95, 0, () => l.lathe([[.25, 0], [.27, .16], [.17, .38], [0, .45]], 12, 'iron', 1.7), Math.PI / 2); for (const z of [-.2, 2]) for (const x of [-.2, .2]) l.beam([x, 1.2, z - .6], [x * .3, 2.5, z - .6], .025, .025, 'straw', .9);
    w.at(0, 0, 0, Math.PI / 2, () => { w.torus(.38, .07, W, .8, 16); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; w.beam([Math.sin(a) * -.36, Math.cos(a) * -.36, 0], [Math.sin(a) * .36, Math.cos(a) * .36, 0], .07, .05, W, .9); } w.blob(0, 0, 0, .1, .1, .12, 'iron', 1, 8); });
    const M = q => { const m = new THREE.Mesh(q.build(), mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; }; this.g = new THREE.Group(); this.g.add(M(g)); this.l = M(l); this.g.add(this.l); const wg = M(w); this.w = [[-1.1, -2], [1.1, -2], [-1.1, .6], [1.1, .6]].map(([x, z]) => { const m = wg.clone(); m.position.set(x, .42, z); this.g.add(m); return m; }); this.g.visible = false; this.g.rotation.order = 'YXZ'; scene.add(this.g);
  }
  update(R, W) {
    const M = R && !R.over && R.ram; this.g.visible = !!M; if (!M) return; const u = M.u, s = Math.sin(u.a), c = Math.cos(u.a), y = z => W.W(u.x + s * z, u.z + c * z), a = y(-2), b = y(.6); this.g.position.set(u.x, (a * .6 + b * 2) / 2.6, u.z); this.g.rotation.set(-Math.atan2(b - a, 2.6), u.a, 0);
    const k = M.sw || 0; this.l.position.z = k < .7 ? -.75 * clamp(k / .7) : -.75 + 1.05 * clamp((k - .7) / .3); if (!M.hits) this.l.position.z = 0; for (const w of this.w) w.rotation.x = (M.way || 0) / .4;
  }
}
