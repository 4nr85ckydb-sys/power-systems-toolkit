import pytest

from power_systems_toolkit.cable import size_cable_3ph


def test_schneider_37_ampere_example_without_harmonics():
    # See docs/cable.md. Use a short run so only the thermal check binds.
    study = size_cable_3ph(37, 400, 5, 0.9, ambient_c=30, circuits=1)
    assert study.selected_mm2 == 6
    assert study.candidates[1].capacity_a == 41


def test_drop_changes_selection():
    study = size_cable_3ph(37, 400, 100, 0.9)
    assert study.selected_mm2 == 16
    ten, sixteen = study.candidates[2:4]
    assert ten.capacity_a == 42.1515
    assert ten.current_ok and not ten.drop_ok
    assert ten.voltage_drop_percent == pytest.approx(3.30021644)
    assert sixteen.voltage_drop_v == pytest.approx(8.33434427)
    assert sixteen.capacity_a == 56.202
    assert size_cable_3ph(37, 400, 100, 0.9, max_drop_percent=3.31).selected_mm2 == 10


def test_exact_capacity_and_no_match():
    assert size_cable_3ph(23.664, 400, 1, 1).selected_mm2 == 4
    assert size_cable_3ph(23.6641, 400, 1, 1).selected_mm2 == 6
    assert size_cable_3ph(190, 400, 1, 1).selected_mm2 is None
    assert size_cable_3ph(37, 400, 1000, 1).selected_mm2 is None


@pytest.mark.parametrize("field, value", [
    ("ambient_c", 37), ("circuits", 5), ("circuits", True),
    ("voltage_v", 1001), ("length_m", 0), ("current_a", -1),
    ("power_factor", 1.1), ("max_drop_percent", 100),
    ("max_drop_percent", float("nan")), ("current_a", float("inf")),
])
def test_invalid_input(field, value):
    values = dict(current_a=37, voltage_v=400, length_m=100, power_factor=0.9)
    values[field] = value
    with pytest.raises(ValueError):
        size_cable_3ph(**values)
