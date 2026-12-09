/**
 * Services data (converted from services.json, 2026-09-06) — a JS module
 * instead of plain JSON so we can support two things Nunjucks alone can't
 * do cleanly:
 *
 * 1. Subcategories. A category can now have `subcategories: [...]` (each
 *    with its own `title` + `cards`) instead of a flat `cards` list.
 *    index.njk renders subcategories when present, and falls back to the
 *    old flat `cards` rendering otherwise — so categories not migrated yet
 *    (Încălzire, Ventilație, Refrigerare Comercială & Industrială) keep
 *    working unchanged.
 *
 * 2. Cross-listed cards. Some equipment genuinely belongs in two places —
 *    e.g. the Daikin Perfera F console unit is both an "Aparat Vizibil"
 *    under Climatizare AND an air-to-air heat pump under Încălzire.
 *    Instead of duplicating its title/photo/text in two spots (which is
 *    exactly the drift risk we already fixed once for Daikin/Value), give
 *    the full card a stable `id` where it's first defined, then reference
 *    it elsewhere with `{ ref: "<id>", note: "..." }`. resolveCards() below
 *    walks every category/subcategory once at build time and replaces each
 *    ref with the real card object (plus `crossListNote` from `note`) — by
 *    the time index.njk sees this data, every card is a plain, fully
 *    resolved object; the template has no idea refs exist.
 */

