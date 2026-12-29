const test = require("node:test");
const assert = require("node:assert/strict");
const { studies, evaluate } = require("./calculators.js");

const defaults = (study) => study.fields.map((field) => field[2]);
const values = (study, inputs = defaults(study)) => evaluate(study, inputs).map((row) => row[2]);

test("README examples agree to display precision", () => {
  for (const [id, expected] of Object.entries({
    power: [62.35, 69.28, 30.20],
    drop: [3.72, 0.93],
    correction: [42.13, 75, 32.87],
    loading: [75, 125],
  })) {
    assert.deepEqual(values(studies[id]).map((x) => Number(x.toFixed(2))), expected);
  }
});

test("radial study matches independent per-unit reference at the bus and feeder end", () => {
  const [end, bus, mva, impedance, reduction] = values(studies.radial);
  assert.ok(Math.abs(end - 8.308267) < 1e-6);
  assert.ok(Math.abs(bus - 22.552745) < 1e-6);
  assert.equal(mva.toFixed(3), "5.756");
  assert.ok(Math.abs(impedance - 0.1737276533 * 160) < 1e-7);
  assert.equal(reduction.toFixed(1), "63.2");
});

test("unequal source and transformer impedance angles add as complex values", () => {
  // 1000 V on 1 MVA gives 1 ohm. Pure R source, transformer X/R = 3/4.
  const [end, bus, , z] = values(studies.radial, [1000, 1, 0, 1000, 100, 0.75, 0, 0, 0]);
  assert.equal(end, bus);
  assert.ok(Math.abs(z - Math.hypot(1800, 600)) < 1e-9);
});

test("unity PF, no load and overload", () => {
  assert.equal(values(studies.power, [400, 100, 1])[2], 0);
  assert.deepEqual(values(studies.loading, [500, 0]), [0, 500]);
  assert.deepEqual(values(studies.loading, [500, 600]), [120, -100]);
});

test("reject invalid entries and invalid power factor targets", () => {
  for (const study of Object.values(studies)) {
    for (const x of [NaN, -1, 0, Infinity]) {
      assert.throws(() => values(study, [x, ...defaults(study).slice(1)]));
    }
  }
  assert.throws(() => values(studies.drop, [400, 100, 0.1, 1.1, 0.2, 0.08]));
  assert.throws(() => values(studies.correction, [100, 0.9, 0.9]));
  assert.throws(() => values(studies.loading, [500, -1]));
  assert.throws(() => values(studies.power, [1e300, 1e300, 0.8]));
});
