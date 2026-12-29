const $ = (id) => document.getElementById(id);
const icons = {
  expand: "M9 4H4v5M15 4h5v5M4 15v5h5M20 15v5h-5",
  gen: "M2 12a10 10 0 1 0 20 0a10 10 0 1 0-20 0M5 12Q8 4 12 12T19 12",
  demand: "M12 2v10M6 12h12l-6 10z",
  book: "M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21",
  git: "M6 7v10M6 14Q18 14 18 7M3 4a3 3 0 1 0 6 0a3 3 0 1 0-6 0M3 20a3 3 0 1 0 6 0a3 3 0 1 0-6 0M15 4a3 3 0 1 0 6 0a3 3 0 1 0-6 0",
  reset: "M4 10a8 8 0 1 1 1 7M4 4v6h6",
  download: "M12 3v12m-5-5 5 5 5-5M4 15v6h16v-6",
  network: "M9 2h6v6H9zM2 16h6v6H2zM16 16h6v6h-6zM12 8v4m-7 4v-4h14v4",
  sliders: "M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zM13 15h4v4h-4z",
  play: "M6 3v18l14-9z",
  table: "M3 4h18v16H3zM3 9h18M3 14h18M10 9v11",
  transform:
    "M2 12a7 7 0 1 0 14 0a7 7 0 1 0-14 0M8 12a7 7 0 1 0 14 0a7 7 0 1 0-14 0",
  flow: "M1 12h21m-7-5 7 5-7 5",
  bolt: "M14 2 4 14h7l-1 8L20 10h-8z",
  wave: "M1 12h5l4-10 4 20 4-10h5",
  loss: "M2 5l8 8 4-4 8 9m-7 0h7v-7",
  meter: "M3 18a10 10 0 1 1 18 0H3M12 15l5-6",
};
const icon = (k) =>
  `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[k]}"/></svg>`;
document
  .querySelectorAll("[data-icon]")
  .forEach((e) => e.insertAdjacentHTML("afterbegin", icon(e.dataset.icon)));
const [original, lines] = ieee,
  types = ["", "PQ", "PV", "Slack"];
let data,
  flow,
  selected,
  mode,
  tab,
  dirty,
  study,
  sweep,
  rows,
  zoom = 1,
  cx = 550,
  cy = 290,
  params,
  kind;
const fmt = (x, n = 3) => Number(x).toFixed(n);
// Each route runs from the first terminal in case.js to the second.
// Vertical bars have separate attachment points for parallel paths.
const coords = [
  [105, 120],
  [105, 300],
  [105, 480],
  [360, 350],
  [360, 120],
  [600, 120],
  [600, 490],
  [360, 490],
  [825, 350],
  [825, 240],
  [600, 240],
  [825, 120],
  [1010, 120],
  [1010, 350],
];
const paths = [
  [
    [105, 142],
    [181, 142],
    [181, 273],
    [105, 273],
  ],
  [
    [105, 103],
    [360, 103],
  ],
  [
    [105, 326],
    [181, 326],
    [181, 452],
    [105, 452],
  ],
  [
    [105, 300],
    [265, 300],
    [265, 350],
    [360, 350],
  ],
  [
    [105, 287],
    [231, 287],
    [231, 138],
    [360, 138],
  ],
  [
    [105, 480],
    [268, 480],
    [268, 377],
    [360, 377],
  ],
  [
    [360, 325],
    [435, 325],
    [435, 143],
    [360, 143],
  ],
  [
    [360, 371],
    [472, 371],
    [472, 490],
    [600, 490],
  ],
  [
    [360, 350],
    [825, 350],
  ],
  [
    [360, 91],
    [600, 91],
  ],
  [
    [600, 145],
    [675, 145],
    [675, 210],
    [600, 210],
  ],
  [
    [600, 120],
    [825, 120],
  ],
  [
    [600, 96],
    [684, 96],
    [684, 33],
    [937, 33],
    [937, 88],
    [1010, 88],
  ],
  [
    [600, 510],
    [360, 510],
  ],
  [
    [600, 480],
    [745, 480],
    [745, 374],
    [825, 374],
  ],
  [
    [825, 330],
    [904, 330],
    [904, 240],
    [825, 240],
  ],
  [
    [825, 350],
    [1010, 350],
  ],
  [
    [825, 240],
    [600, 240],
  ],
  [
    [825, 103],
    [1010, 103],
  ],
  [
    [1010, 145],
    [950, 145],
    [950, 318],
    [1010, 318],
  ],
];
let lineIndex = -1,
  layer = "Voltage";
