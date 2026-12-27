// Vylepšení staveb: kolik stupňů stavba má a co každý stupeň přidá.
// store = místo pro další kusy od každého zboží, home = další obyvatel, jobs = další pracovník, fast = o kolik rychleji jde práce
export const STORE = 200;
const HOME = { n: 1, home: 1 }, HAND = { n: 2, jobs: 1 }, SHOP = { n: 2, fast: .2 };
export const UP = {
  sklad: { n: 2, store: 150 }, sypka: { n: 2, store: 150 }, srub: HOME, chalupa: HOME, kamenka: HOME, dum: HOME, kupec: HOME,
  statek: HAND, drevorubec: HAND, kamenik: HAND, rybar: HAND, hajovna: HAND,
  katedrala: { n: 3, names: ['Základy', 'Zdi a okna', 'Klenba a střecha', 'Věže a zvony'], cost: [{ drevo: 150, kamen: 280, nastroje: 12, grose: 220 }, { drevo: 300, kamen: 160, nastroje: 18, grose: 320 }, { drevo: 170, kamen: 320, nastroje: 24, grose: 480 }] },
  brana: { n: 1, bridge: 1, cost: [{ drevo: 26, kamen: 18, nastroje: 4, grose: 20 }] },
  mlyn: SHOP, pekar: SHOP, kovar: SHOP, reznik: SHOP, pivovar: SHOP, zbrojir: SHOP, platner: SHOP,
};
/** co přidá další stupeň, slovy */
export const upText = id => { const u = UP[id]; return u.names ? '' : u.bridge ? 'Před bránou se vykope příkop s vodou a povede přes něj most, který se při zavření zvedne. Lapkové musí příkop nejdřív zasypat, i když mají beranidlo.' : u.store ? `Přistaví patro. Vejde se o ${u.store} kusů víc od každého druhu.` : u.home ? 'Přidá podkroví pro jednoho dalšího obyvatele.' : u.jobs ? 'Přidá místo pro jednoho dalšího pracovníka.' : `Lepší vybavení: výroba půjde o ${u.fast * 100} % rychleji.`; };
