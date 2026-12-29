// Shared navigation also works when opening the extracted site offline.
(() => {
  const here = location.pathname.split("/").pop() || "index.html";
  const links = [
    ["index.html", "Network"], ["calculators.html", "Calculators"],
    ["cable.html", "Cable sizing"], ["relay.html", "Relay coordination"],
    ["iec.html", "IEC 60909"],
  ];
  const guide = here === "index.html" ? '<button id="guide" data-icon="book">Guide</button>' : "";
  document.getElementById("site-header").innerHTML = `
    <nav aria-label="GridLab studies">
      <strong><svg width="34" height="34" viewBox="0 0 36 36" aria-hidden="true">
        <rect width="36" height="36" rx="10" fill="#1161ee"/>
        <path d="M4 19h6l4-10 6 18 5-13 2 5h5" stroke="white" stroke-width="2.6" stroke-linejoin="round" fill="none"/>
      </svg>GridLab</strong>
      <div class="study-links">${links.map(([file, title]) =>
        `<a href="${file}" class="${file === "index.html" ? "return" : ""}" ${file === here ? 'aria-current="page"' : ""}>${title}</a>`
      ).join("")}</div>
      ${guide}
      <a href="https://github.com/4nr85ckydb-sys/power-systems-toolkit" target="_blank" rel="noopener" data-icon="git">GitHub</a>
    </nav>`;
})();
