// Kam a proč člověk zrovna jde a co dělá na návštěvě. Texty pro panel „Právě …“.
export const CO = { obili: 'obilí', mouka: 'mouku', chleb: 'chleba', maso: 'maso', ryby: 'ryby', drevo: 'dřevo', kamen: 'kámen', nastroje: 'nástroje', pivo: 'pivo', zver: 'dobytče' };
const DO = { sklad: 'do skladu', sypka: 'do sýpky', tabor: 'do tábora', mlyn: 'do mlýna', pekar: 'do pekárny', pivovar: 'do pivovaru', kovar: 'do kovárny', reznik: 'do řeznictví', zbrojir: 'do zbrojírny', platner: 'do platnéřství', statek: 'na statek' };
/** cíl návštěvy: [cestou, na místě] */
export const VIS = {
  studna: ['jde pro vodu', 'nabírá vodu'], kasna: ['jde pro vodu', 'nabírá vodu'], voda: ['nese vodu domů', 'je doma'], pekar: ['jde nakoupit chleba', 'kupuje chleba'], reznik: ['jde nakoupit maso', 'kupuje maso'],
  stanek: ['jde nakoupit na trh', 'vybírá zboží u stánku'], trznice: ['jde nakoupit na tržnici', 'nakupuje na tržnici'], krcma: ['jde do krčmy', 'je v krčmě'], pivo: ['jde do krčmy na pivo', 'sedí v krčmě a pije pivo'], kostel: ['jde do kostela', 'modlí se v kostele'], kostelik: ['jde do kostelíka', 'modlí se v kostelíku'], katedrala: ['jde do katedrály', 'modlí se v katedrále'],
  lazne: ['jde do lázní', 'je v lázních'], koupel: ['jde se vykoupat do lázní', 'koupe se v kádi s teplou vodou'], radnice: ['jde na radnici', 'vyřizuje si věci na radnici'], hrbitov: ['jde na hřbitov', 'vzpomíná na hřbitově'], zvonice: ['jde ke zvonici', 'poslouchá zvon'], kriz: ['jde se pomodlit ke kříži', 'modlí se u kříže'], bozimuka: ['jde se pomodlit k božím mukám', 'modlí se u božích muk'], pranyr: ['jde se podívat k pranýři', 'postává u pranýře'],
  socha: ['jde se projít k soše', 'prohlíží si sochu'], lavicka: ['jde si odpočinout na lavičku', 'odpočívá na lavičce'], ohniste: ['jde k ohništi', 'je u ohniště'], altan: ['jde si sednout do besídky', 'odpočívá v besídce'], stul: ['jde ke stolu na návsi', 'sedí s ostatními u stolu'], majka: ['jde k májce', 'veselí se u májky'], kolbiste: ['jde se projít ke kolbišti', 'prohlíží si kolbiště'], jezirko: ['jde k jezírku', 'dívá se na kachny'],
};
const JDU = { statek: { reap: 'jde sklízet obilí', garden: 'jde okopávat pole' }, drevorubec: { fell: 'jde kácet strom' }, hajovna: { dig: 'jde sázet stromek' }, kamenik: { chop: 'jde lámat kámen' }, rybar: { fish: 'jde chytat ryby' }, reznik: { stand: 'jde pro dobytče' }, kasarny: { sleep: 'jde spát do kasáren', sit: 'jde si odpočinout do kasáren', guard: 'jde na stráž' }, vez: { guard: 'jde na stráž' }, pvez: { guard: 'jde na stráž' }, brana: { guard: 'jde na stráž k bráně' }, skola: { stand: 'jde učit do školy' }, lazne: { wash: 'jde umýt hostovi záda', feed: 'nese teplou vodu', knead: 'jde skládat prádlo' } };
/** kam člověk zrovna jde */
export function kam(p) {
  const d = p.dst, b = d?.b, J = p.job; if (p.bye) return 'odchází ze sídla'; if (p.arr) return 'stěhuje se do nového domova'; if (p.hurt) return 'jde se domů léčit'; if (!d) return 'je na cestě';
  if (p.cg) return `nese ${CO[p.cg[0]] || 'náklad'} ${DO[b?.id] || 'do skladu'}`; if (p.raw && J && b === J) return `nese ${CO[p.raw[0]] || 'náklad'} ${DO[J.id] || 'do dílny'}`;
  if (p.load === 17) return 'nese nákup domů'; if (d.why) return d.why; if (d.vis && VIS[d.vis]) return VIS[d.vis][0]; if (d.desk) return 'jde do školy'; if (d.teach) return 'jde učit do školy';
  if (b && b === p.home) return d.pose === 'sleep' ? p.in === b ? 'jde si lehnout' : 'jde domů spát' : p.in === b ? d.out ? 'jde ven před dům' : 'je doma' : 'jde domů';
  if (p.cl === 0) return p.rush ? 'běží si hrát' : 'jde si hrát'; if (J && JDU[J.id]?.[d.pose]) return JDU[J.id][d.pose]; if (b && b === J) return p.in === b ? 'chystá se k práci' : 'jde do práce';
  if (b) return `jde na místo: ${b.def.n}`; return J ? 'jde za prací' : 'jde na procházku';
}
/** co dělá na návštěvě, když už dorazil */
export const naMiste = p => p.st !== 'walk' && p.dst?.vis && p.pose === p.dst.pose && VIS[p.dst.vis]?.[1] || '';
