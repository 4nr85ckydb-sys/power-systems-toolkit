// Equivalent voltage source method shared by the two editions for this radial network.
// All impedances below are per phase in milliohms on the LV side.
(() => {
  const groups = [
    ["Utility supply", [
      ["supply_kv", "Primary voltage", "kV", 20],
      ["r_over_x", "Supply R/X", "", 0.1],
      ["max_ka", "Maximum I″k", "kA", 10],
      ["min_ka", "Minimum I″k", "kA", 8],
    ]],
    ["Transformer and LV bus", [
      ["voltage_v", "Nominal LV", "V", 400],
      ["tolerance_percent", "LV tolerance", "%", 6],
      ["rated_lv_v", "Rated secondary", "V", 410],
      ["rated_kva", "Rated power", "kVA", 630],
      ["uk_percent", "Impedance", "%", 4],
      ["loss_kw", "Rated load loss", "kW", 6.5],
    ]],
    ["Equivalent feeder", [
      ["length_m", "One-way length", "m", 10],
      ["end_temp_c", "End temperature", "°C", 160],
      ["r20_ohm_km", "R at 20 °C", "Ω/km", 0.0385],
      ["x_ohm_km", "Reactance", "Ω/km", 0.0395],
    ]],
  ];
  const fields = groups.flatMap(([, items]) => items);
  const example = {edition: 2026, ...Object.fromEntries(fields.map(([key, , , value]) => [key, value]))};
  const references = {
    2026: ["6.7", "6.3.3, Eq. 17", "7.1.3(c)", "7.1.3, Eq. 50", "7.2", "8.1, Eqs. 58, 60"],
    2016: ["6.2", "6.3.3, Eq. 12a", "7.1.2", "7.1.2, Eq. 32", "7.2", "8.1"],
  };
  function study(p) {
    const edition = p.edition === undefined ? 2016 : p.edition;
    if (![2016, 2026].includes(edition)) throw Error("Choose edition 2016 or 2026.");
    for (const [key, label] of fields) {
      if (!Number.isFinite(p[key]) || p[key] < 0)
        throw Error(label + " requires a finite, non-negative number.");
    }
    if (p.voltage_v < 100 || p.voltage_v > 1000 || p.supply_kv <= 1 || p.supply_kv > 35)
      throw Error("Use 100–1000 V nominal LV and a primary above 1 through 35 kV.");
    if (![6, 10].includes(p.tolerance_percent)) throw Error("Choose 6% or 10% LV tolerance.");
    if (!p.min_ka || p.min_ka > p.max_ka)
      throw Error("The minimum supply current must be positive and at most the maximum.");
    if (!p.rated_lv_v || p.rated_lv_v >= p.supply_kv * 1000 || !p.rated_kva)
      throw Error("Use a positive kVA rating and a step-down transformer.");
    if (p.end_temp_c < 20 || (p.length_m && !p.r20_ohm_km))
      throw Error("Use at least 20 °C and positive resistance for a nonzero route.");
    const r = p.loss_kw / p.rated_kva, z = p.uk_percent / 100;
    if (r >= z) throw Error("Rated loss divided by rated power must be below impedance in pu.");
    const x = Math.sqrt((z - r) * (z + r));
    const base = p.rated_lv_v ** 2 / p.rated_kva;
    const [cMax, cMin] = p.tolerance_percent === 6 ? [1.05, 0.95] : [1.10, 0.90];
    function scenario(max) {
      const c = max ? cMax : cMin;
      const cq = max ? 1.10 : 1;
      const supply = cq * p.supply_kv / (Math.sqrt(3) * (max ? p.max_ka : p.min_ka));
      const xq = 1000 * supply * (p.rated_lv_v / (1000 * p.supply_kv)) ** 2 /
        Math.hypot(1, p.r_over_x);
      const rq = p.r_over_x * xq;
      // Only the maximum uses the correction. IEC 60909-0:2026 §7.1.3(c).
      const kt = max ? 0.95 * cMax / (1 + 0.6 * x) : 1;
      const rt = kt * r * base, xt = kt * x * base;
      const rl = p.length_m * p.r20_ohm_km * (max ? 1 : 1 + 0.004 * (p.end_temp_c - 20));
      const xl = p.length_m * p.x_ohm_km;
      const bus = Math.hypot(rq + rt, xq + xt);
      const end = Math.hypot(rq + rt + rl, xq + xt + xl);
      const phase = c * p.voltage_v / Math.sqrt(3);
      const kappa = (R, X) => 1.02 + 0.98 * Math.exp(-3 * R / X);
      const bus_kappa = kappa(rq + rt, xq + xt);
      const feeder_kappa = kappa(rq + rt + rl, xq + xt + xl);
      const result = {
        c, kt, rq, xq, rt, xt, rl, xl, bus, end, bus_kappa, feeder_kappa,
        bus_ka: phase / bus, feeder_ka: phase / end,
        bus_peak_ka: Math.SQRT2 * bus_kappa * (phase / bus),
        feeder_peak_ka: Math.SQRT2 * feeder_kappa * (phase / end),
      };
      if (!Object.values(result).every(Number.isFinite) || !xq || !xt || !result.feeder_ka)
        throw Error("Check input magnitudes. The result is outside the numeric range.");
      return result;
    }
    return { edition, maximum: scenario(true), minimum: scenario(false) };
  }
  if (typeof window === "undefined") {
    module.exports = { study, example };
    return;
  }
  const el = id => document.getElementById("iec-" + id);
  const form = el("inputs"), metrics = document.getElementById("metrics");
  const outputs = [
    ["bus_ka", "A · LV bus RMS", "kA"], ["feeder_ka", "B · End RMS", "kA"],
    ["bus_peak_ka", "A · Peak", "kA"], ["feeder_peak_ka", "B · Peak", "kA"],
    ["bus_kappa", "A · κ", ""], ["feeder_kappa", "B · κ", ""],
    ["c", "LV voltage factor c", ""], ["kt", "Transformer Kₜ", ""],
    ["rq", "Supply R", "mΩ"], ["xq", "Supply X", "mΩ"],
    ["rt", "Transformer R", "mΩ"], ["xt", "Transformer X", "mΩ"],
    ["rl", "Feeder R", "mΩ"], ["xl", "Feeder X", "mΩ"],
    ["bus", "A · |Z|", "mΩ"], ["end", "B · |Z|", "mΩ"],
  ];
  const format = (n, places) =>
    (n && (n < 0.5 * 10 ** -places || n >= 1e6)) ? n.toExponential(2) : n.toFixed(places);
  const check = el("check"), verdict = el("verdict");
  const editionInput = el("edition");
  function refresh() {
    verdict.textContent = "";
    verdict.hidden = true;
    el("export").disabled = true;
    const p = Object.fromEntries(fields.map(([key]) => {
      const input = form.elements[key];
      return [key, input.type === "number" ? input.valueAsNumber : Number(input.value)];
    }));
    p.edition = Number(editionInput.value);
    const trace = [
      ["Utility", "Refer impedance through rated turns ratio"],
      ["Maximum Kₜ", "0.95 cmax / (1 + 0.6 xₜ)"],
      ["Minimum Kₜ", "1.0"],
      ["Minimum R", "R₂₀ × [1 + 0.004 (θend − 20)]"],
      ["RMS I″k", "cUₙ / (√3 |Z|)"],
      ["Peak iₚ", "√2 κ I″k, κ = 1.02 + 0.98 exp(−3R/X)"],
    ].map(([name, formula], i) => [name, formula, references[p.edition][i]]);
    el("year").textContent = p.edition;
    el("trace").innerHTML = trace.map(([name, formula, section]) =>
      `<li><b>${name}</b> · §${section}<br>${formula}</li>`).join("");
    try {
      const {maximum, minimum} = study(p);
      el("error").textContent = "";
      metrics.innerHTML = outputs.slice(0, 2).flatMap(([key, name]) =>
        [maximum, minimum].map((s, i) =>
          `<div class="metric"><div>${name} · ${i ? "min" : "max"}<br><b>${format(s[key], 2)}</b><small>kA</small></div></div>`
        )).join("");
      const rows = outputs.map(([key, name, unit]) => [name, maximum[key], minimum[key], unit]);
      el("table").innerHTML = "<thead><tr><th>Quantity</th><th>Max</th><th>Min</th><th>Unit</th></tr></thead><tbody>" +
        rows.map(([name, a, b, unit], i) =>
          `<tr class="${i < 2 ? "selected" : ""}"><td>${name}</td><td>${format(a,4)}</td><td>${format(b,4)}</td><td>${unit}</td></tr>`
        ).join("") + "</tbody>";
      const [a, b, tolerance] = ["refA", "refB", "delta"].map(k => check.elements[k].valueAsNumber);
      verdict.hidden = false;
      if (![a, b, tolerance].every(Number.isFinite) || a <= 0 || b <= 0 || tolerance < 0) {
        verdict.dataset.result = "outside";
        verdict.textContent = "Enter positive reference currents and a non-negative tolerance to verify and export.";
        return;
      }
      const comparison = [["A", maximum.bus_ka, a], ["B", maximum.feeder_ka, b]]
        .map(([location, calculated, reference]) => {
          const error = Math.abs(calculated - reference);
          return [location, calculated, reference, error, tolerance, error <= tolerance ? "Within" : "Outside"];
        });
      const outside = comparison.some(r => r[5] === "Outside");
      verdict.dataset.result = outside ? "outside" : "within";
      verdict.textContent = comparison.map(r =>
        r[0] + " · " + r[5] + " tolerance (difference " + r[3].toPrecision(5) + " kA)"
      ).join("   /   ") + ". This checks numerical agreement only.";
      el("export").onclick = () => window.downloadReport("IEC 60909", [
        {name:"Inputs", rows:[["Name","Value","Unit"],
          ["IEC 60909-0 edition", p.edition, ""],
          ...fields.map(([key, label, unit]) => [label, p[key], unit]),
          ["Scope", "Three-phase RMS and peak, single source. No compliance assessment.", ""]]},
        {name:"Maximum comparison", rows:[
          ["Location", "Calculated kA", "Reference kA", "Difference kA", "Tolerance kA", "Result"], ...comparison]},
        {name:"Results", rows:[["Quantity","Maximum","Minimum","Unit"], ...rows]},
        {name:"Method", rows:[["Step", "Model", "IEC 60909-0:" + p.edition + " clause"], ...trace]},
      ]);
      el("export").disabled = false;
    } catch (error) {
      el("error").textContent = error.message;
      metrics.innerHTML = "";
      el("table").innerHTML = "";
    }
  }
  form.innerHTML = groups.map(([title, items]) =>
    `<fieldset><legend>${title}</legend>` + items.map(([key, label, unit, value]) =>
      `<label>${label}${unit ? " (" + unit + ")" : ""}` +
      (key === "tolerance_percent"
        ? `<select name="${key}"><option value="6">±6%</option><option value="10">±10%</option></select>`
        : `<input type="number" required min="0" step="any" name="${key}" value="${value}">`) +
      "</label>"
    ).join("") + "</fieldset>").join("");
  check.oninput = refresh;
  check.onsubmit = e => e.preventDefault();
  form.oninput = refresh;
  editionInput.onchange = refresh;
  form.onsubmit = e => e.preventDefault();
  el("reset").onclick = () => { form.reset(); check.reset(); refresh(); };
  refresh();
})();
