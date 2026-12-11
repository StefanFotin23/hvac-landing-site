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

  // ---- Consent (2026-12-09, plan task T10) ---------------------------------
  // The visitor's choice per purpose, from the banner in
  // partials/consent-banner.njk. Everything optional checks consent()
  // before it loads or stores anything. Kept in localStorage (the one thing
  // stored without asking: the answer itself, which the law allows as
  // strictly necessary) for 6 months, then asked again. CONSENT_VERSION goes
  // up whenever the list of purposes changes, which also asks again.
  var CONSENT_KEY = 'caloric_consent';
  var CONSENT_VERSION = 2;
  var CONSENT_MAX_AGE_MS = 182 * 24 * 60 * 60 * 1000;
  var consentState = null; // null = not asked yet / expired

  (function readConsent() {
    try {
      var saved = JSON.parse(localStorage.getItem(CONSENT_KEY) || 'null');
      if (saved && saved.v === CONSENT_VERSION && typeof saved.ts === 'number' && Date.now() - saved.ts < CONSENT_MAX_AGE_MS) {
        consentState = { analytics: saved.analytics === true, external: saved.external === true, ts: saved.ts };
      }
    } catch (e) { /* storage blocked: the banner simply asks on every page */ }
  })();

  function consent() {
    return consentState || { analytics: false, external: false, ts: 0 };
  }
  window.CaloricConsent = consent;

  // Statistics, only ever called with "Statistici" accepted. Google
  // Analytics 4 in Consent Mode with everything ad-related denied (no ads,
  // no Google signals, no ad personalization), _ga cookies limited to
  // 6 months; plus the Cloudflare Web Analytics beacon (no cookies, also
  // reports real loading times). IDs come from the banner's data-*
  // attributes (src/_data/site.js), not from this file.
  var analyticsLoaded = false;
  function loadAnalytics() {
    if (analyticsLoaded) return;
    analyticsLoaded = true;
    var banner = document.getElementById('consent-banner');
    var ga4 = banner && banner.getAttribute('data-ga4');
    var cfToken = banner && banner.getAttribute('data-cf-token');
    if (ga4) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('consent', 'default', {
        analytics_storage: 'granted',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied'
      });
      window.gtag('js', new Date());
      window.gtag('config', ga4, {
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        cookie_expires: 182 * 24 * 60 * 60,
        cookie_flags: 'SameSite=Lax;Secure'
      });
      var g = document.createElement('script');
      g.async = true;
      g.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(ga4);
      document.head.appendChild(g);
    }
    if (cfToken) {
      var c = document.createElement('script');
      c.defer = true;
      c.src = 'https://static.cloudflareinsights.com/beacon.min.js';
      c.setAttribute('data-cf-beacon', JSON.stringify({ token: cfToken }));
      document.head.appendChild(c);
    }
  }
  if (consent().analytics) loadAnalytics();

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
    // Outside links are classified by their host name (a.hostname), never by
    // a substring of the whole URL: "evil.example/?facebook.com" must not count.
    var host = (a.hostname || '').toLowerCase();
    var onHost = function (domain) { return host === domain || host.slice(-(domain.length + 1)) === '.' + domain; };
    if (href.indexOf('tel:') === 0) track('click_call', params);
    else if (onHost('wa.me') || onHost('api.whatsapp.com')) track('click_whatsapp', params);
    else if (href.indexOf('mailto:') === 0 || href.indexOf('/cdn-cgi/l/email-protection') !== -1) track('click_email', params);
    // 2026-12-10: visits to our other profiles and route requests.
    else if (onHost('facebook.com')) track('click_social', Object.assign({ network: 'facebook' }, params));
    else if (onHost('maps.app.goo.gl') || /^maps\.google\.[a-z.]+$/.test(host) ||
             (/^(www\.)?google\.[a-z.]+$/.test(host) && (a.pathname || '').indexOf('/maps') === 0)) track('click_directions', params);
  });

  // First interaction with a lead form (2026-12-10): with generate_lead it
  // shows how many people start the form but do not send it.
  document.addEventListener('focusin', function (e) {
    var f = e.target && e.target.form;
    if (!f || f.dataset.started || !f.querySelector('[name="access_key"]')) return;
    f.dataset.started = '1';
    track('form_start', { page_label: document.body.getAttribute('data-page') || '' });
  });

  // ---- Flip cards (myth cards in the guides, 2026-12-10) ---------------
  document.addEventListener('click', function (e) {
    var card = e.target && e.target.closest ? e.target.closest('[data-flip]') : null;
    if (!card) return;
    card.setAttribute('aria-pressed', card.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
  });
  document.documentElement.className += ' js-flip';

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
  //
  // 2026-12-09: kept across pages (sessionStorage) only with "Statistici"
  // accepted, since storing it is not strictly necessary for the form.
  // Without that, the summary still describes the current page, from memory.
  window.CaloricEngagement = (function () {
    var STORAGE_KEY = 'caloric_engagement_v1';
    var state = null;
    if (consent().analytics) {
      try {
        state = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');
      } catch (e) {
        state = null;
      }
    }
    if (!state || typeof state !== 'object') {
      state = { firstVisit: Date.now(), pages: [], products: [] };
    }

    var save = function () {
      if (!consent().analytics) return;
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

    return { trackProduct: trackProduct, buildSummary: buildSummary, save: save };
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
  var mobileMenu = document.getElementById('mobile-menu');

  function closeMobileMenu() {
    if (!mobileMenu) return;
    mobileMenu.classList.remove('open');
    mobileMenu.setAttribute('inert', '');
    if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
  }

  function toggleMobileMenu() {
    if (!mobileMenu) return;
    var isOpen = mobileMenu.classList.toggle('open');
    if (isOpen) mobileMenu.removeAttribute('inert'); else mobileMenu.setAttribute('inert', '');
    // The hamburger/X icon follows aria-expanded through CSS (input.css).
    if (menuBtn) menuBtn.setAttribute('aria-expanded', String(isOpen));
  }

  // Start closed/inert — matches the collapsed max-height:0 state in CSS.
  if (mobileMenu) mobileMenu.setAttribute('inert', '');

  if (menuBtn) menuBtn.addEventListener('click', toggleMobileMenu);
  document.querySelectorAll('.mobile-link').forEach(function (link) {
    link.addEventListener('click', closeMobileMenu);
  });
  // Escape closes the open menu and puts focus back on its button
  // (keyboard pass, 2026-12-09).
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || !mobileMenu || !mobileMenu.classList.contains('open')) return;
    closeMobileMenu();
    if (menuBtn) menuBtn.focus();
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
      // Move keyboard focus to the target too (keyboard pass, 2026-12-09):
      // without it, preventDefault() left focus on the link, so "Sari la
      // conținut" and "Cere ofertă" scrolled but the next Tab went back to
      // the top of the page. Focus first (an old Safari without
      // preventScroll jumps there), then the smooth, navbar-aware scroll.
      if (!/^(A|BUTTON|INPUT|SELECT|TEXTAREA)$/.test(target.tagName) && !target.hasAttribute('tabindex')) {
        target.setAttribute('tabindex', '-1');
        target.classList.add('anchor-target');
      }
      try { target.focus({ preventScroll: true }); } catch (err) { target.focus(); }
      window.scrollTo({ top: top, behavior: 'smooth' });
    });
  });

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
    // 2026-12-09: every child of <body> except the dialog is made inert, not
    // a fixed list: the list had missed the skip link, so Tab left the modal
    // through it. Each dialog remembers what it made inert and restores only
    // that, so the zoom overlay can open over the product modal (making the
    // modal inert too) and close again without touching the modal's state.
    var inertByDialog = {};
    var modalLastFocused = null;
    var zoomLastFocused = null;

    var setBackgroundInert = function (on, dialog) {
      var key = dialog.id;
      if (on) {
        inertByDialog[key] = [];
        Array.prototype.forEach.call(document.body.children, function (el) {
          if (el === dialog || el.tagName === 'SCRIPT' || el.hasAttribute('inert')) return;
          el.setAttribute('inert', '');
          inertByDialog[key].push(el);
        });
      } else {
        (inertByDialog[key] || []).forEach(function (el) { el.removeAttribute('inert'); });
        inertByDialog[key] = [];
      }
    };

    var openProductModal = function (card) {
      var images = JSON.parse(card.dataset.modalImages || '[]');
      productModalTitle.textContent = card.dataset.modalTitle || '';
      productModalText.textContent = card.dataset.modalText || '';
      // Each image comes from the build (modalImagesJson in .eleventy.js)
      // with versioned URLs and, for local JPGs, its WebP sibling if any.
      productModalGallery.innerHTML = images.map(function (img) {
        var imgTag = '<img src="' + img.src + '" alt="' + img.alt + '" loading="lazy" decoding="async" class="max-w-full sm:max-w-[480px] max-h-[55vh] w-auto h-auto object-contain block">';
        var sources = (img.avif ? '<source srcset="' + img.avif + '" type="image/avif">' : '')
          + (img.webp ? '<source srcset="' + img.webp + '" type="image/webp">' : '');
        var pictureTag = sources ? '<picture>' + sources + imgTag + '</picture>' : imgTag;
        return '<div class="relative rounded-xl overflow-hidden border border-ice-100 dark:bg-ice-900 dark:border-ice-800 cursor-zoom-in modal-zoom-trigger" role="button" tabindex="0" aria-label="Mărește imaginea" data-full="' + img.src + '" data-alt="' + img.alt + '">'
          + pictureTag
          + (img.tag ? '<span class="absolute top-2 left-2 bg-ember-500 text-white text-xs font-semibold px-2.5 py-1 rounded-full shadow">' + img.tag + '</span>' : '')
          + '</div>';
      }).join('');
      if (window.CaloricEngagement) window.CaloricEngagement.trackProduct(card.dataset.modalTitle || '');
      track('select_content', { content_type: 'product', item_id: card.dataset.modalTitle || '' });
      modalLastFocused = document.activeElement;
      productModal.classList.remove('hidden'); productModal.classList.add('flex');
      productModal.setAttribute('aria-hidden', 'false');
      document.body.classList.add('overflow-hidden');
      setBackgroundInert(true, productModal);
      if (productModalClose) productModalClose.focus();
    };

    var closeProductModal = function () {
      productModal.classList.add('hidden'); productModal.classList.remove('flex');
      productModal.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('overflow-hidden');
      setBackgroundInert(false, productModal);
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
    // click. modalImages can point at a different or larger file than the
    // card's own thumbnail, so that request previously only started once openProductModal() ran, causing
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
      // Same <picture> the modal will render, so the browser fetches the
      // exact file it will show (AVIF or WebP where supported), not the JPG.
      images.forEach(function (img) {
        if (!img || !img.src) return;
        var picture = document.createElement('picture');
        ['avif', 'webp'].forEach(function (ext) {
          if (!img[ext]) return;
          var source = document.createElement('source');
          source.type = 'image/' + ext;
          source.srcset = img[ext];
          picture.appendChild(source);
        });
        var warmer = document.createElement('img');
        picture.appendChild(warmer);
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
      setBackgroundInert(true, zoomOverlay);
      zoomOverlay.focus();
    };
    var closeZoom = function () {
      zoomOverlay.classList.add('hidden'); zoomOverlay.classList.remove('flex');
      zoomOverlay.setAttribute('aria-hidden', 'true');
      setBackgroundInert(false, zoomOverlay);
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
  // the "Conținut extern" purpose loads both embeds at once and remembers
  // the choice (individual buttons still work either way).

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

  // ---- Consent banner (v2, 2026-12-09) -------------------------------------
  // See partials/consent-banner.njk for what each purpose covers and why the
  // banner behaves the way it does.
  (function () {
    var banner = document.getElementById('consent-banner');
    if (!banner) return;
    var settings = document.getElementById('consent-settings');
    var toggleBtn = document.getElementById('consent-toggle-settings');
    var saveBtn = document.getElementById('consent-save');
    var acceptBtn = document.getElementById('consent-accept');
    var rejectBtn = document.getElementById('consent-reject');
    var analyticsBox = document.getElementById('consent-analytics');
    var externalBox = document.getElementById('consent-external');
    var LEGACY_KEY = 'caloric_embed_consent_v1';

    // Visitors who accepted the old Maps/Facebook-only banner keep their
    // embeds until they answer the new question (statistics is new, so it
    // is asked; nothing is assumed).
    var legacyExternal = false;
    try { legacyExternal = localStorage.getItem(LEGACY_KEY) === 'accepted'; } catch (e) { /* ignore */ }

    var current = consent();
    if (current.external || (!consentState && legacyExternal)) embedGates.forEach(loadEmbed);

    function syncBoxes() {
      var c = consent();
      if (analyticsBox) analyticsBox.checked = c.analytics;
      if (externalBox) externalBox.checked = c.external || (!consentState && legacyExternal);
    }

    function showSettings(open) {
      if (!settings) return;
      settings.hidden = !open;
      if (saveBtn) saveBtn.hidden = !open;
      if (toggleBtn) toggleBtn.setAttribute('aria-expanded', String(open));
    }

    function show(withSettings) {
      syncBoxes();
      showSettings(!!withSettings);
      banner.classList.remove('hidden');
    }

    function hide() {
      banner.classList.add('hidden');
    }

    // Removes Google Analytics cookies for this host and its parent domain.
    function clearAnalyticsCookies() {
      var names = document.cookie.split(';').map(function (c) { return c.split('=')[0].trim(); })
        .filter(function (n) { return n === '_ga' || n.indexOf('_ga_') === 0 || n === '_gid'; });
      var host = location.hostname;
      var domains = ['', host, '.' + host.replace(/^www\./, '')];
      names.forEach(function (n) {
        domains.forEach(function (d) {
          document.cookie = n + '=; Max-Age=0; path=/' + (d ? '; domain=' + d : '');
        });
      });
    }

    function decide(analytics, external) {
      var before = consent();
      consentState = { analytics: analytics, external: external, ts: Date.now() };
      try {
        localStorage.setItem(CONSENT_KEY, JSON.stringify({ v: CONSENT_VERSION, ts: consentState.ts, analytics: analytics, external: external }));
        localStorage.removeItem(LEGACY_KEY);
      } catch (e) { /* storage blocked: the choice applies to this page only */ }
      hide();

      var revoked = (before.analytics && !analytics) || ((before.external || legacyExternal) && !external && document.querySelector('.embed-gate[data-embed-loaded]'));
      if (!analytics) {
        clearAnalyticsCookies();
        try { sessionStorage.removeItem('caloric_engagement_v1'); } catch (e) { /* ignore */ }
      }
      if (revoked) {
        // Scripts already running cannot be unloaded: a reload is the only
        // way to make sure they are gone after a "no".
        location.reload();
        return;
      }
      if (analytics) {
        loadAnalytics();
        if (window.CaloricEngagement) window.CaloricEngagement.save();
      }
      if (external) embedGates.forEach(loadEmbed);
    }

    if (acceptBtn) acceptBtn.addEventListener('click', function () { decide(true, true); });
    if (rejectBtn) rejectBtn.addEventListener('click', function () { decide(false, false); });
    if (saveBtn) {
      saveBtn.addEventListener('click', function () {
        decide(!!(analyticsBox && analyticsBox.checked), !!(externalBox && externalBox.checked));
      });
    }
    if (toggleBtn) {
      toggleBtn.addEventListener('click', function () {
        showSettings(settings ? settings.hidden : false);
      });
    }

    // "Setări cookie" in the footer (and on the privacy page): reopen with
    // the switches visible, showing the current choice.
    document.querySelectorAll('.consent-open').forEach(function (btn) {
      btn.addEventListener('click', function () {
        show(true);
        if (analyticsBox) analyticsBox.focus();
      });
    });

    if (!consentState && banner.getAttribute('data-autoshow') !== 'false') show(false);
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
    var sentAt = 0;
    var phoneField = quoteForm.querySelector('[name="phone"]');
    if (phoneField) phoneField.addEventListener('input', function () { phoneField.removeAttribute('aria-invalid'); });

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

      // Romanian phone number (2026-12-10): 10 digits starting with 07
      // (mobile) or 02/03 (landline), written any common way: spaces, dots,
      // dashes, +40 / 0040 prefix. A typo here meant a lead we could not
      // call back; now the visitor sees it before sending.
      var phoneInput = quoteForm.querySelector('[name="phone"]');
      if (phoneInput) {
        var digits = phoneInput.value.replace(/[\s.\-()\/]/g, '').replace(/^(\+40|0040)/, '0');
        var phoneOk = /^0[237]\d{8}$/.test(digits);
        phoneInput.setAttribute('aria-invalid', phoneOk ? 'false' : 'true');
        if (!phoneOk) {
          formResult.classList.remove('hidden');
          formResult.textContent = 'Verifică numărul de telefon: 10 cifre, de exemplu 0744 123 456.';
          formResult.className = 'text-sm font-medium text-center text-red-600';
          phoneInput.focus();
          return;
        }
        phoneInput.value = digits.replace(/^(\d{4})(\d{3})(\d{3})$/, '$1 $2 $3');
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
            formResult.textContent = 'Mulțumim! Cererea ta a fost trimisă. Te contactăm în curând. Dacă e urgent, sună-ne la ' + (document.body.getAttribute('data-phone') || 'numărul de mai sus') + '.';
            formResult.className = 'text-sm font-medium text-center text-green-600';
            quoteForm.reset();
            // An hCaptcha answer is good for one send only: without a fresh
            // box, a second request from the same page would be refused.
            try { if (window.hcaptcha && window.hcaptcha.reset) window.hcaptcha.reset(); } catch (err) { /* widget not there */ }
            // A second click right after a successful send was a duplicate
            // lead; the button stays "Trimis" for 30 s.
            sentAt = Date.now();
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
          if (sentAt && Date.now() - sentAt < 1000) {
            submitLabel.textContent = 'Trimis ✓';
            setTimeout(function () { submitBtn.disabled = false; submitLabel.textContent = 'Trimite Cererea'; }, 30000);
          } else {
            submitBtn.disabled = false;
            submitLabel.textContent = 'Trimite Cererea';
          }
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
