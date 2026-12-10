# Ghiduri, calculatoare și pagini de conținut

Adăugat pe 10 decembrie 2026. Toate folosesc același layout, `src/_includes/layouts/page.njk`: breadcrumb, titlu, data actualizării cu timpul de citire, textul, caseta de contact, „Citește și”, întrebări frecvente și formularul.

## Ce există

| Pagină | Fișier | Ce face |
|---|---|---|
| `/ghiduri/` | `src/ghiduri-hub.njk` | Lista ghidurilor (automat) și cele două calculatoare |
| `/ghiduri/<slug>/` | `src/ghiduri/<slug>.md` | Câte un ghid. 9 la început: SCOP/SEER/COP, consumul pompei de căldură, aer-aer vs aer-apă vs centrală, panouri fotovoltaice, revizie, mituri, Perfera 9000 sau 12000, multisplit, pompă aer-apă pentru 120 mp |
| `/servicii/` | `src/servicii-hub.njk` | Paginile de serviciu, grupate pe categoriile din `src/_data/services.js` |
| `/calculator-btu/` | `src/calculator-btu.md` | Puterea de aer condiționat pentru o cameră, în kW (BTU în paranteză) |
| `/calculator-cost-incalzire/` | `src/calculator-cost-incalzire.md` | Costul pe an (aer-aer, aer-apă, gaz, electric) și graficul lună de lună: panouri, compensare, rețea |
| `/dictionar/` | `src/dictionar.md` | Termenii din fișe și oferte, cu linkuri spre ghiduri |
| `/zone-deservite/` | `src/zone-deservite.md` | Brăila, zona apropiată, zona extinsă (din `site.areaServed`) |
| `/despre-noi/` | `src/despre-noi.md` | Firma, ce facem, datele de identificare |
| `/marci/` | `src/marci.md` | Daikin, Value și celelalte mărci |

## Un ghid nou

1. Creează `src/ghiduri/<slug>.md`. Adresa, breadcrumb-ul, eticheta „Ghid Caloric” și lista de pe `/ghiduri/` vin din `src/ghiduri/ghiduri.11tydata.js`.
2. Front matter: `title` (sub 65 de caractere), `description` (70-160), `navTitle` (numele scurt), `h1`, `lead`, `updated` (data, apare pe pagină și în Google), `order` (poziția în listă), `related`, `faq`. Lista completă e în comentariul de la începutul lui `page.njk`.
3. Textul e Markdown: titluri `##`, liste, tabele, citate `>`.
4. Adaugă adresa în `lighthouserc.json` și rulează `python3 scripts/make_og_images.py` pentru cardul de WhatsApp/Facebook.
5. Când schimbi conținutul unui ghid, actualizează `updated`.

Primele 4 ghiduri (după `order`) apar și pe homepage, în secțiunea „Calculatoare și ghiduri gratuite”.

## Calculatoarele și ilustrațiile

- Matematica e în `src/assets/energy-model.js` (funcții pure: profilul lunar al încălzirii, producția panourilor pe luni, compensarea lunară, puterea pentru o cameră). Pagina folosește `src/assets/calc.js`. Fără biblioteci; nimic nu e trimis nicăieri până nu apasă vizitatorul WhatsApp sau formularul.
- Marcajul: `src/_includes/partials/calc-btu.njk` (putere), `calc-cost.njk` (cost + lunar), `calc-cop.njk` (graficul „eficiența pe ger”, cu punctele certificate Eurovent ale unui Perfera 3,5 kW), `calc-actions.njk` (butoanele Copiază linkul / WhatsApp / formular).
- O pagină care vrea un calculator pune `calculator: "btu"`, `"cost"` sau `"cop"` în front matter și comentariul `<!--calc-->` în text, acolo unde trebuie să apară. Merge și în paginile de serviciu. Layout-ul îl înlocuiește cu calculatorul (în Markdown, HTML-ul lui s-ar strica). Exemple: ghidul despre panouri (cu `calcDefaults: { kwp: 5 }`), ghidul SCOP (`"cop"`), Încălzire și Pompe aer-apă (`"cost"`).
- **Trimiterea rezultatului**: nu facem oferte din pagină. „Trimite-ne pe WhatsApp” deschide conversația cu textul precompletat; „Cere ofertă prin formular” completează subiectul și mesajul formularului de contact și duce cursorul la telefon. „Copiază linkul” (doar la calculatorul de cost) dă un link de forma `/calculator-cost-incalzire/?s=100&iz=m&pv=5...#calculator`, care redeschide calculatorul cu aceleași valori.
- **Compensarea pentru prosumatori** e modelată lunar (Legea 160/2026, Ordinul ANRE 67/2026): din consumul din rețea al unei luni se scade cel mult cât s-a livrat în aceeași lună; restul e surplus, plătit la prețul PZU. Un kWh compensat economisește doar partea de „energie activă” din preț (implicit 0,80 lei).
- **Teste**: `node --test tests/*.test.js` verifică formulele și exemplul din ghidul despre panouri; rulează în CI la fiecare PR. Dacă schimbi un profil lunar și testul pică, actualizează și cifrele din ghid.
- **Miturile pe cartonașe**: front matter `myths` (myth, verdict, short, anchor) și comentariul `<!--myths-->` în text (`partials/myth-cards.njk`); întoarcerea e în `site.js`.
- **Prețurile implicite** (curent, gaz, energie activă, surplus), necesarul de căldură pe mp, SCOP-urile și consumul casei sunt într-un singur loc: `src/_data/energyPrices.js`. Când se schimbă prețurile la energie, modifici acolo `note` și `validUntil`. Monitorizarea zilnică (`scripts/check_freshness.py`) deschide un issue cu 30 de zile înainte de `validUntil` și pentru paginile cu `updated` mai vechi de 12 luni.
- Prima folosire a unui calculator trimite evenimentul `calculator_use` în GA4 (doar cu acordul pentru statistici).
- Când ai cifre reale de la lucrările tale (consumul unui Perfera într-o casă anume, producția panourilor unui client), le putem pune ca exemple în ghiduri sau ca valori implicite.

## Stiluri: `.not-prose`

Textul ghidurilor și al serviciilor are stilurile din `.service-prose` (`src/css/input.css`). Un bloc cu clasa `not-prose` (calculatoarele, cardurile de pe paginile-hub) e scos de sub aceste stiluri și își păstrează clasele Tailwind.
