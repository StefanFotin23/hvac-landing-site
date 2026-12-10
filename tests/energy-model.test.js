// Tests for src/assets/energy-model.js — 2026-12-10.
// Run: node --test tests/*.test.js   (Node 18+, no dependencies; CI runs it in the
// "Build + browser compatibility" job). They pin down the maths behind the
// calculators and the example in the PV guide, so a change to a profile or
// a formula that moves those numbers fails here first.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../src/assets/energy-model.js');

const sum = (a) => a.reduce((s, x) => s + x, 0);
const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} not within ${tol} of ${b}`);
const zeros = Array(12).fill(0);

test('monthly profiles add up', () => {
  close(sum(E.HEAT_SHARE), 1, 1e-9, 'heating shares');
  close(sum(E.COOL_SHARE), 1, 1e-9, 'cooling shares');
  close(sum(E.PV_PER_KWP), 1330, 40, 'PV yield per kWp and year (south-east Romania)');
  assert.ok(E.PV_PER_KWP[6] > E.PV_PER_KWP[0] * 3, 'July produces far more than January');
});

test('heat pump: the yearly total equals heat / SCOP, January is the least efficient month', () => {
  const m = E.heatPumpMonthly(12000, 4.2);
  close(sum(m), 12000 / 4.2, 1e-6, 'yearly electricity');
  const copJan = (12000 * E.HEAT_SHARE[0]) / m[0], copApr = (12000 * E.HEAT_SHARE[3]) / m[3];
  assert.ok(copJan < 4.2 && copApr > 4.2, `COP Jan ${copJan.toFixed(2)} < 4.2 < COP Apr ${copApr.toFixed(2)}`);
  assert.deepEqual(m.slice(5, 9), [0, 0, 0, 0], 'no heating June-September');
});

test('without panels everything is bought and the bill is linear', () => {
  const rows = E.balance({ base: 2400, heat: E.heatPumpMonthly(12000, 4.2), cool: zeros, kwp: 0 });
  const t = E.totals(rows);
  close(t.bought, t.load, 1e-6, 'bought = load');
  assert.equal(t.surplus, 0);
  close(E.bill(rows, { el: 1.3, active: 0.8, surplus: 0.4 }), t.load * 1.3, 1e-6, 'bill');
});

test('each month balances, and compensation never crosses months', () => {
  const rows = E.balance({ base: 2400, heat: E.heatPumpMonthly(12000, 4.2), cool: E.spread(250, E.COOL_SHARE), kwp: 5 });
  for (const r of rows) {
    close(r.direct + r.compensated + r.bought, r.load, 1e-6, `${r.month} consumption`);
    close(r.direct + r.compensated + r.surplus, r.pv, 1e-6, `${r.month} production`);
    assert.ok(!(r.bought > 1e-9 && r.surplus > 1e-9), `${r.month}: bought and surplus in the same month`);
    assert.ok(r.direct <= r.pv * 0.9 + 1e-9, `${r.month}: direct use above the hourly-mismatch limit`);
  }
});

test('the PV guide example (100 m2, 12.000 kWh, aer-aer, 5 kWp) still holds', () => {
  const heat = E.heatPumpMonthly(12000, 4.2), cool = E.spread(250, E.COOL_SHARE);
  const rows = E.balance({ base: 2400, heat, cool, kwp: 5 });
  const idx = { winter: [0, 1, 2, 9, 10, 11], summer: [3, 4, 5, 6, 7, 8] };
  const agg = (s, k) => idx[s].reduce((acc, i) => acc + rows[i][k], 0);
  close(agg('winter', 'bought'), 2050, 100, 'winter bought (guide: ~2.050 kWh)');
  close(agg('summer', 'surplus'), 3100, 150, 'summer surplus (guide: ~3.100 kWh)');
  close(rows[0].bought + rows[1].bought + rows[11].bought, 1700, 100, 'Dec-Feb bought (guide: ~1.700 kWh)');
  const p = { el: 1.3, active: 0.8, surplus: 0.4 };
  const ref = E.bill(E.balance({ base: 2400, heat: zeros, cool, kwp: 5 }), p);
  close(E.bill(rows, p) - ref, 3000, 100, 'heating cost with panels (guide: ~3.000 lei)');
  close((12000 / 4.2) * 1.3, 3700, 50, 'heating cost without panels (guide: ~3.700 lei)');
});

test('room power: kW steps and the winter reserve', () => {
  const base = { height: 2.6, insulation: 'medium', sun: 'normal', room: 'living', people: 2 };
  assert.equal(E.roomPower({ ...base, area: 20 }).size, 2.5);
  assert.equal(E.roomPower({ ...base, area: 40 }).size, 5.0);
  assert.equal(E.roomPower({ ...base, area: 120 }).size, null, 'too big for one wall unit');
  const heated = E.roomPower({ ...base, area: 30, heating: true });
  assert.ok(heated.size * 0.8 >= heated.heating, 'heating reserve respected');
});
