# Metrici caloric.ro (producție)

Actualizat automat: **2026-12-09 21:14 UTC** · [rularea](https://github.com/StefanFotin23/hvac-landing-site/actions/runs/48405916157) · commit `51ab53d`

Fișier generat de workflow-ul *Production audit* după fiecare deploy și o dată pe săptămână. Nu-l edita de mână. Istoricul complet e în [`history.csv`](history.csv); pragurile și explicațiile sunt în [`docs/QUALITY.md`](https://github.com/StefanFotin23/hvac-landing-site/blob/main/docs/QUALITY.md) pe `main`.

## Regresii față de auditul anterior

Niciuna.

## Lighthouse Mobil (mediana a 3 rulări)

| Pagină | Performanță | Accesibilitate | Bune practici | SEO | LCP | FCP | TBT | CLS | Greutate |
|---|---|---|---|---|---|---|---|---|---|
| `/` | 100 | 100 | 100 | 100 | 1.42 s | 946 ms | 12 ms | 0.000 | 341 KB |
| `/daikin/` | 100 | 100 | 100 | 100 | 1.55 s | 949 ms | 32 ms | 0.000 | 344 KB |
| `/value/` | 100 | 100 | 100 | 100 | 1.65 s (+68 ms) | 939 ms | 1 ms | 0.000 | 388 KB |

## Lighthouse Desktop (mediana a 3 rulări)

| Pagină | Performanță | Accesibilitate | Bune practici | SEO | LCP | FCP | TBT | CLS | Greutate |
|---|---|---|---|---|---|---|---|---|---|
| `/` | 100 | 100 | 100 | 100 | 420 ms (-143 ms) | 269 ms (-80 ms) | 0 ms | 0.000 | 604 KB |
| `/daikin/` | 100 | 100 | 100 | 100 | 424 ms (-152 ms) | 267 ms (-57 ms) | 0 ms | 0.000 | 385 KB |
| `/value/` | 100 | 100 | 100 | 100 | 423 ms (-134 ms) | 257 ms | 0 ms | 0.000 | 454 KB |

## Teste de producție (redirect-uri, headere, TLS, compresie)

34 din 34 trecute.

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
| 2026-12-09 21:13 | `51ab53d` | 100 | 100 | 100 | 100 | 1.42 s | 0 |
| 2026-12-09 14:41 | `cb29c18` | 100 | 100 | 100 | 100 | 1.43 s | 0 |
| 2026-12-09 14:23 | `650aeab` | 99 | 100 | 100 | 100 | 1.83 s | 0 |
| 2026-12-09 10:04 | `ee21e17` | 100 | 100 | 100 | 100 | 1.86 s | 0 |
| 2026-12-09 09:51 | `433fd40` | 98 | 100 | 100 | 100 | 2.30 s | 0 |
| 2026-12-09 09:44 | `433fd40` | 97 | 100 | 81 | 100 | 2.66 s | 0 |
