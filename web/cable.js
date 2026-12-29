"use strict";

// Schneider Electrical Installation Guide G20, G12 and G16. See docs/cable.md.
const capacities = [[4, 32], [6, 41], [10, 57], [16, 76], [25, 96], [35, 119], [50, 144], [70, 184]];
const temperature = new Map([[30, 1], [35, 0.94], [40, 0.87], [45, 0.79], [50, 0.71]]);
const grouping = new Map([[1, 1], [2, 0.85], [3, 0.79], [4, 0.75]]);

function screenCable({ current, voltage, lengthM, pf, ambient, circuits, budget }) {
  const kt = temperature.get(ambient);
  const kg = grouping.get(circuits);
  if (!kt || !kg) throw Error("Choose a listed temperature and circuit count.");
  if (![current, voltage, lengthM, pf, budget].every(x => Number.isFinite(x) && x > 0)) {
    throw Error("Enter positive numbers in all fields.");
  }
  if (voltage > 1000) throw Error("Use a line voltage up to 1000 V AC.");
  if (pf > 1) throw Error("Power factor cannot exceed 1.");
  if (budget >= 100) throw Error("Drop budget must be below 100%.");
  const rows = capacities.map(([area, base]) => {
    // The factors have two decimal places each. Keep all four places.
    const capacity = Number((base * kt * kg).toFixed(4));
    const drop = Math.sqrt(3) * current * (lengthM / 1000) *
      ((22.5 / area) * pf + 0.08 * Math.sqrt(1 - pf ** 2));
    const percent = 100 * drop / voltage;
    if (!Number.isFinite(percent) || percent <= 0) throw Error("Check the numeric range and units.");
    return { area, base, capacity, drop, percent, currentOK: current <= capacity, dropOK: percent <= budget };
  });
  return { kt, kg, rows, selected: rows.find(row => row.currentOK && row.dropOK) };
}

function cablePage() {
  const get = (id) => document.getElementById(id);
  const form = get("feeder-form");
  const selection = get("selection");
  const candidates = get("candidates");
  const excel = get("excel");
  const display = x => x < 0.01 || x >= 1e6 ? x.toExponential(2) : x.toFixed(2);
  const columns = ["Area mm²", "Base A", "Derated A", "Drop V", "Drop %", "Current check", "Drop check"];
  function refresh() {
    const inputs = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, Number(v)]));
    candidates.replaceChildren();
    excel.disabled = true;
    let study;
    try {
      study = screenCable(inputs);
    } catch (error) {
      selection.textContent = error.message;
      return;
    }
    const { kt, kg, rows, selected } = study;
    const thermal = rows.find(r => r.currentOK);
    const result = selected ? selected.area + " mm²" : "No match in 4–70 mm²";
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
        ["Method C", "Copper PVC 70 °C, three loaded cores, one layer on wall", ""],
        ["Current", inputs.current, "A"], ["Voltage", inputs.voltage, "V"],
        ["Length", inputs.lengthM, "m"], ["Lagging PF", inputs.pf, ""],
        ["Ambient", inputs.ambient, "°C"], ["Touching circuits", inputs.circuits, ""],
        ["Feeder drop budget", inputs.budget, "%"],
        ["Temperature factor", kt, ""], ["Grouping factor", kg, ""],
        ["Resistivity", 22.5, "Ω mm²/km"], ["Reactance", 0.08, "Ω/km"],
        ["First match", result, ""],
        ["Scope", "Educational only. Verify device coordination and fault withstand separately.", ""],
      ] },
      { name: "Results", rows: report },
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
