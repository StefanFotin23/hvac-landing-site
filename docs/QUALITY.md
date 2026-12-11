# Calitate: ce se verifică automat, cu ce praguri, unde sunt rapoartele

Regula de bază: **pragurile se urcă, nu se coboară.** Când o metrică se îmbunătățește stabil, pragul ei se strânge, ca să nu mai putem pierde ce am câștigat. Un prag se coboară doar cu o explicație scrisă în commit.

## 1. Ce rulează și când

| Workflow | Când rulează | Blochează? | Ce verifică |
|---|---|---|---|
| **Quality checks** (`quality.yml`) | la fiecare PR și push pe `main` | da: X roșu pe PR = nu se face merge | build, compatibilitate browsere, validare HTML W3C, structură/SEO, Lighthouse (lab), accesibilitate WCAG 2.1 AA, linkuri interne, secrete în cod |
| **CodeQL** (`codeql.yml`) | la fiecare PR, push pe `main`, miercuri | da, pentru vulnerabilități noi | analiză statică de securitate a JS-ului și a workflow-urilor |
| **Production audit** (`production-audit.yml`) | după fiecare deploy, luni dimineața, manual | da (marcat roșu în Actions) | site-ul live: Lighthouse mobil + desktop, redirect-uri, headere de securitate, TLS, compresie, HTTP/2, certificat, linkuri externe |
| **Daily monitor** (`monitor.yml`) | zilnic, 07:17 (ora României, iarna) | da: deschide un issue pe GitHub, atribuit ție (primești email), și îl închide singur când totul merge din nou | site-ul live (testele de producție) și formularul de contact (Web3Forms + hCaptcha), fără să trimită mesaje de test |
| **Dependabot** (`dependabot.yml`) | lunar | n/a | deschide un PR grupat cu actualizări de unelte și de Actions; trece prin aceleași verificări |

Deploy-ul (`deploy.yml`) rămâne separat: verificările se uită la PR înainte de merge, iar merge-ul îl decizi tu.

## 2. Pragurile pe PR (build local, „lab”)

Lighthouse rulează de 3 ori pe fiecare pagină (mobil, rețea simulată 4G lent) pe serverul din CI. Pragul se aplică pe **mediana** celor 3 rulări. Valorile sunt în [`lighthouserc.json`](../lighthouserc.json). Paginile testate sunt listate explicit acolo (`ci.collect.url`, 34 de pagini la 10 dec 2026, deci jobul durează mai mult); `check_site.py` dă eroare dacă o pagină indexabilă nouă lipsește din listă.

| Metrică | Prag (eroare) | Valoare la 9 dec 2026, cea mai slabă pagină (înainte → după imaginile hero pentru mobil) |
|---|---|---|
| Performance | ≥ 95 | 93 → 97 |
| Accessibility | = 100 | 98 → 100 (ordinea titlurilor pe `/daikin/` și `/value/`) |
| Best practices | = 100 | 100 |
| SEO | = 100 | 100 |
| LCP (cel mai mare element afișat) | ≤ 3,0 s | 3,24 s → 2,56 s |
| FCP (primul conținut) | ≤ 1,8 s | 0,91 s |
| TBT (blocare fir principal) | ≤ 150 ms | 2 ms |
| CLS (deplasări de layout) | ≤ 0,02 | 0 |
| Speed Index | ≤ 2,5 s | 0,91 s |
| Greutate totală pagină | ≤ 500 KB | 497 KB → 450 KB |
| JS / CSS / fonturi / HTML | ≤ 20 / 15 / 60 / 25 KB | 10 / 7 / 52 / 15 KB |

JS-ul se măsoară comprimat, cum îl primește vizitatorul. Paginile cu calculator au cel mai mult (~16 KB); build-ul scoate comentariile din scripturi (`eleventy.after` în `.eleventy.js`), altfel ar trece de 20 KB.

Pe build-ul local, LCP-ul e mai mare decât în producție: serverul din CI nu are CDN, iar mașinile GitHub variază de la o rulare la alta. De aceea pragul de LCP e 3,0 s aici și 2,5 s în producție.

## 3. Pragurile în producție (site-ul live)

Valorile sunt în [`lighthouserc.production.json`](../lighthouserc.production.json) și [`scripts/smoke_prod.py`](../scripts/smoke_prod.py).

| Metrică | Prag |
|---|---|
| Performance (mobil și desktop) | ≥ 95 |
| Accessibility / Best practices / SEO | = 100 |
| LCP | ≤ 2,5 s (pragul „bun” Google) |
| FCP / TBT / CLS / Speed Index | ≤ 1,8 s / ≤ 150 ms / ≤ 0,02 / ≤ 2,5 s |

Teste de producție (blochează):

