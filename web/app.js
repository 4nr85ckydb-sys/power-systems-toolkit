const $ = (id) => document.getElementById(id);
const icons = {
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
const coords = [
  [92, 72],
  [92, 215],
  [92, 355],
  [305, 290],
  [305, 72],
  [504, 72],
  [501, 352],
  [305, 394],
  [677, 317],
  [677, 193],
  [504, 193],
  [667, 52],
  [813, 122],
  [813, 275],
];
let data,
  flow,
  selected,
  mode,
  tab,
  dirty,
  amps,
  rows,
  zoom = 1,
  cx = 450,
  cy = 220,
  params,
  kind;
const fmt = (x, n = 3) => Number(x).toFixed(n);
function draw() {
  let shapes = "";
  lines.forEach(([i, j, r, x, b, t], k) => {
    let [p, q] = coords[i],
      [u, v] = coords[j],
      angle = (Math.atan2(v - q, u - p) * 180) / Math.PI;
    const mid = (f) =>
      `translate(${p + (u - p) * f} ${q + (v - q) * f}) rotate(${angle})`;
    shapes += `<path d="M${p} ${q}L${u} ${v}" stroke="#647d9e" stroke-width="2.4"/>`;
    if (t !== 1)
      shapes += `<g transform="${mid(0.5)}" stroke="#415a7e" stroke-width="2"><circle cx="-6" r="10" fill="white"/><circle cx="6" r="10" fill="white"/><circle cx="-6" r="10" fill="none"/></g>`;
    if (Math.abs(flow.flows[k][0]) > 0.0001)
      shapes += `<path transform="${mid(t === 1 ? 0.5 : 0.74)} rotate(${flow.flows[k][0] < 0 ? 180 : 0})" d="M-6 -5L6 0 -6 5Z" fill="#3f597c"/>`;
  });
  coords.forEach(([x, y], i) => {
    const c = ["", "#2063d9", "#078778", "#7447cf"][data[i][0]],
      active = i === selected;
    shapes += `<g role="button" tabindex="0" data-bus="${i}" aria-label="Bus ${i + 1}, ${fmt(flow.volts[i])} per unit" transform="translate(${x} ${y})">
  ${active ? '<rect x="-49" y="-32" width="98" height="64" rx="14" fill="#e0edff" stroke="#7aafff" stroke-width="2"/>' : ""}
  <rect style="--bus:${c}" x="-41" y="-24" width="82" height="48" rx="8" fill="white" stroke="${c}" stroke-width="1.8"/>
  <path d="M-33 -24H33Q41 -24 41 -16V0H-41V-16Q-41 -24 -33 -24" fill="${c}"/>
  <text class="compact" text-anchor="middle" font-size="35" font-weight="700" y="13" fill="white">${i + 1}</text><g class="detail" text-anchor="middle" font-size="15" font-weight="600"><text fill="white" y="-7">Bus ${i + 1}</text><text y="17" fill="#233956" font-size="14">${fmt(flow.volts[i])} pu</text></g></g>`;
  });
  $("diagram").innerHTML = shapes;
  $("readout").textContent =
    "Bus " + (selected + 1) + " · " + fmt(flow.volts[selected], 4) + " pu";
  view();
}
function view() {
  const w = 900 / zoom,
    h = 440 / zoom;
  cx = Math.max(w / 2, Math.min(900 - w / 2, cx));
  cy = Math.max(h / 2, Math.min(440 - h / 2, cy));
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
    $("diagram").setPointerCapture(e.pointerId);
  }
};
$("diagram").onpointermove = (e) => {
  if (drag) {
    let unit = $("diagram").getScreenCTM().a;
    cx = drag[2] - (e.clientX - drag[0]) / unit;
    cy = drag[3] - (e.clientY - drag[1]) / unit;
    view();
  }
};
$("diagram").onlostpointercapture = () => (drag = null);
function field(id, label, v, min = -500, max = 500, wide = false) {
  return `<label class="${wide ? "wide" : ""}">${label}<input required type=number step=any id="${id}" value="${v}" min="${min}" max="${max}"></label>`;
}
function controls() {
  $("bus").value = selected;
  $("loadFields").hidden = mode;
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
  $("status").textContent = "Pending changes";
  $("status").className = "pending";
  $("export").disabled = true;
  $("message").textContent = "Run to update the displayed results.";
}
function selectBus(i) {
  if (!$("form").reportValidity()) {
    $("bus").value = selected;
    return;
  }
  selected = i;
  controls();
  draw();
  if (mode) run();
  else table();
}
$("diagram").onclick = (e) => {
  let target = e.target.closest("[data-bus]");
  if (target) selectBus(+target.dataset.bus);
};
$("diagram").onkeydown = (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    e.target
      .closest("[data-bus]")
      ?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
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
function table() {
  const tabs = mode ? ["Currents", "Buses", "Branches"] : ["Buses", "Branches"];
  $("tabs").innerHTML = tabs
    .map((t) => `<button class="${tab === t ? "active" : ""}">${t}</button>`)
    .join("");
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
      ...amps.map((z, i) => [
        selected + 1,
        kind,
        ["Phase A", "Phase B", "Phase C", "Ground"][i],
        fmt(abs(z), 5),
        abs(z) < 1e-10 ? "—" : fmt((Math.atan2(z[1], z[0]) * 180) / Math.PI, 2),
      ]),
    ];
  $("results").innerHTML = rows
    .map(
      (r, i) =>
        `<tr class="${tab === "Buses" && i === selected + 1 ? "selected" : ""}">${r.map((v) => (i ? `<td>${v}</td>` : `<th>${v}</th>`)).join("")}</tr>`,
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
    flow = solve(data, lines, factor);
    const demand = data.reduce((s, b) => s + b[1], 0) * factor;
    if (mode)
      amps = fault(
        flow.V[selected],
        kind,
        ...[0, 2, 4, 6].map((i) => params.slice(i, i + 2)),
      );
    const items = mode
      ? amps.map((z, i) => [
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
    $("status").textContent = "✓ Converged · " + flow.it + " iterations";
    $("status").className = "";
    $("export").disabled = false;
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
  tab = m ? "Currents" : "Buses";
  run();
  if (dirty) {
    mode = old;
    tab = prev;
  }
}
$("load").onclick = () => switchMode(false);
$("faults").onclick = () => switchMode(true);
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
$("reset").onclick = reset;
reset();
