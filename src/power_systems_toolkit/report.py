"""Create a native Excel snapshot from a CLI study without overwriting files."""

from datetime import datetime, timezone
from io import BytesIO
from pathlib import Path


def write_report(path, study, inputs, rows):
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Font, PatternFill
    from openpyxl.utils import get_column_letter

    target = Path(path)
    if target.suffix.lower() != ".xlsx":
        raise ValueError("Use a filename ending in .xlsx")
    book = Workbook()
    book.remove(book.active)

    def sheet(name, records):
        ws = book.create_sheet(name)
        ws.freeze_panes = "A2"
        ws.sheet_view.showGridLines = False
        for row in records:
            ws.append(row)
        ws.auto_filter.ref = ws.dimensions
        for index, column in enumerate(ws.columns, 1):
            width = min(68, max(18, max(len(str(c.value)) for c in column) + 4))
            ws.column_dimensions[get_column_letter(index)].width = width
            for cell in column:
                if isinstance(cell.value, str):
                    cell.data_type = "s"
                cell.alignment = Alignment(vertical="center", wrap_text=True)
                if cell.row == 1:
                    cell.fill = PatternFill("solid", fgColor="153757")
                    cell.font = Font(name="Calibri", bold=True, color="FFFFFF")
                elif cell.row % 2 == 0:
                    cell.fill = PatternFill("solid", fgColor="EEF5FF")
        for row in ws.rows:
            ws.row_dimensions[row[0].row].height = 25 if name == "Results" else 40

    sheet("Results", [list(rows[0]), *[list(row.values()) for row in rows]])
    inputs = dict(inputs)
    for n, (curve, pickup, tms) in enumerate(inputs.pop("add_relay", []), 3):
        inputs.update({f"r{n}_curve": curve, f"r{n}_pickup_a": float(pickup), f"r{n}_tms": float(tms)})
    sheet("Inputs", [["Parameter", "Value"]] + [
        [key, str(value) if isinstance(value, (complex, list)) else value]
        for key, value in inputs.items() if key not in {"csv", "xlsx", "study"} and value is not None
    ])
    sheet("Report notes", [
        ["GridLab", "Study snapshot"],
        ["Study", study],
        ["Created (UTC)", datetime.now(timezone.utc).isoformat(timespec="seconds")],
        ["Use", "Static results. Rerun after changes. Verify independently before engineering use."],
        ["Model", {
            "flow": "IEEE 14-bus, 100 MVA base. Fixed bus types.",
            "fault": "IEEE 14-bus prefault voltage. Separate sequence equivalents.",
            "radial": "Single source. Three-phase bolted fault without IEC corrections.",
            "relay": "Sampled ideal inverse curves. No guarantee between points.",
            "cable": "Three loaded conductors. Capacity and feeder drop only.",
            "iec": f"IEC 60909-0:{inputs.get('edition')} subset. Radial three-phase RMS and peak.",
        }[study]],
        ["Documentation", "https://github.com/4nr85ckydb-sys/power-systems-toolkit"],
    ])
    buffer = BytesIO()
    book.save(buffer)
    with target.open("xb") as output:
        output.write(buffer.getvalue())
