const test = require("node:test");
const assert = require("node:assert/strict");
const { screenCable } = require("./cable.js");

const run = options => screenCable({
  current: 37, voltage: 400, lengthM: 100, pf: 0.9, ambient: 40,
  circuits: 2, budget: 3, ...options,
});

test("method C benchmark and feeder voltage constraint", () => {
  assert.equal(run({ ambient: 30, circuits: 1, lengthM: 5 }).selected.area, 6);
  const { rows, selected } = run();
  assert.equal(rows[2].capacity, 42.1515);
  assert.ok(rows[2].currentOK && !rows[2].dropOK);
  assert.equal(selected.area, 16);
  assert.equal(selected.capacity, 56.202);
  assert.ok(Math.abs(selected.drop - 8.33434427) < 1e-8);
  assert.equal(run({ budget: 3.31 }).selected.area, 10);
});

test("exact limits and no match", () => {
  assert.equal(run({ current: 23.664, lengthM: 1 }).selected.area, 4);
  assert.equal(run({ current: 23.6641, lengthM: 1 }).selected.area, 6);
  assert.equal(run({ current: 190 }).selected, undefined);
  assert.equal(run({ lengthM: 1000 }).selected, undefined);
});

test("compare installation methods for each conductor and insulation", () => {
  for (const [material, insulation, expected] of [
    ["Cu", "PVC", [25, 16, 16]], ["Al", "PVC", [35, 25, 25]],
    ["Cu", "XLPE", [16, 16, 16]], ["Al", "XLPE", [25, 25, 25]],
  ]) {
    const cases = ["A2", "B2", "C"].map(method => run({ method, material, insulation }));
    assert.deepEqual(cases.map(s => s.selected.area), expected);
    assert.deepEqual(cases.map(s => s.kg), [0.80, 0.80, 0.85]);
  }
  const first = run({ method: "B2", material: "Al", insulation: "XLPE" }).rows[0];
  assert.equal(first.capacity, 46.592);
  assert.ok(Math.abs(first.percent - 3.44440967) < 1e-8);
});

test("invalid and unsupported conditions", () => {
  for (const options of [
    { method: "A1" }, { material: "Steel" }, { insulation: "EPR" },
    { ambient: 37 }, { circuits: 5 }, { pf: 1.1 }, { current: NaN }, { lengthM: 0 },
    { voltage: 1001 }, { budget: 100 }, { current: Infinity },
  ]) assert.throws(() => run(options));
});
