"use strict";

// Schneider G20, G12 and G16 plus TiSoft B.52.5. See docs/cable.md.
const areas = { Cu: [4, 6, 10, 16, 25, 35, 50, 70], Al: [16, 25, 35, 50, 70] };
const cables = {
  PVC: {
    temperature: new Map([[30, 1], [35, 0.94], [40, 0.87], [45, 0.79], [50, 0.71]]),
    Cu: {
      rho: 22.5,
      A2: [23, 29, 39, 52, 68, 83, 99, 125],
      B2: [27, 34, 46, 62, 80, 99, 118, 149],
      C: [32, 41, 57, 76, 96, 119, 144, 184],
    },
    Al: {
      rho: 36,
      A2: [41, 53, 65, 78, 98],
      B2: [48, 62, 77, 92, 116],
      C: [59, 73, 90, 110, 140],
    },
  },
  XLPE: {
    temperature: new Map([[30, 1], [35, 0.96], [40, 0.91], [45, 0.87], [50, 0.82]]),
    Cu: {
      rho: 23.7,
      A2: [30, 38, 51, 68, 89, 109, 130, 164],
      B2: [35, 44, 60, 80, 105, 128, 154, 194],
      C: [40, 52, 71, 96, 119, 147, 179, 229],
    },
    Al: {
      rho: 37.6,
      A2: [55, 71, 87, 104, 131],
      B2: [64, 84, 103, 124, 156],
      C: [76, 90, 112, 136, 174],
    },
  },
};
const onWall = new Map([[1, 1], [2, 0.85], [3, 0.79], [4, 0.75]]);
const enclosed = new Map([[1, 1], [2, 0.80], [3, 0.70], [4, 0.65]]);
const arrangements = {
  A2: "Shared conduit in a thermally insulated wall",
  B2: "Shared conduit on a wooden or masonry wall",
  C: "Single layer clipped to a wall",
};

function screenCable({
  current, voltage, lengthM, pf, ambient, circuits, budget,
  method = "C", material = "Cu", insulation = "PVC",
}) {
  if (!["Cu", "Al"].includes(material) || !["PVC", "XLPE"].includes(insulation) ||
      !["A2", "B2", "C"].includes(method)) throw Error("Unsupported cable configuration.");
  const cable = cables[insulation][material];
  const kt = cables[insulation].temperature.get(ambient);
  const kg = (method === "C" ? onWall : enclosed).get(circuits);
  if (!kt || !kg) throw Error("Choose a listed temperature and circuit count.");
  if (![current, voltage, lengthM, pf, budget].every(x => Number.isFinite(x) && x > 0)) {
    throw Error("Enter positive numbers in all fields.");
  }
  if (voltage > 1000) throw Error("Use a line voltage up to 1000 V AC.");
  if (pf > 1) throw Error("Power factor cannot exceed 1.");
  if (budget >= 100) throw Error("Drop budget must be below 100%.");
  const rows = areas[material].map((area, i) => {
    const base = cable[method][i];
    // The factors have two decimal places each. Keep all four places.
    const capacity = Number((base * kt * kg).toFixed(4));
    const drop = Math.sqrt(3) * current * (lengthM / 1000) *
      ((cable.rho / area) * pf + 0.08 * Math.sqrt(1 - pf ** 2));
    const percent = 100 * drop / voltage;
    if (!Number.isFinite(percent) || percent <= 0) throw Error("Check the numeric range and units.");
    return { area, base, capacity, drop, percent, currentOK: current <= capacity, dropOK: percent <= budget };
  });
  return { kt, kg, rho: cable.rho, rows, selected: rows.find(row => row.currentOK && row.dropOK) };
}

