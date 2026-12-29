"use strict";

// Fields are [label, unit, example, domain]. Results are [label, unit, value].
const voltage = ["Line voltage", "V", 400];
const current = ["Line current", "A", 100];
const factor = ["Power factor", "", 0.9, "pf"];
const resistance = ["Feeder R", "Ω/km", 0.2];
const reactance = ["Feeder X", "Ω/km", 0.08, "nonnegative"];
const root3 = Math.sqrt(3);
const sinPhi = (pf) => Math.sqrt(1 - pf ** 2);

const studies = {
  power: {
    name: "Three-phase power",
    fields: [voltage, current, factor],
    formula: "S = √3 × V × I\nP = S × PF\n|Q| = S × √(1 − PF²)",
    scope: "Use line-to-line RMS voltage and RMS line current for a balanced sinusoidal load. The displacement power factor gives the magnitude of reactive power. The result does not distinguish leading and lagging loads.",
    calculate(v, i, pf) {
      const s = root3 * v * i / 1000;
      return [
        ["Active power", "kW", s * pf],
        ["Apparent power", "kVA", s],
        ["Reactive magnitude", "kvar", s * sinPhi(pf)],
      ];
    },
  },
  drop: {
    name: "Voltage drop",
    fields: [voltage, current, ["One-way length", "km", 0.1], factor, resistance, reactance],
    formula: "ΔV ≈ √3 × I × L × (R × PF + X × √(1 − PF²))\nDrop (%) = 100 × ΔV / V",
    scope: "Use line-to-line RMS voltage, one-way route length and per-phase impedance per kilometre. This approximation assumes a balanced lagging load and small voltage drop. Use a full load flow for large changes.",
    calculate(v, i, length, pf, r, x) {
      const drop = root3 * i * length * (r * pf + x * sinPhi(pf));
      return [
        ["Estimated voltage drop", "V", drop],
        ["Share of line voltage", "%", 100 * drop / v],
      ];
    },
  },
  correction: {
    name: "PF correction",
    fields: [
      ["Active power", "kW", 100],
      ["Initial power factor", "", 0.8, "pf"],
      ["Target power factor", "", 0.95, "pf"],
    ],
    formula: "Q = P × tan(arccos(PF))\nQc = Qinitial − Qtarget",
    scope: "Increase a lagging power factor at constant active power. The ideal bank size excludes harmonics, detuning, voltage variation and available switching steps.",
    calculate(p, initial, target) {
      if (initial >= target) throw Error("Target power factor must exceed initial power factor.");
      const q = (pf) => p * sinPhi(pf) / pf;
      return [
        ["Ideal capacitor bank", "kvar", q(initial) - q(target)],
        ["Before correction", "kvar", q(initial)],
        ["After correction", "kvar", q(target)],
      ];
    },
  },
  loading: {
    name: "Transformer loading",
    fields: [["Rated power", "kVA", 500], ["Load", "kVA", 375, "nonnegative"]],
    formula: "Loading (%) = 100 × load kVA / rated kVA",
    scope: "Compare apparent power with the transformer nameplate rating. A negative difference means the load exceeds that rating. This ratio cannot establish thermal capacity or allowable overload duration.",
    calculate(rated, load) {
      return [
        ["Nameplate loading", "%", 100 * load / rated],
        ["Rating minus load", "kVA", rated - load],
      ];
    },
  },
  radial: {
    name: "Radial fault",
    fields: [
      voltage, ["Source fault level", "MVA", 250],
      ["Source X/R", "", 10, "nonnegative"], ["Transformer rating", "kVA", 1000],
      ["Transformer Z", "%", 6], ["Transformer X/R", "", 10, "nonnegative"],
      [...resistance, "nonnegative"], reactance, ["One-way length", "m", 100, "nonnegative"],
    ],
    formula: "|Zs| = V² / Ssc\n|Zt| = (Z% / 100) × V² / Srated\nZ = Zs + Zt + L × (R + jX)\nIsc = V / (√3 × |Z|)",
    scope: "Two independent bolted three-phase faults on one radial supply. Use nominal line-to-line RMS volts at the fault. The model converts ratings to VA and length to km, then sums per-phase impedances using each X/R ratio. It excludes motor contributions, peak current and IEC 60909 corrections. Do not use it to select protection.",
    calculate(v, mva, ks, kva, pct, kt, r, x, metres) {
      const rs = v ** 2 / (mva * 1e6) / Math.hypot(1, ks);
      const rt = (pct / 100) * v ** 2 / (kva * 1000) / Math.hypot(1, kt);
      const upstreamR = rs + rt;
      const upstreamX = rs * ks + rt * kt;
      const bus = v / root3 / Math.hypot(upstreamR, upstreamX);
      const z = Math.hypot(upstreamR + r * metres / 1000, upstreamX + x * metres / 1000);
      const end = v / root3 / z;
      return [
        ["Feeder-end fault", "kA RMS", end / 1000],
        ["Transformer bus fault", "kA RMS", bus / 1000],
        ["End fault level", "MVA", root3 * v * end / 1e6],
        ["End impedance magnitude", "mΩ", z * 1000],
        ["Current reduction", "%", 100 * (1 - end / bus)],
      ];
    },
  },
};

