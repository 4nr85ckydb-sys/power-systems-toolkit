import csv

import pytest

from examples.ieee14 import benchmark
from power_systems_toolkit.cli import main


def report(capsys, command):
    main([*command.split(), "--csv", "-"])
    return list(csv.DictReader(capsys.readouterr().out.splitlines()))


@pytest.mark.parametrize("study", ["flow", "fault", "radial", "cable", "relay", "iec"])
def test_help(capsys, study):
    with pytest.raises(SystemExit) as exit_info:
        main([study, "--help"])
    assert exit_info.value.code == 0
    assert "--csv" in capsys.readouterr().out


def test_load_flow(capsys):
    _, ref = benchmark()
    buses = report(capsys, "flow")
    assert len(buses) == 14
    for row, expected in zip(buses, ref["bus"]):
        assert int(row["bus"]) == expected[0]
        assert float(row["voltage_pu"]) == pytest.approx(expected[7], abs=1e-9)
        assert float(row["angle_deg"]) == pytest.approx(expected[8], abs=1e-7)
    lines = report(capsys, "flow --table branches")
    assert len(lines) == 20
    for row, expected in zip(lines, ref["branch"]):
        assert int(row["from_bus"]) == expected[0]
        assert int(row["to_bus"]) == expected[1]
        for index, key in enumerate(("from_mw", "from_mvar", "to_mw", "to_mvar"), 13):
            assert float(row[key]) == pytest.approx(expected[index], abs=1e-6)
    loss = sum(float(line["loss_mw"]) for line in lines)
    assert loss == pytest.approx(13.39327236, abs=1e-7)
    assert loss == pytest.approx(sum(float(bus["net_mw"]) for bus in buses))
    scaled = report(capsys, "flow --load-percent 150")
    assert float(scaled[-1]["net_mw"]) == pytest.approx(-14.9 * 1.5)
    assert float(scaled[1]["net_mw"]) == pytest.approx(40 - 21.7 * 1.5)


def test_fault_uses_scaled_prefault_voltage(capsys):
    bus = report(capsys, "flow --load-percent 120")[3]
    row, = report(capsys, "fault slg --bus 4 --load-percent 120 "
                          "--z1 0.1j --z2 0.1j --z0 0.3j --zf 0.01")
    expected = 3 * float(bus["voltage_pu"]) / abs(0.5j + 0.03)
    assert float(row["ia_pu"]) == pytest.approx(expected)
    assert float(row["ig_pu"]) == pytest.approx(expected)


def test_csv_file_created_once(tmp_path):
    path = tmp_path / "feeder.csv"
    args = ["radial", "--distance-m", "0", "100", "--csv", str(path)]
    main(args)
    rows = list(csv.DictReader(path.read_text().splitlines()))
    assert len(rows) == 2
    assert float(rows[0]["level_mva"]) == pytest.approx(15.625)
    assert float(rows[1]["current_ka"]) == pytest.approx(8.308267)
    with pytest.raises(SystemExit):
        main(["flow", "--csv", str(path)])
    assert path.read_text().startswith("distance_m")


@pytest.mark.parametrize("command", [
    "fault SLG --bus 14 --z1 .1j --z2 .1j",
    "fault LL --bus 0 --z1 .1j --z2 .1j",
    "radial --distance-m 0 -5",
    "radial --distance-m inf",
    "flow --load-percent nan",
])
def test_invalid_input_has_no_partial_output(tmp_path, command):
    path = tmp_path / "invalid.csv"
    with pytest.raises(SystemExit) as exit_info:
        main([*command.split(), "--csv", str(path)])
    assert exit_info.value.code == 2
    assert not path.exists()


@pytest.mark.parametrize("material", ["Cu", "Al"])
@pytest.mark.parametrize("method", ["A2", "B2", "C"])
@pytest.mark.parametrize("insulation", ["PVC", "XLPE"])
def test_cable_variants(capsys, material, method, insulation):
    rows = report(capsys, f"cable --material {material} --method {method} --insulation {insulation}")
    assert len(rows) == (8 if material == "Cu" else 5)
    assert all(row["method"] == method and row["material"] == material
               and row["insulation"] == insulation for row in rows)
    passes = [row for row in rows if row["current_ok"] == row["drop_ok"] == "True"]
    assert passes and [row for row in rows if row["selected"] == "True"] == passes[:1]


def test_relay_series(capsys):
    rows = report(capsys, "relay --add-relay VI 400 0.4 --add-relay EI 700 0.6")
    assert len(rows) == 303
    assert [row["pair"] for row in rows[::101]] == ["R1-R2", "R2-R3", "R3-R4"]
    assert rows[101]["downstream_s"] == rows[0]["upstream_s"]
    assert rows[202]["upstream_s"] == rows[202]["gap_s"] == ""
    assert rows[202]["meets_margin"] == "False"
    assert float(rows[-1]["upstream_s"]) == pytest.approx(0.6 * 80 / ((4000 / 700)**2 - 1))


def test_iec_editions(capsys):
    current = report(capsys, "iec")
    legacy = report(capsys, "iec --edition 2016")
    assert [r["edition"] for r in current] == ["2026", "2026"]
    assert [r["edition"] for r in legacy] == ["2016", "2016"]
    for key, expected in (("bus_peak_ka", 46.15), ("feeder_peak_ka", 43.19)):
        assert float(current[0][key]) == pytest.approx(expected, abs=0.005)
        assert current[0][key] == legacy[0][key]


@pytest.mark.parametrize("command", [
    "iec --edition 2018", "cable --material steel", "cable --method D1",
    "cable --insulation PE", "relay --add-relay NI 200 nan",
    "relay --add-relay EI bad 0.1", "relay --add-relay VI 0 0.1",
    "relay" + " --add-relay VI 300 0.2" * 5,
])
def test_invalid_extended_options(tmp_path, command):
    with pytest.raises(SystemExit) as error:
        main([*command.split(), "--xlsx", str(tmp_path / "study.xlsx")])
    assert error.value.code == 2
    assert not list(tmp_path.iterdir())