function inspect() {
  for (const btn of $("bars").children)
    btn.classList.toggle("chosen", +btn.dataset.id === selected);
  const k = lineIndex,
    [a, b, r, x, bc, t] = lines[k] || [],
    f = flow.flows[k];
  const values =
    k < 0
      ? [
          [types[data[selected][0]] + " bus", selected + 1],
          ["Voltage", fmt(flow.volts[selected], 4) + " pu"],
          ["Angle", fmt((flow.angles[selected] * 180) / Math.PI, 2) + "°"],
          ["Net injection", fmt(flow.S[selected][0] * 100, 2) + " MW"],
        ]
      : [
          [t === 1 ? "Branch" : "Transformer", a + 1 + " – " + (b + 1)],
          ["From end", fmt(f[0], 2) + " MW"],
          ["To end", fmt(f[2], 2) + " MW"],
          ["Loss", fmt(f[0] + f[2], 3) + " MW"],
          ["R + jX", r + " + j" + x + " pu"],
          [t === 1 ? "Charging B" : "Tap", t === 1 ? bc + " pu" : t],
        ];
  $("readout").innerHTML = values
    .map(([key, v]) => `<span>${key}<b>${v}</b></span>`)
    .join("");
}
function draw() {
  let shapes = "";
  paths.forEach((route, k) => {
    const [i, j, r, x, b, t] = lines[k],
      f = flow.flows[k];
    const segments = route.slice(1).map(([x, y], n) => {
      const [p, q] = route[n],
        dx = x - p,
        dy = y - q;
      return {
        length: Math.hypot(dx, dy),
        pos: (s) =>
          "translate(" +
          (p + dx * s) +
          " " +
          (q + dy * s) +
          ") rotate(" +
          (Math.atan2(dy, dx) * 180) / Math.PI +
          ")",
      };
    });
    const seg = segments.sort((a, b) => b.length - a.length)[0];
    const hot = lineIndex === k,
      linked = lineIndex < 0 && (i === selected || j === selected);
    const path = "M" + route.map((p) => p.join(" ")).join("L");
    const label =
      "Bus " + (i + 1) + " to " + (j + 1) + " · " + fmt(f[0], 2) + " MW";
    shapes += `<g data-line="${k}" tabindex="0" role="button" aria-label="${label}" class="wire ${hot ? "hot" : linked ? "linked" : ""}"><title>${label}</title>
  <path d="${path}" stroke="transparent" stroke-width="18" fill="none"/>
  <path class="conductor" d="${path}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/>`;
    if (t !== 1)
      shapes += `<g transform="${seg.pos(0.48)}" stroke="currentColor" stroke-width="2.7"><rect x="-22" y="-14" width="44" height="28" fill="#101f34" stroke="none"/><circle cx="-8" r="13" fill="none"/><circle cx="8" r="13" fill="none"/></g>`;
    if (Math.abs(f[0]) > 0.0001)
      shapes += `<path transform="${seg.pos(t === 1 ? 0.5 : 0.79)} rotate(${f[0] < 0 ? 180 : 0})" d="M-7 -6L7 0 -7 6Z" fill="currentColor"/>`;
    shapes += "</g>";
  });
  coords.forEach(([x, y], i) => {
    const [type, p, q] = data[i],
      c = ["", "#6dbbff", "#4ee3b7", "#c6a0ff"][type];
    const active = i === selected && (lineIndex < 0 || mode);
    const label =
      layer === "Voltage"
        ? fmt(flow.volts[i]) + " pu"
        : layer === "Angle"
          ? fmt((flow.angles[i] * 180) / Math.PI, 1) + "°"
          : fmt(flow.S[i][0] * 100, 1) + " MW";
    const left = i === 12 || i === 13;
    const tx = left ? -7 : 0;
    shapes += `<g role="button" tabindex="0" data-bus="${i}" aria-label="Bus ${i + 1}, ${label}" class="node" transform="translate(${x} ${y})" color="${c}">
  <rect x="-32" y="-37" width="64" height="74" fill="transparent"/>
  ${active ? '<rect x="-13" y="-40" rx="9" width="26" height="80" fill="' + (mode ? "#ff9346" : "#47b5ff") + '" opacity=".27"/>' : ""}
  <path class="bar" d="M0 -32V32" stroke="${mode && active ? "#ffad62" : c}" stroke-width="8" stroke-linecap="round"/>
  <g text-anchor="middle" font-weight="600" class="buslabel" transform="translate(${tx} -45)"><text fill="#fff" font-size="18" y="-17">Bus ${i + 1}</text><text fill="${c}" font-size="16">${label}</text></g>
  <text class="compact" text-anchor="middle" y="-44" font-size="34" fill="white" font-weight="700">${i + 1}</text>`;
    if (type > 1)
      shapes += `<g transform="translate(-61 0)" stroke="currentColor" fill="none" stroke-width="2.5"><path d="M20 0H61"/><circle r="20" fill="#10243b"/><path d="M-13 0Q-6 -17 0 0T13 0"/></g>`;
    if (p || q)
      shapes += `<g transform="translate(0 ${[5, 9, 10, 11].includes(i) ? 12 : 32})" stroke="currentColor" stroke-width="2.5"><path d="M0 0${[5, 9, 10, 11].includes(i) ? "H-32V12" : "V12"}" fill="none"/><path transform="translate(${[5, 9, 10, 11].includes(i) ? -32 : 0} 0)" d="M-7 12H7L0 24Z" fill="currentColor"/></g>`;
    if (data[i][3])
      shapes +=
        '<g stroke="currentColor" stroke-width="2.5" fill="none"><path d="M0 10H44V14M53 14H35M53 19H35M44 19V30M53 30H35M50 34H38M47 38H41"/></g>';
    if (mode && active)
      shapes +=
        '<path d="M-13 -22L-29 2H-19L-26 21L-5 -5H-17Z" fill="#ffa453"/>';
    shapes += "</g>";
  });
  $("diagram").innerHTML = shapes;
  inspect();
  view();
}
function view() {
  $("diagram").classList.toggle("magnified", zoom >= 2);
  const w = 1100 / zoom,
    h = 580 / zoom;
  cx = Math.max(w / 2, Math.min(1100 - w / 2, cx));
  cy = Math.max(h / 2, Math.min(580 - h / 2, cy));
  $("diagram").setAttribute(
    "viewBox",
    [cx - w / 2, cy - h / 2, w, h].join(" "),
  );
  $("fit").textContent = Math.round(zoom * 100) + "%";
  $("diagram").style.touchAction = zoom === 1 ? "pan-y" : "none";
}
$("plus").onclick = () => {
  zoom = Math.min(3, zoom + 0.5);
  view();
};
$("out").onclick = () => {
  zoom = Math.max(1, zoom - 0.5);
  view();
};
$("fit").onclick = () => {
  zoom = 1;
  view();
};
let drag;
$("diagram").onpointerdown = (e) => {
  if (zoom > 1 && !e.target.closest("[data-bus]")) {
    drag = [e.clientX, e.clientY, cx, cy];

  }
};
$("diagram").onpointermove = (e) => {
  if (drag) {
    if (Math.hypot(e.clientX - drag[0], e.clientY - drag[1]) < 4) return;
    $("diagram").setPointerCapture(e.pointerId);
    let unit = $("diagram").getScreenCTM().a;
    cx = drag[2] - (e.clientX - drag[0]) / unit;
    cy = drag[3] - (e.clientY - drag[1]) / unit;
    view();
  }
};
$("diagram").onlostpointercapture = () => (drag = null);
window.addEventListener("pointerup", () => (drag = null));
window.addEventListener("pointercancel", () => (drag = null));
function field(id, label, v, min = -500, max = 500, wide = false) {
  return `<label class="${wide ? "wide" : ""}">${label}<input required type=number step=any id="${id}" value="${v}" min="${min}" max="${max}"></label>`;
}
function controls() {
  $("bus").value = selected;
  $("loadFields").hidden = mode;
  $("load").setAttribute("aria-pressed", !mode);
  $("faults").setAttribute("aria-pressed", mode);
  $("load").classList.toggle("active", !mode);
  $("faults").classList.toggle("active", mode);
  const [type, p, q, s, g, v] = data[selected];
  $("fields").innerHTML = mode
    ? `<label class=wide>Fault type<select id=type>${["SLG", "LL", "LLG"].map((k, i) => `<option ${kind === k ? "selected" : ""} value="${k}">${["A to ground", "B to C", "B and C to ground"][i]}</option>`).join("")}</select></label><div class="wide muted">Assumed sequence impedances (pu)</div>` +
      params
        .map((n, i) =>
          field(
            "z" + i,
            ["R₁", "X₁", "R₂", "X₂", "R₀", "X₀", "Fault R", "Fault X"][i],
            n,
            i % 2 && i < 6 ? 0.000001 : 0,
            100,
          ),
        )
        .join("")
    : field("p", "Load (MW)", p, 0) +
      field("q", "Load (Mvar)", q) +
      (type === 2 ? field("g", "Gen. (MW)", g, 0) : "") +
      (type !== 1 ? field("v", "Voltage (pu)", v, 0.8, 1.2, type === 3) : "") +
      `<div class="wide muted">Voltage angle &nbsp; ${fmt((flow.angles[selected] * 180) / Math.PI, 2)}° &nbsp; · &nbsp; ${types[type]} bus</div>`;
  if (mode) {
    $("z4").disabled = $("z5").disabled = kind === "LL";
  }
}
function pending() {
  dirty = true;
  $("context").hidden = false;
  $("context").textContent = "Results show the last successful run. Run the simulation to apply edits.";
  $("status").removeAttribute("title");
  for (const button of $("tabs").children) button.disabled = true;
  $("status").textContent = "Pending changes";
  $("status").className = "pending";
  $("xlsx").disabled = $("export").disabled = true;
  $("message").textContent = "Run to update the displayed results.";
}
function selectBus(i) {
  if (!$("form").reportValidity()) {
    $("bus").value = selected;
    return;
  }
  selected = i;
  lineIndex = -1;
  if (zoom > 1) [cx, cy] = coords[i];
  controls();
  draw();
  if (mode) run();
  else if (!dirty) table();
}
$("diagram").onclick = (e) => {
  let target = e.target.closest("[data-bus]");
  if (target) selectBus(+target.dataset.bus);
  else if (e.target.closest("[data-line]")) {
    let k = +e.target.closest("[data-line]").dataset.line;
    lineIndex = lineIndex === k ? -1 : k;
    draw();
    if (!dirty) table();
  }
};
$("diagram").onkeydown = (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    const target = e.target.closest("[data-bus],[data-line]");
    if (!target) return;
    const key = target.hasAttribute("data-line") ? "line" : "bus";
    target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    document.querySelector(`[data-${key}="${target.dataset[key]}"]`)?.focus();
  }
};
$("bus").onchange = (e) => selectBus(+e.target.value);
$("fields").oninput = () => {
  pending();
  if (mode) {
    kind = $("type").value;
    $("z4").disabled = $("z5").disabled = kind === "LL";
    params = params.map((v, i) =>
      $("z" + i).disabled ? v : $("z" + i).valueAsNumber,
    );
  } else
    ["p", "q", null, "g", "v"].forEach((k, i) => {
      if (k && $(k)) data[selected][i + 1] = $(k).valueAsNumber;
    });
};
$("scale").oninput = () => {
  $("pct").value = $("scale").value + "%";
  pending();
};
function studyRows(tab) {
  let rows;
  if (tab === "Buses")
    rows = [
      [
        "Bus",
        "Type",
        "Voltage (pu)",
        "Angle (°)",
        "Net P (MW)",
        "Net Q (Mvar)",
      ],
      ...data.map((b, i) => [
        "Bus " + (i + 1),
        types[b[0]],
        fmt(flow.volts[i], 5),
        fmt((flow.angles[i] * 180) / Math.PI),
        ...flow.S[i].map((v) => fmt(v * 100)),
      ]),
    ];
  if (tab === "Branches")
    rows = [
      ["Branch", "From MW", "From Mvar", "To MW", "To Mvar", "Loss (MW)"],
      ...lines.map(([i, j], k) => [
        `${i + 1} – ${j + 1}`,
        ...flow.flows[k].map((n) => fmt(n)),
        fmt(flow.flows[k][0] + flow.flows[k][2]),
      ]),
    ];
  if (tab === "Currents")
    rows = [
      ["Bus", "Fault", "Path", "Current (pu)", "Angle (°)"],
      ...study.currents.map((z, i) => [
        selected + 1,
        kind,
        ["Phase A", "Phase B", "Phase C", "Ground"][i],
        fmt(abs(z), 5),
        abs(z) < 1e-10 ? "—" : fmt((Math.atan2(z[1], z[0]) * 180) / Math.PI, 2),
      ]),
    ];
  if (tab === "Phasors") {
    const polarRow = (z) => [
      fmt(abs(z), 5),
      abs(z) < 1e-10 ? "—" : fmt(Math.atan2(z[1], z[0]) * 180 / Math.PI, 2),
    ];
    rows = [
      ["Bus", "Fault", "Component", "I (pu)", "I angle (°)", "V (pu)", "V angle (°)"],
      ...["Phase A", "Phase B", "Phase C", "Zero", "Positive", "Negative"].map((name, i) => [
        selected + 1, kind, name,
        ...polarRow(i < 3 ? study.currents[i] : study.sequenceCurrent[i - 3]),
        ...polarRow(i < 3 ? study.phaseVoltage[i] : study.sequenceVoltage[i - 3]),
      ]),
    ];
  }
  if (tab === "Load sweep") {
    sweep ??= [50, 75, 100, 125, 150].map((percent) => {
      const demand = data.reduce((s, b) => s + b[1], 0) * percent / 100;
      try {
        const result = solve(data, lines, percent / 100);
        const min = Math.min(...result.volts);
        return [percent, fmt(demand), fmt(result.loss), fmt(min, 5),
          result.volts.indexOf(min) + 1, result.it];
      } catch {
        return [percent, fmt(demand), "Unsolved", "—", "—", "—"];
      }
    });
    rows = [["Load (%)", "Demand (MW)", "Loss (MW)", "Min V (pu)", "Lowest bus", "Iterations"], ...sweep];
  }
  return rows;
}

