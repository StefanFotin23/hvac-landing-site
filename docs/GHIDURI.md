# Ghiduri, calculatoare și pagini de conținut

Adăugat pe 10 decembrie 2026. Toate folosesc același layout, `src/_includes/layouts/page.njk`: breadcrumb, titlu, data actualizării cu timpul de citire, textul, caseta de contact, „Citește și”, întrebări frecvente și formularul.

## Ce există

| Pagină | Fișier | Ce face |
|---|---|---|
| `/ghiduri/` | `src/ghiduri-hub.njk` | Lista ghidurilor (automat) și cele două calculatoare |
| `/ghiduri/<slug>/` | `src/ghiduri/<slug>.md` | Câte un ghid. 9 la început: SCOP/SEER/COP, consumul pompei de căldură, aer-aer vs aer-apă vs centrală, panouri fotovoltaice, revizie, mituri, Perfera 9000 sau 12000, multisplit, pompă aer-apă pentru 120 mp |
| `/servicii/` | `src/servicii-hub.njk` | Paginile de serviciu, grupate pe categoriile din `src/_data/services.js` |
| `/calculator-btu/` | `src/calculator-btu.md` | Puterea de aer condiționat pentru o cameră, în kW (BTU în paranteză) |
| `/simulatoare/` | `src/simulatoare.njk` | „Laboratorul Caloric”: pagina din butonul „Simulatoare” din meniu, cu cele patru simulatoare, ghidurile și restul paginilor |
| `/calculator-panouri-fotovoltaice/` | `src/calculator-panouri-fotovoltaice.md` | Panouri și consum lună de lună (kWh), pe datele unei case reale |
| `/calculator-consum-incalzire/` | `src/calculator-consum-incalzire.md` | Costul pe an (aer-aer, aer-apă, gaz, electric) și curentul pompei pe luni |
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

- Matematica e în `src/assets/energy-model.js` (funcții pure). Simulatorul de panouri pornește de la o casă reală din Brăila, integral electrică, cu 16 kW și baterie de 12 kWh (`REF`): ianuarie și august 2026 exacte din aplicația invertorului, celelalte luni citite din graficul anual. Producția se scalează cu puterea; partea folosită direct și bateria sunt calibrate pe cele două luni exacte. Fără tarife, fără reguli pentru prosumatori: doar kWh.
- Marcajul: `src/_includes/partials/calc-btu.njk` (putere), `calc-consum.njk` (consum, kWh), `calc-pv.njk` (panouri și consum), `calc-cop.njk` (eficiența de la +7°C în jos: Perfera din certificatul Eurovent, Altherma 3 R din fișa Daikin, gaz, electric), `calc-actions.njk` (butoanele Copiază linkul / WhatsApp / formular).
- O pagină care vrea un calculator pune `calculator: "btu"`, `"consum"`, `"pv"` sau `"cop"` în front matter și comentariul `<!--calc-->` în text, acolo unde trebuie să apară. Merge și în paginile de serviciu. Layout-ul îl înlocuiește cu calculatorul (în Markdown, HTML-ul lui s-ar strica). Exemple: ghidul despre panouri (`"pv"`), ghidul SCOP (`"cop"`), Încălzire și Pompe aer-apă (`"consum"`).
- **Trimiterea rezultatului**: nu facem oferte din pagină. „Trimite-ne pe WhatsApp” deschide conversația cu textul precompletat; „Cere ofertă prin formular” completează subiectul și mesajul formularului de contact și duce cursorul la telefon. „Copiază linkul” (la calculatorul de cost și la simulatorul de panouri) dă un link de forma `/calculator-panouri-fotovoltaice/?kw=10&bat=5&b=4000&h=3000&c=600#calculator`, care redeschide pagina cu aceleași valori.
- **Teste**: `node --test tests/*.test.js` verifică formulele și că simulatorul reproduce ianuarie și august ale casei din exemplu; rulează în CI la fiecare PR. Când ai cifrele exacte pentru celelalte luni, le pui în `REF` și testele arată dacă se potrivesc.
- **Miturile pe cartonașe**: front matter `myths` (myth, verdict, short, anchor) și comentariul `<!--myths-->` în text (`partials/myth-cards.njk`); întoarcerea e în `site.js`.
- **Rezultatul calculatoarelor e în kWh.** Prețurile (curent, gaz) apar doar ca exemplu, în căsuța „Vrei și un exemplu de cost?”, pentru că diferă de la furnizor la furnizor. Ele, necesarul de căldură pe mp și SCOP-urile sunt într-un singur loc: `src/_data/energyPrices.js`. Monitorizarea zilnică (`scripts/check_freshness.py`) deschide un issue când exemplul de prețuri (`asOf`) sau o pagină (`updated`) are peste 12 luni.
- Prima folosire a unui calculator trimite evenimentul `calculator_use` în GA4 (doar cu acordul pentru statistici).
- Când ai cifre reale de la lucrările tale (consumul unui Perfera într-o casă anume, producția panourilor unui client), le putem pune ca exemple în ghiduri sau ca valori implicite.

## Stiluri: `.not-prose`

Textul ghidurilor și al serviciilor are stilurile din `.service-prose` (`src/css/input.css`). Un bloc cu clasa `not-prose` (calculatoarele, cardurile de pe paginile-hub) e scos de sub aceste stiluri și își păstrează clasele Tailwind.
