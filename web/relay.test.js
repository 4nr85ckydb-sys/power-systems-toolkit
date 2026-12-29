const test = require("node:test");
const assert = require("node:assert/strict");
const { study, operate, chain } = require("./relay.js");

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

const relays = [
  {curve: "NI", pickup: 200, tms: 0.1},
  {curve: "NI", pickup: 300, tms: 0.2},
  {curve: "NI", pickup: 400, tms: 0.3},
];

test("chain keeps two-relay behavior and checks every adjacent stage", () => {
  const [a, b] = chain(relays, defaults);
  assert.deepEqual(a.map(({pair, ...rest}) => rest), study(defaults));
  assert.equal(b.length, 101);
  assert.ok(b.every((r, i) => r.pair === 2 && r.current === a[i].current && r.down === a[i].up));
  assert.ok(Math.abs(b[100].gap - 0.3645739254) < 1e-9);
  assert.ok(!a[100].ok && b[100].ok);
});

test("an upstream stage can miss pickup or operate before its neighbor", () => {
  const additional = {curve: "VI", pickup: 800, tms: 0.01};
  const last = chain([...relays, additional], defaults).at(-1);
  assert.equal(last[0].gap, null);
  assert.equal(last.at(-1).check, "Backup first");
  assert.throws(() => chain(relays.slice(0, 1), defaults));
  assert.throws(() => chain([...relays, {...additional, pickup: 0}], defaults));
  assert.throws(() => chain([...relays, {...additional, curve: "XX"}], defaults));
});
