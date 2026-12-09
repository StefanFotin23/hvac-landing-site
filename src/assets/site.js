// Shared front-end behavior for all 3 Caloric pages — previously this exact
// logic was hand-copied into index.html (235 lines), daikin.html (113) and
// value.html (59), which is why the dark-mode modal bug needed 2 separate
// fixes earlier in this project. One file now, loaded by all 3 pages.
//
// Every piece below checks that its target element(s) actually exist before
// doing anything, so this file is safe to load unconditionally even on a
// page that doesn't have a particular feature (e.g. the Google-rating badge
// only exists on index.html; the code below just no-ops on the other pages).

(function () {
  'use strict';

  // Tells the inline script in base.njk that site.js is running, so it keeps
  // the `js` class (and the scroll-reveal animation). If site.js arrives
  // after that 3 s fallback already fired, the class stays off on purpose:
  // re-adding it would hide content the visitor is already reading.
  window.CaloricReady = true;

  // ---- Conversion events (2026-12-08) --------------------------------------
  // One place that reports leads to analytics. track() is a no-op until an
  // analytics tag (window.gtag) is on the page, and that tag is only meant to
  // load after the visitor accepts the consent banner (plan task T10), so
  // this block changes nothing until GA4 exists. Event names follow GA4's
  // recommended `generate_lead`; the click_* ones are ours. Never pass name,
  // phone or email here: personal data is not allowed in GA4.
  function track(name, params) {
    if (typeof window.gtag === 'function') window.gtag('event', name, params || {});
  }
  window.CaloricTrack = track;

  // Phone / WhatsApp / email clicks, from any link on any page. link_location
  // = the nearest section id (hero, contact...) or header/footer/nav, so we
  // can tell which call-to-action people actually use. A link can override
  // it with data-loc="...".
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    var href = a.getAttribute('href') || '';
    var area = a.closest('section[id], header, footer, nav');
    var where = a.getAttribute('data-loc') || (area && (area.id || area.tagName.toLowerCase())) || 'page';
    var params = { link_location: where, page_label: document.body.getAttribute('data-page') || '' };
    if (href.indexOf('tel:') === 0) track('click_call', params);
    else if (href.indexOf('wa.me') !== -1 || href.indexOf('api.whatsapp.com') !== -1) track('click_whatsapp', params);
    else if (href.indexOf('mailto:') === 0 || href.indexOf('/cdn-cgi/l/email-protection') !== -1) track('click_email', params);
  });

  // ---- Footer year -------------------------------------------------------
  var yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // ---- Lead-qualification context (2026-09-01) ---------------------------
  // Tracks what a visitor actually looked at (pages, product cards opened)
  // in sessionStorage — cleared automatically when the tab closes, never
  // sent anywhere on its own. Only when THEY submit the contact form does
  // a human-readable summary ride along as one extra field in that same
  // request (see contact.njk's hidden #engagement-field and
  // privacy.njk §2). No separate database, no third-party analytics tool,
  // no tracking across sessions/devices.
  window.CaloricEngagement = (function () {
    var STORAGE_KEY = 'caloric_engagement_v1';
    var state;
    try {
      state = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');
    } catch (e) {
      state = null;
    }
    if (!state || typeof state !== 'object') {
      state = { firstVisit: Date.now(), pages: [], products: [] };
    }

    var save = function () {
      try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* private browsing etc. — degrade silently */ }
    };

    var pageLabel = document.body.getAttribute('data-page');
    if (pageLabel && state.pages.indexOf(pageLabel) === -1) {
      state.pages.push(pageLabel);
    }
    save();

    var trackProduct = function (title) {
      if (title && state.products.indexOf(title) === -1) {
        state.products.push(title);
        save();
      }
    };

    var buildSummary = function () {
      var parts = [];
      parts.push('Pagini vizitate: ' + (state.pages.length ? state.pages.join(', ') : pageLabel || 'necunoscut'));
      if (state.products.length) parts.push('Produse consultate: ' + state.products.join(', '));
      var minutes = Math.max(1, Math.round((Date.now() - state.firstVisit) / 60000));
      parts.push('Timp aproximativ pe site: ' + minutes + ' min');
      return parts.join(' | ');
    };

    return { trackProduct: trackProduct, buildSummary: buildSummary };
  })();

  // ---- Sticky nav shadow on scroll ---------------------------------------
  var navbar = document.getElementById('navbar');
  if (navbar) {
    var onScroll = function () {
      navbar.classList.toggle('shadow-nav', window.scrollY > 8);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  // ---- Mobile hamburger menu ----------------------------------------------
  var menuBtn = document.getElementById('menu-btn');
  var menuIcon = document.getElementById('menu-icon');
  var mobileMenu = document.getElementById('mobile-menu');

  function closeMobileMenu() {
    if (!mobileMenu) return;
    mobileMenu.classList.remove('open');
    mobileMenu.setAttribute('inert', '');
    if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
    if (menuIcon) { menuIcon.classList.remove('fa-xmark'); menuIcon.classList.add('fa-bars'); }
  }

  function toggleMobileMenu() {
    if (!mobileMenu) return;
    var isOpen = mobileMenu.classList.toggle('open');
    if (isOpen) mobileMenu.removeAttribute('inert'); else mobileMenu.setAttribute('inert', '');
    if (menuBtn) menuBtn.setAttribute('aria-expanded', String(isOpen));
    if (menuIcon) {
      menuIcon.classList.toggle('fa-bars', !isOpen);
      menuIcon.classList.toggle('fa-xmark', isOpen);
    }
  }

  // Start closed/inert — matches the collapsed max-height:0 state in CSS.
  if (mobileMenu) mobileMenu.setAttribute('inert', '');

  if (menuBtn) menuBtn.addEventListener('click', toggleMobileMenu);
  document.querySelectorAll('.mobile-link').forEach(function (link) {
    link.addEventListener('click', closeMobileMenu);
  });

  // ---- Smooth scroll for same-page "#anchor" links -------------------------
  // Accounts for the fixed navbar (+ index.html's secondary sub-nav, when
  // present) height, so an anchor target doesn't end up hidden underneath
  // them. Only ever matches same-page "#foo" hrefs — the cross-page
  // "index.html#foo" links used on daikin.html/value.html don't start with
  // "#" so this selector simply skips them; native `scroll-behavior: smooth`
  // (see input.css) handles the page-load jump to the anchor on those pages.
  document.querySelectorAll('a[href^="#"]').forEach(function (link) {
    link.addEventListener('click', function (e) {
      var targetId = this.getAttribute('href');
      if (targetId.length <= 1) return;
      var target = document.querySelector(targetId);
      if (!target || !navbar) return;
      e.preventDefault();
      var subnav = document.getElementById('subnav');
      var subnavHeight = (subnav && subnav.offsetParent !== null) ? subnav.offsetHeight : 0;
      var navHeight = navbar.offsetHeight + subnavHeight;
      var top = target.getBoundingClientRect().top + window.pageYOffset - navHeight - 12;
      window.scrollTo({ top: top, behavior: 'smooth' });
    });
  });

  // ---- Live Google rating (optional) --------------------------------------
  // If a Place ID + API key are set on the badge (index.html only), fetch
  // the current rating/review count from the Google Places API (New) and
  // replace the static text. Missing config or a failed request just leaves
  // the static fallback already in the HTML untouched — nothing breaks.
  // Cached in localStorage for 24h so a returning visitor (or a scripted
  // request flood) triggers at most one real API call per day.
  (function () {
    var badge = document.getElementById('google-rating-badge');
    if (!badge) return;
    var apiKey = badge.dataset.apiKey;
    var placeId = badge.dataset.placeId;
    if (!apiKey || !placeId) return;

    var CACHE_KEY = 'caloric_google_rating_v1';
    var CACHE_TTL_MS = 24 * 60 * 60 * 1000;

    function render(rating, count) {
      badge.innerHTML = '<i class="fa-solid fa-star text-ember-400"></i> '
        + rating.toFixed(1) + '/5 pe Google (' + count + ' recenzii)';
    }

    try {
      var cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (cached && (Date.now() - cached.ts) < CACHE_TTL_MS) {
        render(cached.rating, cached.count);
        return;
      }
    } catch (e) { /* localStorage unavailable — just fetch fresh below */ }

    fetch('https://places.googleapis.com/v1/places/' + encodeURIComponent(placeId)
      + '?fields=rating,userRatingCount&key=' + encodeURIComponent(apiKey))
      .then(function (res) { return res.ok ? res.json() : Promise.reject(res.status); })
      .then(function (data) {
        if (typeof data.rating === 'number' && typeof data.userRatingCount === 'number') {
          render(data.rating, data.userRatingCount);
          try {
            localStorage.setItem(CACHE_KEY, JSON.stringify({ rating: data.rating, count: data.userRatingCount, ts: Date.now() }));
          } catch (e) { /* ignore — non-critical */ }
        }
      })
      .catch(function () { /* keep the static fallback already rendered */ });
  })();

  // ---- Product detail modal + full-size image zoom ------------------------
  // Any element with class="product-card" and a data-modal-title attribute
  // (see the productCard() macro) opens this on click. The card's own
  // <button> covers the card, so keyboard users get Enter/Space for free
  // and the click bubbles up to the card listener below.
  var productModal = document.getElementById('product-modal');
  if (productModal) {
    var productModalBackdrop = document.getElementById('product-modal-backdrop');
    var productModalClose = document.getElementById('product-modal-close');
    var productModalGallery = document.getElementById('product-modal-gallery');
    var productModalTitle = document.getElementById('product-modal-title');
    var productModalText = document.getElementById('product-modal-text');
    var zoomOverlay = document.getElementById('image-zoom-overlay');
    var zoomImg = document.getElementById('image-zoom-img');

    // ---- Focus containment (accessibility pass, 2026-08-31) -------------
    // Rather than hand-rolling a Tab-cycling trap (easy to get subtly wrong
    // and itself risks a "no keyboard trap" violation if it's too strict),
    // mark everything OUTSIDE whichever dialog is open as `inert`. Inert
    // elements and their descendants can't be focused, tabbed into, or
    // read by assistive tech — so Tab naturally stays confined to the open
    // dialog's own controls without any manual key interception. Widely
    // supported in evergreen browsers; a no-op elsewhere (nothing breaks).
    var BG_SELECTORS = ['#navbar', '#main-content', 'footer', '#whatsapp-float', '#consent-banner'];
    var modalLastFocused = null;
    var zoomLastFocused = null;

    var setBackgroundInert = function (on) {
      BG_SELECTORS.forEach(function (sel) {
        var el = document.querySelector(sel);
        if (!el) return;
        if (on) el.setAttribute('inert', ''); else el.removeAttribute('inert');
      });
    };

    var openProductModal = function (card) {
      var images = JSON.parse(card.dataset.modalImages || '[]');
      productModalTitle.textContent = card.dataset.modalTitle || '';
      productModalText.textContent = card.dataset.modalText || '';
      // WebP siblings for local assets/*.jpg — see webpSrc() in .eleventy.js
      // for which files actually have one; this list is generated by that
      // same 2026-08-31 conversion pass (kept in sync manually since this
      // runs in the browser, not through Eleventy's filter).
      var WEBP_SIBLINGS = [
        '/assets/daikin-altherma-hybrid.jpg', '/assets/daikin-caseta-tavan.jpg',
        '/assets/daikin-duct-ascuns.jpg', '/assets/daikin-perfera-f-console.jpg',
        '/assets/daikin-perfera-w.jpg', '/assets/portfolio-pompa-caldura.jpg',
        '/assets/portfolio-vitrina-flori.jpg', '/assets/vitrina-refrigerare.jpg'
      ];
      productModalGallery.innerHTML = images.map(function (img) {
        var hasWebp = WEBP_SIBLINGS.indexOf(img.src) !== -1;
        var webpSrc = hasWebp ? img.src.replace(/\.jpe?g$/i, '.webp') : null;
        var imgTag = '<img src="' + img.src + '" alt="' + img.alt + '" loading="lazy" decoding="async" class="max-w-full sm:max-w-[480px] max-h-[55vh] w-auto h-auto object-contain block">';
        var pictureTag = webpSrc
          ? '<picture><source srcset="' + webpSrc + '" type="image/webp">' + imgTag + '</picture>'
          : imgTag;
        return '<div class="relative rounded-xl overflow-hidden border border-ice-100 dark:bg-ice-900 dark:border-ice-800 cursor-zoom-in modal-zoom-trigger" role="button" tabindex="0" aria-label="Mărește imaginea" data-full="' + img.src + '" data-alt="' + img.alt + '">'
          + pictureTag
          + (img.tag ? '<span class="absolute top-2 left-2 bg-ember-500 text-white text-xs font-semibold px-2.5 py-1 rounded-full shadow">' + img.tag + '</span>' : '')
          + '</div>';
      }).join('');
      if (window.CaloricEngagement) window.CaloricEngagement.trackProduct(card.dataset.modalTitle || '');
      modalLastFocused = document.activeElement;
      productModal.classList.remove('hidden'); productModal.classList.add('flex');
      productModal.setAttribute('aria-hidden', 'false');
      document.body.classList.add('overflow-hidden');
      setBackgroundInert(true);
      if (productModalClose) productModalClose.focus();
    };

    var closeProductModal = function () {
      productModal.classList.add('hidden'); productModal.classList.remove('flex');
      productModal.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('overflow-hidden');
      setBackgroundInert(false);
      if (modalLastFocused && typeof modalLastFocused.focus === 'function') modalLastFocused.focus();
    };

    var activateOnKey = function (handler) {
      return function (e) {
        if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') return;
        e.preventDefault();
        handler(e);
      };
    };

    // Warm the modal's gallery images on hover/focus/touchstart — before the
    // click. modalImages often point at a larger crop than the card's own
    // thumbnail (e.g. the Unsplash-hosted cards: w=1200 vs w=600), so that
    // request previously only started once openProductModal() ran, causing
    // a visible lag on the *first* open (instant on later opens, since the
    // browser HTTP cache already had it by then). Hover/focus is a strong
    // intent signal — by the time a click actually lands, this prefetch is
    // done or well underway. Deliberately opportunistic, not eager: only
    // cards a visitor actually points at get warmed, not the whole grid.
    var warmedModalCards = new WeakSet();
    var warmModalImages = function (card) {
      if (warmedModalCards.has(card)) return;
      warmedModalCards.add(card);
      var images;
      try { images = JSON.parse(card.dataset.modalImages || '[]'); } catch (e) { return; }
      images.forEach(function (img) {
        if (!img || !img.src) return;
        var warmer = new Image();
        warmer.src = img.src;
      });
    };

    document.querySelectorAll('.product-card[data-modal-title]').forEach(function (card) {
      card.addEventListener('click', function () { openProductModal(card); });
      card.addEventListener('mouseenter', function () { warmModalImages(card); });
      card.addEventListener('focusin', function () { warmModalImages(card); });
      card.addEventListener('touchstart', function () { warmModalImages(card); }, { passive: true });
    });
    if (productModalClose) productModalClose.addEventListener('click', closeProductModal);
    if (productModalBackdrop) productModalBackdrop.addEventListener('click', closeProductModal);

    var openZoom = function (src, alt, trigger) {
      zoomLastFocused = trigger || document.activeElement;
      zoomImg.src = src; zoomImg.alt = alt || '';
      zoomOverlay.classList.remove('hidden'); zoomOverlay.classList.add('flex');
      zoomOverlay.setAttribute('aria-hidden', 'false');
      zoomOverlay.focus();
    };
    var closeZoom = function () {
      zoomOverlay.classList.add('hidden'); zoomOverlay.classList.remove('flex');
      zoomOverlay.setAttribute('aria-hidden', 'true');
      if (zoomLastFocused && typeof zoomLastFocused.focus === 'function') zoomLastFocused.focus();
    };

    if (productModalGallery) {
      productModalGallery.addEventListener('click', function (e) {
        var trigger = e.target.closest('.modal-zoom-trigger');
        if (trigger) openZoom(trigger.dataset.full, trigger.dataset.alt, trigger);
      });
      productModalGallery.addEventListener('keydown', activateOnKey(function (e) {
        var trigger = e.target.closest('.modal-zoom-trigger');
        if (trigger) openZoom(trigger.dataset.full, trigger.dataset.alt, trigger);
      }));
    }
    if (zoomOverlay) zoomOverlay.addEventListener('click', closeZoom);

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (zoomOverlay && !zoomOverlay.classList.contains('hidden')) closeZoom();
      else if (!productModal.classList.contains('hidden')) closeProductModal();
    });
  }

  // ---- Scroll-reveal animation ---------------------------------------------
  var revealEls = document.querySelectorAll('.reveal');
  // No IntersectionObserver (very old browser): show everything right away
  // instead of leaving it hidden.
  if (revealEls.length && !('IntersectionObserver' in window)) {
    revealEls.forEach(function (el) { el.classList.add('in-view'); });
  }
  if (revealEls.length && 'IntersectionObserver' in window) {
    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in-view');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15 });
    revealEls.forEach(function (el) { revealObserver.observe(el); });
  }

  // ---- Click-to-load third-party embeds + consent banner (GDPR pass, --------
  // 2026-08-30/31) ------------------------------------------------------------
  // Google Maps + the Facebook Page Plugin used to load unconditionally on
  // every page view, sending cookies/requests to Google/Facebook before any
  // visitor action — a real GDPR/ePrivacy exposure. The site is already
  // compliant on its own: nothing loads until a visitor clicks a single
  // embed's own button. The bottom banner (partials/consent-banner.njk) is a
  // convenience layer on top of that, not a separate compliance mechanism —
  // "Accept" loads both embeds at once and remembers the choice; "Refuz"
  // just dismisses the banner (individual buttons still work either way).
  var CONSENT_KEY = 'caloric_embed_consent_v1';

  function loadEmbed(gate) {
    if (!gate || gate.dataset.embedLoaded) return;
    gate.dataset.embedLoaded = '1';
    var iframe = document.createElement('iframe');
    iframe.src = gate.dataset.embedSrc;
    iframe.title = gate.dataset.embedTitle || '';
    iframe.width = '100%';
    iframe.height = '100%';
    iframe.style.border = '0';
    iframe.loading = 'lazy';
    iframe.allowFullscreen = true;
    iframe.referrerPolicy = 'no-referrer-when-downgrade';
    iframe.setAttribute('allow', 'autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share');
    gate.innerHTML = '';
    gate.appendChild(iframe);
  }

  var embedGates = document.querySelectorAll('.embed-gate');
  embedGates.forEach(function (gate) {
    var btn = gate.querySelector('.embed-gate-btn');
    if (btn) btn.addEventListener('click', function () { loadEmbed(gate); });
  });

  (function () {
    var banner = document.getElementById('consent-banner');
    if (!banner) return;
    var acceptBtn = document.getElementById('consent-accept');
    var rejectBtn = document.getElementById('consent-reject');

    var choice = null;
    try { choice = localStorage.getItem(CONSENT_KEY); } catch (e) { /* localStorage unavailable — just show the banner below */ }

    if (choice === 'accepted') {
      embedGates.forEach(loadEmbed);
    } else if (choice !== 'rejected') {
      banner.classList.remove('hidden');
    }

    if (acceptBtn) {
      acceptBtn.addEventListener('click', function () {
        embedGates.forEach(loadEmbed);
        try { localStorage.setItem(CONSENT_KEY, 'accepted'); } catch (e) { /* ignore — non-critical */ }
        banner.classList.add('hidden');
      });
    }
    if (rejectBtn) {
      rejectBtn.addEventListener('click', function () {
        try { localStorage.setItem(CONSENT_KEY, 'rejected'); } catch (e) { /* ignore — non-critical */ }
        banner.classList.add('hidden');
      });
    }
  })();

  // ---- hCaptcha lazy-load (GDPR pass, part 3 — 2026-09-02) -----------------
  // The Web3Forms client script (which renders the hCaptcha widget into
  // contact.njk's .h-captcha div) used to be a static <script> tag in
  // base.njk, loading unconditionally on every single page view — even for
  // visitors who never scroll anywhere near the contact form. It's genuinely
  // necessary for that form to work (spam protection), but "necessary" only
  // applies once the visitor is actually using the feature it protects.
  // So: inject it the moment #contact enters the viewport, same lazy
  // philosophy as the Maps/Facebook embed-gates above, just without a
  // banner/button — there's nothing to ask consent for here, hCaptcha isn't
  // optional the way an embed is, it just doesn't need to load before it's
  // relevant. See privacy.njk §8 for the visitor-facing explanation.
  var contactSection = document.getElementById('contact');
  if (contactSection) {
    var loadCaptchaScript = function () {
      if (document.querySelector('script[data-lazy="hcaptcha"]')) return;
      var s = document.createElement('script');
      s.src = 'https://web3forms.com/client/script.js';
      s.async = true;
      s.defer = true;
      s.dataset.lazy = 'hcaptcha';
      document.body.appendChild(s);
    };

    if ('IntersectionObserver' in window) {
      var captchaObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            loadCaptchaScript();
            captchaObserver.unobserve(entry.target);
          }
        });
      }, { rootMargin: '200px 0px' });
      captchaObserver.observe(contactSection);
    } else {
      // No IntersectionObserver support — fall back to loading it upfront
      // rather than risk the form never getting its spam protection.
      loadCaptchaScript();
    }
  }

  // ---- Lead form: submit via fetch to Web3Forms ----------------------------
  // Shows an inline success/error message without leaving the page.
  var quoteForm = document.getElementById('quote-form');
  if (quoteForm) {
    var formResult = document.getElementById('form-result');
    var submitBtn = quoteForm.querySelector('button[type="submit"]');
    var submitLabel = document.getElementById('submit-label');

    quoteForm.addEventListener('submit', function (e) {
      e.preventDefault();

      // If hCaptcha is enabled on this form in the Web3Forms dashboard,
      // block submission client-side until it's solved (Web3Forms also
      // verifies this server-side — this just avoids a wasted round-trip).
      var captchaField = quoteForm.querySelector('[name="h-captcha-response"]');
      if (captchaField && !captchaField.value) {
        formResult.classList.remove('hidden');
        formResult.textContent = 'Te rugăm să confirmi căsuța de securitate (captcha) înainte de a trimite.';
        formResult.className = 'text-sm font-medium text-center text-red-600';
        return;
      }

      var engagementField = quoteForm.querySelector('[name="context_navigare"]');
      if (engagementField && window.CaloricEngagement) {
        engagementField.value = window.CaloricEngagement.buildSummary();
      }

      submitBtn.disabled = true;
      submitLabel.textContent = 'Se trimite...';
      formResult.classList.add('hidden');

      // FormData.forEach instead of Object.fromEntries: same result, but it
      // also works on 2018 browsers (Chrome < 73, Safari < 12.1), where
      // fromEntries would throw and the form would silently not send.
      var payload = {};
      new FormData(quoteForm).forEach(function (value, key) { payload[key] = value; });

      fetch(quoteForm.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      })
        .then(function (res) { return res.json(); })
        .then(function (data) {
          formResult.classList.remove('hidden');
          if (data.success) {
            // Counted only on a confirmed send, not on the button click.
            track('generate_lead', {
              form_id: 'quote-form',
              county: payload.city || '',
              page_label: document.body.getAttribute('data-page') || '',
            });
            formResult.textContent = 'Mulțumim! Cererea ta a fost trimisă. Te contactăm în curând.';
            formResult.className = 'text-sm font-medium text-center text-green-600';
            quoteForm.reset();
          } else {
            formResult.textContent = 'A apărut o eroare. Te rugăm să încerci din nou sau să ne scrii pe WhatsApp.';
            formResult.className = 'text-sm font-medium text-center text-red-600';
          }
        })
        .catch(function () {
          formResult.classList.remove('hidden');
          formResult.textContent = 'A apărut o eroare de conexiune. Te rugăm să încerci din nou sau să ne scrii pe WhatsApp.';
          formResult.className = 'text-sm font-medium text-center text-red-600';
        })
        .finally(function () {
          submitBtn.disabled = false;
          submitLabel.textContent = 'Trimite Cererea';
        });
    });
  }

  // ---- Live "Program: Deschis/Închis" indicator (2026-09-03) -------------
  // Reads the schedule from data-open-* attributes on <body> (single
  // source of truth: src/_data/site.js hours.openDays/openStart/openEnd)
  // instead of duplicating the hours here. Computes against Romania time
  // (Europe/Bucharest) via Intl, not the visitor's local clock, so it stays
  // correct for someone browsing from abroad. Re-checked every 60s so a
  // tab left open past closing time doesn't keep showing "Deschis".
  (function () {
    var body = document.body;
    var openDaysAttr = body.getAttribute('data-open-days');
    var openStartAttr = body.getAttribute('data-open-start');
    var openEndAttr = body.getAttribute('data-open-end');
    if (!openDaysAttr || !openStartAttr || !openEndAttr) return;

    var yesEls = document.querySelectorAll('.js-open-yes');
    var noEls = document.querySelectorAll('.js-open-no');
    if (!yesEls.length && !noEls.length) return;

    var openDays = openDaysAttr.split(',').map(Number);
    var toMinutes = function (hhmm) {
      var parts = hhmm.split(':').map(Number);
      return parts[0] * 60 + parts[1];
    };
    var openStart = toMinutes(openStartAttr);
    var openEnd = toMinutes(openEndAttr);
    var weekdayMap = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

    var isOpenNow = function () {
      var parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/Bucharest',
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }).formatToParts(new Date());

      var weekday, hour, minute;
      parts.forEach(function (p) {
        if (p.type === 'weekday') weekday = weekdayMap[p.value];
        if (p.type === 'hour') hour = Number(p.value);
        if (p.type === 'minute') minute = Number(p.value);
      });

      if (openDays.indexOf(weekday) === -1) return false;
      var nowMinutes = hour * 60 + minute;
      return nowMinutes >= openStart && nowMinutes < openEnd;
    };

    var render = function () {
      var open = isOpenNow();
      yesEls.forEach(function (el) { el.classList.toggle('hidden', !open); });
      noEls.forEach(function (el) { el.classList.toggle('hidden', open); });
    };

    render();
    setInterval(render, 60000);
  })();
})();
