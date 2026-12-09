# Metrici caloric.ro (producție)

Actualizat automat: **2026-12-09 14:23 UTC** · [rularea](https://github.com/StefanFotin23/hvac-landing-site/actions/runs/48322406384) · commit `650aeab`

Fișier generat de workflow-ul *Production audit* după fiecare deploy și o dată pe săptămână. Nu-l edita de mână. Istoricul complet e în [`history.csv`](history.csv); pragurile și explicațiile sunt în [`docs/QUALITY.md`](https://github.com/StefanFotin23/hvac-landing-site/blob/main/docs/QUALITY.md) pe `main`.

## Regresii față de auditul anterior

Niciuna.

## Lighthouse Mobil (mediana a 3 rulări)

| Pagină | Performanță | Accesibilitate | Bune practici | SEO | LCP | FCP | TBT | CLS | Greutate |
|---|---|---|---|---|---|---|---|---|---|
| `/` | 99 (-1) | 100 | 100 | 100 | 1.83 s | 1.09 s (+131 ms) | 22 ms | 0.000 | 331 KB |
| `/daikin/` | 100 (+1) | 100 | 100 | 100 | 1.86 s (-138 ms) | 1.03 s (+57 ms) | 17 ms | 0.000 | 336 KB |
| `/value/` | 99 | 100 | 100 | 100 | 2.01 s (-183 ms) | 988 ms (+75 ms) | 0 ms | 0.000 | 353 KB |

## Lighthouse Desktop (mediana a 3 rulări)

| Pagină | Performanță | Accesibilitate | Bune practici | SEO | LCP | FCP | TBT | CLS | Greutate |
|---|---|---|---|---|---|---|---|---|---|
| `/` | 100 | 100 | 100 | 100 | 512 ms (-130 ms) | 343 ms | 0 ms | 0.000 | 568 KB |
| `/daikin/` | 100 | 100 | 100 | 100 | 565 ms (-66 ms) | 420 ms (+125 ms) | 0 ms | 0.000 | 375 KB |
| `/value/` | 100 | 100 | 100 | 100 | 565 ms (-101 ms) | 344 ms (+58 ms) | 0 ms | 0.000 | 419 KB |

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
| 2026-12-09 14:23 | `650aeab` | 99 | 100 | 100 | 100 | 1.83 s | 0 |
| 2026-12-09 10:04 | `ee21e17` | 100 | 100 | 100 | 100 | 1.86 s | 0 |
| 2026-12-09 09:51 | `433fd40` | 98 | 100 | 100 | 100 | 2.30 s | 0 |
| 2026-12-09 09:44 | `433fd40` | 97 | 100 | 81 | 100 | 2.66 s | 0 |
