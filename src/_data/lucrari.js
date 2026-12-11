// Lucrări realizate — 2026-12-09.
//
// Pagina principală arată primele două din listă, în secțiunea „Lucrări
// Recente”. Când sunt mai mult de două, apare automat și pagina
// caloric.ro/lucrari/ cu toate, plus linkul „Vezi toate lucrările” spre ea
// (și intră singură în sitemap).
//
// Cum adaugi o lucrare:
// 1. Trece pozele prin scriptul care le micșorează și le șterge locația GPS:
//    python3 scripts/prepare_photos.py <folder-cu-poze>
//    (ele ajung în src/assets/, cu numele fișierului fără diacritice)
// 2. Copiază blocul-model de mai jos, pune-l PRIMUL în listă (cele noi
//    primele) și completează-l. Doar titlu, descriere și poza sunt
//    obligatorii.
// 3. Commit + PR, ca de obicei; verificările din CI prind o poză lipsă.
//    La a treia lucrare apare pagina /lucrari/: adaugă atunci și
//    "http://localhost/lucrari/" în lighthouserc.json (ci.collect.url),
//    altfel CI-ul spune exact asta și nu lasă merge-ul.
//
// Model:
//   {
//     titlu: "Pompă de căldură Daikin Altherma, casă în Vădeni",
//     descriere: "Am înlocuit centrala pe gaz cu o pompă de căldură aer-apă; merge cu caloriferele existente.",  // 1-2 propoziții
//     poza: "/assets/pompa-caldura-vadeni.jpg",
//     alt: "Unitatea exterioară Daikin Altherma montată lângă casă",  // opțional: ce se vede în poză (implicit: titlul)
//     localitate: "Vădeni",  // opțional
//     data: "noiembrie 2026",  // opțional, scris cum vrei să apară
//   },
module.exports = [
  {
    titlu: "Pompe de Căldură",
    descriere:
      "Alternativa modernă la centrala clasică: fără gaze și fără ardere în casă, cu un consum mic de energie. Merge cu calorifere sau încălzire în pardoseală, asigură apă caldă menajeră și poate face și răcire pe timp de vară.",
    poza: "/assets/portfolio-pompa-caldura.jpg",
    alt: "Instalație pompă de căldură cu boiler pentru apă caldă menajeră, montată de Caloric",
  },
  {
    titlu: "Vitrine Frigorifice pentru Comerț",
    descriere:
      "Soluții personalizate de refrigerare pentru florării, magazine și HoReCa: vitrine și camere frig care păstrează temperatura și umiditatea optime pentru flori, băuturi sau produse proaspete.",
    poza: "/assets/portfolio-vitrina-flori.jpg",
    alt: "Vitrină frigorifică personalizată pentru o florărie, instalată de Caloric",
  },
];
