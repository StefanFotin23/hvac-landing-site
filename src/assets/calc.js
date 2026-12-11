/* Calculators and illustrations for caloric.ro — 2026-12-10 (cycle 3).
 *
 * Loaded only on pages whose front matter sets `calculator` (base.njk), after
 * assets/energy-model.js, which holds the maths (checked by tests/). Markup:
 * partials/calc-btu.njk (room power, kW), calc-consum.njk (heating consumption),
 * calc-pv.njk (panels and consumption, month by month), calc-cop.njk
 * (efficiency vs outdoor temperature) and calc-actions.njk (send buttons).
 * Nothing is sent anywhere unless the visitor presses WhatsApp or the form.
 * ES5 on purpose (same browser policy as site.js).
 */
(function () {
  'use strict';
  var E = window.CaloricEnergy || null;

  function num(form, name, fallback) {
    var el = form.elements[name];
    if (!el || String(el.value) === '') return fallback;
    var v = parseFloat(String(el.value).replace(',', '.'));
    return isFinite(v) && v >= 0 ? v : fallback;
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
  function outFn(box) { return function (k) { return box.querySelector('[data-out="' + k + '"]'); }; }
  function kw(n) { return fmt(n, n % 1 ? 1 : 0); }

  // ---- Link parameters (shareable results) --------------------------------
  // params: { short name in the URL: form field name }; codes: { field: { short: value } }
  function readParams(form, params, codes) {
    var q = window.location.search.replace(/^\?/, '').split('&'), any = false;
    for (var i = 0; i < q.length; i++) {
      var kv = q[i].split('='), name = params[kv[0]];
      if (!name || !form.elements[name] || kv.length < 2) continue;
      var v = decodeURIComponent(kv[1]), el = form.elements[name];
      if (el.type === 'checkbox') el.checked = v === '1';
      else if (codes && codes[name]) { if (codes[name][v]) el.value = codes[name][v]; }
      else if (/^\d+([.,]\d+)?$/.test(v)) el.value = v.replace(',', '.');
      any = true;
    }
    return any;
  }
  function buildLink(form, params, codes) {
    var parts = [];
    for (var key in params) {
      var name = params[key], el = form.elements[name], v;
      if (!el) continue;
      if (el.type === 'checkbox') v = el.checked ? '1' : '0';
      else if (codes && codes[name]) { for (var c in codes[name]) if (codes[name][c] === el.value) v = c; }
      else v = String(el.value).replace(',', '.');
      if (v !== undefined && v !== '') parts.push(key + '=' + encodeURIComponent(v));
    }
    return window.location.href.split('#')[0].split('?')[0] + '?' + parts.join('&') + '#calculator';
  }

  // ---- Sending the result (WhatsApp or the contact form) -----------------
  // We do not make offers on the page: the visitor sends us what they
  // entered. The form gets a subject and a prefilled message; the phone
  // number is theirs to add (the field gets the focus).
  // Only the digits of the number are taken from data-wa (site.whatsappHref)
  // and the address is always built on https://wa.me/, so nothing read from
  // the page can turn the link into something else (CodeQL xss-through-dom).
  function waHref(box, text) {
    var phone = (box.getAttribute('data-wa') || '').replace(/\D/g, '');
    return 'https://wa.me/' + phone + '?text=' + encodeURIComponent(text);
  }
  function fillForm(subject, message) {
    var form = document.getElementById('quote-form');
    if (!form) return false;
    var subj = form.querySelector('[name="subject"]'), msg = form.querySelector('[name="problem"]');
    if (subj) subj.value = subject;
    if (msg) msg.value = message;
    var target = document.getElementById('contact');
    if (target && target.scrollIntoView) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(function () {
      var first = form.querySelector('[name="firstname"]'), phone = form.querySelector('[name="phone"]');
      var el = first && !first.value ? first : phone;
      if (el) { try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } }
    }, 700);
    return true;
  }
  // summary(): { text, subject, link? }
  function wireActions(box, calcName, summary) {
    var row = box.querySelector('[data-actions]');
    if (!row) return;
    var copied = row.querySelector('[data-out="copied"]');
    var wa = row.querySelector('[data-act="wa"]'), formLink = row.querySelector('[data-act="form"]');
    var linkBtn = row.querySelector('[data-act="link"]');
    if (wa) wa.addEventListener('click', function () {
      var s = summary();
      wa.href = waHref(box, 'Bună ziua! ' + s.text + (s.link ? '\nRezultatul: ' + s.link : ''));
      track('calculator_send', { calculator: calcName, method: 'whatsapp' });
    });
    if (formLink) formLink.addEventListener('click', function (e) {
      var s = summary();
      if (fillForm(s.subject, s.text + (s.link ? '\nRezultatul: ' + s.link : '') + '\nVă rog să mă contactați.')) e.preventDefault();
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

  // ---- Bar chart: 12 months, side-by-side columns, stacked up, one down ---
  // spec: { cols: [[{ key, cls }...], ...], down: { key, cls, col } | null }
  var CHART_PX = 220;
  function buildChart(el, spec) {
    var months = [];
    el.innerHTML = '';
    el.className += ' flex items-stretch gap-1 sm:gap-2';
    for (var i = 0; i < 12; i++) {
      var month = document.createElement('div');
      month.className = 'flex-1 min-w-0 flex flex-col';
      var row = document.createElement('div');
      row.className = 'flex items-stretch gap-px';
      var cols = [];
      for (var c = 0; c < spec.cols.length; c++) {
        var col = document.createElement('div');
        col.className = 'flex-1 min-w-0 flex flex-col';
        var up = document.createElement('div');
        up.className = 'flex flex-col-reverse overflow-hidden rounded-t-sm';
        var down = document.createElement('div');
        down.className = 'flex flex-col overflow-hidden rounded-b-sm border-t border-ice-900/30 dark:border-ice-100/30';
        var segs = {};
        for (var s = 0; s < spec.cols[c].length; s++) {
          var seg = document.createElement('div');
          seg.className = 'calc-seg ' + spec.cols[c][s].cls;
          seg.style.height = '0px';
          up.appendChild(seg);
          segs[spec.cols[c][s].key] = seg;
        }
        if (spec.down && spec.down.col === c) {
          var d = document.createElement('div');
          d.className = 'calc-seg ' + spec.down.cls;
          d.style.height = '0px';
          down.appendChild(d);
          segs[spec.down.key] = d;
        }
        col.appendChild(up); col.appendChild(down); row.appendChild(col);
        cols.push({ up: up, down: down, segs: segs });
      }
      var label = document.createElement('div');
      label.className = 'mt-1 text-center text-[10px] sm:text-xs text-ice-900/70 dark:text-ice-100/70';
      label.textContent = E ? E.MONTHS[i] : String(i + 1);
      month.appendChild(row); month.appendChild(label);
      el.appendChild(month);
      months.push({ el: month, cols: cols });
    }
    return months;
  }
  function drawChart(months, spec, rows, title) {
    var maxUp = 0, maxDown = 0, i, c, s;
    for (i = 0; i < 12; i++) {
      for (c = 0; c < spec.cols.length; c++) {
        var t = 0;
        for (s = 0; s < spec.cols[c].length; s++) t += rows[i][spec.cols[c][s].key];
        if (t > maxUp) maxUp = t;
      }
      if (spec.down && rows[i][spec.down.key] > maxDown) maxDown = rows[i][spec.down.key];
    }
    var scale = CHART_PX / Math.max(1, maxUp + maxDown);
    for (i = 0; i < 12; i++) {
      for (c = 0; c < spec.cols.length; c++) {
        var col = months[i].cols[c];
        col.up.style.height = Math.round(maxUp * scale) + 'px';
        col.down.style.height = Math.round(maxDown * scale) + 'px';
        for (s = 0; s < spec.cols[c].length; s++) {
          col.segs[spec.cols[c][s].key].style.height = Math.max(0, rows[i][spec.cols[c][s].key] * scale) + 'px';
        }
        if (spec.down && spec.down.col === c) col.segs[spec.down.key].style.height = Math.max(0, rows[i][spec.down.key] * scale) + 'px';
      }
      months[i].el.title = title(i);
    }
  }
  var WINTER = [0, 1, 2, 9, 10, 11], SUMMER = [3, 4, 5, 6, 7, 8];
  function agg(rows, idx, k) { var t = 0; for (var j = 0; j < idx.length; j++) t += rows[idx[j]][k]; return t; }

  // ---- Room power (kW first, BTU in brackets) ---------------------------
  var BTU = { 2.5: 9000, 3.5: 12000, 5: 18000, 7: 24000 };
  function initBtu(box) {
    var form = box.querySelector('form'), out = outFn(box), bar = box.querySelector('.calc-bar');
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
        out('kw').textContent = kw(r.size);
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
      var res = r.size ? kw(r.size) + ' kW (~' + fmt(BTU[r.size]) + ' BTU)' : 'peste 7 kW';
      return {
        subject: (box.getAttribute('data-subject') || 'Cerere ofertă') + ' (' + fmt(o.area) + ' mp)',
        text: 'Am folosit calculatorul de putere de pe caloric.ro: cameră de ' + fmt(o.area) + ' mp (' +
          optionText(form.elements.room) + '), izolație ' + optionText(form.elements.insulation) +
          (o.heating ? ', și pentru încălzire' : '') + '. Rezultat orientativ: ' + res + '.'
      };
    });
  }

  // ---- Heating consumption (kWh; cost only as an example) ----------------
  // The result is the energy bought in a year for the same heat: kWh of
  // electricity (air-air, air-water, electric heaters) or of gas (boiler).
  // Prices differ by provider, so a cost is shown only in the "example"
  // box, from the prices the visitor types there.
  var COST_PARAMS = { s: 'area', iz: 'insulation', q: 'demand', em: 'emitter', pe: 'pel', pg: 'pgas' };
  var COST_CODES = { insulation: { g: 'good', m: 'medium', p: 'poor' }, emitter: { f: 'floor', r: 'radiators' } };
  var COST_SPEC = { cols: [[{ key: 'kwh', cls: 'bg-ember-400' }]], down: null };
  function initConsum(box) {
    var form = box.querySelector('form'), out = outFn(box);
    var cfg = JSON.parse(box.getAttribute('data-config') || '{}');
    var used = once(function () { track('calculator_use', { calculator: 'consum_incalzire' }); });
    if (!form.elements.pel.value) form.elements.pel.value = cfg.pel;
    if (!form.elements.pgas.value) form.elements.pgas.value = cfg.pgas;
    readParams(form, COST_PARAMS, COST_CODES);
    // A shared link with prices opens the example already expanded.
    if (/[?&]p[eg]=/.test(location.search)) box.querySelector('.calc-example').open = true;
    var months = buildChart(out('chart'), COST_SPEC);
    var sysBtns = box.querySelectorAll('[data-sys]'), sys = 'aa', state = null;
    var unit = { aa: ' kWh curent', aw: ' kWh curent', gas: ' kWh gaz', el: ' kWh curent' };

    function update() {
      var area = num(form, 'area', 100), ins = form.elements.insulation.value;
      var demand = num(form, 'demand', 0) || area * cfg.demand[ins];
      var pel = num(form, 'pel', cfg.pel), pgas = num(form, 'pgas', cfg.pgas);
      var scopAw = form.elements.emitter.value === 'floor' ? cfg.scop.airWaterFloor : cfg.scop.airWaterRadiators;
      var monthly = {
        aa: E.heatPumpMonthly(demand, cfg.scop.airAir),
        aw: E.heatPumpMonthly(demand, scopAw),
        el: E.scale(E.REF.heat, demand)
      };
      var kwh = { aa: E.sum(monthly.aa), aw: E.sum(monthly.aw), gas: demand / cfg.gasEff, el: demand };
      state = { area: area, demand: demand, monthly: monthly, kwh: kwh };

      var max = 0, key;
      for (key in kwh) if (kwh[key] > max) max = kwh[key];
      out('demand').textContent = fmt(round(demand, 100));
      for (key in kwh) {
        out(key).textContent = fmt(round(kwh[key], 10)) + unit[key];
        box.querySelector('[data-row="' + key + '"] .calc-bar').style.width = (max ? Math.max(2, 100 * kwh[key] / max) : 0) + '%';
      }
      out('advice').textContent = 'Pentru aceeași căldură, aerul condiționat inverter folosește de ~' +
        fmt(kwh.el / kwh.aa, 1) + ' ori mai puțină energie decât caloriferele electrice și de ~' +
        fmt(kwh.gas / kwh.aa, 1) + ' ori mai puțină decât centrala pe gaz. Ce plătești depinde de prețurile furnizorului tău.';
      out('example').textContent = 'Exemplu, la prețurile de mai sus: aer-aer ~' + fmt(round(kwh.aa * pel, 10)) +
        ' lei, aer-apă ~' + fmt(round(kwh.aw * pel, 10)) + ' lei, gaz ~' + fmt(round(kwh.gas * pgas, 10)) +
        ' lei, calorifere electrice ~' + fmt(round(kwh.el * pel, 10)) + ' lei pe an.';
      draw();
    }
    function draw() {
      var m = state.monthly[sys], rows = [], i;
      for (i = 0; i < 12; i++) rows.push({ kwh: m[i] });
      drawChart(months, COST_SPEC, rows, function (j) { return E.MONTHS[j] + ': ' + fmt(m[j]) + ' kWh'; });
      var w = agg(rows, WINTER, 'kwh'), s = agg(rows, SUMMER, 'kwh');
      out('winter').textContent = '~' + fmt(round(w, 10)) + ' kWh de curent pentru încălzire. Cel mai mult în ianuarie.';
      out('summer').textContent = s > 1 ? '~' + fmt(round(s, 10)) + ' kWh, doar în aprilie, la sfârșitul sezonului.' : 'Fără încălzire.';
      out('chart').setAttribute('aria-label', 'Curent pentru încălzire pe luni: iarna ~' + fmt(round(w, 10)) + ' kWh, vara ~' + fmt(round(s, 10)) + ' kWh.');
    }
    for (var j = 0; j < sysBtns.length; j++) sysBtns[j].addEventListener('click', function () {
      sys = this.getAttribute('data-sys');
      for (var k = 0; k < sysBtns.length; k++) sysBtns[k].setAttribute('aria-pressed', sysBtns[k] === this ? 'true' : 'false');
      draw(); used();
    });
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    form.addEventListener('input', function () { update(); used(); });
    form.addEventListener('change', function () { update(); used(); });
    update();
    wireActions(box, 'consum_incalzire', function () {
      var k = state.kwh;
      return {
        link: buildLink(form, COST_PARAMS, COST_CODES),
        subject: (box.getAttribute('data-subject') || 'Cerere ofertă') + ' (' + fmt(state.area) + ' mp)',
        text: 'Am folosit calculatorul de consum de pe caloric.ro.\nCasă: ' + fmt(state.area) + ' mp, izolație ' +
          optionText(form.elements.insulation) + ', ~' + fmt(round(state.demand, 100)) + ' kWh de căldură pe an.\n' +
          'Energie pe an: aer-aer ~' + fmt(round(k.aa, 10)) + ' kWh curent, aer-apă ~' + fmt(round(k.aw, 10)) +
          ' kWh curent, gaz ~' + fmt(round(k.gas, 10)) + ' kWh gaz.'
      };
    });
  }

  // ---- Panels and consumption, month by month (kWh only) ----------------
  var PV_PARAMS = { kw: 'kw', bat: 'bat', b: 'b', h: 'h', c: 'c' };
  var PV_FIELDS = ['kw', 'bat', 'b', 'h', 'c'];
  var PV_SPEC = {
    cols: [
      [{ key: 'pv', cls: 'bg-amber-400' }],
      [{ key: 'direct', cls: 'bg-ember-300' }, { key: 'battery', cls: 'bg-amber-200' }, { key: 'imported', cls: 'bg-ice-800 dark:bg-ice-500' }]
    ],
    down: { key: 'exported', cls: 'bg-emerald-400', col: 0 }
  };
  function initPv(box) {
    var form = box.querySelector('form'), out = outFn(box);
    var used = once(function () { track('calculator_use', { calculator: 'panouri' }); });
    var presets = box.querySelectorAll('[data-preset]');
    readParams(form, PV_PARAMS);
    var months = buildChart(out('chart'), PV_SPEC), state = null;

    function markPreset() {
      var now = [];
      for (var i = 0; i < PV_FIELDS.length; i++) now.push(String(Number(form.elements[PV_FIELDS[i]].value)));
      for (var p = 0; p < presets.length; p++) {
        presets[p].setAttribute('aria-pressed', presets[p].getAttribute('data-preset') === now.join(',') ? 'true' : 'false');
      }
    }
    function update() {
      var o = { kwp: num(form, 'kw', 16), battery: num(form, 'bat', 0), base: num(form, 'b', 0), heat: num(form, 'h', 0), cool: num(form, 'c', 0) };
      out('kw').textContent = kw(o.kwp); out('bat').textContent = fmt(o.battery);
      out('b').textContent = fmt(o.base); out('h').textContent = fmt(o.heat); out('c').textContent = fmt(o.cool);
      var rows = E.solar(o), t = E.totals(rows);
      state = { o: o, rows: rows, t: t };
      out('pv').textContent = fmt(round(t.pv, 10));
      out('load').textContent = fmt(round(t.load, 10));
      out('fromPanels').textContent = fmt(round(t.fromPanels, 10));
      out('directPct').textContent = t.load ? fmt(Math.round(100 * t.fromPanels / t.load)) + '% din consum' +
        (o.battery > 0 ? ', din care ~' + fmt(round(t.battery, 10)) + ' kWh prin baterie' : '') : '';
      out('exported').textContent = fmt(round(t.exported, 10));
      out('imported').textContent = fmt(round(t.imported, 10));
      drawChart(months, PV_SPEC, rows, function (i) {
        var r = rows[i];
        return E.MONTHS[i] + ': produs ' + fmt(r.pv) + ' kWh, consumat ' + fmt(r.load) + ' kWh (direct din panouri ' + fmt(r.direct) +
          ', din baterie ' + fmt(r.battery) + ', din rețea ' + fmt(r.imported) + '), trimis în rețea ' + fmt(r.exported) + ' kWh';
      });
      function season(idx) {
        var load = agg(rows, idx, 'load'), fp = agg(rows, idx, 'fromPanels');
        return 'Panourile produc ~' + fmt(round(agg(rows, idx, 'pv'), 10)) + ' kWh, casa consumă ~' + fmt(round(load, 10)) +
          ' kWh. Din panouri (direct și prin baterie): ~' + fmt(round(fp, 10)) + ' kWh (' + fmt(load ? Math.round(100 * fp / load) : 0) +
          '%); din rețea: ~' + fmt(round(agg(rows, idx, 'imported'), 10)) + ' kWh; în rețea: ~' + fmt(round(agg(rows, idx, 'exported'), 10)) + ' kWh.';
      }
      out('winter').textContent = season(WINTER);
      out('summer').textContent = season(SUMMER);
      out('chart').setAttribute('aria-label', 'Producție și consum pe luni. Iarna: ' + season(WINTER) + ' Vara: ' + season(SUMMER));
      markPreset();
    }
    for (var p = 0; p < presets.length; p++) presets[p].addEventListener('click', function () {
      var v = this.getAttribute('data-preset').split(',');
      for (var i = 0; i < PV_FIELDS.length; i++) form.elements[PV_FIELDS[i]].value = v[i];
      update(); used();
    });
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    form.addEventListener('input', function () { update(); used(); });
    update();
    wireActions(box, 'panouri', function () {
      var o = state.o, t = state.t;
      return {
        link: buildLink(form, PV_PARAMS),
        subject: (box.getAttribute('data-subject') || 'Cerere ofertă') + ' (' + kw(o.kwp) + ' kW)',
        text: 'Am folosit simulatorul de panouri de pe caloric.ro: ' + kw(o.kwp) + ' kW de panouri, baterie ' + fmt(o.battery) +
          ' kWh, consumul casei ' + fmt(o.base) + ' kWh/an, încălzire ' + fmt(o.heat) + ' kWh/an, răcire ' + fmt(o.cool) + ' kWh/an.\n' +
          'Rezultat orientativ pe an: produs ~' + fmt(round(t.pv, 100)) + ' kWh, din panouri ~' + fmt(round(t.fromPanels, 100)) +
          ' kWh, din rețea ~' + fmt(round(t.imported, 100)) + ' kWh, în rețea ~' + fmt(round(t.exported, 100)) + ' kWh.'
      };
    });
  }

  // ---- Efficiency vs outdoor temperature (illustration) ------------------
  // partials/calc-cop.njk: series of [°C, COP] points from the data sheets;
  // straight lines between points, nothing outside them.
  function initCop(box) {
    var series = JSON.parse(box.getAttribute('data-series') || '[]');
    var g = JSON.parse(box.getAttribute('data-geom') || '[]');
    var W = g[0], H = g[1], L = g[2], R = g[3], T = g[4], B = g[5], TMIN = g[6], TMAX = g[7], CMAX = g[8];
    var ui = box.querySelector('[data-interactive]'), range = box.querySelector('input[name="temp"]');
    var marker = box.querySelector('[data-marker]');
    if (!ui || !range || !marker || !series.length) return;
    var out = outFn(box), mline = marker.querySelector('[data-mline]');
    var used = once(function () { track('calculator_use', { calculator: 'eficienta_ger' }); });
    ui.className = ui.className.replace(/\bhidden\b/, '');
    marker.setAttribute('class', '');
    function at(points, t) {
      if (points.length === 1) return Math.abs(points[0][0] - t) < 0.5 ? points[0][1] : null;
      if (t < points[0][0] || t > points[points.length - 1][0]) return null;
      for (var i = 1; i < points.length; i++) {
        if (t <= points[i][0]) {
          var a = points[i - 1], b = points[i];
          return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]);
        }
      }
      return null;
    }
    function x(t) { return L + (t - TMIN) / (TMAX - TMIN) * (W - L - R); }
    function y(c) { return T + (CMAX - c) / CMAX * (H - T - B); }
    function update() {
      var t = parseInt(range.value, 10), vals = {};
      mline.setAttribute('x1', x(t)); mline.setAttribute('x2', x(t));
      out('temp').textContent = (t > 0 ? '+' : '') + fmt(t);
      for (var i = 0; i < series.length; i++) {
        var s = series[i], v = at(s.points, t), dot = marker.querySelector('[data-dot="' + s.id + '"]');
        vals[s.id] = v;
        box.querySelector('[data-val="' + s.id + '"]').textContent = v === null ? '–' : fmt(v, 2);
        box.querySelector('[data-bar="' + s.id + '"]').style.width = v === null ? '0' : Math.min(100, v / CMAX * 100) + '%';
        if (v === null) dot.setAttribute('visibility', 'hidden');
        else { dot.setAttribute('visibility', 'visible'); dot.setAttribute('cx', x(t)); dot.setAttribute('cy', y(v)); }
      }
      var note = 'La ' + (t > 0 ? '+' : '') + fmt(t) + '°C: ';
      if (vals.aa !== null) note += 'aerul condiționat dă ~' + fmt(vals.aa, 1) + ' kWh de căldură pentru 1 kWh de curent, de ' + fmt(vals.aa, 1) + ' ori mai mult decât un calorifer electric. ';
      if (vals.aw35 !== null) note += 'Pompa aer-apă cu pardoseală: ~' + fmt(vals.aw35, 1) + '. ';
      note += t >= 5 ? 'Aproape de punctul nominal din fișe (+7°C), pompele de căldură sunt cele mai eficiente.'
        : (t <= -7 ? 'Pe ger, eficiența scade, dar o pompă de căldură dă în continuare de 2-3 ori mai multă căldură decât un calorifer electric, pentru același curent.'
          : 'Cea mai mare parte a iernii noastre e între -5 și +5°C.');
      out('note').textContent = note;
    }
    range.addEventListener('input', function () { update(); used(); });
    update();
  }

  var boxes = document.querySelectorAll('[data-calc]');
  for (var b = 0; b < boxes.length; b++) {
    var type = boxes[b].getAttribute('data-calc');
    if (type === 'btu' && E) initBtu(boxes[b]);
    else if (type === 'consum' && E) initConsum(boxes[b]);
    else if (type === 'pv' && E) initPv(boxes[b]);
    else if (type === 'cop') initCop(boxes[b]);
  }
})();
