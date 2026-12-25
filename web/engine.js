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
  const ids = buses.map((_, i) => i),
    free = ids.slice(1),
    pq = ids.filter((i) => buses[i][0] === 1);
  const Y = ids.map((i) =>
    ids.map((j) => [0, i === j ? buses[i][3] / 100 : 0]),
  );
  const parts = lines.map(([i, j, r, x, b, t]) => {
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
      err = Math.max(...m.map(Math.abs));
    if (!Number.isFinite(err) || Math.min(...volts) <= 0) break;
    if (err < 1e-9) {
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
function fault(E, type, z1, z2, z0, zf) {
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
    i1 = mul(E, inv(add(z1, mul(mul(z2, zg), inv(sum)))));
    i0 = neg(mul(i1, mul(z2, inv(sum))));
    i2 = neg(mul(i1, mul(zg, inv(sum))));
  }
  const a = polar(1, (2 * Math.PI) / 3),
    b = mul(a, a);
  return [
    add(i0, add(i1, i2)),
    add(i0, add(mul(b, i1), mul(a, i2))),
    add(i0, add(mul(a, i1), mul(b, i2))),
    scale(i0, 3),
  ];
}