function cablePage() {
  const get = (id) => document.getElementById(id);
  const form = get("feeder-form");
  const selection = get("selection");
  const candidates = get("candidates");
  const excel = get("excel");
  const alternatives = get("alternatives");
  const configurations = [];
  for (const material of Object.keys(areas)) {
    for (const method of Object.keys(arrangements)) {
      const button = document.createElement("button");
      button.onclick = () => {
        form.elements.namedItem("method").value = method;
        form.elements.namedItem("material").value = material;
        refresh();
      };
      alternatives.append(button);
      configurations.push({ button, material, method });
    }
  }
  const display = x => x < 0.01 || x >= 1e6 ? x.toExponential(2) : x.toFixed(2);
  const columns = ["Area mm²", "Base A", "Derated A", "Drop V", "Drop %", "Current check", "Drop check"];
  function refresh() {
    const inputs = Object.fromEntries([...new FormData(form)].map(([k, v]) =>
      [k, ["material", "method", "insulation"].includes(k) ? v : Number(v)]));
    get("arrangement").textContent = arrangements[inputs.method];
    candidates.replaceChildren();
    excel.disabled = true;
    alternatives.parentElement.hidden = true;
    let study, comparisons;
    try {
      study = screenCable(inputs);
      comparisons = configurations.map(({ material, method }) =>
        screenCable({ ...inputs, material, method }));
    } catch (error) {
      selection.textContent = error.message;
      return;
    }
    const { kt, kg, rows, selected, rho } = study;
    const summary = [["Material", "Method", "Insulation", "Grouping factor", "First match mm²"]];
    alternatives.parentElement.hidden = false;
    configurations.forEach(({ button, material, method }, i) => {
      const comparison = comparisons[i];
      const size = comparison.selected?.area;
      summary.push([material, method, inputs.insulation, comparison.kg, size ?? "No match"]);
      button.setAttribute("aria-pressed", String(material === inputs.material && method === inputs.method));
      button.innerHTML = `<small>${material} · ${method}</small>${size ? size + " mm²" : "No match"}`;
    });
    const thermal = rows.find(r => r.currentOK);
    const result = selected ? selected.area + " mm²" : `No match in ${rows[0].area}–70 mm²`;
    const reason = !thermal ? "All candidates fall below the design current."
      : !selected ? "Every candidate exceeds the feeder drop budget."
      : thermal !== selected ? thermal.area + " mm² carries the load but exceeds the drop budget."
      : "The first size that carries the load also meets the drop budget.";
    selection.innerHTML = `Smallest candidate meeting both checks
      <strong class="${selected ? "" : "warn"}">${result}</strong>
      ${reason}<p>Temperature × grouping · ${kt.toFixed(2)} × ${kg.toFixed(2)} = ${(kt * kg).toFixed(4)}</p>`;
    const report = [columns];
    for (const row of rows) {
      const { area, base, capacity, drop, percent, currentOK, dropOK } = row;
      const tr = candidates.insertRow();
      if (row === selected) tr.className = "selected";
      const failures = [!currentOK && "Current", !dropOK && "Drop"].filter(Boolean);
      const status = failures.length ? failures.join(" + ") + " fail" : row === selected ? "First match" : "Both pass";
      [area, base, display(capacity), display(drop), display(percent), status].forEach(value => {
        tr.insertCell().textContent = value;
      });
      if (failures.length) tr.lastElementChild.className = "fail";
      report.push([area, base, capacity, drop, percent, currentOK ? "Pass" : "Fail", dropOK ? "Pass" : "Fail"]);
    }
    excel.disabled = false;
    excel.onclick = () => window.downloadReport("Cable sizing", [
      { name: "Inputs", rows: [
        ["Name", "Value", "Unit"],
        ["Method " + inputs.method, arrangements[inputs.method], ""],
        ["Conductor", inputs.material, ""], ["Insulation", inputs.insulation, ""],
        ["Loaded cores", 3, ""],
        ["Current", inputs.current, "A"], ["Voltage", inputs.voltage, "V"],
        ["Length", inputs.lengthM, "m"], ["Lagging PF", inputs.pf, ""],
        ["Ambient", inputs.ambient, "°C"], ["Touching circuits", inputs.circuits, ""],
        ["Feeder drop budget", inputs.budget, "%"],
        ["Temperature factor", kt, ""], ["Grouping factor", kg, ""],
        ["Resistivity", rho, "Ω mm²/km"], ["Reactance", 0.08, "Ω/km"],
        ["First match", result, ""],
        ["Scope", "Educational only. Verify device coordination and fault withstand separately.", ""],
      ] },
      { name: "Results", rows: report },
      { name: "Comparison", rows: summary },
    ]);
  }
  form.oninput = refresh;
  form.onsubmit = e => e.preventDefault();
  get("example").onclick = () => {
    form.reset();
    refresh();
  };
  refresh();
}

if (typeof document === "undefined") module.exports = { screenCable };
else cablePage();
