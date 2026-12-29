(function(){
  "use strict";
  const curves = { NI: [0.14, 0.02], VI: [13.5, 1], EI: [80, 2] };

  function operate(curve, pickup, tms, current) {
    if (current <= pickup) return null;
    const [beta, alpha] = curves[curve];
    const time = tms * beta / Math.expm1(alpha * Math.log1p((current - pickup) / pickup));
    if (!Number.isFinite(time) || time <= 0) throw Error("Operate time outside numeric range.");
    return time;
  }

  function study(settings) {
    const {min, max, required, downCurve, downPickup, downTms, upCurve, upPickup, upTms} = settings;
    if (![min, max, required, downPickup, downTms, upPickup, upTms].every(n => Number.isFinite(n) && n > 0))
      throw Error("Enter a positive number in every field.");
    if (max <= min) throw Error("Maximum fault current must exceed minimum.");
    if (max / min < 1.0001) throw Error("Widen the current range to at least 0.01% for plotting.");
    const start = Math.log(min);
    const step = (Math.log(max) - start) / 100;
    return Array.from({length: 101}, (_, i) => {
      const current = i === 0 ? min : i === 100 ? max : Math.exp(start + i * step);
      const down = operate(downCurve, downPickup, downTms, current);
      const up = operate(upCurve, upPickup, upTms, current);
      const gap = down === null || up === null ? null : up - down;
      const ok = gap !== null && gap >= required;
      let check = ok ? "Meets target" : "Below target";
      if (gap === null) {
        const which = down === null ? (up === null ? "Both" : "Downstream") : "Upstream";
        check = `${which} · no pickup`;
      } else if (gap < 0) check = "Backup first";
      return {current, down, up, gap, ok, check};
    });
  }

  if (typeof module !== "undefined") {
    module.exports = {study, operate};
    return;
  }

  const byId = id => document.getElementById(id);
  const form = byId("relay-inputs");
  const sample = byId("sample");
  const chart = byId("chart");
  const exportButton = byId("export");
  let rows = [];
  let settings;
  const number = value => value === null ? "—" : String(+value.toPrecision(7));
  const tick = value => {
    if (value < 0.001 || value >= 1e6) return value.toExponential(2);
    return String(+value.toPrecision(6));
  };

  function draw() {
    if (!rows.length) {
      chart.replaceChildren();
      return;
    }
    const times = rows.flatMap(r => [r.down, r.up]).filter(t => t !== null);
    if (!times.length) {
      chart.innerHTML = '<p style="text-align:center">Neither relay picks up anywhere in this range.</p>';
      return;
    }

    // SVG coordinates use log time. Samples already have equal log-current spacing.
    const width = Math.max(300, chart.clientWidth);
    const height = Math.min(390, Math.max(250, width * 0.47));
    const left = 84, right = width - 36, top = 38, bottom = height - 58;
    const low = Math.log(Math.min(...times)), high = Math.log(Math.max(...times));
    const pad = Math.max(0.05, (high - low) * 0.07);
    const x = i => left + (right - left) * i / 100;
    const y = t => bottom - (Math.log(t) - low + pad) / (high - low + pad * 2) * (bottom - top);
    let svg = `<svg role="img" aria-label="Log time in seconds versus log current in amperes. Exact samples follow in the grading table." viewBox="0 0 ${width} ${height}" font-size="12" fill="#52657e">
      <text x="14" y="21">Time (s)</text>
      <text x="${(left + right) / 2}" y="${height - 6}" text-anchor="middle">Current (A)</text>`;
    for (let i = 0; i <= 4; i++) {
      const v = bottom - i * (bottom - top) / 4;
      const t = Math.exp(low - pad + i * (high - low + 2 * pad) / 4);
      svg += `<path stroke="#dfe6ef" d="M${left} ${v}H${right}"/>
        <text x="${left - 9}" y="${v + 4}" text-anchor="end">${tick(t)}</text>`;
    }
    for (let i = 0; i <= 100; i += width < 480 ? 50 : 25) {
      svg += `<path stroke="#dfe6ef" d="M${x(i)} ${top}V${bottom}"/>
        <text x="${x(i)}" y="${bottom + 29}" text-anchor="middle">${tick(rows[i].current)}</text>`;
    }
    for (const [i, r] of rows.entries()) {
      if (r.ok) continue;
      svg += `<path stroke="${r.gap === null ? "#8053ad" : "#d45130"}" stroke-width="6"
        d="M${x(i - 0.5)} ${bottom + 7}H${x(i + 0.5)}"/>`;
    }
    const index = Number(sample.value);
    svg += `<path stroke="#64738a" stroke-dasharray="3 4" d="M${x(index)} ${top}V${bottom}"/>`;
    for (const [key, color] of [["down", "#1261e9"], ["up", "#078574"]]) {
      const points = rows.flatMap((r, i) => r[key] === null ? [] : [`${x(i)},${y(r[key])}`]);
      if (!points.length) continue;
      svg += `<polyline fill="none" stroke="${color}" stroke-width="2.8"
        stroke-dasharray="${key === "up" ? "8 4" : "none"}" points="${points.join(" ")}"/>`;
      const marker = points.length === 1 ? 100 : index;
      if (rows[marker][key] !== null)
        svg += `<circle cx="${x(marker)}" cy="${y(rows[marker][key])}" r="5" fill="${color}" stroke="white" stroke-width="1.5"/>`;
    }
    chart.innerHTML = svg + "</svg>";
    const plot = chart.querySelector("svg");
    plot.style.cursor = "crosshair";
    plot.onclick = event => {
      const rect = plot.getBoundingClientRect();
      const pixel = (event.clientX - rect.left) * width / rect.width;
      sample.value = Math.round((pixel - left) * 100 / (right - left));
      inspect();
    };
  }

  function inspect() {
    const point = rows[Number(sample.value)];
    byId("amps").value = point ? `${number(point.current)} A` : "";
    byId("reading").textContent = point
      ? `Downstream ${number(point.down)} s · Upstream ${number(point.up)} s · Gap ${number(point.gap)} s · ${point.check}`
      : "";
    draw();
  }

  function table() {
    const filtered = rows.filter(r => !byId("issues").checked || !r.ok);
    byId("checks").innerHTML = filtered.map(r => `<tr>
      <td>${number(r.current)}</td><td>${number(r.down)}</td>
      <td>${number(r.up)}</td><td>${number(r.gap)}</td>
      <td class="${r.ok ? "" : "issue"}">${r.check}</td></tr>`).join("") ||
      `<tr><td colspan="5">${rows.length ? "No issues at sampled currents." : "No valid results."}</td></tr>`;
  }

  function update() {
    settings = Object.fromEntries(Array.from(form.elements)
      .filter(el => el.name)
      .map(el => [el.name, el.type === "number" ? el.valueAsNumber : el.value]));
    const overview = byId("overview");
    try {
      rows = study(settings);
      byId("problem").textContent = "";
    } catch (error) {
      rows = [];
      byId("problem").textContent = error.message;
    }
    const missing = rows.filter(r => r.gap === null).length;
    const failures = rows.filter(r => r.gap !== null && !r.ok).length;
    const valid = rows.filter(r => r.gap !== null);
    const worst = valid.reduce((a, b) => !a || b.gap < a.gap ? b : a, null);
    overview.classList.toggle("warn", !rows.length || missing + failures > 0);
    overview.textContent = !rows.length ? "Check relay settings." :
      (missing + failures ? `${failures} below target · ${missing} missing pickup · 101 samples`
                          : "All 101 samples meet the target") +
      (worst ? ` · Minimum gap ${number(worst.gap)} s at ${number(worst.current)} A` : "");
    const {min, max, downPickup, upPickup} = settings;
    const outside = min < 2 * Math.max(downPickup, upPickup) || max > 20 * Math.min(downPickup, upPickup);
    byId("bounds").textContent = !rows.length ? "" : outside
      ? "Some samples fall outside 2–20 × pickup. Treat extrapolations as illustrative and check device limits."
      : "Both elements are within 2–20 × pickup. Check actual relay curves and tolerances.";
    exportButton.disabled = sample.disabled = !rows.length;
    inspect();
    table();
  }

  exportButton.onclick = () => {
    const {min, max, required, downCurve, downPickup, downTms, upCurve, upPickup, upTms} = settings;
    window.downloadReport("Relay coordination", [
      {name: "Inputs", rows: [
        ["Parameter", "Value", "Unit"],
        ["Downstream curve", downCurve, "IEC"], ["Downstream pickup", downPickup, "A"],
        ["Downstream time multiplier", downTms, ""],
        ["Upstream curve", upCurve, "IEC"], ["Upstream pickup", upPickup, "A"],
        ["Upstream time multiplier", upTms, ""],
        ["Minimum current", min, "A"], ["Maximum current", max, "A"],
        ["Required interval", required, "s"], ["Scope", byId("bounds").textContent, ""],
        ["Limits", "Ideal relay times only. No breaker or CT model. Sampled checks only.", ""],
      ]},
      {name: "Results", rows: [
        ["Current (A)", "Downstream (s)", "Upstream (s)", "Gap (s)", "Check"],
        ...rows.map(r => [r.current, r.down ?? "", r.up ?? "", r.gap ?? "", r.check]),
      ]},
    ]);
  };
  byId("reset").onclick = () => {
    form.reset();
    sample.value = 100;
    byId("issues").checked = false;
    update();
  };
  byId("issues").onchange = table;
  form.oninput = update;
  form.onsubmit = event => event.preventDefault();
  sample.oninput = inspect;
  window.addEventListener("resize", draw);
  update();
})();
