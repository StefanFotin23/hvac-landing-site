/* Calculators for caloric.ro — 2026-12-10 (cycle 3: kW first, monthly
 * view, send by WhatsApp / form, shareable link).
 *
 * Loaded only on pages whose front matter sets `calculator` (base.njk), after
 * assets/energy-model.js, which holds the maths (and is what the tests in
 * tests/ check). Markup: partials/calc-btu.njk, calc-cost.njk and
 * calc-actions.njk. Every number is recomputed on each input; nothing is
 * sent anywhere unless the visitor presses WhatsApp or the form. ES5 on
 * purpose (same browser policy as site.js: devices from the last ~8 years).
 */
(function () {
  'use strict';
  var E = window.CaloricEnergy || null;

  function num(form, name, fallback) {
    var el = form.elements[name];
    if (!el) return fallback;
    var v = parseFloat(String(el.value).replace(',', '.'));
    return isFinite(v) && v >= 0 && String(el.value) !== '' ? v : fallback;
  }
  function fmt(n, decimals) {
    return Number(n).toLocaleString('ro-RO', { minimumFractionDigits: decimals || 0, maximumFractionDigits: decimals || 0 });
  }
  function round(n, step) { return Math.round(n / step) * step; }
  function track(name, params) {
    if (typeof window.CaloricTrack === 'function') window.CaloricTrack(name, params);
  }
  function once(fn) {
    var done = false;
    return function () { if (!done) { done = true; fn(); } };
  }
  function optionText(select) {
    var o = select.options[select.selectedIndex];
    return o ? o.text.replace(/\s*\(.*\)\s*$/, '').toLowerCase() : '';
  }

  // ---- Sending the result (WhatsApp or the contact form) -----------------
  // We do not make offers on the page: the visitor sends us what they
  // entered, and we answer. The form gets a subject and a prefilled message;
  // the phone number is theirs to add (the field gets the focus).
  function waHref(box, text) {
    var base = box.getAttribute('data-wa') || 'https://wa.me/';
    return base + (base.indexOf('?') === -1 ? '?' : '&') + 'text=' + encodeURIComponent(text);
  }
  function fillForm(subject, message) {
    var form = document.getElementById('quote-form');
    if (!form) return false;
    var subj = form.querySelector('[name="subject"]');
    var msg = form.querySelector('[name="problem"]');
    if (subj) subj.value = subject;
    if (msg) msg.value = message;
    var target = document.getElementById('contact');
    if (target && target.scrollIntoView) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(function () {
      var first = form.querySelector('[name="firstname"]');
      var phone = form.querySelector('[name="phone"]');
      var el = first && !first.value ? first : phone;
      if (el) { try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } }
    }, 700);
    return true;
  }
  // summary(): { text, subject, link? } for the current inputs.
  function wireActions(box, calcName, summary) {
    var row = box.querySelector('[data-actions]');
    if (!row) return;
    var copied = row.querySelector('[data-out="copied"]');
    var wa = row.querySelector('[data-act="wa"]');
    var formLink = row.querySelector('[data-act="form"]');
    var linkBtn = row.querySelector('[data-act="link"]');
    if (wa) wa.addEventListener('click', function () {
      var s = summary();
      wa.href = waHref(box, 'Bună ziua! ' + s.text + (s.link ? '\nRezultatul: ' + s.link : ''));
      track('calculator_send', { calculator: calcName, method: 'whatsapp' });
    });
    if (formLink) formLink.addEventListener('click', function (e) {
      var s = summary();
      if (fillForm(s.subject, s.text + (s.link ? '\nRezultatul: ' + s.link : '') + '\nVă rog să mă contactați pentru o ofertă.')) e.preventDefault();
      track('calculator_send', { calculator: calcName, method: 'form' });
    });
    if (linkBtn) linkBtn.addEventListener('click', function () {
      var link = summary().link;
      var done = function () { if (copied) copied.textContent = 'Linkul a fost copiat.'; };
      if (navigator.share && /Mobi|Android/i.test(navigator.userAgent)) {
        navigator.share({ title: document.title, url: link }).catch(function () {});
      } else if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(link).then(done, function () { window.prompt('Copiază linkul:', link); });
      } else {
        window.prompt('Copiază linkul:', link);
      }
      track('calculator_send', { calculator: calcName, method: 'link' });
    });
  }

  // ---- Room power (kW first, BTU in brackets) ---------------------------
  var BTU = { 2.5: 9000, 3.5: 12000, 5: 18000, 7: 24000 };
  function initBtu(box) {
    var form = box.querySelector('form');
    var out = function (k) { return box.querySelector('[data-out="' + k + '"]'); };
    var bar = box.querySelector('.calc-bar');
    var used = once(function () { track('calculator_use', { calculator: 'putere' }); });
    var last = null;

    function update() {
      var o = {
        area: num(form, 'area', 20), height: num(form, 'height', 2.6), people: num(form, 'people', 2),
        insulation: form.elements.insulation.value, sun: form.elements.sun.value,
        room: form.elements.room.value, heating: form.elements.heating.checked
      };
      var r = E.roomPower(o);
      last = { o: o, r: r };
      out('detail').textContent = 'Necesar estimat la răcire: aproximativ ' + fmt(r.cooling, 1) + ' kW' +
        (o.heating ? '; la încălzire, pe ger: aproximativ ' + fmt(r.heating, 1) + ' kW.' : '.');
      if (r.size) {
        out('kw').textContent = fmt(r.size, r.size % 1 ? 1 : 0);
        out('btu').textContent = 'aproximativ ' + fmt(BTU[r.size]) + ' BTU';
        bar.style.width = Math.min(100, 12 + 88 * (E.SIZES.indexOf(r.size) / (E.SIZES.length - 1))) + '%';
        out('advice').textContent = r.size >= 5
          ? 'Pentru puteri mari merită luate în calcul și două aparate mai mici sau un sistem multi-split: căldura și răcoarea se distribuie mai uniform.'
          : (o.heating ? 'Am ales cu rezervă pentru iarnă. Pentru încălzire, o unitate de tip consolă (montată jos) încălzește mai uniform.' : 'Un aparat inverter de această putere va merge liniștit, fără să stea mereu la maxim.');
      } else {
        out('kw').textContent = 'peste 7';
        out('btu').textContent = 'peste 24.000 BTU';
        bar.style.width = '100%';
        out('advice').textContent = 'Necesarul depășește un singur aparat de perete. Recomandăm un sistem multi-split, mai multe aparate sau o soluție de tip casetă/duct; te ajutăm la vizită.';
      }
    }
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    form.addEventListener('input', function () { update(); used(); });
    form.addEventListener('change', function () { update(); used(); });
    update();

    wireActions(box, 'putere', function () {
      var o = last.o, r = last.r;
      var res = r.size ? fmt(r.size, r.size % 1 ? 1 : 0) + ' kW (~' + fmt(BTU[r.size]) + ' BTU)' : 'peste 7 kW';
      return {
        subject: (box.getAttribute('data-subject') || 'Cerere ofertă') + ' (' + fmt(o.area) + ' mp)',
        text: 'Am folosit calculatorul de putere de pe caloric.ro: cameră de ' + fmt(o.area) + ' mp (' +
          optionText(form.elements.room) + '), izolație ' + optionText(form.elements.insulation) +
          (o.heating ? ', și pentru încălzire' : '') + '. Rezultat orientativ: ' + res + '.'
      };
    });
  }

  // ---- Heating cost + monthly balance ------------------------------------
  // Link parameters: short names, so a shared link stays readable.
  var PARAMS = { s: 'area', iz: 'insulation', q: 'demand', pv: 'kwp', b: 'base', em: 'emitter',
    r: 'cooling', pe: 'pel', pg: 'pgas', pa: 'pact', ps: 'psur' };
  var CODES = { insulation: { g: 'good', m: 'medium', p: 'poor' }, emitter: { f: 'floor', r: 'radiators' } };
  function readParams(form) {
    var q = window.location.search.replace(/^\?/, '').split('&'), any = false;
    for (var i = 0; i < q.length; i++) {
      var kv = q[i].split('='), name = PARAMS[kv[0]];
      if (!name || !form.elements[name] || kv.length < 2) continue;
      var v = decodeURIComponent(kv[1]);
      var el = form.elements[name];
      if (el.type === 'checkbox') el.checked = v === '1';
      else if (CODES[name]) { if (CODES[name][v]) el.value = CODES[name][v]; }
      else if (/^\d+([.,]\d+)?$/.test(v)) el.value = v.replace(',', '.');
      any = true;
    }
    return any;
  }
  function buildLink(form) {
    var parts = [];
    for (var key in PARAMS) {
      var el = form.elements[PARAMS[key]], v;
      if (!el) continue;
      if (el.type === 'checkbox') v = el.checked ? '1' : '0';
      else if (CODES[PARAMS[key]]) { for (var c in CODES[PARAMS[key]]) if (CODES[PARAMS[key]][c] === el.value) v = c; }
      else v = String(el.value).replace(',', '.');
      if (v !== undefined && v !== '') parts.push(key + '=' + encodeURIComponent(v));
    }
    var url = window.location.href.split('#')[0].split('?')[0];
    return url + '?' + parts.join('&') + '#calculator';
  }

  var SEGMENTS = {
    source: [
      { key: 'direct', label: 'Din panouri, direct', cls: 'bg-ember-300' },
      { key: 'compensated', label: 'Compensat în aceeași lună', cls: 'bg-ice-300' },
      { key: 'bought', label: 'Cumpărat din rețea', cls: 'bg-ice-800 dark:bg-ice-600' }
    ],
    use: [
      { key: 'base', label: 'Casa (lumină, electrocasnice)', cls: 'bg-ice-200 dark:bg-ice-700' },
      { key: 'heat', label: 'Încălzire', cls: 'bg-ember-400' },
      { key: 'cool', label: 'Răcire', cls: 'bg-ice-500' }
    ]
  };
  var SURPLUS = { key: 'surplus', label: 'Surplus trimis în rețea, plătit în bani', cls: 'bg-emerald-400' };
  var CHART_PX = 220;

  function buildChart(el) {
    var cols = [];
    el.innerHTML = '';
    el.className += ' flex items-stretch gap-1 sm:gap-2';
    for (var i = 0; i < 12; i++) {
      var col = document.createElement('div');
      col.className = 'flex-1 min-w-0 flex flex-col items-stretch';
      var up = document.createElement('div');
      up.className = 'flex flex-col-reverse justify-start overflow-hidden rounded-t-md';
      var down = document.createElement('div');
      down.className = 'flex flex-col overflow-hidden rounded-b-md border-t border-ice-900/30 dark:border-ice-100/30';
      var label = document.createElement('div');
      label.className = 'mt-1 text-center text-[10px] sm:text-xs text-ice-900/70 dark:text-ice-100/70';
      label.textContent = E.MONTHS[i];
      var segs = {};
      var all = SEGMENTS.source.concat(SEGMENTS.use);
      for (var s = 0; s < all.length; s++) {
        var seg = document.createElement('div');
        seg.className = 'calc-seg ' + all[s].cls;
        seg.style.height = '0px';
        up.appendChild(seg);
        segs[all[s].key + (s < 3 ? '' : '_use')] = seg;
      }
      var sur = document.createElement('div');
      sur.className = 'calc-seg ' + SURPLUS.cls;
      sur.style.height = '0px';
      down.appendChild(sur);
      segs.surplus = sur;
      col.appendChild(up); col.appendChild(down); col.appendChild(label);
      el.appendChild(col);
      cols.push({ el: col, up: up, down: down, segs: segs });
    }
    return cols;
  }

  function initCost(box) {
    var form = box.querySelector('form');
    var cfg = JSON.parse(box.getAttribute('data-config') || '{}');
    var out = function (k) { return box.querySelector('[data-out="' + k + '"]'); };
    var used = once(function () { track('calculator_use', { calculator: 'cost_incalzire' }); });
    var defaults = { pel: cfg.pel, pgas: cfg.pgas, pact: cfg.active, psur: cfg.surplus, base: cfg.base };
    for (var d in defaults) if (form.elements[d] && !form.elements[d].value) form.elements[d].value = defaults[d];
    readParams(form);

    var cols = buildChart(out('chart'));
    var view = null, sys = 'aa', state = null;
    var viewBtns = box.querySelectorAll('[data-view]'), sysBtns = box.querySelectorAll('[data-sys]');

    function inputs() {
      var area = num(form, 'area', 100);
      var ins = form.elements.insulation.value;
      return {
        area: area, ins: ins,
        demand: num(form, 'demand', 0) || area * cfg.demand[ins],
        kwp: num(form, 'kwp', 0), base: num(form, 'base', cfg.base),
        scopAw: form.elements.emitter.value === 'floor' ? cfg.scop.airWaterFloor : cfg.scop.airWaterRadiators,
        cool: form.elements.cooling.checked ? area * cfg.coolPerM2 / cfg.seer : 0,
        p: { el: num(form, 'pel', cfg.pel), active: num(form, 'pact', cfg.active), surplus: num(form, 'psur', cfg.surplus) },
        pgas: num(form, 'pgas', cfg.pgas)
      };
    }

    function update() {
      var x = inputs();
      var cool = E.spread(x.cool, E.COOL_SHARE);
      var none = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      var heats = {
        aa: E.heatPumpMonthly(x.demand, cfg.scop.airAir),
        aw: E.heatPumpMonthly(x.demand, x.scopAw),
        el: E.spread(x.demand, E.HEAT_SHARE)
      };
      var ref = E.bill(E.balance({ base: x.base, heat: none, cool: cool, kwp: x.kwp }), x.p);
      var refNoPv = E.bill(E.balance({ base: x.base, heat: none, cool: cool, kwp: 0 }), x.p);
      var rows = {}, costs = {}, costsNoPv = {};
      for (var k in heats) {
        rows[k] = E.balance({ base: x.base, heat: heats[k], cool: cool, kwp: x.kwp });
        costs[k] = E.bill(rows[k], x.p) - ref;
        costsNoPv[k] = E.bill(E.balance({ base: x.base, heat: heats[k], cool: cool, kwp: 0 }), x.p) - refNoPv;
      }
      costs.gas = (x.demand / cfg.gasEff) * x.pgas;
      state = { x: x, rows: rows, costs: costs };

      // Yearly comparison
      var max = 0, min = Infinity, best = null, key;
      for (key in costs) {
        if (costs[key] > max) max = costs[key];
        if (costs[key] < min) { min = costs[key]; best = key; }
      }
      out('demand').textContent = fmt(round(x.demand, 100));
      for (key in costs) {
        out(key).textContent = fmt(round(costs[key], 10)) + ' lei';
        box.querySelector('[data-row="' + key + '"] .calc-bar').style.width = (max ? Math.max(2, 100 * costs[key] / max) : 0) + '%';
      }
      var names = { aa: 'aerul condiționat inverter (aer-aer)', aw: 'pompa de căldură aer-apă', gas: 'centrala pe gaz', el: 'încălzirea electrică directă' };
      var saveVsGas = costs.gas - costs.aa;
      var pvNote = x.kwp > 0
        ? ' Cu panourile de ' + fmt(x.kwp, x.kwp % 1 ? 1 : 0) + ' kWp, încălzirea cu aer-aer scade de la ~' + fmt(round(costsNoPv.aa, 10)) +
          ' la ~' + fmt(round(costs.aa, 10)) + ' lei: iarna panourile produc puțin, iar surplusul de vară se plătește separat, nu se mută în iarnă.'
        : '';
      out('advice').textContent = 'Cel mai ieftin la aceste prețuri: ' + names[best] + '. ' +
        (saveVsGas > 0
          ? 'Față de centrala pe gaz, aer-aer economisește aproximativ ' + fmt(round(saveVsGas, 10)) + ' lei pe an.'
          : 'La prețul plafonat al gazului, centrala iese mai ieftin la consum; diferența se schimbă dacă prețul gazului crește.') +
        pvNote + ' Investiția și întreținerea nu sunt incluse.';

      if (!view) setView(x.kwp > 0 ? 'source' : 'use', true);
      drawChart();
    }

    function drawChart() {
      var r = state.rows[sys], x = state.x, i, s;
      var segs = SEGMENTS[view];
      var maxUp = 0, maxDown = 0;
      for (i = 0; i < 12; i++) {
        if (r[i].load > maxUp) maxUp = r[i].load;
        if (view === 'source' && r[i].surplus > maxDown) maxDown = r[i].surplus;
      }
      var scale = CHART_PX / Math.max(1, maxUp + maxDown);
      for (i = 0; i < 12; i++) {
        var c = cols[i], m = r[i];
        c.up.style.height = Math.round(maxUp * scale) + 'px';
        c.down.style.height = Math.round(maxDown * scale) + 'px';
        var all = SEGMENTS.source.concat(SEGMENTS.use);
        for (s = 0; s < all.length; s++) {
          var id = all[s].key + (s < 3 ? '' : '_use');
          var on = (view === 'source') === (s < 3);
          c.segs[id].style.height = on ? Math.max(0, m[all[s].key] * scale) + 'px' : '0px';
        }
        c.segs.surplus.style.height = view === 'source' ? Math.max(0, m.surplus * scale) + 'px' : '0px';
        c.el.title = E.MONTHS[i] + ': consum ' + fmt(m.load) + ' kWh' +
          (x.kwp > 0 ? '; panouri ' + fmt(m.pv) + ' kWh; direct ' + fmt(m.direct) + ', compensat ' + fmt(m.compensated) +
            ', cumpărat ' + fmt(m.bought) + ', surplus ' + fmt(m.surplus) + ' kWh' : '; încălzire ' + fmt(m.heat) + ' kWh');
      }
      // Legend
      var legend = out('legend'), items = segs.concat(view === 'source' ? [SURPLUS] : []), html = '';
      for (s = 0; s < items.length; s++) {
        html += '<li class="flex items-center gap-1.5"><span class="inline-block w-3 h-3 rounded-sm ' + items[s].cls + '"></span>' + items[s].label + '</li>';
      }
      legend.innerHTML = html;
      // Seasons
      var W = [0, 1, 2, 9, 10, 11], S = [3, 4, 5, 6, 7, 8];
      function agg(idx, k) { var t = 0; for (var j = 0; j < idx.length; j++) t += r[idx[j]][k]; return t; }
      function season(idx) {
        var load = agg(idx, 'load'), pvUsed = agg(idx, 'direct') + agg(idx, 'compensated');
        if (x.kwp <= 0) {
          var parts = [];
          if (agg(idx, 'heat') >= 5) parts.push('încălzirea ~' + fmt(round(agg(idx, 'heat'), 10)) + ' kWh');
          if (agg(idx, 'cool') >= 5) parts.push('răcirea ~' + fmt(round(agg(idx, 'cool'), 10)) + ' kWh');
          return 'Consumi ~' + fmt(round(load, 10)) + ' kWh, tot din rețea' + (parts.length ? ', din care ' + parts.join(' și ') : '') + '.';
        }
        var txt = 'Consumi ~' + fmt(round(load, 10)) + ' kWh; panourile acoperă ~' + fmt(load ? Math.round(100 * pvUsed / load) : 0) +
          '% (direct sau compensat în aceeași lună); cumperi din rețea ~' + fmt(round(agg(idx, 'bought'), 10)) + ' kWh.';
        var sur = agg(idx, 'surplus');
        if (sur > 1) txt += ' Surplus ~' + fmt(round(sur, 10)) + ' kWh, plătit cu ~' + fmt(round(sur * x.p.surplus, 10)) + ' lei.';
        return txt;
      }
      out('winter').textContent = season(W);
      out('summer').textContent = season(S);
      out('chart').setAttribute('aria-label', 'Consum lunar de curent. Iarna: ' + season(W) + ' Vara: ' + season(S));
    }

    function setView(v, silent) {
      view = v;
      for (var i = 0; i < viewBtns.length; i++) viewBtns[i].setAttribute('aria-pressed', viewBtns[i].getAttribute('data-view') === v ? 'true' : 'false');
      if (!silent) drawChart();
    }
    for (var i = 0; i < viewBtns.length; i++) viewBtns[i].addEventListener('click', function () { setView(this.getAttribute('data-view')); used(); });
    for (var j = 0; j < sysBtns.length; j++) sysBtns[j].addEventListener('click', function () {
      sys = this.getAttribute('data-sys');
      for (var k = 0; k < sysBtns.length; k++) sysBtns[k].setAttribute('aria-pressed', sysBtns[k] === this ? 'true' : 'false');
      drawChart(); used();
    });
    var kwpBefore = num(form, 'kwp', 0);
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    function onInput() {
      var kwp = num(form, 'kwp', 0);
      if ((kwp > 0) !== (kwpBefore > 0)) view = null; // switch to the view that fits
      kwpBefore = kwp;
      update(); used();
    }
    form.addEventListener('input', onInput);
    form.addEventListener('change', onInput);
    update();

    wireActions(box, 'cost_incalzire', function () {
      var x = state.x, c = state.costs;
      return {
        link: buildLink(form),
        subject: (box.getAttribute('data-subject') || 'Cerere ofertă') + ' (' + fmt(x.area) + ' mp)',
        text: 'Am folosit calculatorul de costuri de pe caloric.ro.\nCasă: ' + fmt(x.area) + ' mp, izolație ' +
          optionText(form.elements.insulation) + ', ~' + fmt(round(x.demand, 100)) + ' kWh de căldură pe an' +
          (x.kwp > 0 ? ', panouri ' + fmt(x.kwp, x.kwp % 1 ? 1 : 0) + ' kWp' : '') + '.\nCost estimat al încălzirii pe an: aer-aer ~' +
          fmt(round(c.aa, 10)) + ' lei, aer-apă ~' + fmt(round(c.aw, 10)) + ' lei, gaz ~' + fmt(round(c.gas, 10)) + ' lei.'
      };
    });
  }

  // ---- Efficiency vs outdoor temperature (illustration) ------------------
  // Certified points of one unit (partials/calc-cop.njk); straight lines
  // between them, as on the chart.
  function initCop(box) {
    var pts = JSON.parse(box.getAttribute('data-points') || '[]');
    var g = JSON.parse(box.getAttribute('data-geom') || '[640,260,48,16,16,36]');
    var W = g[0], H = g[1], L = g[2], R = g[3], T = g[4], B = g[5];
    var ui = box.querySelector('[data-interactive]');
    var range = box.querySelector('input[name="temp"]');
    var marker = box.querySelector('[data-marker]');
    if (!ui || !range || !marker || pts.length < 2) return;
    var mline = marker.querySelector('[data-mline]'), mdot = marker.querySelector('[data-mdot]');
    var out = function (k) { return box.querySelector('[data-out="' + k + '"]'); };
    var bar = box.querySelector('[data-bar="cop"]');
    var used = once(function () { track('calculator_use', { calculator: 'eficienta_ger' }); });
    ui.className = ui.className.replace(/\bhidden\b/, '');
    marker.setAttribute('class', '');
    function copAt(t) {
      if (t <= pts[0][0]) return pts[0][1];
      for (var i = 1; i < pts.length; i++) {
        if (t <= pts[i][0]) {
          var a = pts[i - 1], b = pts[i];
          return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]);
        }
      }
      return pts[pts.length - 1][1];
    }
    function update() {
      var t = parseInt(range.value, 10), cop = copAt(t);
      var x = L + (t + 20) / 32 * (W - L - R), y = T + (8 - cop) / 8 * (H - T - B);
      mline.setAttribute('x1', x); mline.setAttribute('x2', x);
      mdot.setAttribute('cx', x); mdot.setAttribute('cy', y);
      out('temp').textContent = fmt(t);
      out('cop').textContent = fmt(cop, 1);
      bar.style.width = Math.min(100, cop / 8 * 100) + '%';
      out('note').textContent = 'La ' + fmt(t) + '°C, pentru 1 kWh de curent primești ~' + fmt(cop, 1) +
        ' kWh de căldură, de ' + fmt(cop, 1) + ' ori mai mult decât de la un calorifer electric. ' +
        (t <= -7 ? 'Pe ger aparatul merge aproape la maxim și eficiența scade, dar rămâne mult peste încălzirea electrică directă.'
          : (t >= 7 ? 'În zilele blânde merge la putere mică, de aceea eficiența e atât de mare.'
            : 'Asta e zona în care stă cea mai mare parte a iernii noastre.'));
    }
    range.addEventListener('input', function () { update(); used(); });
    update();
  }

  var boxes = document.querySelectorAll('[data-calc]');
  for (var b = 0; b < boxes.length; b++) {
    var type = boxes[b].getAttribute('data-calc');
    if (type === 'btu' && E) initBtu(boxes[b]);
    else if (type === 'cost' && E) initCost(boxes[b]);
    else if (type === 'cop') initCop(boxes[b]);
  }
})();
