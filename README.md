# Metrici caloric.ro (producție)

Actualizat automat: **2026-12-21 13:48 UTC** · [rularea](https://github.com/StefanFotin23/hvac-landing-site/actions/runs/50811141330) · commit `34089e8`

Fișier generat de workflow-ul *Production audit* după fiecare deploy și o dată pe săptămână. Nu-l edita de mână. Istoricul complet e în [`history.csv`](history.csv); pragurile și explicațiile sunt în [`docs/QUALITY.md`](https://github.com/StefanFotin23/hvac-landing-site/blob/main/docs/QUALITY.md) pe `main`.

## Regresii față de auditul anterior

- ⚠️ mobile /servicii/service-igienizare-aer-conditionat/: Best practices 100 → 96

## Lighthouse Mobil (mediana a 3 rulări)

| Pagină | Performanță | Accesibilitate | Bune practici | SEO | LCP | FCP | TBT | CLS | Greutate |
|---|---|---|---|---|---|---|---|---|---|
| `/` | 100 | 100 | 100 | 100 | 1.61 s (+52 ms) | 923 ms | 50 ms | 0.000 | 236 KB |
| `/calculator-btu/` | 100 | 100 | 100 | 100 | 921 ms | 921 ms | 54 ms (+54 ms) | 0.000 | 120 KB |
| `/calculator-consum-incalzire/` | 100 | 100 | 100 | 100 | 918 ms | 918 ms | 10 ms | 0.000 | 121 KB |
| `/calculator-panouri-fotovoltaice/` | 100 | 100 | 100 | 100 | 927 ms | 927 ms | 5 ms | 0.000 | 120 KB |
| `/daikin/` | 100 (+1) | 100 | 100 | 100 | 1.58 s (+77 ms) | 967 ms (+51 ms) | 8 ms (-131 ms) | 0.000 | 186 KB |
| `/despre-noi/` | 100 | 100 | 100 | 100 | 918 ms | 918 ms | 16 ms | 0.000 | 108 KB |
| `/dictionar/` | 100 | 100 | 100 | 100 | 921 ms | 921 ms | 16 ms | 0.000 | 110 KB |
| `/ghiduri/` | 100 | 100 | 100 | 100 | 928 ms | 928 ms | 16 ms | 0.000 | 109 KB |
| `/ghiduri/aer-aer-vs-aer-apa-vs-centrala/` | 100 | 100 | 100 | 100 | 926 ms | 926 ms | 14 ms | 0.000 | 122 KB |
| `/ghiduri/aer-conditionat-si-panouri-fotovoltaice/` | 100 | 100 | 100 | 100 | 924 ms | 924 ms | 16 ms | 0.000 | 122 KB |
| `/ghiduri/cat-consuma-pompa-de-caldura/` | 100 | 100 | 100 | 100 | 925 ms | 925 ms | 16 ms | 0.000 | 109 KB |
| `/ghiduri/daikin-perfera-9000-sau-12000-btu/` | 100 | 100 | 100 | 100 | 925 ms | 925 ms | 3 ms (-53 ms) | 0.000 | 109 KB |
| `/ghiduri/gheata-pe-unitatea-exterioara-iarna/` | 100 | 100 | 100 | 100 | 934 ms | 934 ms | 16 ms | 0.000 | 109 KB |
| `/ghiduri/merita-ventilatia-cu-recuperare-de-caldura/` | 100 | 100 | 100 | 100 | 930 ms | 930 ms | 20 ms | 0.000 | 109 KB |
| `/ghiduri/miros-aer-conditionat/` | 100 | 100 | 100 | 100 | 920 ms | 920 ms | 15 ms | 0.000 | 109 KB |
| `/ghiduri/mituri-aer-conditionat/` | 100 | 100 | 100 | 100 | 917 ms | 917 ms | 9 ms | 0.000 | 110 KB |
| `/ghiduri/multisplit-sau-aparate-separate/` | 100 | 100 | 100 | 100 | 973 ms (+65 ms) | 973 ms (+65 ms) | 0 ms | 0.000 | 109 KB |
| `/ghiduri/pompa-de-caldura-aer-apa-casa-120-mp/` | 100 | 100 | 100 | 100 | 931 ms | 931 ms | 14 ms | 0.000 | 109 KB |
| `/ghiduri/r32-r410a-r290-agent-frigorific/` | 100 | 100 | 100 | 100 | 923 ms | 923 ms | 20 ms | 0.000 | 109 KB |
| `/ghiduri/revizie-aer-conditionat/` | 100 | 100 | 100 | 100 | 924 ms | 924 ms | 0 ms (-54 ms) | 0.000 | 109 KB |
| `/ghiduri/scop-seer-cop-explicat/` | 100 | 100 | 100 | 100 | 928 ms | 928 ms | 12 ms | 0.000 | 122 KB |
| `/ghiduri/setari-aer-conditionat-incalzire/` | 100 | 100 | 100 | 100 | 917 ms | 917 ms | 9 ms | 0.000 | 109 KB |
| `/marci/` | 100 | 100 | 100 | 100 | 922 ms | 922 ms | 42 ms | 0.000 | 108 KB |
| `/servicii/` | 100 | 100 | 100 | 100 | 925 ms | 925 ms | 3 ms | 0.000 | 109 KB |
| `/servicii/incalzire-cu-aer-conditionat/` | 100 | 100 | 100 | 100 | 1.57 s (+114 ms) | 925 ms | 15 ms | 0.000 | 145 KB |
| `/servicii/montaj-aer-conditionat/` | 100 | 100 | 100 | 100 | 1.38 s | 925 ms | 16 ms | 0.000 | 118 KB |
| `/servicii/pompe-de-caldura-aer-apa/` | 100 (+1) | 100 | 100 | 100 | 1.72 s | 932 ms | 18 ms (-71 ms) | 0.000 | 179 KB |
| `/servicii/refrigerare-comerciala/` | 100 | 100 | 100 | 100 | 1.55 s (+145 ms) | 918 ms | 0 ms | 0.000 | 171 KB |
| `/servicii/service-igienizare-aer-conditionat/` | 100 | 100 | 96 (-4) | 100 | 1.39 s (+132 ms) | 923 ms | 31 ms | 0.000 | 119 KB |
| `/servicii/ventilatie-cu-recuperare-de-caldura/` | 100 | 100 | 100 | 100 | 1.43 s | 940 ms | 4 ms | 0.000 | 133 KB |
| `/simulatoare/` | 100 | 100 | 100 | 100 | 926 ms | 926 ms | 19 ms | 0.000 | 111 KB |
| `/value/` | 100 | 100 | 100 | 100 | 945 ms | 945 ms | 0 ms | 0.000 | 151 KB |
| `/zone-deservite/` | 100 | 100 | 100 | 100 | 923 ms | 923 ms | 8 ms | 0.000 | 134 KB |

## Lighthouse Desktop (mediana a 3 rulări)

| Pagină | Performanță | Accesibilitate | Bune practici | SEO | LCP | FCP | TBT | CLS | Greutate |
|---|---|---|---|---|---|---|---|---|---|
| `/` | 100 | 100 | 100 | 100 | 406 ms | 294 ms | 0 ms | 0.000 | 554 KB |
| `/calculator-btu/` | 100 | 100 | 100 | 100 | 285 ms | 285 ms | 0 ms | 0.000 | 120 KB |
| `/calculator-consum-incalzire/` | 100 | 100 | 100 | 100 | 277 ms | 277 ms | 0 ms | 0.000 | 121 KB |
| `/calculator-panouri-fotovoltaice/` | 100 | 100 | 100 | 100 | 283 ms | 283 ms | 0 ms | 0.000 | 120 KB |
| `/daikin/` | 100 | 100 | 100 | 100 | 389 ms | 279 ms | 0 ms | 0.000 | 287 KB |
| `/despre-noi/` | 100 | 100 | 100 | 100 | 281 ms | 281 ms | 0 ms | 0.000 | 108 KB |
| `/dictionar/` | 100 | 100 | 100 | 100 | 265 ms | 265 ms | 0 ms | 0.000 | 110 KB |
| `/ghiduri/` | 100 | 100 | 100 | 100 | 278 ms | 278 ms | 0 ms | 0.000 | 109 KB |
| `/ghiduri/aer-aer-vs-aer-apa-vs-centrala/` | 100 | 100 | 100 | 100 | 290 ms | 290 ms | 0 ms | 0.000 | 122 KB |
| `/ghiduri/aer-conditionat-si-panouri-fotovoltaice/` | 100 | 100 | 100 | 100 | 270 ms | 270 ms | 0 ms | 0.000 | 122 KB |
| `/ghiduri/cat-consuma-pompa-de-caldura/` | 100 | 100 | 100 | 100 | 285 ms | 285 ms | 0 ms | 0.000 | 109 KB |
| `/ghiduri/daikin-perfera-9000-sau-12000-btu/` | 100 | 100 | 100 | 100 | 269 ms | 269 ms | 0 ms | 0.000 | 109 KB |
| `/ghiduri/gheata-pe-unitatea-exterioara-iarna/` | 100 | 100 | 100 | 100 | 288 ms | 288 ms | 0 ms | 0.000 | 109 KB |
| `/ghiduri/merita-ventilatia-cu-recuperare-de-caldura/` | 100 | 100 | 100 | 100 | 278 ms | 278 ms | 0 ms | 0.000 | 109 KB |
| `/ghiduri/miros-aer-conditionat/` | 100 | 100 | 100 | 100 | 268 ms | 268 ms | 0 ms | 0.000 | 109 KB |
| `/ghiduri/mituri-aer-conditionat/` | 100 | 100 | 100 | 100 | 282 ms | 282 ms | 0 ms | 0.000 | 110 KB |
| `/ghiduri/multisplit-sau-aparate-separate/` | 100 | 100 | 100 | 100 | 284 ms | 284 ms | 0 ms | 0.000 | 109 KB |
| `/ghiduri/pompa-de-caldura-aer-apa-casa-120-mp/` | 100 | 100 | 100 | 100 | 268 ms | 268 ms | 0 ms | 0.000 | 109 KB |
| `/ghiduri/r32-r410a-r290-agent-frigorific/` | 100 | 100 | 100 | 100 | 270 ms | 270 ms | 0 ms | 0.000 | 109 KB |
| `/ghiduri/revizie-aer-conditionat/` | 100 | 100 | 100 | 100 | 274 ms | 274 ms | 0 ms | 0.000 | 109 KB |
| `/ghiduri/scop-seer-cop-explicat/` | 100 | 100 | 100 | 100 | 278 ms | 278 ms | 0 ms | 0.000 | 122 KB |
| `/ghiduri/setari-aer-conditionat-incalzire/` | 100 | 100 | 100 | 100 | 276 ms | 276 ms | 0 ms | 0.000 | 109 KB |
| `/marci/` | 100 | 100 | 100 | 100 | 280 ms | 280 ms | 0 ms | 0.000 | 113 KB |
| `/servicii/` | 100 | 100 | 100 | 100 | 273 ms | 273 ms | 0 ms | 0.000 | 108 KB |
| `/servicii/incalzire-cu-aer-conditionat/` | 100 | 100 | 100 | 100 | 386 ms | 273 ms | 0 ms | 0.000 | 164 KB |
| `/servicii/montaj-aer-conditionat/` | 100 | 100 | 100 | 100 | 351 ms | 276 ms | 0 ms | 0.000 | 123 KB |
| `/servicii/pompe-de-caldura-aer-apa/` | 100 | 100 | 100 | 100 | 447 ms | 293 ms | 0 ms | 0.000 | 237 KB |
| `/servicii/refrigerare-comerciala/` | 100 | 100 | 100 | 100 | 389 ms | 274 ms | 0 ms | 0.000 | 220 KB |
| `/servicii/service-igienizare-aer-conditionat/` | 100 | 100 | 100 | 100 | 344 ms | 269 ms | 0 ms | 0.000 | 118 KB |
| `/servicii/ventilatie-cu-recuperare-de-caldura/` | 100 | 100 | 100 | 100 | 405 ms | 291 ms | 0 ms | 0.000 | 169 KB |
| `/simulatoare/` | 100 | 100 | 100 | 100 | 280 ms | 280 ms | 0 ms | 0.000 | 111 KB |
| `/value/` | 100 | 100 | 100 | 100 | 279 ms | 279 ms | 0 ms | 0.000 | 156 KB |
| `/zone-deservite/` | 100 | 100 | 100 | 100 | 286 ms | 286 ms | 0 ms | 0.000 | 139 KB |

## Teste de producție (redirect-uri, headere, TLS, compresie)

65 din 65 trecute.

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
| 2026-12-21 13:48 | `34089e8` | 100 | 100 | 100 | 100 | 1.61 s | 0 |
| 2026-12-14 23:34 | `34089e8` | 100 | 100 | 100 | 100 | 1.56 s | 0 |
| 2026-12-14 09:33 | `34089e8` | 100 | 100 | 100 | 100 | 1.56 s | 0 |
| 2026-12-11 15:54 | `604f3e4` | 100 | 100 | 100 | 100 | 1.38 s | 0 |
| 2026-12-11 13:20 | `40d9e7c` | 100 | 100 | 100 | 100 | 1.36 s | 0 |
| 2026-12-09 21:19 | `3914c43` | 100 | 100 | 100 | 100 | 1.37 s | 0 |
| 2026-12-09 21:13 | `51ab53d` | 100 | 100 | 100 | 100 | 1.42 s | 0 |
| 2026-12-09 14:41 | `cb29c18` | 100 | 100 | 100 | 100 | 1.43 s | 0 |
| 2026-12-09 14:23 | `650aeab` | 99 | 100 | 100 | 100 | 1.83 s | 0 |
| 2026-12-09 10:04 | `ee21e17` | 100 | 100 | 100 | 100 | 1.86 s | 0 |