const raw = {
  categories: [
    {
      id: "cat-climatizare",
      icon: "fa-snowflake",
      theme: "ice",
      title: "Climatizare",
      subcategories: [
        {
          id: "sub-aer-conditionat",
          title: "Aer Condiționat",
          cards: [
            {
              id: "card-ac-split",
              title: "AC Split / Aer Condiționat de Perete",
              shortText:
                "Aparat de aer condiționat clasic, pentru o cameră sau un apartament — face cald iarna, răcoare vara, montaj rapid, fără renovări. Controlezi totul de pe telefon.",
              modalText:
                "Soluția clasică pentru o cameră sau un apartament: montaj rapid, fără renovări, eficiență ridicată la răcire și încălzire. În poză: Daikin Perfera W, unul dintre modelele pe care le montăm cel mai des. Îl controlezi complet din aplicația de telefon — temperatură, program, moduri — de oriunde ești.",
              image: "/assets/daikin-perfera-w.jpg",
              imageAlt: "Aparat de aer condiționat Daikin Perfera W, montat pe perete",
              modalImages: [
                { src: "/assets/daikin-perfera-w.jpg", alt: "Aparat de aer condiționat Daikin Perfera W, montat pe perete într-o cameră de zi", tag: null },
              ],
            },
            {
              id: "card-multi-split",
              title: "Sisteme Multi-Split",
              shortText:
                "O singură unitate exterioară pentru mai multe camere — ideal pentru case și apartamente mai mari.",
              modalText:
                "O singură unitate exterioară alimentează mai multe unități interioare, fiecare cu temperatura ei — ideal când vrei să climatizezi 2-5 camere fără să umpli fațada casei de unități exterioare. Potrivit pentru case și apartamente mai mari.",
              image: "/assets/diagrama-multi-split.png",
              imageAlt: "Diagramă Daikin: o unitate exterioară alimentează până la 5 unități interioare, câte una în fiecare cameră",
              modalImages: [
                { src: "/assets/diagrama-multi-split.png", alt: "Diagramă Daikin: o unitate exterioară alimentează până la 5 unități interioare, câte una în fiecare cameră", tag: null },
              ],
            },
            { ref: "card-consola-parapet", note: "Se montează și individual, ca aparat de climatizare de sine stătător." },
          ],
        },
        {
          id: "sub-aparate-ascunse",
          title: "Aparate Ascunse (Design Interior)",
          cards: [
            {
              id: "card-duct",
              title: "Unități Tip Duct",
              shortText:
                "Ascunse complet în tavanul fals — climatizare invizibilă, fără unități aparente pe pereți.",
              modalText:
                "Unitatea stă complet ascunsă în tavanul fals — se văd doar grilele de refulare, discret integrate în tavan. Dimensiuni compacte, potrivite în spații înguste, cu opțiune de autocurățare pentru eficiență și fiabilitate pe termen lung.",
              image: "/assets/daikin-duct-ascuns.jpg",
              imageAlt: "Unitate Daikin necarcasată, de tip duct, pentru montare ascunsă în tavan fals",
              modalImages: [
                { src: "/assets/daikin-duct-ascuns.jpg", alt: "Unitate Daikin necarcasată, de tip duct, pentru montare ascunsă în tavan fals", tag: null },
              ],
            },
            {
              id: "card-caseta",
              title: "Unități Tip Casetă",
              shortText:
                "Montate în tavan, cu distribuție uniformă a aerului — potrivite pentru birouri și magazine.",
              modalText:
                "Montate la nivelul tavanului, cu jet de aer pe 360° pentru o distribuție uniformă a temperaturii în toată încăperea — soluția potrivită pentru birouri, magazine și spații comerciale cu tavan fals.",
              image: "/assets/daikin-caseta-tavan.jpg",
              imageAlt: "Unitate de climatizare Daikin tip casetă, montată vizibil în tavanul unui spațiu comercial",
              modalImages: [
                { src: "/assets/daikin-caseta-tavan.jpg", alt: "Unitate de climatizare Daikin tip casetă, montată vizibil în tavanul unui spațiu comercial", tag: null },
              ],
            },
          ],
        },
      ],
      // VRV/VRF intentionally left out of the subcategory rebuild for now —
      // it's moving to a new "Comercial" top-level category next pass, not
      // staying under Climatizare. Keeping the flat `cards` list below with
      // just this one card means it still renders (nothing lost) until
      // that move happens, via the same fallback path used by categories
      // not migrated yet.
      cards: [
        {
          id: "card-vrv-vrf",
          title: "Sisteme VRV / VRF",
          shortText: "Climatizare centralizată pentru clădiri de birouri, hoteluri și spații comerciale.",
          modalText:
            "Climatizare centralizată pentru clădiri de birouri, hoteluri și spații comerciale — o singură rețea de agent frigorific poate deservi zeci de unități interioare, fiecare controlată independent. Poze și date tehnice complete, în curând.",
          image: "https://images.unsplash.com/photo-1768677432858-b9a8608dd849?auto=format&fit=crop&w=600&h=450&q=80",
          imageAlt: "Unități de climatizare pe acoperișul unei clădiri comerciale",
          modalImages: [
            { src: "https://images.unsplash.com/photo-1768677432858-b9a8608dd849?auto=format&fit=crop&w=1200&q=80", alt: "Unități de climatizare pe acoperișul unei clădiri comerciale", tag: null },
          ],
        },
      ],
    },
    {
      id: "cat-incalzire",
      icon: "fa-fire",
      theme: "ember",
      title: "Încălzire & Pompe de Căldură",
      cards: [
        {
          id: "card-pompa-aer-apa",
          title: "Pompe de Căldură Aer-Apă",
          shortText: "Încălzire, răcire și apă caldă dintr-un singur sistem — fără gaz, fără poluare, consum redus.",
          modalText:
            "Încălzire, răcire și apă caldă menajeră dintr-un singur sistem, conectat la caloriferele sau încălzirea în pardoseală pe care le ai deja. Consumă exclusiv energie electrică — fără gaz, fără poluare, consum redus.",
          image: "https://images.unsplash.com/photo-1776860150305-108ed577d7d4?auto=format&fit=crop&w=600&h=450&q=80",
          imageAlt: "Unitate exterioară de pompă de căldură lângă o casă",
          modalImages: [
            { src: "https://images.unsplash.com/photo-1776860150305-108ed577d7d4?auto=format&fit=crop&w=1200&q=80", alt: "Unitate exterioară de pompă de căldură lângă o casă", tag: null },
          ],
        },
        {
          id: "card-acm-altherma",
          title: "Apă Caldă Menajeră (Daikin Altherma Monobloc)",
          shortText: "Boilere cu pompă de căldură — apă caldă tot anul, cu un consum electric de câteva ori mai mic.",
          modalText:
            "Boiler cu pompă de căldură: apă caldă tot anul, cu un consum electric de câteva ori mai mic decât o rezistență electrică clasică. În poză: Daikin Altherma M HW, unitatea monobloc dedicată producerii de apă caldă menajeră.",
          image: "/assets/daikin-altherma-m-hw.jpg",
          imageAlt: "Daikin Altherma M HW, pompă de căldură monobloc pentru apă caldă menajeră",
          modalImages: [
            { src: "/assets/daikin-altherma-m-hw.jpg", alt: "Daikin Altherma M HW, pompă de căldură monobloc pentru apă caldă menajeră", tag: null },
          ],
        },
        // Full card defined once, under Climatizare > Aer Condiționat
        // (card-consola-parapet) — referenced here with its own note,
        // since it's functionally an air-to-air heat pump too.
        { ref: "card-consola-parapet", note: "Funcționează ca pompă de căldură aer-aer — montaj consolă/parapet, la nivelul pardoselii." },
      ],
    },
    {
      id: "cat-ventilatie",
      icon: "fa-wind",
      theme: "ice",
      title: "Ventilație",
      cards: [
        {
          id: "card-ventilatie-recuperare",
          title: "Ventilație cu Recuperare de Căldură",
          shortText: "Aer proaspăt permanent, fără să pierzi căldura din casă — ideal pentru locuințe eficiente energetic.",
          modalText:
            "Aer proaspăt permanent în casă, fără să pierzi căldura pe care ai plătit deja s-o produci — sistemul recuperează căldura din aerul evacuat și o transferă aerului proaspăt care intră. Ideal pentru locuințe noi sau eficiente energetic.",
          image: "https://images.unsplash.com/photo-1708705261211-b2a244a811dc?auto=format&fit=crop&w=600&h=450&q=80",
          imageAlt: "Ducte de ventilație montate pe tavanul unei clădiri",
          modalImages: [
            { src: "https://images.unsplash.com/photo-1708705261211-b2a244a811dc?auto=format&fit=crop&w=1200&q=80", alt: "Ducte de ventilație montate pe tavanul unei clădiri", tag: null },
          ],
        },
      ],
    },
    {
      id: "cat-refrigerare",
      icon: "fa-industry",
      theme: "ember",
      title: "Refrigerare Comercială & Industrială",
      cards: [
        {
          id: "card-sisteme-industriale",
          title: "Sisteme Industriale & Chillere",
          shortText: "Soluții de climatizare și răcire pentru hale, spații de producție și clădiri mari.",
          modalText:
            "Soluții de climatizare și răcire pentru hale, spații de producție și clădiri mari — chillere și sisteme dimensionate pe sarcina termică reală a spațiului tău, cu mentenanță programată.",
          image: "https://images.unsplash.com/photo-1698479603408-1a66a6d9e80f?auto=format&fit=crop&w=600&h=450&q=80",
          imageAlt: "Chillere și unități industriale pe acoperișul unei clădiri",
          modalImages: [
            { src: "https://images.unsplash.com/photo-1698479603408-1a66a6d9e80f?auto=format&fit=crop&w=1200&q=80", alt: "Chillere și unități industriale pe acoperișul unei clădiri", tag: null },
          ],
        },
        {
          id: "card-refrigerare-comerciala",
          title: "Refrigerare Comercială",
          shortText:
            "Vitrine frigorifice verticale pentru băuturi și produse răcite, camere și instalații de refrigerare/congelare pentru comerț — de la o florărie, până la lanțuri și spații HoReCa. Personalizăm fiecare soluție pentru produsul tău.",
          modalText:
            "Vitrine frigorifice verticale pentru băuturi și produse răcite, camere și instalații de refrigerare/congelare pentru comerț — de la o florărie, până la lanțuri și spații HoReCa. Personalizăm fiecare soluție pentru produsul tău: temperatură, umiditate și distribuție a aerului potrivite exact cu ce vinzi.",
          image: "/assets/vitrina-refrigerare.jpg",
          imageAlt: "Vitrine frigorifice verticale cu băuturi și produse răcite, montate de Caloric",
          modalImages: [
            { src: "/assets/vitrina-refrigerare.jpg", alt: "Vitrine frigorifice verticale cu băuturi și produse răcite, montate de Caloric", tag: null },
          ],
        },
      ],
    },
  ],

  // Cards that need to exist somewhere so a { ref } can point at them, but
  // whose "home" section isn't a rendered category on its own (nothing —
  // currently everything is defined inline above; this array exists for
  // any future card that should be reachable by ref without a category of
  // its own). Left empty on purpose, kept for the resolver's sake.
  extraCards: [
    {
      id: "card-consola-parapet",
      title: "Unități Consolă / Parapet",
      shortText: "Montaj jos, sub fereastră — o alternativă discretă acolo unde montajul pe perete înalt nu e posibil.",
      modalText:
        "Montaj jos, la nivelul pardoselii sau sub fereastră — alternativa discretă acolo unde montajul pe perete înalt nu e posibil sau nu arată bine. În poză: Daikin Perfera F, cu încălzire accelerată și încălzire a pardoselii.",
      image: "/assets/daikin-perfera-f-console.jpg",
      imageAlt: "Unitate de interior Daikin Perfera F, montată la nivelul pardoselii",
      modalImages: [
        { src: "/assets/daikin-perfera-f-console.jpg", alt: "Unitate de interior Daikin Perfera F, montată la nivelul pardoselii într-o cameră de zi", tag: null },
      ],
    },
  ],
};

