# Návrhy hradních částí

Věže, hradby, brány, paláce a celé hrady podle skutečných hradů (Kokořín, Karlštejn, Křivoklát, Kost, Loket,
Marksburg, Pernštejn, Czocha, Spišský hrad, Trosky). Hra je zatím nepoužívá, čekají na výběr.

- `hrad.js` – tvary. `dil('VEZE', 'kokorin')` vrátí hotový `Geo`, seznam všech dílů je v `DILY`.
- `textury/` – sedm nových povrchů. Aby šly vykreslit, musí se zkopírovat do `textures/` a do `LAYERS` v `js/mats.js`
  přidat: `bridlice: 4, vapenec: 2.8, piskovec: 2.6, lomovy: 2.6, kvadry: 2.6, oprany: 3, sgrafito: 2.4`.
- `textury.py` – jak povrchy vznikly z fotografií z [Poly Haven](https://polyhaven.com/) (CC0); sgrafito je spočítané.
- `obrazky/` – listy s čísly dílů (V věže, H hradby, B brány, P paláce a mosty, C celé hrady).
