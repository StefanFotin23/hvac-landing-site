# Ghiduri, calculatoare și pagini de conținut

Adăugat pe 10 decembrie 2026. Toate folosesc același layout, `src/_includes/layouts/page.njk`: breadcrumb, titlu, data actualizării cu timpul de citire, textul, caseta de contact, „Citește și”, întrebări frecvente și formularul.

## Ce există

| Pagină | Fișier | Ce face |
|---|---|---|
| `/ghiduri/` | `src/ghiduri-hub.njk` | Lista ghidurilor (automat) și cele două calculatoare |
| `/ghiduri/<slug>/` | `src/ghiduri/<slug>.md` | Câte un ghid. 9 la început: SCOP/SEER/COP, consumul pompei de căldură, aer-aer vs aer-apă vs centrală, panouri fotovoltaice, revizie, mituri, Perfera 9000 sau 12000, multisplit, pompă aer-apă pentru 120 mp |
| `/servicii/` | `src/servicii-hub.njk` | Paginile de serviciu, grupate pe categoriile din `src/_data/services.js` |
| `/calculator-btu/` | `src/calculator-btu.md` | Puterea de aer condiționat pentru o cameră |
| `/calculator-cost-incalzire/` | `src/calculator-cost-incalzire.md` | Costul pe an: aer-aer, aer-apă, gaz, calorifere electrice, cu surplus fotovoltaic |
| `/despre-noi/` | `src/despre-noi.md` | Firma, ce facem, datele de identificare |
| `/marci/` | `src/marci.md` | Daikin, Value și celelalte mărci |

## Un ghid nou

1. Creează `src/ghiduri/<slug>.md`. Adresa, breadcrumb-ul, eticheta „Ghid Caloric” și lista de pe `/ghiduri/` vin din `src/ghiduri/ghiduri.11tydata.js`.
2. Front matter: `title` (sub 65 de caractere), `description` (70-160), `navTitle` (numele scurt), `h1`, `lead`, `updated` (data, apare pe pagină și în Google), `order` (poziția în listă), `related`, `faq`. Lista completă e în comentariul de la începutul lui `page.njk`.
3. Textul e Markdown: titluri `##`, liste, tabele, citate `>`.
4. Adaugă adresa în `lighthouserc.json` și rulează `python3 scripts/make_og_images.py` pentru cardul de WhatsApp/Facebook.
5. Când schimbi conținutul unui ghid, actualizează `updated`.

Primele 4 ghiduri (după `order`) apar și pe homepage, în secțiunea „Calculatoare și ghiduri gratuite”.

## Calculatoarele

- Logica e în `src/assets/calc.js` (fără biblioteci, rulează doar în browser, nu trimite nimic). Marcajul e în `src/_includes/partials/calc-btu.njk` și `calc-cost.njk`.
- O pagină care vrea un calculator pune `calculator: "btu"` sau `calculator: "cost"` în front matter și comentariul `<!--calc-->` în text, acolo unde trebuie să apară. Layout-ul îl înlocuiește cu calculatorul (în Markdown, HTML-ul lui s-ar strica). Exemplu: ghidul aer-aer vs aer-apă vs centrală.
- **Prețurile implicite** (curent, gaz), necesarul de căldură pe mp și SCOP-urile folosite sunt într-un singur loc: `src/_data/energyPrices.js`. Când se schimbă prețurile la energie, modifici acolo și data din `note`.
- Prima folosire a unui calculator trimite evenimentul `calculator_use` în GA4 (doar cu acordul pentru statistici).
- Când ai cifre reale de la lucrările tale (consumul unui Perfera într-o casă anume, producția panourilor unui client), le putem pune ca exemple în ghiduri sau ca valori implicite.

## Stiluri: `.not-prose`

Textul ghidurilor și al serviciilor are stilurile din `.service-prose` (`src/css/input.css`). Un bloc cu clasa `not-prose` (calculatoarele, cardurile de pe paginile-hub) e scos de sub aceste stiluri și își păstrează clasele Tailwind.
