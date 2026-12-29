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

  function chain(relays, {min, max, required}) {
    if (!Array.isArray(relays) || relays.length < 2)
      throw Error("Enter at least two relays.");
    if (relays.some(r => !Object.hasOwn(curves, r.curve)))
      throw Error("Select an IEC curve for each relay.");
    return relays.slice(1).map((up, index) => {
      const down = relays[index];
      return study({
        min, max, required,
        downCurve: down.curve, downPickup: down.pickup, downTms: down.tms,
        upCurve: up.curve, upPickup: up.pickup, upTms: up.tms,
      }).map(row => ({...row, pair: index + 1}));
    });
  }

  if (typeof module !== "undefined") {
    module.exports = {study, operate, chain};
    return;
  }

  const byId = id => document.getElementById(id);
  const form = byId("relay-inputs");
  const stages = byId("stages");
  const sample = byId("sample");
  const chart = byId("chart");
  const exportButton = byId("export");
  const filter = byId("pair-filter");
  const jump = byId("jump-relay");
  const legend = document.querySelector(".curve-key");
  const styles = [
    ["#1261e9", "none"], ["#078574", "8 4"], ["#7142be", "3 3"],
    ["#bd5313", "12 4 3 4"], ["#a6246a", "16 6"], ["#263952", "6 4 2 4"],
  ];
  const pairLabel = pair => `R${pair} → R${pair + 1}`;
  let settings, relays, pairs;
  const visiblePairs = () => filter.value === "all" ? pairs : pairs.slice(+filter.value - 1, +filter.value);
  const number = value => value === null ? "—" : String(+value.toPrecision(7));
  const tick = value => {
    if (value < 0.001 || value >= 1e6) return value.toExponential(2);
    return String(+value.toPrecision(5));
  };

  function draw() {
    const selected = visiblePairs();
    legend.replaceChildren();
    if (!selected.length) {
      chart.replaceChildren();
      return;
    }
    const rows = selected[0];
    // Each shared relay appears just once, even though its times enter two pair checks.
    const traces = [rows.map(r => r.down), ...selected.map(series => series.map(r => r.up))];
    const times = traces.flat().filter(t => t !== null);
    if (!times.length) {
      chart.innerHTML = '<p style="text-align:center">No selected relay picks up in this range.</p>';
      return;
    }
    const width = Math.max(300, chart.clientWidth);
    const height = Math.min(390, Math.max(250, width * 0.47)) + 12 * (selected.length - 1);
    const left = 84, right = width - 36, top = 38, bottom = height - 58 - 12 * (selected.length - 1);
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
        <text x="${x(i)}" y="${height - 29}" text-anchor="middle">${tick(rows[i].current)}</text>`;
    }
    selected.forEach((series, lane) => {
      const v = bottom + 10 + lane * 12;
      svg += `<text x="${left - 9}" y="${v + 4}" font-size="10" text-anchor="end">${pairLabel(series[0].pair)}</text>
        <path stroke="#e6edf6" stroke-width="6" d="M${left} ${v}H${right}"/>`;
      for (const [i, r] of series.entries()) {
        if (r.ok) continue;
        svg += `<path stroke="${r.gap === null ? "#8053ad" : "#d45130"}" stroke-width="6"
          d="M${x(i - 0.5)} ${v}H${x(i + 0.5)}"/>`;
      }
    });
    const index = Number(sample.value);
    svg += `<path stroke="#64738a" stroke-dasharray="3 4" d="M${x(index)} ${top}V${bottom}"/>`;
    traces.forEach((trace, offset) => {
      const id = rows[0].pair + offset;
      const [color, dash] = styles[id - 1];
      const points = trace.flatMap((t, i) => t === null ? [] : [`${x(i)},${y(t)}`]);
      const label = document.createElement("span");
      label.innerHTML = `<svg width="26" height="10" aria-hidden="true">
        <path d="M0 5h26" stroke="${color}" stroke-width="3" stroke-dasharray="${dash}"/></svg>R${id}` +
        (points.length ? "" : " (no pickup)");
      legend.append(label);
      if (!points.length) return;
      svg += `<polyline fill="none" stroke="${color}" stroke-width="2.8"
        stroke-dasharray="${dash}" points="${points.join(" ")}"/>`;
      const marker = points.length === 1 ? 100 : index;
      if (trace[marker] !== null)
        svg += `<circle cx="${x(marker)}" cy="${y(trace[marker])}" r="5" fill="${color}" stroke="white" stroke-width="1.5"/>`;
    });
    legend.insertAdjacentHTML("beforeend", '<span class="flag">Below target</span><span class="flag missing">No pickup</span>');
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
    const points = visiblePairs().map(rows => rows[Number(sample.value)]);
    byId("amps").value = points.length ? `${number(points[0].current)} A` : "";
    byId("reading").innerHTML = points.map(r =>
      `<div><b>${pairLabel(r.pair)}</b> · ${number(r.down)} s → ${number(r.up)} s · Gap ${number(r.gap)} s · ` +
      `<span class="${r.ok ? "" : "issue"}">${r.check}</span></div>`
    ).join("");
    draw();
  }

  function table() {
    const filtered = visiblePairs().flat().filter(r => !byId("issues").checked || !r.ok);
    byId("checks").innerHTML = filtered.map(r => `<tr>
      <td>${pairLabel(r.pair)}</td><td>${number(r.current)}</td><td>${number(r.down)}</td>
      <td>${number(r.up)}</td><td>${number(r.gap)}</td>
      <td class="${r.ok ? "" : "issue"}">${r.check}</td></tr>`).join("") ||
      `<tr><td colspan="6">${pairs.length ? "No issues at sampled currents." : "No valid results."}</td></tr>`;
  }

  function update() {
    settings = Object.fromEntries(Array.from(form.elements)
      .filter(el => el.name)
      .map(el => [el.name, el.type === "number" ? el.valueAsNumber : el.value]));
    relays = Array.from(stages.children, (_, index) => {
      const key = ["down", "up"][index] || `r${index + 1}`;
      return {curve: settings[key + "Curve"], pickup: settings[key + "Pickup"], tms: settings[key + "Tms"]};
    });
    const overview = byId("overview");
    try {
      pairs = chain(relays, settings);
      byId("problem").textContent = "";
    } catch (error) {
      pairs = [];
      byId("problem").textContent = error.message;
    }
    const rows = pairs.flat();
    const missing = rows.filter(r => r.gap === null).length;
    const failures = rows.filter(r => r.gap !== null && !r.ok).length;
    const valid = rows.filter(r => r.gap !== null);
    const worst = valid.reduce((a, b) => !a || b.gap < a.gap ? b : a, null);
    overview.classList.toggle("warn", !rows.length || missing + failures > 0);
    const checks = pairs.length === 1 ? "101 samples" : `${rows.length} checks across ${pairs.length} pairs`;
    overview.textContent = !rows.length ? "Check relay settings." :
      (missing + failures ? `${failures} below target · ${missing} missing pickup · ${checks}`
                          : `All ${checks} meet the target`) +
      (worst ? ` · Minimum gap ${number(worst.gap)} s at ${number(worst.current)} A (${pairLabel(worst.pair)})` : "");
    const outside = relays.some(r => settings.min < 2 * r.pickup || settings.max > 20 * r.pickup);
    byId("bounds").textContent = !rows.length ? "" : outside
      ? "Some samples fall outside 2–20 × pickup. Treat extrapolations as illustrative and check device limits."
      : "All elements are within 2–20 × pickup. Check actual relay curves and tolerances.";
    exportButton.disabled = sample.disabled = !rows.length;
    inspect();
    table();
  }

  exportButton.onclick = () => {
    const {min, max, required} = settings;
    window.downloadReport("Relay coordination", [
      {name: "Inputs", rows: [
        ["Parameter", "Value", "Unit"],
        ...relays.flatMap((r, i) => [
          [`R${i + 1} curve`, r.curve, "IEC"], [`R${i + 1} pickup`, r.pickup, "A"],
          [`R${i + 1} time multiplier`, r.tms, ""],
        ]),
        ["Minimum current", min, "A"], ["Maximum current", max, "A"],
        ["Required interval per pair", required, "s"], ["Scope", byId("bounds").textContent, ""],
        ["Order", "R1 is closest to the fault. Each higher number is one stage nearer the source.", ""],
        ["Limits", "Ideal relay times only. No breaker or CT model. Sampled checks only.", ""],
      ]},
      {name: "Results", rows: [
        ["Current (A)", "Downstream (s)", "Upstream (s)", "Gap (s)", "Check", "Pair"],
        ...pairs.flat().map(r => [r.current, r.down ?? "", r.up ?? "", r.gap ?? "", r.check, pairLabel(r.pair)]),
      ]},
    ]);
  };
  function rebuild() {
    const count = stages.childElementCount;
    byId("add-relay").disabled = count >= styles.length;
    byId("remove-relay").disabled = count <= 2;
    byId("primary-label").hidden = count > 2;
    jump.hidden = count === 2;
    jump.replaceChildren(new Option("Jump to…", ""));
    for (let i = 1; i <= count; i++) jump.add(new Option(`R${i}`, String(i)));
    filter.hidden = count === 2;
    filter.replaceChildren(new Option("All pairs", "all"));
    for (let i = 1; i < count; i++) filter.add(new Option(pairLabel(i), String(i)));
    update();
  }
  byId("add-relay").onclick = () => {
    const stage = stages.children[1].cloneNode(true);
    const id = stages.childElementCount + 1;
    stage.querySelector("legend").textContent = `R${id} · Upstream backup`;
    for (const field of stage.querySelectorAll("[name]"))
      field.name = field.name.replace(/^up/, `r${id}`);
    stage.querySelector("select").value = "NI";
    stage.querySelector("[name$=Pickup]").value = 100 * (id + 1);
    stage.querySelector("[name$=Tms]").value = id / 10;
    stages.append(stage);
    rebuild();
    stages.scrollTop = stages.scrollHeight;
    stage.querySelector("select").focus({preventScroll: true});
  };
  byId("remove-relay").onclick = () => {
    stages.lastElementChild.remove();
    rebuild();
  };
  byId("reset").onclick = () => {
    while (stages.childElementCount > 2) stages.lastElementChild.remove();
    form.reset();
    stages.scrollTop = 0;
    sample.value = 100;
    byId("issues").checked = false;
    rebuild();
  };
  filter.onchange = () => {
    inspect();
    table();
  };
  jump.onchange = () => {
    if (!jump.value) return;
    const stage = stages.children[Number(jump.value) - 1];
    stage.scrollIntoView({block: "nearest"});
    stage.querySelector("select").focus({preventScroll: true});
    jump.value = "";
  };
  byId("issues").onchange = table;
  form.oninput = update;
  form.onsubmit = event => event.preventDefault();
  sample.oninput = inspect;
  window.addEventListener("resize", draw);
  rebuild();
})();
