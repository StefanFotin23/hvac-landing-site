/* Energy maths for the caloric.ro calculators — 2026-12-10.
 * Pure functions, no DOM: used by assets/calc.js in the browser and by
 * tests/energy-model.test.js under Node. ES5.
 *
 * Panels: no tariffs, no prosumer rules, no market prices (they change; the
 * owner asked for technical numbers only). Everything is scaled from one
 * real installation: a house in Brăila, all electric (heat pump heating and
 * cooling, no gas), 16 kW of panels facing roughly south. Monthly values
 * from the inverter app for 2026: January and August exact (monthly
 * screens), the other months read from the yearly chart and matched to its
 * totals (produced 16.610 kWh, consumed 9.338, exported 9.479, imported
 * 2.532 kWh, 1 Jan - 10 Dec); December completed by estimate. The house has
 * a 12 kWh battery (January: 93,5 kWh discharged, August: 255 kWh). See
 * docs/GHIDURI.md.
 */
(function (root) {
  'use strict';
  var MONTHS = ['ian', 'feb', 'mar', 'apr', 'mai', 'iun', 'iul', 'aug', 'sep', 'oct', 'noi', 'dec'];

  // The reference house, kWh per month.
  var REF = {
    kwp: 16,
    battery: 12,
    pv:       [391, 495, 1490, 1918, 2232, 2340, 2279, 2125, 1617, 892, 670, 330],
    // Consumption split: base = lights, appliances, cooking, hot water (the
    // level of the mild months); heating and cooling = what goes above it.
    base:     [530, 530, 530, 530, 530, 530, 530, 530, 528, 510, 530, 530],
    heat:     [724, 508, 217, 96, 0, 0, 0, 0, 0, 0, 199, 550],
    cool:     [0, 0, 0, 0, 47, 289, 466, 483, 0, 0, 0, 0],
    imported: [892, 640, 106, 31, 6, 6, 31, 24, 19, 112, 310, 770]
  };
  var DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  // Without a battery: the share of the overlap min(production, consumption)
  // used straight from the panels. From the two months with exact data, with
  // what the battery delivered taken out: January (production below
  // consumption) and August (production above consumption).
  var DIRECT_NO_BATTERY = {
    pvBelowLoad: (1253.68 - 892.48 - 93.5) / 390.9,
    pvAboveLoad: (1013.26 - 24.36 - 255.0) / 1013.26
  };
  // Battery: each day it stores part of the midday surplus and gives it back
  // in the evening and at night, limited by its size, by the surplus and by
  // what the house still needs. Round trip 90%. Not every day fills it
  // (cloudy days, uneven surplus): USE is how much of that daily limit the
  // reference battery (12 kWh) really delivered, matched on January (93,5 kWh)
  // and August (255 kWh); spring and autumn, with changeable weather, lower.
  var BATTERY = {
    efficiency: 0.9,
    use: [0.84, 0.84, 0.6, 0.6, 0.914, 0.914, 0.914, 0.914, 0.6, 0.6, 0.84, 0.84]
  };

  function sum(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return s; }
  function scale(profile, total) {
    var t = sum(profile), out = [];
    for (var i = 0; i < 12; i++) out.push(t ? profile[i] * total / t : 0);
    return out;
  }

  // Month by month for a house with `kwp` of panels, a battery of `battery`
  // kWh (0 = none) and the given yearly consumption (kWh) of base use,
  // heating and cooling, each following the reference house's monthly shape.
  function solar(o) {
    var base = scale(REF.base, o.base), heat = scale(REF.heat, o.heat), cool = scale(REF.cool, o.cool);
    var cap = o.battery || 0, rows = [];
    for (var i = 0; i < 12; i++) {
      var pv = REF.pv[i] * o.kwp / REF.kwp;
      var load = base[i] + heat[i] + cool[i];
      var k = pv < load ? DIRECT_NO_BATTERY.pvBelowLoad : DIRECT_NO_BATTERY.pvAboveLoad;
      var direct = k * Math.min(pv, load);
      var perDay = Math.min(cap, BATTERY.efficiency * (pv - direct) / DAYS[i], (load - direct) / DAYS[i]);
      var battery = cap > 0 ? Math.max(0, BATTERY.use[i] * DAYS[i] * perDay) : 0;
      rows.push({ month: MONTHS[i], pv: pv, load: load, base: base[i], heat: heat[i], cool: cool[i],
        direct: direct, battery: battery, fromPanels: direct + battery,
        exported: pv - direct - battery / BATTERY.efficiency, imported: load - direct - battery });
    }
    return rows;
  }
  function totals(rows) {
    var t = { pv: 0, load: 0, base: 0, heat: 0, cool: 0, direct: 0, battery: 0, fromPanels: 0, exported: 0, imported: 0 };
    for (var i = 0; i < rows.length; i++) for (var k in t) t[k] += rows[i][k];
    return t;
  }

  // Heat pump electricity by month for `heat` kWh of heat a year at seasonal
  // efficiency `scop`, following the reference house's heating months.
  // Colder months get a lower efficiency; the yearly total is heat / scop.
  var COP_FACTOR = [0.80, 0.85, 0.97, 1.15, 1, 1, 1, 1, 1, 1.15, 1.00, 0.85];
  function heatPumpMonthly(heat, scop) {
    var share = scale(REF.heat, 1), norm = 0, i, out = [];
    for (i = 0; i < 12; i++) if (share[i]) norm += share[i] / COP_FACTOR[i];
    for (i = 0; i < 12; i++) out.push(share[i] ? heat * share[i] / (scop * COP_FACTOR[i] * norm) : 0);
    return out;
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

  var M = { MONTHS: MONTHS, REF: REF, DAYS: DAYS, DIRECT_NO_BATTERY: DIRECT_NO_BATTERY, BATTERY: BATTERY, sum: sum, scale: scale, solar: solar, totals: totals,
    heatPumpMonthly: heatPumpMonthly, roomPower: roomPower, SIZES: SIZES };
  if (typeof module === 'object' && module.exports) module.exports = M;
  else root.CaloricEnergy = M;
})(this);
