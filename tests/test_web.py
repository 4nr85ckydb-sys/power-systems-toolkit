"""Run JavaScript regression tests alongside Python on Node-equipped hosts."""
import json
from pathlib import Path
import shutil
import subprocess
import sys

import pytest

from power_systems_toolkit import Relay, relay_coordination, size_cable_3ph, iec60909_3ph


WEB = Path(__file__).resolve().parents[1] / "web"


@pytest.mark.skipif(not shutil.which("node"), reason="Node.js required for GridLab")
def test_gridlab():
    subprocess.run(["node", "--check", WEB / "app.js"], check=True)
    subprocess.run(["node", "--test", *sorted(WEB.glob("*.test.js"))], check=True)
    subprocess.run([sys.executable, WEB / "verify.py"], check=True)


def test_site_license():
    assert (WEB / "LICENSE.txt").read_bytes() == (WEB.parent / "LICENSE").read_bytes()

@pytest.mark.skipif(not shutil.which("node"), reason="Node.js required")
def test_study_parity():
    """Compare modified cases across both implementations, including missing pickup."""
    script = """
    const cable = require('./cable.js').screenCable({
      current:42, voltage:415, lengthM:75, pf:0.88, ambient:45, circuits:3, budget:2.5
    });
    const relay = require('./relay.js').study({
      min:200, max:5000, required:0.2, downCurve:'VI', downPickup:220,
      downTms:0.14, upCurve:'EI', upPickup:320, upTms:0.25
    });
    const iec = require('./iec.js');
    const inputs = {...iec.example, tolerance_percent:10, length_m:45, end_temp_c:120};
    console.log(JSON.stringify([cable, relay, inputs, iec.study(inputs)]));
    """
    cable, relay, inputs, fault = json.loads(subprocess.check_output(["node", "-e", script], cwd=WEB))
    expected = size_cable_3ph(42, 415, 75, 0.88, ambient_c=45, circuits=3, max_drop_percent=2.5)
    assert cable["selected"]["area"] == expected.selected_mm2
    for row, c in zip(cable["rows"], expected.candidates, strict=True):
        assert row["capacity"] == pytest.approx(c.capacity_a)
        assert row["percent"] == pytest.approx(c.voltage_drop_percent)
    points = relay_coordination(Relay("VI", 220, 0.14), Relay("EI", 320, 0.25), 200, 5000, 0.2)
    for row, point in zip(relay, points, strict=True):
        assert row["current"] == pytest.approx(point.current_a)
        assert row["ok"] == point.meets_margin
        if point.gap_s is None:
            assert row["gap"] is None
        else:
            assert row["gap"] == pytest.approx(point.gap_s)
    result = iec60909_3ph(**inputs)
    for k in ("maximum", "minimum"):
        case = getattr(result, k)
        assert fault[k]["bus_ka"] == pytest.approx(case.bus_ka)
        assert fault[k]["feeder_ka"] == pytest.approx(case.feeder_ka)
