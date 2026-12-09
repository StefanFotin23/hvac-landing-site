# Metrici caloric.ro (producție)

Actualizat automat: **2026-12-09 10:05 UTC** · [rularea](https://github.com/StefanFotin23/hvac-landing-site/actions/runs/48276770908) · commit `ee21e17`

Fișier generat de workflow-ul *Production audit* după fiecare deploy și o dată pe săptămână. Nu-l edita de mână. Istoricul complet e în [`history.csv`](history.csv); pragurile și explicațiile sunt în [`docs/QUALITY.md`](https://github.com/StefanFotin23/hvac-landing-site/blob/main/docs/QUALITY.md) pe `main`.

## Regresii față de auditul anterior

Niciuna.

## Lighthouse Mobil (mediana a 3 rulări)

| Pagină | Performanță | Accesibilitate | Bune practici | SEO | LCP | FCP | TBT | CLS | Greutate |
|---|---|---|---|---|---|---|---|---|---|
| `/` | 100 (+2) | 100 | 100 | 100 | 1.86 s (-441 ms) | 960 ms | 6 ms (-94 ms) | 0.000 | 464 KB |
| `/daikin/` | 99 | 100 | 100 | 100 | 2.00 s (-55 ms) | 977 ms | 19 ms | 0.000 | 380 KB |
| `/value/` | 99 (+2) | 100 | 100 | 100 | 2.19 s (-283 ms) | 913 ms | 0 ms | 0.000 | 399 KB |

## Lighthouse Desktop (mediana a 3 rulări)

| Pagină | Performanță | Accesibilitate | Bune practici | SEO | LCP | FCP | TBT | CLS | Greutate |
|---|---|---|---|---|---|---|---|---|---|
| `/` | 100 | 100 | 100 | 100 | 642 ms (+65 ms) | 294 ms | 0 ms | 0.000 | 766 KB |
| `/daikin/` | 100 | 100 | 100 | 100 | 631 ms (+54 ms) | 294 ms | 0 ms | 0.000 | 421 KB |
| `/value/` | 100 | 100 | 100 | 100 | 666 ms | 285 ms | 0 ms | 0.000 | 466 KB |

## Teste de producție (redirect-uri, headere, TLS, compresie)

32 din 33 trecute.

| | Verificare | Detaliu |
|---|---|---|
| ⚠️ | content-security-policy is set | missing |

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
| 2026-12-09 10:04 | `ee21e17` | 100 | 100 | 100 | 100 | 1.86 s | 0 |
| 2026-12-09 09:51 | `433fd40` | 98 | 100 | 100 | 100 | 2.30 s | 0 |
| 2026-12-09 09:44 | `433fd40` | 97 | 100 | 81 | 100 | 2.66 s | 0 |
