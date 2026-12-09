# Metrici caloric.ro (producție)

Actualizat automat: **2026-12-09 14:42 UTC** · [rularea](https://github.com/StefanFotin23/hvac-landing-site/actions/runs/48326112465) · commit `cb29c18`

Fișier generat de workflow-ul *Production audit* după fiecare deploy și o dată pe săptămână. Nu-l edita de mână. Istoricul complet e în [`history.csv`](history.csv); pragurile și explicațiile sunt în [`docs/QUALITY.md`](https://github.com/StefanFotin23/hvac-landing-site/blob/main/docs/QUALITY.md) pe `main`.

## Regresii față de auditul anterior

Niciuna.

## Lighthouse Mobil (mediana a 3 rulări)

| Pagină | Performanță | Accesibilitate | Bune practici | SEO | LCP | FCP | TBT | CLS | Greutate |
|---|---|---|---|---|---|---|---|---|---|
| `/` | 100 (+1) | 100 | 100 | 100 | 1.43 s (-405 ms) | 934 ms (-157 ms) | 10 ms | 0.000 | 332 KB |
| `/daikin/` | 100 | 100 | 100 | 100 | 1.53 s (-336 ms) | 970 ms (-64 ms) | 0 ms | 0.000 | 335 KB |
| `/value/` | 100 (+1) | 100 | 100 | 100 | 1.58 s (-428 ms) | 938 ms | 0 ms | 0.000 | 353 KB |

## Lighthouse Desktop (mediana a 3 rulări)

| Pagină | Performanță | Accesibilitate | Bune practici | SEO | LCP | FCP | TBT | CLS | Greutate |
|---|---|---|---|---|---|---|---|---|---|
| `/` | 100 | 100 | 100 | 100 | 562 ms (+51 ms) | 349 ms | 0 ms | 0.000 | 568 KB |
| `/daikin/` | 100 | 100 | 100 | 100 | 575 ms | 324 ms (-96 ms) | 0 ms | 0.000 | 376 KB |
| `/value/` | 100 | 100 | 100 | 100 | 557 ms | 298 ms | 0 ms | 0.000 | 419 KB |

## Teste de producție (redirect-uri, headere, TLS, compresie)

33 din 33 trecute.

## Praguri în producție

| Metrică | Prag |
|---|---|
| Performance | >= 95 |
| Accessibility | = 100 |
| Best practices | = 100 |
| SEO | = 100 |
| LCP | <= 2.5 s |
| FCP | <= 1.8 s |
| TBT | <= 150 ms |
| CLS | <= 0.02 |

## Evoluție: pagina principală, mobil (ultimele 10 audituri)

| Data | Commit | Perf | A11y | BP | SEO | LCP | CLS |
|---|---|---|---|---|---|---|---|
| 2026-12-09 14:41 | `cb29c18` | 100 | 100 | 100 | 100 | 1.43 s | 0 |
| 2026-12-09 14:23 | `650aeab` | 99 | 100 | 100 | 100 | 1.83 s | 0 |
| 2026-12-09 10:04 | `ee21e17` | 100 | 100 | 100 | 100 | 1.86 s | 0 |
| 2026-12-09 09:51 | `433fd40` | 98 | 100 | 100 | 100 | 2.30 s | 0 |
| 2026-12-09 09:44 | `433fd40` | 97 | 100 | 81 | 100 | 2.66 s | 0 |