function table() {
  const tabs = mode ? ["Currents", "Phasors", "Buses", "Branches"] : ["Buses", "Branches", "Load sweep"];
  $("caption").textContent = {
    Currents: "RMS fault currents at bus " + (selected + 1) + ". Ground current equals three times the zero-sequence current.",
    Phasors: "Fault-point RMS phasors. Angles use the slack reference and are omitted at zero magnitude.",
    Buses: "Positive net power indicates injection into the network.",
    Branches: "Both terminal powers point into the branch. Their real parts add up to the active loss.",
    "Load sweep": "Each row scales all edited base demands. Generator setpoints stay fixed and the slack balances the network.",
  }[tab];
  $("tabs").innerHTML = tabs
    .map((t) => `<button aria-pressed="${tab === t}" class="${tab === t ? "active" : ""}">${t}</button>`)
    .join("");
  rows = studyRows(tab);
  $("results").innerHTML = rows
    .map(
      (r, i) =>
        `<tr class="${(tab === "Buses" && i === selected + 1) || (tab === "Branches" && lineIndex >= 0 && i === lineIndex + 1) ? "selected" : ""}">${r.map((v) => (i ? `<td>${v}</td>` : `<th>${v}</th>`)).join("")}</tr>`,
    )
    .join("");
}
$("tabs").onclick = (e) => {
  if (e.target.tagName === "BUTTON" && !dirty) {
    tab = e.target.textContent;
    table();
  }
};
function run() {
  try {
    const factor = $("scale").value / 100;
    const next = solve(data, lines, factor);
    const demand = data.reduce((s, b) => s + b[1], 0) * factor;
    if (mode)
      study = faultStudy(
        next.V[selected],
        kind,
        ...[0, 2, 4, 6].map((i) => params.slice(i, i + 2)),
      );
    flow = next;
    sweep = null;
    $("context").hidden = !mode;
    $("context").textContent = mode
      ? "Fault at bus " + (selected + 1) + " · Diagram and profile show prefault values at " +
        $("scale").value + "% demand. Sequence impedances are separate assumptions, shared across buses."
      : "";
    const items = mode
      ? study.currents.map((z, i) => [
          "wave",
          ["Phase A", "Phase B", "Phase C", "Ground"][i],
          fmt(abs(z)),
          "pu",
        ])
      : [
          ["bolt", "Total generation", fmt(demand + flow.loss, 2), "MW"],
          ["wave", "Total demand", fmt(demand, 2), "MW"],
          ["loss", "Active losses", fmt(flow.loss, 2), "MW"],
          ["meter", "Minimum voltage", fmt(Math.min(...flow.volts)), "pu"],
        ];
    $("metrics").innerHTML = items
      .map(
        ([k, s, n, u]) =>
          `<div class=metric>${icon(k)}<div>${s}<br><b>${n}</b><small>${u}</small></div></div>`,
      )
      .join("");
    $("status").textContent = "✓ Converged";
    $("status").title =
      flow.it +
      " iterations, maximum mismatch " +
      flow.err.toExponential(2) +
      " pu";
    profile();
    $("status").className = "";
    $("xlsx").disabled = $("export").disabled = false;
    dirty = false;
    $("message").textContent = "";
    controls();
    draw();
    table();
  } catch (e) {
    pending();
    $("message").textContent = e.message;
  }
}
$("form").onsubmit = (e) => {
  e.preventDefault();
  run();
};
function switchMode(m) {
  if (!$("form").reportValidity()) {
    $("bus").value = selected;
    return;
  }
  const old = mode,
    prev = tab;
  mode = m;
  lineIndex = -1;
  tab = m ? "Currents" : "Buses";
  run();
  if (dirty) {
    mode = old;
    tab = prev;
  }
}
$("load").onclick = () => switchMode(false);
$("faults").onclick = () => switchMode(true);
$("xlsx").onclick = () => {
  const settings = [
    ["Parameter", "Value", "Unit"],
    ["System demand", Number($("scale").value), "%"],
    ["Base", 100, "MVA"],
    ["Iterations", flow.it, ""],
    ["Maximum mismatch", flow.err, "pu"],
    ["Study", "IEEE 14-bus, fixed bus types. Demand multiplier applies to base loads only.", ""],
  ];
  if (mode) {
    settings.push(["Fault bus", selected + 1, ""], ["Fault type", kind, ""],
      ["Method", "Separate sequence equivalents. Network tables represent prefault operation.", ""]);
    ["R1", "X1", "R2", "X2", "R0", "X0", "Fault R", "Fault X"].forEach((key, i) => {
      if (kind !== "LL" || (i !== 4 && i !== 5)) settings.push([key, params[i], "pu"]);
    });
  }
  const sheets = [
    {name: "Settings", rows: settings},
    {name: "Base loads", rows: [
      ["Bus", "Type", "MW", "Mvar", "Shunt Mvar at 1 pu", "Scheduled MW", "Voltage setpoint (pu)"],
      ...data.map(([t,p,q,b,g,v], i) => [i+1, types[t], p, q, b, t === 2 ? g : "", t > 1 ? v : ""]),
    ]},
  ];
  const tables = mode ? ["Currents", "Phasors", "Buses", "Branches"] : ["Buses", "Branches", "Load sweep"];
  for (const name of tables) {
    const rows = studyRows(name).map(row => row.map(v =>
      typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v));
    sheets.push({name, rows});
  }
  window.downloadReport(mode ? "IEEE 14 " + kind : "IEEE 14 load flow", sheets);
};
$("export").onclick = () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\uFEFF" + rows.map((r) => r.join(",")).join("\r\n")], {
      type: "text/csv",
    }),
  );
  a.download = "GridLab-" + tab + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$("guide").onclick = () => document.querySelector("dialog").showModal();
