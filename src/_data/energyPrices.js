// Defaults for the heating consumption calculator — 2026-12-11.
// The calculator's result is in kWh (what the owner wants: quantities, not
// prices). electricity and gas are only the starting values of the closed
// "example cost" box, which the visitor changes to the prices on their own
// bill: they differ by provider and offer, so they are labelled an example.
//
// electricity: a typical household offer, late 2026 (about 1.1-1.3 lei/kWh
//   with VAT on the free market).
// gas: a typical household price, late 2026, lei/kWh with VAT.
// asOf: when these example values were last looked at.
//   scripts/check_freshness.py asks for a look after 12 months.
module.exports = {
  electricity: 1.3,
  gas: 0.31,
  asOf: "2026-12-11",
  note: "exemplu, decembrie 2026",
  // Yearly heat demand, kWh per m2, by insulation (orientative for Romania).
  demandPerM2: { good: 60, medium: 120, poor: 200 },
  // Seasonal efficiency used in the comparison, slightly below the label
  // values (Daikin Perfera 25/35: SCOP 5.10 "average climate").
  scop: { airAir: 4.2, airWaterFloor: 4.0, airWaterRadiators: 3.0 },
  gasBoilerEfficiency: 0.92,
};
