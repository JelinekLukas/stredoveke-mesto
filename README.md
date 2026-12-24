# Středověké město

3D stavitelská hra v prohlížeči. Hráč skládá hrady, města a vesnice, ve kterých žijí a pracují lidé.
Postaveno na [Three.js](https://threejs.org/), bez sestavování a bez instalace závislostí.

![Ukázkové městečko](thumb.jpg)

## Spuštění

Hra potřebuje místní webový server, dvojklik na `index.html` nestačí.

```bash
python3 -m http.server 8000
```

Potom otevři <http://localhost:8000>. Město se ukládá do prohlížeče, zálohu najdeš v nabídce jako kód města.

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
| `js/buildings.js`, `js/buildings2.js` | všechny stavby |
| `js/kit.js`, `js/props.js` | stavební díly a drobné předměty |
| `js/people.js`, `js/sim.js`, `js/nav.js` | lidé, výroba, hledání cesty |
| `js/world.js`, `js/veg.js`, `js/sky.js` | terén a jeho tvarování, porost, obloha a denní doba |
| `js/mats.js`, `js/post.js` | materiály a závěrečné efekty obrazu |
| `js/ui.js`, `js/save.js`, `js/demo.js` | ovládací prvky, ukládání, ukázkové městečko |
| `tools/` | výroba textur (Python, OpenCV, NumPy) |

## Testy

`npm test` vytvoří každou budovu ve všech podobách a hledá vadnou geometrii (Node 22.15 nebo novější).

Ostatní testy potřebují Playwright s Chromiem a vypisují naměřené hodnoty ke kontrole:

- `node tests/ovladani.cjs` – stavění, cesty, bourání, uložení (`m` na konci = dotyk)
- `node tests/teren.cjs` – otáčení kolečkem, štětce na terén, ukládání krajiny (skončí chybou, když něco neprojde)
- `node tests/hospodarstvi.cjs` – tři dny výroby
- `node tests/ulozeni.cjs` – střet uloženého a rozestavěného města
- `node tests/foto.cjs zabery.json` – snímky z hry

## Textury

`tools/bake.py` spočítá základní textury do `textures/`. Ty se zkopírují do `tools/baked/` a
`tools/pack_photo.py` podle jejich barev převede fotografie z [Poly Haven](https://polyhaven.com/) (CC0).
Názvy použitých fotografií jsou na začátku skriptu.

Licence knihovny Three.js je ve `vendor/LICENSE`.
