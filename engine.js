// Rectangular complex arithmetic and polar AC Newton iteration.
const add = ([a, b], [c, d]) => [a + c, b + d],
  scale = ([a, b], s) => [a * s, b * s],
  neg = (z) => scale(z, -1),
  mul = ([a, b], [c, d]) => [a * c - b * d, a * d + b * c],
  inv = ([a, b]) => scale([a, -b], 1 / (a * a + b * b)),
  abs = (z) => Math.hypot(...z),
  polar = (v, a) => [v * Math.cos(a), v * Math.sin(a)];
function linear(A, b) {
  const m = A.map((row, i) => [...row, b[i]]);
  for (let i = 0; i < m.length; i++) {
    let k = i;
    for (let j = i + 1; j < m.length; j++)
      if (Math.abs(m[j][i]) > Math.abs(m[k][i])) k = j;
    [m[i], m[k]] = [m[k], m[i]];
    if (Math.abs(m[i][i]) < 1e-13) throw Error("Singular Jacobian");
    const pivot = m[i][i];
    m[i] = m[i].map((v) => v / pivot);
    m.forEach((row, j) => {
      if (j !== i) m[j] = row.map((v, h) => v - row[i] * m[i][h]);
    });
  }
  return m.map((row) => row.at(-1));
}
function solve(buses, lines, factor) {
  // GridLab uses a fixed reference (bus 1) and a 100 MVA base.
  if (!Number.isFinite(factor) || factor < 0)
    throw Error("Enter a finite, non-negative load multiplier.");
  if (
    !buses.length ||
    buses.some((bus, i) =>
      bus.length !== 6 || !bus.every(Number.isFinite) ||
      (i === 0 ? bus[0] !== 3 : ![1, 2].includes(bus[0])) || bus[5] <= 0
    )
  ) throw Error("Check the bus data and voltage setpoints.");
  const ids = buses.map((_, i) => i),
    free = ids.slice(1),
    pq = ids.filter((i) => buses[i][0] === 1);
  const Y = ids.map((i) =>
    ids.map((j) => [0, i === j ? buses[i][3] / 100 : 0]),
  );
  const neighbors = ids.map(() => []);
  const parts = lines.map(([i, j, r, x, b, t]) => {
    if (
      ![i, j].every((k) => Number.isInteger(k) && k >= 0 && k < buses.length) ||
      i === j || ![r, x, b, t].every(Number.isFinite) ||
      r < 0 || (!r && !x) || t <= 0
    ) throw Error("Check branch endpoints, impedances and tap ratios.");
    neighbors[i].push(j);
    neighbors[j].push(i);
    const y = inv([r, x]),
      d = add(y, [0, b / 2]),
      ff = scale(d, 1 / t ** 2),
      ft = scale(y, -1 / t);
    Y[i][i] = add(Y[i][i], ff);
    Y[j][j] = add(Y[j][j], d);
    Y[i][j] = add(Y[i][j], ft);
    Y[j][i] = add(Y[j][i], ft);
    return [i, j, ff, ft, d];
  });
  // A disconnected, unloaded island can pass the mismatch test at flat start.
  const reached = new Set([0]);
  for (const i of reached) neighbors[i].forEach((j) => reached.add(j));
  if (reached.size !== buses.length)
    throw Error("Disconnected network. Every bus must connect to the slack.");
  let state = [...free.map(() => 0), ...pq.map(() => 1)];
  const power = ([a, b], [c, d]) => [a * c + b * d, b * c - a * d];
  function evaluate(u) {
    const angles = [0, ...u.slice(0, free.length)],
      volts = buses.map((b, i) =>
        b[0] === 1 ? u[free.length + pq.indexOf(i)] : b[5],
      );
    const V = volts.map((v, i) => polar(v, angles[i]));
    const S = Y.map((row, i) =>
      power(V[i], row.map((y, j) => mul(y, V[j])).reduce(add)),
    );
    const m = [
      ...free.map((i) => S[i][0] + (buses[i][1] * factor - buses[i][4]) / 100),
      ...pq.map((i) => S[i][1] + (buses[i][2] * factor) / 100),
    ];
    return { angles, volts, V, S, m };
  }
  for (let it = 0; it <= 30; it++) {
    let { angles, volts, V, S, m } = evaluate(state),
      err = Math.max(0, ...m.map(Math.abs));
    if (!Number.isFinite(err) || Math.min(...volts) <= 0 || !S.flat().every(Number.isFinite)) break;
    if (err <= 1e-9) {
      const flows = parts.map(([i, j, f, h, t]) =>
        [
          ...power(V[i], add(mul(f, V[i]), mul(h, V[j]))),
          ...power(V[j], add(mul(h, V[i]), mul(t, V[j]))),
        ].map((x) => 100 * x),
      );
      return {
        angles,
        volts,
        V,
        S,
        flows,
        it,
        err,
        loss: flows.reduce((s, [p, q, r]) => s + p + r, 0),
      };
    }
    if (it === 30) break;
    const columns = state.map((_, j) => {
      const sample = (h) =>
        evaluate(state.map((x, k) => (k === j ? x + h : x))).m;
      const plus = sample(1e-6),
        minus = sample(-1e-6);
      return plus.map((x, k) => (x - minus[k]) / 2e-6);
    });
    const step = linear(
      m.map((_, i) => columns.map((c) => c[i])),
      m,
    );
    state = state.map((x, i) => x - step[i]);
  }
  throw Error("No convergence. Reduce the load or reset the study.");
}
function faultStudy(E, type, z1, z2, z0, zf = [0, 0]) {
  const valid = (z) => Array.isArray(z) && z.length === 2 && z.every(Number.isFinite);
  if (!["SLG", "LL", "LLG"].includes(type)) throw Error("Unknown fault type.");
  if (!valid(E) || !abs(E)) throw Error("Check the prefault voltage.");
  if (type === "LL") z0 = [0, 0];
  if (![z1, z2, z0, zf].every((z) => valid(z) && z[0] >= 0))
    throw Error("Use finite impedances with non-negative resistance.");
  const zg = add(z0, scale(zf, 3)),
    sum = add(z2, zg);
  let i0, i1, i2;
  if (type === "SLG") i0 = i1 = i2 = mul(E, inv(add(z1, sum)));
  if (type === "LL") {
    i0 = [0, 0];
    i1 = mul(E, inv(add(add(z1, z2), zf)));
    i2 = neg(i1);
  }
  if (type === "LLG") {
    // Avoid dividing by Z2 + Zg, which can vanish even in a solvable circuit.
    const ratio = mul(E, inv(add(mul(z1, sum), mul(z2, zg))));
    i1 = mul(ratio, sum);
    i0 = neg(mul(ratio, z2));
    i2 = neg(mul(ratio, zg));
  }
  const a = polar(1, (2 * Math.PI) / 3),
    b = mul(a, a);
  const phases = ([zero, pos, negSeq]) => [
    add(zero, add(pos, negSeq)),
    add(zero, add(mul(b, pos), mul(a, negSeq))),
    add(zero, add(mul(a, pos), mul(b, negSeq))),
  ];
  const sequenceCurrent = [i0, i1, i2],
    sequenceVoltage = [neg(mul(z0, i0)), add(E, neg(mul(z1, i1))), neg(mul(z2, i2))],
    phaseVoltage = phases(sequenceVoltage),
    currents = [...phases(sequenceCurrent), scale(i0, 3)];
  if (![...currents, ...phaseVoltage, ...sequenceCurrent, ...sequenceVoltage].every(valid))
    throw Error("Singular fault circuit. Check the sequence impedances.");
  return { currents, phaseVoltage, sequenceCurrent, sequenceVoltage };
}
function fault(...args) {
  return faultStudy(...args).currents;
}
