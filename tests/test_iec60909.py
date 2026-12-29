"""The radial benchmark and additional scenarios are documented in docs/iec60909.md."""

import math
import pytest

from power_systems_toolkit.iec60909 import iec60909_3ph


def study(**updates):
    args = dict(voltage_v=400, supply_kv=20, max_ka=10, min_ka=8, r_over_x=0.1,
                rated_lv_v=410, rated_kva=630, uk_percent=4, loss_kw=6.5,
                length_m=10, r20_ohm_km=0.0385, x_ohm_km=0.0395,
                end_temp_c=160, tolerance_percent=6)
    return iec60909_3ph(**(args | updates))


def test_published_radial_maximum():
    case = study().maximum
    assert case.c == 1.05
    assert case.kt == pytest.approx(0.9749, abs=0.00005)
    assert 1000 * case.source_ohm == pytest.approx(0.0531 + 0.5311j, abs=0.00005)
    assert 1000 * case.transformer_ohm == pytest.approx(2.684 + 10.053j, abs=0.0005)
    assert 1000 * case.feeder_ohm == pytest.approx(0.385 + 0.395j)
    assert case.bus_ka == pytest.approx(22.18, abs=0.005)
    assert case.feeder_ka == pytest.approx(21.24, abs=0.005)


def test_minimum_hot_conductor():
    case = study().minimum
    assert case.c == 0.95 and case.kt == 1
    assert 1000 * case.feeder_ohm == pytest.approx(0.6006 + 0.395j)
    assert case.bus_ka == pytest.approx(19.463289)
    assert case.feeder_ka == pytest.approx(18.569935)
    cold = study(end_temp_c=20)
    assert cold.minimum.feeder_ka > case.feeder_ka
    assert cold.maximum == study().maximum


def test_reactive_only_per_unit_check():
    # Rated and nominal LV match. Supply impedance on 1 MVA base is cQ / SkQ.
    result = study(tolerance_percent=10, rated_lv_v=400, rated_kva=1000,
                   loss_kw=0, r_over_x=0, uk_percent=6, length_m=0)
    for case, c, cq, current, kt in [
        (result.maximum, 1.1, 1.1, 10, 1.045 / 1.036),
        (result.minimum, 0.9, 1, 8, 1),
    ]:
        sk = math.sqrt(3) * 20 * current
        i_base = 1 / (math.sqrt(3) * 0.4)
        assert case.bus_ka == pytest.approx(i_base * c / (cq / sk + kt * 0.06))
        assert case.feeder_ka == case.bus_ka


@pytest.mark.parametrize("invalid", [
    dict(min_ka=11), dict(max_ka=0), dict(rated_kva=0), dict(loss_kw=26),
    dict(tolerance_percent=7), dict(end_temp_c=19), dict(voltage_v=1001),
    dict(length_m=-1), dict(supply_kv=1), dict(r20_ohm_km=0),
    dict(r_over_x=math.inf), dict(uk_percent=math.nan), dict(length_m=True),
])
def test_invalid_inputs(invalid):
    with pytest.raises(ValueError):
        study(**invalid)