- Fiecare pagină din sitemap răspunde 200, e HTML și are canonical spre ea însăși.
- 404 real (nu „soft 404”) pentru adrese inexistente.
- Redirect-uri permanente: `http://`, `www.`, `/index.html`, `/daikin.html`, `/value.html`, `/privacy.html`, `/daikin` fără slash.
- Headere: HSTS ≥ 6 luni, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`. CSP prezent (ca `<meta>` în pagină), cu `object-src 'none'` și fără `'unsafe-inline'` la scripturi. Domeniul `.ro` înregistrat încă cel puțin 45 de zile (whois RoTLD; dacă whois nu răspunde, nu dă alarmă).
- TLS 1.3 și 1.2 funcționează. Certificatul mai are cel puțin 14 zile.
- HTML, CSS și JS servite comprimat (Brotli sau gzip). Se negociază HTTP/2.

Doar raportate, fără blocare: HTTP/3, refuzul TLS 1.1, timpul de răspuns, linkurile externe.

Pe lângă praguri, fiecare audit se compară cu cel anterior: o scădere de 3+ puncte, LCP mai lent cu 15% și 200 ms, CLS +0,02 sau pagina mai grea cu 10% apar ca **regresie**, chiar dacă pragul încă trece.

## 4. Structură și SEO (`scripts/check_site.py`)

Rulează pe build, fără dependențe (`python3 scripts/check_site.py _site`). Verifică paginile între ele și față de convențiile site-ului, ce nu prinde nicio altă unealtă:

- Un singur `<title>` și o singură meta descriere, unice pe site. Lungimea e doar avertisment: titlu ≤ 65, descriere 70–160 caractere.
- Exact un `<h1>`, fără niveluri de titlu sărite. `lang="ro"`, fără `id`-uri duplicate.
- Canonical absolut pe `https://caloric.ro`, spre o pagină care există. `og:url` = canonical. Toate tag-urile Open Graph prezente, imaginea OG există.
- JSON-LD valid, cu `@context` schema.org și `@type`. Breadcrumb-urile duc la pagini reale.
- Fiecare `<img>` are `alt` și `width`/`height` (puse automat la build din fișierul imaginii, vezi `img-dimensions` în `.eleventy.js`). Dacă imaginea are variante AVIF/WebP (`scripts/optimize_images.py`), build-ul o pune într-un `<picture>` cu ele (`picture-sources`); JPG/PNG-ul rămâne rezerva pentru browserele vechi.
- Nicio imagine cu **locație GPS** în metadate (o poză făcută la client i-ar publica adresa); pozele trec prin `scripts/prepare_photos.py`, care o șterge.
- Fiecare pagină indexabilă (în afară de cea principală) are propriul card de previzualizare pentru WhatsApp/Facebook (`scripts/make_og_images.py`); altfel, avertisment.
- `/.well-known/security.txt` există, cu `Contact` și un `Expires` în următorul an.
- Paginile de redirecționare pentru coduri QR (`src/short-links.njk`) sunt `noindex` și duc la o destinație validă.
- Căi doar absolute (`/assets/...`), inclusiv `url()` din CSS (o cale relativă a stricat odată imaginea hero). Linkuri interne fără `.html`. Nimic pe `http://` sau `www.`.
- **CSP**: fiecare pagină are exact o politică `Content-Security-Policy` (`<meta>`, scrisă la build din `src/_data/csp.js`), înaintea oricărui `<script>`, cu `object-src 'none'`, fără `'unsafe-inline'` sau gazde generice la scripturi, și cu hash-ul fiecărui script inline. Un serviciu extern nou se adaugă în `csp.js`, altfel browserul îl blochează.
- `sitemap.xml` valid, doar pagini existente și indexabile. `robots.txt` indică sitemap-ul. Iconițele din manifest există.
- Plus toate erorile **validatorului W3C** (Nu Html Checker), în același tabel.

## 5. Unde găsești rapoartele

1. **Pe PR**, tab-ul *Checks*: fiecare verificare are un rezumat cu tabele, iar scorurile apar și ca adnotări.
2. **Artefactul `quality-report`**, jos pe pagina rulării, păstrat 90 de zile: rapoartele Lighthouse complete (`.html`, se deschid în browser), JSON-ul de la validator, pa11y și verificarea de structură.
3. **Linkurile „open”** din tabelul Lighthouse: raportul complet găzduit de Google, valabil 7 zile.
4. **Starea curentă a site-ului live**: [branch-ul `quality-metrics`](https://github.com/StefanFotin23/hvac-landing-site/tree/quality-metrics). `README.md` de acolo are ultimele valori, diferența față de auditul anterior, regresiile și evoluția în timp. `history.csv` are tot istoricul și se deschide în Excel.

## 6. Ce nu acoperă (încă)

- **Date reale de la vizitatori** (Chrome UX Report): site-ul nu are încă destul trafic ca Google să publice date de teren. Până atunci, Lighthouse simulează un telefon modest pe 4G lent. După bannerul de consimțământ (task 11), GA4 poate colecta Web Vitals reale.
- **CSP la serviciile externe**: build-ul verifică politica, dar nu poate încărca GA4, hCaptcha sau harta în CI. După o schimbare la `csp.js`, verifică pe site-ul live, în consola browserului, că nu apar erori „Content Security Policy” la formular, hartă și statistici.
- Testele de accesibilitate automate prind cam o treime până la jumătate din problemele WCAG. Restul (ordinea logică la tastatură, texte alternative cu sens) cer verificare manuală.

## Teste pentru calculatoare și date de actualizat (10 dec 2026)

- `node --test tests/*.test.js` (jobul „Build + browser compatibility”): formulele din `src/assets/energy-model.js` și exemplul din ghidul despre panouri.
- `scripts/check_freshness.py` (monitorizarea zilnică): prețurile din exemplul de cost (`energyPrices.js`, `asOf` mai vechi de 12 luni) și paginile cu `updated` mai vechi de 12 luni. Când e ceva de actualizat, monitorizarea deschide issue-ul obișnuit, cu un rând în plus.
