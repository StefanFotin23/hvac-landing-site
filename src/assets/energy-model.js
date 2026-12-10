/* Monthly energy balance for caloric.ro calculators — 2026-12-10.
 * Pure functions, no DOM: used by assets/calc.js in the browser and by
 * tests/calc.test.js under Node. ES5. All profiles are orientative for
 * south-east Romania and documented in docs/GHIDURI.md. */
(function (root) {
  'use strict';
  var MONTHS = ['ian', 'feb', 'mar', 'apr', 'mai', 'iun', 'iul', 'aug', 'sep', 'oct', 'noi', 'dec'];
  // PV output per kWp (south-facing, ~30°), kWh per month: ~1.330 kWh/kWp/an.
  var PV_PER_KWP = [45, 65, 105, 135, 160, 170, 180, 165, 125, 90, 52, 38];
  // Share of the yearly heat demand in each month (heating degree days).
  var HEAT_SHARE = [0.21, 0.18, 0.15, 0.08, 0.02, 0, 0, 0, 0, 0.06, 0.12, 0.18];
  // Heat pump efficiency by month relative to its seasonal value (colder = lower).
  var COP_FACTOR = [0.80, 0.85, 0.97, 1.15, 1.20, 1, 1, 1, 1, 1.15, 1.00, 0.85];
  // Share of the yearly cooling demand.
  var COOL_SHARE = [0, 0, 0, 0, 0, 0.20, 0.40, 0.32, 0.08, 0, 0, 0];
  // Household base use (lights, appliances) by month, relative.
  var BASE_WEIGHT = [1.10, 1.05, 1.00, 0.95, 0.92, 0.90, 0.95, 0.95, 0.92, 1.00, 1.08, 1.18];
  // Part of each load that falls in daylight hours and can use PV directly.
  var DAY_SHARE = { base: 0.35, heat: 0.35, cool: 0.75 };
  // Hour-by-hour mismatch inside a month: not all of the overlap is usable.
  var DIRECT_LIMIT = 0.9;

  function sum(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return s; }

  // Monthly electricity of a heat pump with seasonal efficiency `scop`
  // delivering `heat` kWh per year. Normalised so that the yearly total is
  // exactly heat / scop.
  function heatPumpMonthly(heat, scop) {
    var norm = 0, i;
    for (i = 0; i < 12; i++) if (HEAT_SHARE[i]) norm += HEAT_SHARE[i] / COP_FACTOR[i];
    var out = [];
    for (i = 0; i < 12; i++) out.push(HEAT_SHARE[i] ? heat * HEAT_SHARE[i] / (scop * COP_FACTOR[i]) * (1 / norm) : 0);
    return out;
  }
  function spread(total, weights) {
    var w = sum(weights), out = [];
    for (var i = 0; i < 12; i++) out.push(w ? total * weights[i] / w : 0);
    return out;
  }

  // Month by month: what the panels cover directly, what is netted against
  // the grid in the same month (quantitative compensation, monthly since
  // 26 July 2026, Law 160/2026 and ANRE Order 67/2026), what is bought and
  // what surplus is left (valued in money, not carried to winter).
  // opts: { base, heat (array), cool (array), kwp }
  function balance(opts) {
    var base = spread(opts.base || 0, BASE_WEIGHT);
    var heat = opts.heat || [0,0,0,0,0,0,0,0,0,0,0,0];
    var cool = opts.cool || [0,0,0,0,0,0,0,0,0,0,0,0];
    var kwp = opts.kwp || 0;
    var rows = [];
    for (var i = 0; i < 12; i++) {
      var load = base[i] + heat[i] + cool[i];
      var pv = kwp * PV_PER_KWP[i];
      var dayLoad = DAY_SHARE.base * base[i] + DAY_SHARE.heat * heat[i] + DAY_SHARE.cool * cool[i];
      var direct = Math.min(pv * DIRECT_LIMIT, dayLoad);
      var imp = load - direct, exp = pv - direct;
      var comp = Math.min(imp, exp);
      rows.push({ month: MONTHS[i], load: load, base: base[i], heat: heat[i], cool: cool[i], pv: pv,
        direct: direct, compensated: comp, bought: imp - comp, surplus: exp - comp });
    }
    return rows;
  }
  function totals(rows) {
    var t = { load: 0, pv: 0, direct: 0, compensated: 0, bought: 0, surplus: 0 };
    for (var i = 0; i < rows.length; i++) for (var k in t) t[k] += rows[i][k];
    return t;
  }
  // Money, lei per year: bought kWh at the full price; netted kWh still pay
  // grid tariffs and taxes, so they save only the active-energy part; the
  // surplus is paid at the month's average day-ahead (PZU) price.
  function bill(rows, p) {
    var t = totals(rows);
    return t.bought * p.el + t.compensated * Math.max(0, p.el - p.active) - t.surplus * p.surplus;
  }

  // Room sizing for one indoor unit, kW.
  var SIZES = [2.5, 3.5, 5.0, 7.0];
  var W_PER_M3 = { good: 30, medium: 37, poor: 45 };
  var SUN = { shade: 0.9, normal: 1, sunny: 1.15, roof: 1.25 };
  var ROOM_EXTRA_W = { bedroom: 0, living: 0, office: 250, kitchen: 600 };
  var HEAT_W_PER_M2 = { good: 50, medium: 75, poor: 110 };
  function roomPower(o) {
    var height = o.height || 2.6;
    var cooling = (o.area * height * W_PER_M3[o.insulation] * SUN[o.sun] +
      Math.max(0, (o.people || 1) - 1) * 100 + ROOM_EXTRA_W[o.room]) / 1000;
    var heating = o.heating ? o.area * HEAT_W_PER_M2[o.insulation] * (height / 2.6) / 1000 : 0;
    var pick = null;
    for (var i = 0; i < SIZES.length; i++) {
      if (SIZES[i] >= cooling && (!o.heating || SIZES[i] * 0.8 >= heating)) { pick = SIZES[i]; break; }
    }
    return { cooling: cooling, heating: heating, size: pick };
  }

  var M = { MONTHS: MONTHS, PV_PER_KWP: PV_PER_KWP, HEAT_SHARE: HEAT_SHARE, COOL_SHARE: COOL_SHARE,
    heatPumpMonthly: heatPumpMonthly, spread: spread, balance: balance, totals: totals, bill: bill,
    roomPower: roomPower, SIZES: SIZES };
  if (typeof module === 'object' && module.exports) module.exports = M;
  else root.CaloricEnergy = M;
})(this);
