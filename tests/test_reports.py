"""Round-trip reports through an independent reader and compare numeric results."""

from io import BytesIO
import shutil
import subprocess

from openpyxl import load_workbook
import pytest

from power_systems_toolkit.cli import main
from pathlib import Path

WEB = Path(__file__).resolve().parents[1] / "web"


@pytest.mark.parametrize("command,count", [
    ("flow", 14), ("fault LL --bus 4 --z1 .1j --z2 .1j", 1),
    ("radial", 7), ("cable", 8), ("relay", 101), ("iec", 2),
])
def test_excel(command, count, tmp_path):
    path = tmp_path / "results.xlsx"
    args = [*command.split(), "--xlsx", str(path)]
    main(args)
    data = path.read_bytes()
    book = load_workbook(BytesIO(data))
    assert book.sheetnames == ["Results", "Inputs", "Report notes"]
    results = book["Results"]
    assert results.max_row == count + 1
    assert results.freeze_panes == "A2"
    assert any(c.data_type == "n" and c.value is not None for c in results[2])
    with pytest.raises(SystemExit):
        main(args)
    assert data == path.read_bytes()


@pytest.mark.parametrize("args", [
    "cable --current-a -1", "relay --minimum-a 5000", "iec --min-ka 12",
    "flow --csv -", "fault LL --bus 4 --z1 .1j",
])
def test_invalid_no_report(args, tmp_path):
    path = tmp_path / "results.xlsx"
    with pytest.raises(SystemExit):
        main([*args.split(), "--xlsx", str(path)])
    assert not path.exists()


@pytest.mark.skipif(not shutil.which("node"), reason="Node.js required")
def test_browser_xlsx():
    script = """
    const build = require('./report.js');
    build('Network', [
      {name:'Inputs', rows:[['Setting','Value'],['R & X','<1 Ω'],['label','=1+2']]},
      {name:'Results', rows:[['Bus','Voltage (pu)'],[4,1.017671]]},
    ]).arrayBuffer().then(data => process.stdout.write(Buffer.from(data)));
    """
    report = subprocess.check_output(["node", "-e", script], cwd=WEB)
    book = load_workbook(BytesIO(report))
    assert book["Inputs"]["B2"].value == "<1 Ω"
    assert book["Inputs"]["B3"].data_type == "s"
    assert book["Results"]["B2"].value == 1.017671
    assert book["Results"].auto_filter.ref == "A1:B2"
    assert book["Results"].freeze_panes == "A2"


def test_chain_settings_round_trip(tmp_path):
    path = tmp_path / "chain.xlsx"
    main(["relay", "--add-relay", "EI", "400", "0.55", "--xlsx", str(path)])
    book = load_workbook(BytesIO(path.read_bytes()))
    settings = dict(book["Inputs"].values)
    assert settings["r3_curve"] == "EI"
    assert settings["r3_pickup_a"] == 400
    assert settings["r3_tms"] == 0.55
    assert book["Results"].max_row == 203
    assert book["Results"]["G203"].value == "R2-R3"
