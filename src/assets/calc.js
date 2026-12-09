/* Calculators for caloric.ro — 2026-12-10.
 *
 * Loaded only on pages whose front matter sets `calculator` (base.njk), so
 * the rest of the site carries none of this. Markup: partials/calc-btu.njk
 * and partials/calc-cost.njk; every number shown is recomputed on each
 * input, nothing is sent anywhere. ES5 on purpose (same browser policy as
 * site.js: devices from the last ~8 years).
 */
(function () {
  'use strict';

  function num(form, name, fallback) {
    var el = form.elements[name];
    if (!el) return fallback;
    var v = parseFloat(String(el.value).replace(',', '.'));
    return isFinite(v) && v > 0 ? v : fallback;
  }
  function fmt(n, decimals) {
    return Number(n).toLocaleString('ro-RO', { minimumFractionDigits: decimals || 0, maximumFractionDigits: decimals || 0 });
  }
  function track(name, params) {
    if (typeof window.CaloricTrack === 'function') window.CaloricTrack(name, params);
  }
  function once(fn) {
    var done = false;
    return function () { if (!done) { done = true; fn(); } };
  }

  // ---- BTU ---------------------------------------------------------------
  // Cooling load = room volume x W/m3 by insulation, adjusted for sun and
  // room type, plus ~100 W per person beyond the first. Typical sizing in
  // Romania lands at 90-130 W per m2 for a 2.6 m ceiling. Used for heating
  // as the main source, the need is checked against ~80% of the nominal
  // capacity, since an inverter gives less heat on frosty days.
  var SIZES = [
    { btu: 9000, kw: 2.5 },
    { btu: 12000, kw: 3.5 },
    { btu: 18000, kw: 5.0 },
    { btu: 24000, kw: 7.0 }
  ];
  var W_PER_M3 = { good: 30, medium: 37, poor: 45 };
  var SUN = { shade: 0.9, normal: 1, sunny: 1.15, roof: 1.25 };
  var ROOM_EXTRA_W = { bedroom: 0, living: 0, office: 250, kitchen: 600 };
  var HEAT_W_PER_M2 = { good: 50, medium: 75, poor: 110 };

  function initBtu(box) {
    var form = box.querySelector('form');
    var out = function (k) { return box.querySelector('[data-out="' + k + '"]'); };
    var bar = box.querySelector('.calc-bar');
    var used = once(function () { track('calculator_use', { calculator: 'btu' }); });

    function update() {
      var area = num(form, 'area', 20);
      var height = num(form, 'height', 2.6);
      var people = num(form, 'people', 2);
      var ins = form.elements.insulation.value;
      var cooling = area * height * W_PER_M3[ins] * SUN[form.elements.sun.value] +
        Math.max(0, people - 1) * 100 + ROOM_EXTRA_W[form.elements.room.value];
      var needKw = cooling / 1000;
      var heating = form.elements.heating.checked;
      var heatKw = heating ? area * HEAT_W_PER_M2[ins] * (height / 2.6) / 1000 : 0;

      var pick = null;
      for (var i = 0; i < SIZES.length; i++) {
        var s = SIZES[i];
        if (s.kw >= needKw && (!heating || s.kw * 0.8 >= heatKw)) { pick = s; break; }
      }
      out('detail').textContent = 'Necesar estimat la răcire: aproximativ ' + fmt(needKw, 1) + ' kW' +
        (heating ? '; la încălzire, pe ger: aproximativ ' + fmt(heatKw, 1) + ' kW.' : '.');
      if (pick) {
        out('btu').textContent = fmt(pick.btu);
        bar.style.width = Math.min(100, 12 + 88 * (SIZES.indexOf(pick) / (SIZES.length - 1))) + '%';
        out('advice').textContent = pick.btu >= 18000
          ? 'Pentru puteri mari merită luate în calcul și două aparate mai mici sau un sistem multi-split: căldura și răcoarea se distribuie mai uniform.'
          : (heating ? 'Am ales cu rezervă pentru iarnă. Pentru încălzire, o unitate de tip consolă (montată jos) încălzește mai uniform.' : 'Un aparat inverter de această putere va merge liniștit, fără să stea mereu la maxim.');
      } else {
        out('btu').textContent = '24.000+';
        bar.style.width = '100%';
        out('advice').textContent = 'Necesarul depășește un singur aparat de perete. Recomandăm un sistem multi-split, mai multe aparate sau o soluție de tip casetă/duct; te ajutăm la vizită.';
      }
    }
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    form.addEventListener('input', function () { update(); used(); });
    form.addEventListener('change', function () { update(); used(); });
    update();
  }

  // ---- Heating cost --------------------------------------------------------
  function initCost(box) {
    var form = box.querySelector('form');
    var cfg = JSON.parse(box.getAttribute('data-config') || '{}');
    var out = function (k) { return box.querySelector('[data-out="' + k + '"]'); };
    var used = once(function () { track('calculator_use', { calculator: 'cost_incalzire' }); });
    if (!form.elements.pel.value) form.elements.pel.value = box.getAttribute('data-price-el');
    if (!form.elements.pgas.value) form.elements.pgas.value = box.getAttribute('data-price-gas');

    function update() {
      var area = num(form, 'area', 100);
      var ins = form.elements.insulation.value;
      var demand = num(form, 'demand', 0) || area * cfg.demand[ins];
      var pel = num(form, 'pel', cfg.pel);
      var pgas = num(form, 'pgas', cfg.pgas);
      var pv = Math.max(0, parseFloat(form.elements.pv.value) || 0);
      var scopAw = form.elements.emitter.value === 'floor' ? cfg.scop.airWaterFloor : cfg.scop.airWaterRadiators;

      function elCost(kwh) { return Math.max(0, kwh - pv) * pel; }
      var rows = {
        aa: { kwh: demand / cfg.scop.airAir, cost: elCost(demand / cfg.scop.airAir), unit: 'curent' },
        aw: { kwh: demand / scopAw, cost: elCost(demand / scopAw), unit: 'curent' },
        gas: { kwh: demand / cfg.gasEff, cost: (demand / cfg.gasEff) * pgas, unit: 'gaz' },
        el: { kwh: demand, cost: elCost(demand), unit: 'curent' }
      };
      var max = 0, min = Infinity, best = null;
      for (var k in rows) {
        if (rows[k].cost > max) max = rows[k].cost;
        if (rows[k].cost < min) { min = rows[k].cost; best = k; }
      }
      out('demand').textContent = fmt(Math.round(demand / 100) * 100);
      for (var key in rows) {
        var r = rows[key];
        out(key).textContent = fmt(Math.round(r.cost / 10) * 10) + ' lei';
        out(key).setAttribute('title', fmt(Math.round(r.kwh)) + ' kWh ' + r.unit + ' pe an');
        box.querySelector('[data-row="' + key + '"] .calc-bar').style.width = (max ? Math.max(2, 100 * r.cost / max) : 0) + '%';
      }
      var names = { aa: 'aerul condiționat inverter (aer-aer)', aw: 'pompa de căldură aer-apă', gas: 'centrala pe gaz', el: 'încălzirea electrică directă' };
      var saveVsGas = rows.gas.cost - rows.aa.cost;
      out('advice').textContent = 'Cel mai ieftin la aceste prețuri: ' + names[best] + '. ' +
        (saveVsGas > 0
          ? 'Față de centrala pe gaz, aer-aer economisește aproximativ ' + fmt(Math.round(saveVsGas / 10) * 10) + ' lei pe an.'
          : 'La prețul plafonat al gazului, centrala iese mai ieftin la consum; diferența se schimbă dacă ai panouri fotovoltaice sau dacă prețul gazului crește.') +
        ' Investiția și întreținerea nu sunt incluse.';
    }
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    form.addEventListener('input', function () { update(); used(); });
    form.addEventListener('change', function () { update(); used(); });
    update();
  }

  var boxes = document.querySelectorAll('[data-calc]');
  for (var i = 0; i < boxes.length; i++) {
    var type = boxes[i].getAttribute('data-calc');
    if (type === 'btu') initBtu(boxes[i]);
    else if (type === 'cost') initCost(boxes[i]);
  }
})();
