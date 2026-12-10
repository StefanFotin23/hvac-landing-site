// Default values for the heating cost calculator — 2026-12-10.
// The visitor can change every one of them on the page; these are only the
// starting point. Update the prices when they change (check the date).
//
// electricity: typical household offers on the free market, late 2026, about
//   1.1-1.3 lei/kWh with VAT (ANRE comparator; press coverage, Dec 2026).
//   Universal-service contracts are announced at ~1.9-2.25 lei/kWh from
//   January 2027.
// gas: household price capped at 0.31 lei/kWh with VAT until 31 March 2027
//   (emergency ordinance for April 2026 - March 2027).
// validUntil: the date after which these prices must be checked again
//   (end of the gas price cap). scripts/check_freshness.py warns 30 days
//   before and the daily monitor opens an issue once it has passed.
module.exports = {
  electricity: 1.3,
  gas: 0.31,
  validUntil: "2027-03-31",
  note: "valori de referință, decembrie 2026",
  // Yearly heat demand, kWh per m2, by insulation (orientative for Romania).
  demandPerM2: { good: 60, medium: 120, poor: 200 },
  // Seasonal efficiency used in the comparison, slightly below the label
  // values (Daikin Perfera 25/35: SCOP 5.10 "average climate").
  scop: { airAir: 4.2, airWaterFloor: 4.0, airWaterRadiators: 3.0 },
  gasBoilerEfficiency: 0.92,
};
