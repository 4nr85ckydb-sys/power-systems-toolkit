// Offline XLSX snapshots. Small, uncompressed ZIP entries, inline strings,
// no macros, links, formulas or external services.
(() => {
  "use strict";
  const utf8 = new TextEncoder();
  const escape = s => String(s ?? "").replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "")
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  function zip(files) {
    const parts = [], directory = [];
    let offset = 0;
    const u16 = n => [n & 255, (n >>> 8) & 255];
    const u32 = n => [...u16(n), ...u16(n >>> 16)];
    for (const [path, content] of Object.entries(files)) {
      const name = utf8.encode(path), data = utf8.encode(content);
      let crc = -1;
      for (const byte of data) {
        crc ^= byte;
        for (let bit = 0; bit < 8; bit++)
          crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
      }
      const meta = [20, 0, 0, 0, 0, 0, 0, 0, 33, 0, ...u32(~crc),
        ...u32(data.length), ...u32(data.length), ...u16(name.length), 0, 0];
      const header = Uint8Array.from([80, 75, 3, 4, ...meta, ...name]);
      parts.push(header, data);
      directory.push(Uint8Array.from([80, 75, 1, 2, 20, 0, ...meta, ...Array(10).fill(0),
        ...u32(offset), ...name]));
      offset += header.length + data.length;
    }
    const count = u16(directory.length);
    const end = Uint8Array.from([80, 75, 5, 6, 0, 0, 0, 0, ...count, ...count,
      ...u32(directory.reduce((sum, entry) => sum + entry.length, 0)), ...u32(offset), 0, 0]);
    return new Blob([...parts, ...directory, end], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
  }
  const ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const relationships = entries => '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    entries.map(([type, target], i) => '<Relationship Id="rId' + (i + 1) + '" Type="' + rel + "/" +
      type + '" Target="' + target + '"/>').join("") + "</Relationships>";
  function column(n) {
    let s = "";
    for (n++; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s;
    return s;
  }
  function worksheet(rows) {
    const widths = rows[0].map((_, i) => Math.min(64, Math.max(16,
      ...rows.map(row => String(row[i] ?? "").length + 4))));
    const cols = widths.map((w, i) => '<col min="' + (i+1) + '" max="' + (i+1) +
      '" width="' + w + '" customWidth="1"/>').join("");
    const body = rows.map((row, i) => {
      const cells = row.map((value, j) => {
        const ref = column(j) + (i+1);
        const numeric = typeof value === "number" && Number.isFinite(value);
        const style = !i ? 1 : numeric ? 0 : 2;
        const data = numeric ? 't="n"><v>' + value + '</v>' :
          't="inlineStr"><is><t xml:space="preserve">' + escape(value) + '</t></is>';
        return '<c r="' + ref + '" s="' + style + '" ' + data + '</c>';
      }).join("");
      const lines = Math.max(1, ...row.map((v,j) => String(v ?? "").split("\n")
        .reduce((n,s) => n + Math.max(1, Math.ceil(s.length / (widths[j] * 0.8))), 0)));
      return '<row r="' + (i+1) + '" ht="' + Math.min(400, 7 + lines * 16) + '" customHeight="1">' + cells + '</row>';
    }).join("");
    return '<worksheet xmlns="' + ns + '"><sheetViews><sheetView workbookViewId="0">' +
      '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
      '<cols>' + cols + '</cols><sheetData>' + body + '</sheetData><autoFilter ref="A1:' +
      column(widths.length - 1) + rows.length + '"/></worksheet>';
  }
  function workbook(title, sheets) {
    const tabs = [...sheets, { name: "Report notes", rows: [
      ["GridLab", "Study snapshot"], ["Study", title], ["Created (UTC)", new Date().toISOString()],
      ["Use", "Fixed results. Rerun in GridLab after any input change. Verify independently before engineering use."],
      ["Source", "https://github.com/4nr85ckydb-sys/power-systems-toolkit"],
    ] }];
    const files = {
      "_rels/.rels": relationships([["officeDocument", "xl/workbook.xml"]]),
      "xl/_rels/workbook.xml.rels": relationships([
        ...tabs.map((_, i) => ["worksheet", "worksheets/sheet" + (i+1) + ".xml"]), ["styles", "styles.xml"],
      ]),
    };
    let names = "", types = "";
    const override = (path, type) => '<Override PartName="/xl/' + path +
      '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.' + type + '+xml"/>';
    tabs.forEach(({name, rows}, i) => {
      const n = i + 1, path = "worksheets/sheet" + n;
      names += '<sheet name="' + escape(name) + '" sheetId="' + n + '" r:id="rId' + n + '"/>';
      files["xl/" + path + ".xml"] = worksheet(rows);
      types += override(path, "worksheet");
    });
    files["[Content_Types].xml"] = '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      override("workbook", "sheet.main") + override("styles", "styles") + types + '</Types>';
    files["xl/workbook.xml"] = '<workbook xmlns="' + ns + '" xmlns:r="' + rel +
      '"><sheets>' + names + '</sheets></workbook>';
    files["xl/styles.xml"] = '<styleSheet xmlns="' + ns + '">' +
      '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>' +
      '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF153757"/></patternFill></fill></fills>' +
      '<borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="3"><xf xfId="0" numFmtId="0" fontId="0" fillId="0" borderId="0"/>' +
      '<xf xfId="0" fontId="1" fillId="2" borderId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf>' +
      '<xf xfId="0" fontId="0" fillId="0" borderId="0" applyAlignment="1"><alignment wrapText="1" vertical="center"/></xf></cellXfs>' +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
    return zip(files);
  }
  if (typeof window === "undefined") module.exports = workbook;
  else window.downloadReport = (title, sheets) => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(workbook(title, sheets));
    link.download = "GridLab-" + title.replace(/[^a-z0-9]+/gi, "-") + ".xlsx";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  };
})();
