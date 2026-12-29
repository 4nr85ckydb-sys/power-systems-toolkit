"""Run JavaScript regression tests alongside Python on Node-equipped hosts."""
import json
from pathlib import Path
import shutil
import subprocess
import sys

import pytest

from power_systems_toolkit import Relay, relay_coordination, relay_chain, size_cable_3ph, iec60909_3ph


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


@pytest.mark.skipif(not shutil.which("node"), reason="Node.js required")
def test_all_cable_installations():
    """Exercise all 240 combinations of installation, insulation, metal, air and grouping."""
    script = """
    const {screenCable} = require('./cable.js');
    const runs = [];
    for (const material of ["Cu", "Al"])
      for (const insulation of ["PVC", "XLPE"])
        for (const method of ["A2", "B2", "C"])
          for (const ambient of [30,35,40,45,50])
            for (const circuits of [1,2,3,4]) {
              const options = {material, insulation, method, ambient, circuits};
              const result = screenCable({...options, current:64, voltage:400, lengthM:85, pf:0.92, budget:3});
              runs.push([options, result.selected?.area ?? null, result.rows]);
            }
    console.log(JSON.stringify(runs));
    """
    cases = json.loads(subprocess.check_output(["node", "-e", script], cwd=WEB))
    assert len(cases) == 240
    for options, selected, rows in cases:
        expected = size_cable_3ph(64, 400, 85, 0.92, ambient_c=options.pop("ambient"), **options)
        assert selected == expected.selected_mm2
        for row, candidate in zip(rows, expected.candidates, strict=True):
            assert row["capacity"] == pytest.approx(candidate.capacity_a)
            assert row["percent"] == pytest.approx(candidate.voltage_drop_percent)
            assert row["currentOK"] == candidate.current_ok
            assert row["dropOK"] == candidate.drop_ok


@pytest.mark.skipif(not shutil.which("node"), reason="Node.js required")
def test_relay_chain_parity():
    script = """
    const {chain} = require('./relay.js');
    const relays = Array.from({length:6}, (_, i) => ({
      curve: ["NI","VI","EI"][i%3], pickup: 150 + i*70, tms: 0.1 + i*0.05
    }));
    console.log(JSON.stringify([relays, chain(relays, {min:250, max:4800, required:0.3})]));
    """
    settings, rows = json.loads(subprocess.check_output(["node", "-e", script], cwd=WEB))
    relays = [Relay(r["curve"], r["pickup"], r["tms"]) for r in settings]
    expected = relay_chain(relays, 250, 4800, 0.3)
    assert len(rows) == 5
    for series, points in zip(rows, expected, strict=True):
        assert len(series) == 101
        for row, point in zip(series, points, strict=True):
            assert row["ok"] == point.meets_margin
            if point.gap_s is None:
                assert row["gap"] is None
            else:
                assert row["gap"] == pytest.approx(point.gap_s)


@pytest.mark.skipif(not shutil.which("node"), reason="Node.js required")
@pytest.mark.parametrize("edition", [2016, 2026])
def test_iec_peak_parity(edition):
    script = """
    const {study, example} = require('./iec.js');
    const inputs = {...example, edition:Number(process.argv[1]), tolerance_percent:10,
                    uk_percent:6, length_m:122, r_over_x:0.22};
    console.log(JSON.stringify([inputs, study(inputs)]));
    """
    inputs, output = json.loads(subprocess.check_output(["node", "-e", script, str(edition)], cwd=WEB))
    result = iec60909_3ph(**inputs)
    assert result.edition == output["edition"] == edition
    for scenario in ("maximum", "minimum"):
        case = getattr(result, scenario)
        for key in ("bus_ka", "feeder_ka", "bus_kappa", "feeder_kappa", "bus_peak_ka", "feeder_peak_ka"):
            assert output[scenario][key] == pytest.approx(getattr(case, key), rel=1e-10)
