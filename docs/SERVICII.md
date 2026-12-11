# Pagini de serviciu: cum adaugi una

O pagină de serviciu înseamnă **un singur fișier Markdown** în `src/servicii/`. Restul se face singur la build:

| Ce | Unde apare |
|---|---|
| Adresa | `/servicii/<nume-fișier>/` |
| Linkul | pe pagina `/servicii/`, în footer (coloana „Servicii”) și pe homepage, sub categoria din `category` |
| Sitemap | automat. Paginile cu `noindex: true` nu intră în sitemap și nici în liste |
| Breadcrumb | vizibil (Acasă › Servicii › Pagina) și în datele structurate |
| Datele structurate | `Service` legat de firmă, cu `Offer` de la `priceFrom`; `FAQPage` dacă există `faq` |
| Formularul | subiectul emailului și un câmp ascuns `serviciu` spun de pe ce pagină vine cererea |

## Pașii

1. Copiază [`docs/templates/serviciu.md`](templates/serviciu.md) în `src/servicii/<slug>.md` (de exemplu `montaj-aer-conditionat.md`).
2. Completează front matter-ul și textul. Lasă `noindex: true` cât timp lucrezi la pagină. Pozele tale de pe telefon trec prin `python3 scripts/prepare_photos.py <folder-cu-poze>`: le rotește corect, le micșorează (max. 1600 px), **șterge locația GPS** și restul metadatelor, le pune în `src/assets/` și face varianta AVIF. Build-ul le folosește singur, șabloanele nu se schimbă. (Imaginile care nu sunt poze, de exemplu sigle, se pun direct în `src/assets/` și apoi rulezi `python3 scripts/optimize_images.py`.)
3. Adaugă adresa paginii în `lighthouserc.json` (`ci.collect.url`) și generează cardul de previzualizare: `python3 scripts/make_og_images.py`. Deschide un PR. Verificările de calitate rulează și pe pagina nouă: titlu și descriere unice, un singur H1, imagini cu dimensiuni, date structurate valide, accesibilitate, Lighthouse.
4. După merge, pagina e online, dar nelistată și neindexată. Verific-o pe telefon.
5. Când e gata, șterge linia `noindex: true` într-un PR nou. Pagina apare atunci în liste, în sitemap și în Google. Cere indexarea din Search Console.

## Câmpurile

| Câmp | Obligatoriu | Ce face |
|---|---|---|
| `title` | da | `<title>` și titlul din Google. Sub 60-65 de caractere. |
| `description` | da | Descrierea din Google, 70-160 de caractere. |
| `navTitle` | recomandat | Numele scurt din breadcrumb, footer și homepage. |
| `h1` | nu | Titlul mare de pe pagină. Implicit: `title`. |
| `lead` | recomandat | Fraza de sub H1. |
| `category` | recomandat | `cat-climatizare`, `cat-incalzire`, `cat-ventilatie` sau `cat-refrigerare` (id-urile din `src/_data/services.js`). |
| `order` | nu | Ordinea în liste. |
| `serviceType`, `priceFrom` | nu | Pentru datele structurate. `priceFrom` = cel mai mic preț din tabel, în lei. |
| `noindex` | nu | `true` = pagina nu e indexată și nu apare în liste. |
| `hero` | nu | `src` + `alt`: poză de fundal în hero. |
| `prices`, `pricesNote` | nu | Tabelul „Prețuri orientative”: `label`, `from` (lei), `includes`. |
| `gallery` | nu | Poze de la lucrări: `src`, `alt`, `caption`. |
| `faq` | nu | Întrebări frecvente: `q`, `a`. |
| `steps` | nu | Înlocuiește cei 5 pași standard: `title`, `text`. |
| `related` | recomandat | Cardurile „Citește și” de deasupra întrebărilor: `title`, `url`, `text`. Pune 2-3 linkuri spre ghiduri, calculatoare sau alte servicii. |
| `brands` | nu | `false` ascunde secțiunea cu Daikin și Value. |

Pozele noi se pun în `src/assets/`. Dimensiunile și versiunea din URL le primesc automat la build.

Ghidurile, calculatoarele și paginile „Despre noi” / „Mărci” sunt descrise în [`GHIDURI.md`](GHIDURI.md).
