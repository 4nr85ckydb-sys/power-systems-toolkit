const test = require("node:test");
const assert = require("node:assert/strict");
const { study, operate } = require("./relay.js");

const defaults = {
  min: 600, max: 4000, required: 0.3,
  downCurve: "NI", downPickup: 200, downTms: 0.1,
  upCurve: "NI", upPickup: 300, upTms: 0.2,
};

test("IEC characteristic times at five times pickup", () => {
  for (const [curve, expected] of [["NI", 0.4279720071], ["VI", 0.3375], ["EI", 1 / 3]]) {
    assert.ok(Math.abs(operate(curve, 200, 0.1, 1000) - expected) < 1e-9);
  }
  assert.equal(operate("NI", 200, 0.1, 200), null);
  assert.ok(Number.isFinite(operate("NI", 200, 0.1, 200.00000000000003)));
});

test("default study agrees with the worked example before rounding", () => {
  const rows = study(defaults);
  assert.equal(rows.length, 101);
  assert.equal(rows[0].current, 600);
  assert.ok(Math.abs(rows[50].current - Math.sqrt(600 * 4000)) < 1e-9);
  assert.equal(rows[100].current, 4000);
  assert.ok(Math.abs(rows[100].gap - 0.299870025) < 1e-9);
  assert.equal(rows.filter(r => !r.ok).length, 1);
  assert.ok(study({...defaults, upTms: 0.21}).every(r => r.ok));
});

test("no pickup and reversed operation are both reported", () => {
  const rows = study({...defaults, min: 200, max: 300});
  assert.ok(rows.every(r => !r.ok && r.gap === null));
  assert.match(rows[0].check, /Both/);
  assert.match(rows.at(-1).check, /Upstream/);
  const reversed = study({...defaults, upCurve: "EI", upTms: 0.01});
  assert.equal(reversed.at(-1).check, "Backup first");
});

test("invalid current limits and settings stop the study", () => {
  for (const change of [{min: 4000}, {max: NaN}, {required: 0}, {downTms: -1}, {upPickup: Infinity}])
    assert.throws(() => study({...defaults, ...change}));
});