$("close").onclick = () => document.querySelector("dialog").close();
function reset() {
  data = structuredClone(original);
  mode = false;
  tab = "Buses";
  selected = 3;
  lineIndex = -1;
  layer = $("layer").value = "Voltage";
  zoom = 1;
  kind = "SLG";
  params = [0.02, 0.1, 0.02, 0.1, 0.06, 0.3, 0.01, 0];
  $("scale").value = 100;
  $("pct").value = "100%";
  $("bus").innerHTML = data
    .map(
      (b, i) => `<option value="${i}">Bus ${i + 1} · ${types[b[0]]}</option>`,
    )
    .join("");
  run();
}
function profile() {
  const lo = Math.min(...flow.volts),
    hi = Math.max(...flow.volts),
    base = Math.min(0.95, lo - 0.01),
    top = Math.max(1.1, hi + 0.01);
  $("range").textContent = fmt(lo) + " – " + fmt(hi) + " pu";
  $("bars").innerHTML = flow.volts
    .map(
      (v, i) =>
        `<button data-id="${i}" title="Bus ${i + 1} · ${fmt(v, 5)} pu" aria-label="Inspect bus ${i + 1} at ${fmt(v, 5)} pu"><span>${fmt(v)}</span><i style="height:${(60 * (v - base)) / (top - base)}px"></i>${i + 1}</button>`,
    )
    .join("");
}
$("bars").onclick = (e) => {
  const b = e.target.closest("button");
  if (b) selectBus(+b.dataset.id);
};
$("layer").onchange = (e) => {
  layer = e.target.value;
  draw();
};
function expand() {
  const open = document.body.classList.toggle("expanded");
  $("expand").title = open ? "Exit expanded view" : "Expand diagram";
  $("expand").setAttribute("aria-label", $("expand").title);
  $("expand").innerHTML = open ? "×" : icon("expand");
}
$("expand").onclick = expand;
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && document.body.classList.contains("expanded"))
    expand();
});
$("reset").onclick = reset;
reset();
