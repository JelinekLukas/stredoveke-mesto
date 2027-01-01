# Středověké město

3D stavitelská hra v prohlížeči. Hráč skládá hrady, města a vesnice, ve kterých žijí a pracují lidé.
Dá se hrát jako kampaň **Od osady k městu**, nebo stavět volně bez omezení.
Postaveno na [Three.js](https://threejs.org/), bez sestavování a bez instalace závislostí.

![Ukázkové městečko](thumb.jpg)

## Spuštění

Hra potřebuje místní webový server, dvojklik na `index.html` nestačí.

```bash
python3 -m http.server 8000
```

Potom otevři <http://localhost:8000>. Město se ukládá do prohlížeče, zálohu najdeš v nabídce jako kód města.

## Od osady k městu

Hráč je lokátor: zakládá sídlo na louce s osmi lidmi, čtyřmi stany a vozem zásob a vede ho přes hodnosti
osada, ves, městečko a královské město.

- Stavby stojí dřevo, kámen, nástroje nebo groše a lidé je musí postavit. Stavějí lidé bez práce. Kdo práci má, pomůže jen ve chvíli, kdy v ní nemá co dělat; sedlák od sklizně neodejde.
- Roční období trvá tři herní dny, při běžné rychlosti asi 30 minut. V zimě nic neroste a topí se dřevem.
- Suroviny se počítají, až když je lidé donesou: dřevo a kámen do skladu, jídlo do sýpky. Místa je omezeně: sklad i sýpka pojmou 200 kusů od každého druhu.
- Hotovou stavbu jde vylepšit (tlačítko v panelu stavby, čísla jsou v `js/up.js`): sklad a sýpka dostanou patro na dalších 150 kusů, domy podkroví pro dalšího obyvatele, statek, dřevorubec, kameník, hajný a rybář dalšího pracovníka a dílny rychlejší výrobu. Provoz při tom běží dál.
- Kameníci těží na ložiskách, která se časem vyčerpají. Dřevorubci kácejí jen ve svém okruhu a les obnovuje hájovna.
- Sklizeň závisí na půdě, mapu ukáže tlačítko Úrodnost.
- Každý člověk má vlastní potřeby: jídlo, voda, teplo, bydlení, víra, pivo, trh, bezpečí a okolí. S hodností jich přibývá.
  Studna, kostel, krčma a trh působí jen na domy ve svém okruhu. Dřevěný kostelík pokryje 80 m, kamenný kostel 120 m.
- Kdo má chuť na pivo, zajde odpoledne nebo večer do krčmy, sedne si a vypije ho.
- Do krčmy, kde čepuje krčmář, přijdou pěšky tři muzikanti: loutnista, flétnistka a bubeník. Hrají na stupínku, jen když je někdo poslouchá, a jejich ruce jdou s hudbou. Spí v patře, při nájezdu se tam schovají a na slavnost jdou hrát na náves. Nejsou to obyvatelé, takže nic nejedí a nic nestojí. Ve vsi bez krčmy hrají na slavnosti tři osadníci.
- Jednou za pár dní se lidé jdou vykoupat do veřejných lázní. Lazebnice jim myje záda a pracují tam jen ženy.
- Cesty a mosty stojí groše a zrychlují chůzi. Lidé si vybírají trasu podle skutečného času. Lávka je jen na úzkou vodu, most i na širokou. Na druhý břeh se bez mostu stavět nedá.
- Ryby z chaty u vody jsou další zdroj jídla, v zimě je úlovek poloviční.
- Od vsi výš přicházejí nájezdy lapků, den předem přijde varování. Brání se věžemi, palisádou, branami a vojáky z kasáren, nebo výkupným. V Nabídce jde nájezd vyzkoušet nanečisto nebo nájezdy vypnout.
- Palisáda, hradba, brána i plot jdou po kliknutí otočit o 180°, jednotlivě nebo celý navazující úsek. Nová palisáda a hradba se samy natočí lícem ven od domů.
- Každou bránu jde kliknutím zavřít. Lidé pak chodí jinou otevřenou bránou nebo volným místem. Lapkové jdou volným průchodem, když nějaký je, jinak prorážejí bránu; je slabší než palisáda a kamennou hradbu neprosekají vůbec. Na liště nájezdu jde zavřít všechny brány naráz, po boji se samy otevřou.
- Každý bojovník má životy, zbraň, zbroj a dovednost v boji zblízka a ve střelbě. Počet ran, které vydrží, plyne z výzbroje (`js/arms.js`).
- Zbrojírna dělá zbraně a štíty, platnéř helmy, kyrysy a plátové nohavice. Kovář dělá jen nástroje. Vojáci v kasárnách cvičí a výzbroj si berou ze zbrojnice. Co je ve zbrojnici volné a co lidé nosí, ukazuje horní lišta. V panelu vojáka jde každý kus vyměnit ručně.
- Vojáci poslouchají rozkazy: ať jdou sami, brání místo, zaútočí, nebo se stáhnou ke kasárnám. Rozkaz platí pro všechny, nebo jen pro vojáka, na kterého se předtím klikne. Místo obrany (brána, zeď nebo bod v krajině) zůstane i pro další nájezdy.
- S pozdějšími nájezdy přicházejí žháři s pochodněmi, beranidlo a náčelník, po jehož smrti ostatní utečou. Varování den předem řekne, kdo jde.
- Beranidlo vozí lapkové od městečka výš, když má sídlo opevnění s bránou: na klidné obtížnosti asi v polovině větších nájezdů, na tvrdé skoro pokaždé.
- Kolem města sídlí několik sousedních pánů, každý s jinou povahou (`js/sousede.js`). Okno Sousedé ukazuje vztah a nabízí dary a obchod. Přátelé zlevňují zboží a pošlou muže na pomoc, nepřítel napřed pohrozí a pak přitáhne ve svých barvách. Kdo má mezi sebou spor, nese nelibě, když hráč potěší toho druhého.
- Větší nájezdy mohou přivézt katapult (`js/prak.js`), který boří zdi, věže a domy z dálky. Město úplně uzavřené zdí bez brány útočníci obléhají právě s ním; zahnat je pomůže výpad vojáků nebo jízda.
- Ve stájích jde koupit válečné koně pro vojáky z kasáren (`js/jizda.js`). Jezdec je v boji rychlejší a silnější a ve dne objíždí město.
- Na kolbišti jde od městečka výš vyhlásit rytířský turnaj (`js/turnaj.js`): sousedé pošlou rytíře, hráč vybere svého vojáka a jezdí se na dřevce.
- Kamenná brána jde vylepšit na padací most s příkopem. Zavřením se most zvedne a útočníci musí příkop nejdřív zasypat (`js/most.js`). Příkop je jen před bránou, ne kolem celých hradeb.
- Po povýšení na královské město chce král katedrálu na čtyři etapy. Když dostane střechu, přitáhne vojsko Havrana z Lomu ve dvou vlnách; dokud ho město neodrazí, vrací se. Pak se král přestěhuje a hra jde dál.
- Věž střílí jen se strážným. Šance na zásah klesá se vzdáleností, roste s výcvikem a z kamenné věže je vyšší než z dřevěné.
- Palisáda sahá kousek do vody. Tlačítko Zkontrolovat opevnění najde místo, kudy se dá projít bez sekání.
- Král dává na výběr ze dvou žádostí. Pověst je podmínkou povýšení, nesplněný slib a nezaplacená daň ji srážejí.
- Při každém povýšení nabídne král tři výsady a vybrat jde jen jednu, napořád. Každá má výhodu i závazek (`js/vysady.js`): ves volí mezi selským, lesním a horním právem, městečko mezi právem skladu, várečným a pevnostním právem, královské město mezi stavební hutí, zemským vojskem a svobodným městem. Volba jde odložit, počká v levém panelu. Starší uložená hra se na ni zeptá po načtení.
- Nová hra začíná výběrem krajiny: údolí řeky, soutok dvou řek, jezerní kraj, hluboké lesy, vrchovina, úrodná rovina a pobřeží. Kromě údolí, které je vždycky stejné, má každá krajina v každé hře jinou mapu; hra přitom hlídá, aby u středu byla rovina, kámen, les a dobrá půda. Mapa měří 768 × 768 m.
- Každý si složí vlastní znak: tvar štítu, dělení, barvy a znamení (lev, orlice, gryf a další). Hra se na něj zeptá na začátku a jde kdykoliv změnit v nabídce nebo v levém panelu. Štít visí na branách, kasárnách, radnici, tvrzi a paláci a znak je i na vlajkách a praporech. Funguje i ve volném stavění (`js/erb.js`, `js/navrhar.js`).
- Stavebnice věží: v záložce Hrad a vojsko je karta Navrhnout věž. Volí se půdorys (kruh, čtverec, obdélník, osmiúhelník), šířka 6–11 m, výška 8–24 m, pata zdi, zdivo a nároží, vršek (cimbuří, podsebití, hrázděné patro a další), střecha, krytina, okna, arkýř, věžičky, znak i břečťan. Návrhář nabízí jen díly, které k sobě jdou, má 12 předloh a náhodnou věž a uloží až 24 vlastních návrhů (v prohlížeči, takže jsou k mání ve všech hrách). Vyšší věž dostřelí dál, silnější zdivo a pata víc vydrží proti katapultu, širší věž má dva strážné a všechno to má svou cenu. Stojící věž jde přestavět (`js/stavebnice.js`, `js/navrharveze.js`).
- Stavebnice hradeb a bran: vedle věže jsou karty Navrhnout hradbu a Navrhnout bránu. Hradba má volbu výšky, tloušťky, paty, zdiva, vršku (cimbuří, stříšky, vlaštovčí ocasy, střílny, krytý ochoz, prkenné podsebití), schodů, praporů, znaku a věžiček; ozdoba a schody přijdou jen na každý třetí díl. Brána je průjezd se dvěma věžemi, hranolová věž nebo prostý průjezd ve zdi, s vlastním obloukem, vraty, mříží, patrem, střechou a znakem. Každá má 10 předloh. Zdivo a krytina jdou sladit s posledním návrhem. Stojící hradba se přestaví po dílech nebo celý navazující úsek najednou; užší brána si mezeru po stranách doplní hradbou. Padací most, zavírání, mříž i boj fungují u všech bran a okovaná vrata a silnější zdivo vydrží víc.
- Obtížnost je klidná, běžná nebo tvrdá. Mění zásoby na začátku, spotřebu jídla a dřeva, příchod nových lidí, velikost a četnost nájezdů, požáry a události. Jde změnit i během hry v nabídce. Osada nesmí uváznout: když není dřevorubec, lidé nasbírají chrastí, a když není muž, jde kácet žena.
- U událostí se rozhoduješ a u každé volby je předem napsané, co stojí: uprchlíci, kupec s velkým plánem, král sbírá vojsko, krysy, slavnost, zloděj, vichřice, hlad u sousedů, sucho, tuhá zima a požár. Některé následky přijdou až za pár dní.
- Události jsou vidět v krajině: uprchlíci s ranci čekají u brány, kupec přijede s koňským vozem, u sýpky pobíhají krysy, slavnost má oheň, muzikanty a tanec, vojáci odcházejí společně s královským poslem a vichřice přinese šero a déšť. Tlačítko v okně události ukáže místo zblízka. Občas i jen tak zaprší.
- Vojáci poslaní králi čtyři dny chybí v obraně, pak se vrátí zkušenější. Někdo se ale vrátit nemusí.
- Sídlo může upadnout, ale hra natvrdo nekončí.
- Rada v levém panelu říká vždycky jeden konkrétní další krok (`js/rady.js`). Tlačítko Ukázat najede kamerou na věc, o které mluví, nebo rovnou vybere stavbu a najde pro ni nejbližší volné místo. Kdo se drží jen rad, dostane se k městečku na všech obtížnostech; hlídá to `tests/rady.cjs`.

### Život lidí

- Každé ráno zestárne každý o rok. Dětství trvá do čtrnácti let, od šedesáti lidé odpočívají a umírají stářím mezi 62. a 76. rokem. Nemoci ve hře nejsou.
- Svobodní dospělí se berou před kostelem a stěhují se k sobě. Dítě se narodí páru, který má jídlo, dobrou náladu a volnou postel. Tu si pro něj rodina drží.
- Každý dům má tolik míst na spaní, kolik v něm může bydlet lidí; manželé mají společnou dvojlůžkovou postel. V noci leží všichni ve svém, vojáci v kasárnách, jen stráže hlídají. Miminko má na posteli košík.
- Děti nepracují, jedí polovinu, hrají si venku a při nájezdu utečou domů.
- Do školy chodí dopoledne děti od šesti let do 110 metrů od ní, nejvýš dvanáct najednou. Kdo ji dochodí, pracuje celý život o 15 % rychleji.
- Zemřelého pohřbí rodina na hřbitově. Bez hřbitova truchlí víc.
- Panel člověka ukazuje věk, rodinu a co má za sebou, na příbuzné se dá kliknout. Kronika v levém panelu zapisuje rodiny i události sídla.

Čísla jsou na začátku `js/family.js`.

Uložených her může být až dvacet, každá má své jméno (Nabídka, Uložené hry). Nová hra nikdy nepřepíše starou. Ceny a pravidla jsou v `js/camp.js`, obtížnosti a události v `js/udalosti.js`.

## Ovládání

| Akce | Ovládání |
| --- | --- |
| Posun | tažení levým, Shift + držet kolečko, WASD, šipky |
| Otáčení | držet kolečko nebo pravé tlačítko a táhnout, Q a E |
| Přiblížení | otáčet kolečkem |
| Velikost štětce | Shift + kolečko, klávesy + a − |
| Otočit stavbu / jiný vzhled | R / V |
| Zrušit nástroj / krok zpět | Esc / Ctrl+Z |
| Zbourat vybrané | Delete |
| Dotyk | prst posouvá, dva prsty přibližují a otáčejí |

## Kde co je

| Soubor | Obsah |
| --- | --- |
| `js/main.js` | hlavní smyčka, kamera, stavění |
| `js/camp.js`, `js/campui.js` | pravidla a panely hry Od osady k městu |
| `js/buildings.js`, `js/buildings2.js`, `js/buildings3.js`, `js/buildings4.js` | všechny stavby, mosty, tábor, staveniště a lešení |
| `js/udalosti.js` | obtížnosti a události s rozhodnutím |
| `js/info.js` | popisy, k čemu je která stavba |
| `js/weather.js` | sníh, déšť a plameny |
| `js/cull.js` | co je v záběru kamery nebo do něj vrhá stín; ostatní se nekreslí |
| `js/ruce.js` | pohyby rukou: kde má být která dlaň na nářadí, nákladu nebo korbelu |
| `js/deje.js` | co je u událostí vidět: hosté, vozy, krysy, slavnost a počasí |
| `js/vysady.js` | výsady od krále: co přinesou a k čemu zavazují |
| `js/kraje.js` | krajiny: výšky, voda, lesy, půda a kámen podle jména a čísla, mapky |
| `js/vyberkraje.js` | okno s výběrem krajiny |
| `js/erb.js` | znak sídla: kreslení, štíty na stavbách, obrázek pro vlajky a prapory |
| `js/navrhar.js` | okno, ve kterém si hráč znak skládá |
| `js/stavebnice.js` | jádro stavebnice a věže: volby, kód návrhu, cena, dostřel, odolnost a samotný model |
| `js/hradby.js` | díly stavebnice pro hradby a brány: volby, předlohy, modely, ceny a odolnost |
| `js/navrharveze.js` | okno návrháře věže, hradby i brány s náhledem |
| `js/dily.js` | hradní díly společné pro hru a návrhy: cimbuří, podsebití, střechy, arkýře |
| `js/snimek.js` | snímky modelů pro karty staveb a náhledy |
| `js/znameni.js` | kresby znamení |
| `js/kapela.js` | muzikanti v krčmě a na slavnosti a rozvrh nahrávky, podle kterého hýbou rukama |
| `js/kit.js`, `js/props.js` | stavební díly a drobné předměty; drobnosti na dvorech (`base.near`) se kreslí jen do 52 m, dál je hrubá podoba (`base.far`); vybavení domů jen při otevřené střeše |
| `js/family.js` | věk, páry, děti, škola, stáří, obřady, postele a kronika |
| `js/buildings6.js` | škola |
| `js/buildings7.js` | okrasné věci: květiny, keře, besídka, jezírko, májka a další |
| `js/kam.js` | texty, kam a proč člověk jde |
| `js/people.js`, `js/sim.js`, `js/nav.js` | lidé, výroba, hledání cesty |
| `js/naradi.js` | nástroje a zbraně do ruky |
| `js/zver.js` | modely zvířat, barvy srsti a seznam zvířat u každé stavby |
| `js/stado.js` | pohyb zvířat: kostra, chůze s kopyty pevně na zemi, pastva, lehání, uhýbání lidem, noc v kurníku |
| `js/zvirata.js` | tvary zvířat; vyrobené skriptem v `tools/zvirata/`, ručně se neupravuje |
| `js/telo.js` | těla, obličeje, vlasy a oblečení postav; vyrobené skriptem v `tools/postavy/`, ručně se neupravuje |
| `js/sousede.js`, `js/turnaj.js` | sousední páni, jejich prosby a spory; rytířský turnaj |
| `js/jizda.js`, `js/prak.js` | jezdci na koních, katapult útočníků |
| `js/buildings8.js` | kolbiště |
| `js/orders.js` | rozkazy vojákům, místo obrany a šik |
| `js/rady.js` | rady hráči a hledání volného místa pro tlačítko Ukázat |
| `js/most.js` | padací most a příkop |
| `js/foes.js` | druhy nepřátel a model beranidla |
| `js/buildings5.js` | katedrála ve čtyřech etapách |
| `js/raid.js`, `js/arms.js` | nájezd lapků: útočníci, obránci, šípy, škody; zbraně, zbroj a počítání ran |
| `js/sound.js` | zvuky skládané v prohlížeči ze šumu a tónů; dílny a krčma jsou slyšet jen zblízka a jen když v nich někdo je |
| `js/nahravky.js` | hudba v krčmě, ruch hostů a požár; vyrobené skriptem v `tools/zvuky/`, ručně se neupravuje |
| `js/world.js`, `js/veg.js`, `js/sky.js` | terén a jeho tvarování, porost, obloha a denní doba |
| `js/mats.js`, `js/post.js` | materiály a závěrečné efekty obrazu |
| `js/ui.js`, `js/save.js`, `js/demo.js` | ovládací prvky, ukládání, ukázkové městečko |
| `navrhy/` | návrhy hradních částí podle skutečných hradů; hra je zatím nepoužívá |
| `tools/` | výroba textur, postav a zvířat (Python) |

## Testy

`npm test` vytvoří každou budovu ve všech podobách, hledá vadnou geometrii a kontroluje, že domy mají tolik postelí, kolik v nich bydlí lidí (Node 22.15 nebo novější).

Ostatní testy potřebují Playwright s Chromiem a vypisují naměřené hodnoty ke kontrole:

- `node tests/ovladani.cjs` – stavění, cesty, bourání, uložení (`m` na konci = dotyk)
- `node tests/teren.cjs` – otáčení kolečkem, štětce na terén, ukládání krajiny (skončí chybou, když něco neprojde)
- `node tests/osada.cjs` – pravidla kampaně (skončí chybou, když něco neprojde)
- `node tests/pravidla.cjs` – sklady, ložiska, cesty, mosty, brána, práce, kupci, opravy a sliby (skončí chybou, když něco neprojde)
- `node tests/cesty.cjs` – volba cesty podle času, lávky a mosty, svah u staveb, dosah kostelů, zásoby ve skladu a rychlosti (skončí chybou, když něco neprojde)
- `node tests/najezd.cjs` – nájezd lapků: krádež, věže, palisáda, vojáci, poplach, léčení, opravy a výkupné (skončí chybou, když něco neprojde)
- `node tests/udalosti.cjs a` (pak `b` a `c`) – obtížnosti, každá volba u každé události, její cena a pozdější následky (skončí chybou, když něco neprojde)
- `node tests/deje.cjs a|b` – a: hosté u brány, vozy, krysy a pohled na místo, b: slavnost, odchod vojáků a počasí (skončí chybou, když něco neprojde)
- `node tests/rychlost.cjs` – vynechané kreslení nesmí změnit obraz a smí kreslit nejvýš 2,4 milionu trojúhelníků a lidé musí být vidět při každém oddálení (skončí chybou, když něco neprojde)
- `node tests/brany.cjs` – zavírání bran, cesty lidí a lapků, zbrojnice v liště a výstroj vojáka (skončí chybou, když něco neprojde)
- `node tests/rozkazy.cjs a|b|c` – a: rozkazy vojákům, b: žháři, beranidlo a náčelník, c: katedrála, obléhání a konec kampaně (skončí chybou, když něco neprojde)
- `node tests/zbrane.cjs` – zbraně, zbroj, výcvik, panely bojovníka a věže, rybář, palisáda ve vodě (`a` nebo `b` na konci = jen půlka; skončí chybou, když něco neprojde)
- `node tests/vylepseni.cjs` – vylepšení staveb, větší sklady a kdo smí jít stavět (skončí chybou, když něco neprojde)
- `node tests/rodiny.cjs a|b` – a: každý má v noci svou postel, b: svatba, dítě, škola, stáří, pohřeb, panely a uložení (skončí chybou, když něco neprojde)
- `node tests/detaily.cjs` – miminko v košíku, spaní a výcvik v kasárnách, kam kdo jde, otáčení palisády a okrasné věci (skončí chybou, když něco neprojde)
- `node tests/krajiny.cjs` – původní údolí beze změny, starší uložené hry, uložení a hratelnost každé krajiny, okno výběru (skončí chybou, když něco neprojde)
- `node tests/veze.mjs` – stavebnice: stovky kombinací bez chyb v modelu, kód návrhu tam a zpět, výšky, cena a odolnost (číslo = kolik náhodných věží)
- `node tests/stavebnice.cjs` – návrhář věže, stavění, přestavba, krok zpět, uložení, strážní, dostřel a střelba při nájezdu
- `node tests/hradby.mjs` – hradby a brány: kombinace bez chyb v modelu, volný průjezd, místo pro most, ceny a odolnost
- `node tests/hradby.cjs` – návrhář hradeb a bran, stavění, průchod a zavření každé brány, přestavba dílu i úseku, uložení, padací most a nájezd (`CAST=okno|stavba|kampan` pustí jen část)
- `node tests/znak.cjs` – návrhář znaku, uložení, starší a poškozené hry, štíty, vlajky a prapory (skončí chybou, když něco neprojde)
- `node tests/vysady.cjs` – nabídka výsad, odložení, uložení a starší hry, a co každá výsada opravdu mění (skončí chybou, když něco neprojde)
- `node tests/kapela.cjs [a|b|c]` – a: ruce na nástrojích a údery bubnu v taktu nahrávky, b: příchod, hraní hostům, noc, nájezd, požár a odchod, c: slavnost (skončí chybou, když něco neprojde)
- `node tests/zvuky.cjs [a|b]` – hlasitost a délka každého zvuku, kovadliny a hudba v krčmě jen s lidmi uvnitř a zblízka, ztlumení (skončí chybou, když něco neprojde)
- `node tests/zvirata.cjs` – chůze zvířat bez klouzání kopyt, ploty a překryvy, noc, uhýbání lidem (skončí chybou, když něco neprojde)
- `node tests/kampan.cjs 1 dobry 60 100 0` – automatický hráč projde kampaň a vypíše, proč lidé odcházejí a umírají a z čeho se mění pověst: semínko, styl (`dobry`, `liny`, `nic`, `kral` = až do dostavby katedrály), nejvýš dnů, nejvýš sekund, obtížnost 0 až 2
- `node tests/hospodarstvi.cjs` – tři dny výroby
- `node tests/rady.cjs 1 0 60 55 log soutok` – hráč, který dělá jen to, co mu radí hra: semínko, obtížnost 0–2, nejvýš dnů, nejvýš sekund, výpis (nebo `-`), krajina (třeba i s číslem `soutok:123`) (skončí chybou, když se nedostane k městečku)
- `node tests/ukazat.cjs` – tlačítko Ukázat vybere správnou stavbu a místo, kde může stát (skončí chybou, když něco neprojde)
- `node tests/sousede.cjs` – sousední páni: dary, obchod, prosby, půjčení vojáci, dluh a válka (skončí chybou, když něco neprojde)
- `node tests/turnaj.cjs` – turnaj od vyhlášení po vítěze (skončí chybou, když něco neprojde)
- `node tests/obleh.cjs a|b|c` – katapult, jízda a obléhání uzavřeného města (skončí chybou, když něco neprojde)
- `node tests/most.cjs` – padací most, příkop, chůze, zvedání a zasypání při nájezdu (skončí chybou, když něco neprojde)
- `node tests/pohyby.cjs` – kácení z boku, kopání jamky, stráž na věži a posezení v krčmě (skončí chybou, když něco neprojde)
- `node tests/ruce.cjs` – dlaně na nářadí a nákladu, korbel na desce stolu, hlavy v postelích, lázně a dům, který zůstane odkrytý po kliknutí na člověka uvnitř (skončí chybou, když něco neprojde)
- `node tests/nahoda.cjs 1 volne 50` – náhodný hráč zkouší nesmysly a hledá pády: semínko, `volne` nebo cokoli jiného pro kampaň, sekundy (skončí chybou, když něco spadne)
- `node tests/ulozeni.cjs a|b` – a: více her vedle sebe, načtení, přejmenování, smazání a kód města, b: stará uložená pozice, hry u účtu a prohlížeč bez ukládání (skončí chybou, když něco neprojde)
- `node tests/foto.cjs zabery.json` – snímky z hry

## Textury

`tools/bake.py` spočítá základní textury do `textures/`. Ty se zkopírují do `tools/baked/` a
`tools/pack_photo.py` podle jejich barev převede fotografie z [Poly Haven](https://polyhaven.com/) (CC0).
Názvy použitých fotografií jsou na začátku skriptu.

## Postavy

Těla vycházejí ze sítě lidského těla z projektu [MakeHuman](https://github.com/makehumancommunity/makehuman) (data CC0).
`python3 -I tools/zvuky/hudba.py <zdroje> <poslech>` vyrobí `js/nahravky.js`: Saltarello Vincenza Galileiho a tanec Belle qui tiens ma vie z roku 1588 (noty z Mutopie, CC0) zahrané na nahrané nástroje ze sbírky VCSL (CC0), dále požár a ruch hostů z nahrávek, které jsou volné dílo. Zdroje jsou vypsané v hlavičce skriptu.

`python3 tools/zvirata/zvirata.py` vyrobí `js/zvirata.js`: krávy, koně, ovce, prasata, drůbež a holuby, každé zvíře podrobně a hrubě, s klouby a s váhami kostí pro pohyb.

`tools/postavy/stahni.sh` stáhne podklady a vyrobí z nich `js/telo.js`: tělo, ruce, vlasy, vousy, oblečení a kyrys
ve třech stupních podrobnosti. Účesy pocházejí z MakeHuman a od jeho komunity (Margaret Toigo, Elvaerwyn, culturalibre, RehmanPolanski), taky CC0; stahují se z balíčku ara3d-data. Klobouky, čepice, kápě a přilby se šijí podle skutečné hlavy (`cepice.py`). Barvy, látku, oči, vrásky a kroužky na zbroji kreslí `js/people.js` a `js/mats.js`.

Znamení do znaku (`js/znameni.js`): zvířata, hrad, koruna, strom a růže jsou z [game-icons.net](https://game-icons.net/) (autoři Lorc, Delapouite, Caro Asercion a DarkZaitzev, licence [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)), kříže, hvězdy a květy z projektu [Armoria](https://github.com/Azgaar/Armoria) (jen ty s licencí CC0).

Licence knihovny Three.js je ve `vendor/LICENSE`.
