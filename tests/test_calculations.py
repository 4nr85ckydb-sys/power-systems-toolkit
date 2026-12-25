import math
import pytest

from power_systems_toolkit import (
    three_phase_power,
    voltage_drop_3ph,
    capacitor_bank_kvar,
    transformer_loading_percent,
)


def test_three_phase_power_400v_100a_pf_09():
    result = three_phase_power(400, 100, 0.9)
    assert result.apparent_power_va == pytest.approx(math.sqrt(3) * 400 * 100)
    assert result.active_power_w == pytest.approx(result.apparent_power_va * 0.9)
    assert result.power_factor == pytest.approx(0.9)


def test_voltage_drop_example():
    result = voltage_drop_3ph(100, 0.1, 0.2, 0.08, 0.9, 400)
    expected = math.sqrt(3) * 100 * 0.1 * (0.2 * 0.9 + 0.08 * math.sqrt(1 - 0.9**2))
    assert result.voltage_drop_v == pytest.approx(expected)
    assert result.voltage_drop_percent == pytest.approx(expected / 400 * 100)


def test_capacitor_bank_sizing():
    result = capacitor_bank_kvar(100, 0.8, 0.95)
    expected = 100 * (math.tan(math.acos(0.8)) - math.tan(math.acos(0.95)))
    assert result == pytest.approx(expected)


def test_transformer_loading():
    assert transformer_loading_percent(1000, 750) == pytest.approx(75)


@pytest.mark.parametrize("args", [(0, 10, 0.9), (400, -1, 0.9), (400, 10, 1.2)])
def test_three_phase_power_rejects_invalid_inputs(args):
    with pytest.raises(ValueError):
        three_phase_power(*args)


def test_voltage_drop_rejects_invalid_power_factor():
    with pytest.raises(ValueError):
        voltage_drop_3ph(10, 0.1, 0.2, 0.1, 0, 400)


def test_target_power_factor_must_be_higher():
    with pytest.raises(ValueError):
        capacitor_bank_kvar(100, 0.95, 0.9)


def test_power_triangle_and_unity_pf():
    result = three_phase_power(400, 100, 0.8)
    assert result.reactive_power_var == pytest.approx(41569.2194)
    assert three_phase_power(400, 100, 1).reactive_power_var == 0


def test_transformer_boundaries():
    assert transformer_loading_percent(500, 0) == 0
    assert transformer_loading_percent(500, 600) == 120
    with pytest.raises(ValueError):
        transformer_loading_percent(500, -1)
