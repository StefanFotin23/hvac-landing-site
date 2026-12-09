# Metrici caloric.ro (producție)

Actualizat automat: **2026-12-09 09:45 UTC** · [rularea](https://github.com/StefanFotin23/hvac-landing-site/actions/runs/48273244577) · commit `433fd40`

Fișier generat de workflow-ul *Production audit* după fiecare deploy și o dată pe săptămână. Nu-l edita de mână. Istoricul complet e în [`history.csv`](history.csv); pragurile și explicațiile sunt în [`docs/QUALITY.md`](https://github.com/StefanFotin23/hvac-landing-site/blob/main/docs/QUALITY.md) pe `main`.

## Regresii față de auditul anterior

Niciuna.

## Lighthouse Mobil (mediana a 3 rulări)

| Pagină | Performanță | Accesibilitate | Bune practici | SEO | LCP | FCP | TBT | CLS | Greutate |
|---|---|---|---|---|---|---|---|---|---|
| `/` | 97 | 100 | 81 | 100 | 2.66 s | 1.01 s | 24 ms | 0.000 | 492 KB |
| `/daikin/` | 98 | 100 | 81 | 100 | 2.40 s | 984 ms | 28 ms | 0.000 | 405 KB |
| `/value/` | 96 | 100 | 81 | 100 | 2.74 s | 939 ms | 25 ms | 0.000 | 427 KB |

## Lighthouse Desktop (mediana a 3 rulări)

| Pagină | Performanță | Accesibilitate | Bune practici | SEO | LCP | FCP | TBT | CLS | Greutate |
|---|---|---|---|---|---|---|---|---|---|
| `/` | 100 | 100 | 81 | 100 | 759 ms | 506 ms | 0 ms | 0.000 | 794 KB |
| `/daikin/` | 100 | 100 | 81 | 100 | 692 ms | 472 ms | 0 ms | 0.000 | 447 KB |
| `/value/` | 100 | 100 | 81 | 100 | 710 ms | 273 ms | 0 ms | 0.000 | 494 KB |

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