function evaluate(study, values) {
  study.fields.forEach(([label, , , domain], i) => {
    const x = values[i];
    if (!Number.isFinite(x)) throw Error("Enter a number for " + label + ".");
    if (domain === "nonnegative") {
      if (x < 0) throw Error(label + " cannot be negative.");
    } else if (x <= 0) throw Error(label + " must be positive.");
    if (domain === "pf" && x > 1) throw Error(label + " cannot exceed 1.");
  });
  const results = study.calculate(...values);
  if (results.some(([, , x]) => !Number.isFinite(x))) {
    throw Error("These inputs exceed the numeric range. Check the units and values.");
  }
  return results;
}

function setup() {
  const get = (id) => document.getElementById(id);
  const inputs = get("inputs");
  const answer = get("answer");
  const save = get("save");
  const drafts = new Map();
  const choices = Object.keys(studies);
  let key, study, csv, report;

  function refresh() {
    const fields = [...inputs.querySelectorAll("input")];
    drafts.set(key, fields.map((el) => el.value));
    const values = fields.map((el) => el.valueAsNumber);
    get("xlsx").disabled = save.disabled = true;
    answer.replaceChildren();
    let results;
    try {
      results = evaluate(study, values);
    } catch (error) {
      answer.textContent = error.message;
      return;
    }
    for (const [label, unit, x] of results) {
      const row = document.createElement("div");
      const display = Math.abs(x) >= 1e7 || (x !== 0 && Math.abs(x) < 0.01)
        ? x.toExponential(3) : x.toFixed(unit === "MVA" ? 3 : 2);
      row.innerHTML = label + "<b>" + display + " <small>" + unit + "</small></b>";
      answer.append(row);
    }
    const rows = [
      ["Calculation", "Type", "Quantity", "Unit", "Value"],
      ...study.fields.map(([label, unit], i) => [study.name, "Input", label, unit, values[i]]),
      ...results.map(([label, unit, x]) => [study.name, "Result", label, unit, x]),
    ];
    csv = rows.map((row) => row.join(",")).join("\r\n") + "\r\n";
    report = [
      { name: "Calculation", rows },
      { name: "Method", rows: [["Study", "Details"], ["Equation", study.formula], ["Scope", study.scope]] },
    ];
    get("xlsx").disabled = save.disabled = false;
  }

  function show() {
    const hash = location.hash.slice(1);
    key = choices.includes(hash) ? hash : "power";
    study = studies[key];
    for (const link of get("choices").children) {
      if (link.hash === "#" + key) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
    get("tool").textContent = study.name;
    get("scope").textContent = study.scope;
    get("formula").textContent = study.formula;
    inputs.replaceChildren();
    study.fields.forEach(([name, unit, example, domain], i) => {
      const label = document.createElement("label");
      label.textContent = name + (unit ? " (" + unit + ")" : "");
      const field = document.createElement("input");
      field.type = "number";
      field.step = "any";
      field.min = "0";
      field.required = true;
      if (domain === "pf") field.max = "1";
      field.value = drafts.get(key)?.[i] ?? example;
      label.append(field);
      inputs.append(label);
    });
    refresh();
  }

  for (const id of choices) {
    const link = document.createElement("a");
    link.href = "#" + id;
    link.textContent = studies[id].name;
    get("choices").append(link);
  }
  inputs.oninput = refresh;
  inputs.onsubmit = (event) => event.preventDefault();
  window.onhashchange = show;
  get("restore").onclick = () => {
    drafts.delete(key);
    show();
  };
  get("xlsx").onclick = () => window.downloadReport(study.name, report);
  save.onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    a.download = "gridlab-" + key + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  show();
}

if (typeof document === "undefined") module.exports = { studies, evaluate };
else setup();
