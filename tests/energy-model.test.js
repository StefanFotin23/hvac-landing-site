// Tests for src/assets/energy-model.js — 2026-12-10.
// Run: node --test tests/*.test.js   (Node 18+, no dependencies; CI runs it in
// the "Build + browser compatibility" job). They pin the panel simulator to
// the real data of the reference house (January and August 2026, exact
// from the inverter app) and check the other formulas.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../src/assets/energy-model.js');

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a.toFixed(1)} not within ${tol} of ${b}`);
const REF_USE = { kwp: 16, battery: 12, base: 6338, heat: 2294, cool: 1285 };

test('reference house: January and August match the inverter app', () => {
  const r = E.solar(REF_USE);
  close(r[0].pv, 390.9, 2, 'January produced');
  close(r[0].load, 1253.68, 5, 'January consumed');
  close(r[0].imported, 892.48, 20, 'January from the grid');
  close(r[0].battery, 93.5, 10, 'January from the battery');
  close(r[7].pv, 2125.3, 2, 'August produced');
  close(r[7].load, 1013.26, 5, 'August consumed');
  close(r[7].imported, 24.36, 15, 'August from the grid');
  close(r[7].exported, 1100.5, 30, 'August to the grid');
  close(r[7].battery, 255, 15, 'August from the battery');
});

test('reference house: the year is close to the app totals', () => {
  const t = E.totals(E.solar(REF_USE));
  close(t.pv, 16779, 1, 'produced (full year, December estimated)');
  close(t.load, 9917, 1, 'consumed (full year)');
  // App, 1 Jan - 10 Dec: imported 2.532, exported 9.479 kWh.
  assert.ok(t.imported > 2532 && t.imported < 3300, `imported ${t.imported}`);
  assert.ok(t.exported > 8800 && t.exported < 9800, `exported ${t.exported}`);
});

test('each month balances and nothing goes negative', () => {
  for (const o of [REF_USE, { ...REF_USE, battery: 0 }, { kwp: 4, battery: 20, base: 12000, heat: 12000, cool: 5000 }, { kwp: 28, battery: 0, base: 1500, heat: 0, cool: 0 }]) {
    for (const r of E.solar(o)) {
      close(r.direct + r.battery + r.imported, r.load, 1e-6, `${r.month} consumption`);
      close(r.direct + r.battery / E.BATTERY.efficiency + r.exported, r.pv, 1e-6, `${r.month} production`);
      for (const k of ['direct', 'battery', 'imported', 'exported']) assert.ok(r[k] >= -1e-9, `${r.month} ${k} = ${r[k]}`);
    }
  }
});

test('production scales with the installed power; a battery never hurts', () => {
  const a = E.totals(E.solar({ ...REF_USE, kwp: 8 })), b = E.totals(E.solar({ ...REF_USE, kwp: 16 }));
  close(b.pv, 2 * a.pv, 1e-6, 'double power, double production');
  const none = E.totals(E.solar({ ...REF_USE, battery: 0 })), six = E.totals(E.solar({ ...REF_USE, battery: 6 }));
  const twelve = E.totals(E.solar(REF_USE));
  assert.ok(none.imported > six.imported && six.imported > twelve.imported, 'more battery, less from the grid');
});

test('heat pump by month: yearly total is heat / SCOP, January least efficient', () => {
  const m = E.heatPumpMonthly(12000, 4.2), share = E.scale(E.REF.heat, 1);
  close(E.sum(m), 12000 / 4.2, 1e-6, 'yearly electricity');
  assert.ok(12000 * share[0] / m[0] < 4.2 && 12000 * share[3] / m[3] > 4.2, 'colder month, lower COP');
  assert.deepEqual(m.slice(4, 10), [0, 0, 0, 0, 0, 0], 'no heating May-October in the reference house');
});

test('room power: kW steps and the winter reserve', () => {
  const base = { height: 2.6, insulation: 'medium', sun: 'normal', room: 'living', people: 2 };
  assert.equal(E.roomPower({ ...base, area: 20 }).size, 2.5);
  assert.equal(E.roomPower({ ...base, area: 40 }).size, 5.0);
  assert.equal(E.roomPower({ ...base, area: 120 }).size, null, 'too big for one wall unit');
  const heated = E.roomPower({ ...base, area: 30, heating: true });
  assert.ok(heated.size * 0.8 >= heated.heating, 'heating reserve respected');
});
