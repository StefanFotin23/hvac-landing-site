# Coduri QR și linkuri scurte

Codurile QR tipărite duc la un link scurt de pe site, nu direct la destinație. Așa poți schimba oricând destinația (alt link de recenzii, altă campanie) fără să retipărești cărțile de vizită sau stickerele.

| Link scurt | Duce la | Unde se folosește | Fișiere QR |
|---|---|---|---|
| `caloric.ro/recenzie` | formularul de recenzie Google al fișei Caloric | cărți de vizită (spate), facturi, mesaje după lucrare | `marketing/qr/recenzie.svg`, `.png` |
| `caloric.ro/s` | site-ul, marcat `utm_source=sticker` | stickere pe aparatele montate | `marketing/qr/s.svg`, `.png` |
| `caloric.ro/c` | site-ul, marcat `utm_source=carte-vizita` | fața cărților de vizită | `marketing/qr/c.svg`, `.png` |

Vizitele venite de pe stickere și de pe cărți de vizită apar separat în GA4, la **Rapoarte → Achiziție → Achiziție de trafic**, după sursă (`sticker`, `carte-vizita`). Doar pentru vizitatorii care acceptă statisticile.

## Tipar

- Folosește **SVG**-ul pentru tipografie (e vectorial, rămâne clar la orice mărime). PNG-ul (2000 px) e pentru Word, Canva sau unde SVG nu merge.
- Mărime minimă: **2 × 2 cm** pe cărți de vizită, **3 × 3 cm** pe stickere (se scanează de la distanță mai mare).
- Lasă marginea albă din jurul codului (e inclusă în fișier). Fără ea, telefoanele îl citesc greu.
- Negru pe alb, fără efecte. Dacă vrei culoarea firmei, folosește una închisă pe fundal deschis, niciodată invers.
- Scanează o probă tipărită cu 2–3 telefoane înainte de comanda mare.
- Lângă cod, un îndemn scurt ajută: „Scanează și lasă-ne o recenzie” / „Scanează pentru ofertă”.

## Un link nou

1. Adaugă o intrare în `src/_data/shortLinks.json`: `slug` (scurt, fără diacritice), `to` (destinația; pentru site începe cu `/` și pune `utm_source`), `title`, `label` și `qr` (o notă despre unde se folosește).
2. Generează codul: `pip install segno`, apoi `python3 scripts/make_qr.py`. Fișierele apar în `marketing/qr/`.
3. Fă commit și PR. `check_site.py` verifică pagina (noindex, destinație validă).

Pentru a schimba doar destinația unui link existent, modifici `to` în același fișier. Codurile tipărite rămân bune.
