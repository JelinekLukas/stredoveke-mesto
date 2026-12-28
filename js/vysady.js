// Výsady od krále: při každém povýšení si sídlo vybere jednu ze tří. Každá má výhodu i závazek a volba platí napořád.

/** r = hodnost, za kterou se dává, co = výhoda, za = závazek, log = zápis do kroniky */
export const VYSADY = {
  selske: { r: 1, n: 'Selské právo', co: 'Každé pole dá o 30 % víc obilí.', za: 'S podzimní daní chce král i desátek: jedno obilí za každého obyvatele.' },
  lesni: { r: 1, n: 'Lesní právo', co: 'Z každého stromu je o čtvrtinu víc dřeva a stromky rostou dvakrát rychleji.', za: 'Vysoká zvěř patří králi a chodí se pást na pole. Sklizeň je o 10 % menší.' },
  horni: { r: 1, n: 'Horní právo', co: 'Kameníci přinesou o polovinu víc kamene, ložiska vydrží déle a kupci dají za kámen a nástroje o polovinu víc.', za: 'Horníci jsou svobodní lidé: každý kameník bere groš denně.' },
  sklad: { r: 2, n: 'Právo skladu', co: 'Kupci musí zastavit i v létě, mají o polovinu víc peněz a prodávají o čtvrtinu levněji.', za: 'O bohatství se ví. Lapkové chodí o den dřív a je jich o pětinu víc.' },
  varecne: { r: 2, n: 'Várečné právo', co: 'Z jedné várky je o polovinu víc piva a každé vypité pivo vynese dvakrát tolik.', za: 'Lidé si zvyknou. Vypijí o polovinu víc a když pivo dojde, zlobí je to dvakrát tolik.' },
  pevnostni: { r: 2, n: 'Pevnostní právo', co: 'Hradby, palisády, brány a věže stojí o třetinu míň. Stráže a vojáci v kasárnách slouží bez platu.', za: 'Podzimní královská daň je o polovinu vyšší.' },
  hut: { r: 3, n: 'Stavební huť', co: 'Katedrála stojí o čtvrtinu míň dřeva, kamene, nástrojů i grošů.', za: 'Havran z Lomu to bere jako urážku a přitáhne s větším vojskem, o čtvrtinu.' },
  vojsko: { r: 3, n: 'Zemské vojsko', co: 'Král pošle do zbrojnice čtyři plné výzbroje. Vojáci vydrží o pětinu víc ran.', za: 'Každý voják z kasáren, tvrze a paláce bere o groš denně víc.' },
  svobodne: { r: 3, n: 'Svobodné město', co: 'Žádná královská daň ani dodávky a na pověsti už nezáleží. Noví lidé přicházejí dvakrát rychleji.', za: 'V nouzi král nepomůže. Aby se sem přestěhoval, musí být spokojenost aspoň 75.' },
};
export const RADA = ['', 'Čím se bude ves živit?', 'Z čeho bude městečko bohaté?', 'Jaké bude královské město?'];
/** výsady, které platí v rozehrané hře; ceny staveb se počítají i mimo kampaň, proto stojí stranou */
export const LAW = new Set();
export const has = k => LAW.has(k);
const FORT = new Set(['hradba', 'palisada', 'brana', 'pbrana', 'vez', 'pvez']);
/** kolikrát levnější je stavba díky výsadám */
export const sleva = id => LAW.has('pevnostni') && FORT.has(id) ? .67 : LAW.has('hut') && id === 'katedrala' ? .75 : 1;
export const sync = C => { LAW.clear(); for (const k of C.vys) LAW.add(k); };
/** hodnosti, za které si sídlo ještě výsadu nevybralo */
export const dluh = C => [1, 2, 3].filter(r => r <= C.rank && !C.vys.some(k => VYSADY[k].r === r));

/** král dává na výběr; jde to odložit a vybrat později z levého panelu */
export function nabidka(C, r, znovu) {
  const L = Object.entries(VYSADY).filter(([, v]) => v.r === r);
  C.say(RADA[r], `Král uděluje sídlu výsadu. Vyber jednu, ostatní dvě pro tuhle hru propadnou.${znovu ? '' : r === 1 ? ' Další dostaneš při příštím povýšení.' : ''}`, [...L.map(([k, v]) => [v.n, () => vyber(C, k), { sub: v.co, za: v.za, vys: k }]), ['Rozmyslet si to', null, { sub: 'Volba počká v levém panelu.' }]]);
}
export function vyber(C, k) {
  const v = VYSADY[k]; if (!v || !dluh(C).includes(v.r)) return; C.vys.push(k); sync(C); C.fam.write('s', `Král udělil výsadu: ${v.n}.`); const S = C.g.sim.res;
  if (k === 'vojsko') for (const q of ['mec', 'stit', 'helma', 'kyrys', 'nohavice']) C.arm[q] = (C.arm[q] || 0) + 4;
  if (k === 'svobodne') { C.req = null; C.t.come = Math.min(C.t.come, 40); }
  C.g.snd?.play('vyhra', .6); C.g.ui.hint(`Sídlo má novou výsadu: ${v.n}.`); C.g.dirtySave = true; C.g.changed(); C.g.ui.refresh?.(); C.g.ui.mark?.();
}
/** (testy si dotaz vypínají přes __opts.vys = 0) zeptá se sama, jednou za každou hodnost; staré uložené hry se takhle zeptají dodatečně */
export function hlidej(C) { if (globalThis.__opts?.vys === 0 || C.vysQ >= C.rank || C.dialog || C.raid) return; const r = ++C.vysQ; if (dluh(C).includes(r)) nabidka(C, r); }

// ------------------------------------------------ co výsady mění v pravidlech
export const sklizen = () => (has('selske') ? 1.3 : 1) * (has('lesni') ? .9 : 1);
export const klada = () => has('lesni') ? 1.25 : 1;
export const kamen = () => has('horni') ? 1.5 : 1;
export const varka = () => has('varecne') ? 15 : 10;
/** kupci prodávají za tolikanásobek toho, co dají */
export const prirazka = () => (has('sklad') ? 1.5 : 2) * ceny.k;
/** k = o kolik mění ceny sousedé, viz sousede.js */
export const ceny = { k: 1 };
/** denní platy: kdo je bere navíc a kdo slouží zadarmo */
export const platy = C => (has('horni') ? C.staff(['kamenik']) : 0) + (has('vojsko') ? C.staff(['kasarny', 'tvrz', 'palac']) : 0) - (has('pevnostni') ? C.staff(['brana', 'vez', 'pvez', 'kasarny']) : 0);
export const desatek = C => has('selske') ? C.pop : 0;
/** o kolik víc dají kupci za zboží, když ho prodáváš */
export const vykup = k => LAW.has('horni') && (k === 'kamen' || k === 'nastroje') ? 1.5 : 1;