// ---- resolveCards(): replace every { ref, note } with the full card ------

function collectDefinedCards(node, bucket) {
  if (Array.isArray(node)) {
    node.forEach((item) => collectDefinedCards(item, bucket));
    return;
  }
  if (node && typeof node === "object") {
    if (node.id && !node.ref) bucket[node.id] = node;
    if (node.cards) collectDefinedCards(node.cards, bucket);
    if (node.subcategories) collectDefinedCards(node.subcategories, bucket);
  }
}

function resolveCardList(cards, byId) {
  return cards.map((card) => {
    if (card.ref) {
      const target = byId[card.ref];
      if (!target) {
        throw new Error(`services.js: unresolved card ref "${card.ref}"`);
      }
      return Object.assign({}, target, { crossListNote: card.note || null });
    }
    return card;
  });
}

function resolveServices(data) {
  const byId = {};
  collectDefinedCards(data.categories, byId);
  collectDefinedCards(data.extraCards, byId);

  const categories = data.categories.map((category) => {
    const next = Object.assign({}, category);
    if (next.subcategories) {
      next.subcategories = next.subcategories.map((sub) =>
        Object.assign({}, sub, { cards: resolveCardList(sub.cards, byId) })
      );
    }
    if (next.cards) {
      next.cards = resolveCardList(next.cards, byId);
    }
    return next;
  });

  return { categories };
}

module.exports = resolveServices(raw);
