# Metrici caloric.ro (producție)

Actualizat automat: **2026-12-09 09:51 UTC** · [rularea](https://github.com/StefanFotin23/hvac-landing-site/actions/runs/48274584400) · commit `433fd40`

Fișier generat de workflow-ul *Production audit* după fiecare deploy și o dată pe săptămână. Nu-l edita de mână. Istoricul complet e în [`history.csv`](history.csv); pragurile și explicațiile sunt în [`docs/QUALITY.md`](https://github.com/StefanFotin23/hvac-landing-site/blob/main/docs/QUALITY.md) pe `main`.

## Regresii față de auditul anterior

Niciuna.

## Lighthouse Mobil (mediana a 3 rulări)

| Pagină | Performanță | Accesibilitate | Bune practici | SEO | LCP | FCP | TBT | CLS | Greutate |
|---|---|---|---|---|---|---|---|---|---|
| `/` | 98 (+1) | 100 | 100 (+19) | 100 | 2.30 s (-363 ms) | 951 ms (-56 ms) | 100 ms (+76 ms) | 0.000 | 472 KB |
| `/daikin/` | 99 (+1) | 100 | 100 (+19) | 100 | 2.06 s (-345 ms) | 979 ms | 3 ms | 0.000 | 388 KB |
| `/value/` | 97 (+1) | 100 | 100 (+19) | 100 | 2.47 s (-269 ms) | 958 ms | 0 ms | 0.000 | 407 KB |

## Lighthouse Desktop (mediana a 3 rulări)

| Pagină | Performanță | Accesibilitate | Bune practici | SEO | LCP | FCP | TBT | CLS | Greutate |
|---|---|---|---|---|---|---|---|---|---|
| `/` | 100 | 100 | 100 (+19) | 100 | 576 ms (-183 ms) | 282 ms (-224 ms) | 0 ms | 0.000 | 774 KB |
| `/daikin/` | 100 | 100 | 100 (+19) | 100 | 577 ms (-116 ms) | 288 ms (-184 ms) | 0 ms | 0.000 | 428 KB |
| `/value/` | 100 | 100 | 100 (+19) | 100 | 653 ms (-57 ms) | 265 ms | 0 ms | 0.000 | 473 KB |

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
| 2026-12-09 09:51 | `433fd40` | 98 | 100 | 100 | 100 | 2.30 s | 0 |
| 2026-12-09 09:44 | `433fd40` | 97 | 100 | 81 | 100 | 2.66 s | 0 |
