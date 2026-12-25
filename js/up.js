// Vylepšení staveb: kolik stupňů stavba má a co každý stupeň přidá.
// store = místo pro další kusy od každého zboží, home = další obyvatel, jobs = další pracovník, fast = o kolik rychleji jde práce
export const STORE = 200;
const HOME = { n: 1, home: 1 }, HAND = { n: 2, jobs: 1 }, SHOP = { n: 2, fast: .2 };
export const UP = {
  sklad: { n: 2, store: 150 }, sypka: { n: 2, store: 150 }, srub: HOME, chalupa: HOME, kamenka: HOME, dum: HOME, kupec: HOME,
  statek: HAND, drevorubec: HAND, kamenik: HAND, rybar: HAND, hajovna: HAND,
  mlyn: SHOP, pekar: SHOP, kovar: SHOP, reznik: SHOP, pivovar: SHOP, zbrojir: SHOP, platner: SHOP,
};
/** co přidá další stupeň, slovy */
export const upText = id => { const u = UP[id]; return u.store ? `Přistaví patro. Vejde se o ${u.store} kusů víc od každého druhu.` : u.home ? 'Přidá podkroví pro jednoho dalšího obyvatele.' : u.jobs ? 'Přidá místo pro jednoho dalšího pracovníka.' : `Lepší vybavení: výroba půjde o ${u.fast * 100} % rychleji.`; };
