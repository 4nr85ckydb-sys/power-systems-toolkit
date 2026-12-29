const assert = require("node:assert/strict");
const test = require("node:test");
const {study, example} = require("./iec.js");

test("Radial maximum matches the published example at both fault locations", () => {
  const {maximum: s} = study(example);
  assert.equal(s.bus_ka.toFixed(2), "22.18");
  assert.equal(s.feeder_ka.toFixed(2), "21.24");
  assert.equal(s.kt.toFixed(4), "0.9749");
  assert.equal(s.rt.toFixed(3), "2.684");
  assert.equal(s.xt.toFixed(3), "10.053");
});

test("Hot feeder only affects the minimum case downstream", () => {
  const hot = study(example), cold = study({...example, end_temp_c: 20});
  assert.deepEqual(hot.maximum, cold.maximum);
  assert.equal(hot.minimum.kt, 1);
  assert.equal(hot.minimum.rl, 0.6006);
  assert.equal(hot.minimum.bus_ka, cold.minimum.bus_ka);
  assert.ok(hot.minimum.feeder_ka < cold.minimum.feeder_ka);
  assert.ok(Math.abs(hot.minimum.feeder_ka - 18.569934621886) < 1e-9);
});

test("Changing LV tolerance and removing the feeder", () => {
  const {maximum, minimum} = study({...example, tolerance_percent: 10, length_m: 0});
  assert.equal(maximum.c, 1.10);
  assert.equal(minimum.c, 0.90);
  for (const s of [maximum, minimum]) assert.equal(s.bus_ka, s.feeder_ka);
});

test("Inconsistent or missing data throw before reporting", () => {
  for (const bad of [{min_ka: 11}, {loss_kw: 26}, {tolerance_percent: 7}, {max_ka: NaN},
                     {voltage_v: 1001}, {end_temp_c: 19}, {length_m: -1}, {supply_kv: 0}])
    assert.throws(() => study({...example, ...bad}));
});

test("Both editions reproduce the radial benchmark, including single-fed peaks", () => {
  for (const edition of [2026, 2016]) {
    const result = study({...example, edition});
    assert.equal(result.edition, edition);
    assert.equal(result.maximum.bus_peak_ka.toFixed(2), "46.15");
    assert.equal(result.maximum.feeder_peak_ka.toFixed(2), "43.19");
    assert.equal(result.minimum.kt, 1);
    assert.equal(result.minimum.feeder_peak_ka.toFixed(2), "37.19");
    const wide = study({...example, edition, tolerance_percent: 10});
    assert.equal(wide.maximum.c, 1.1);
    assert.equal(wide.minimum.c, 0.9);
    assert.equal(wide.minimum.kt, 1);
  }
  assert.throws(() => study({...example, edition: 2025}), /edition/);
});
