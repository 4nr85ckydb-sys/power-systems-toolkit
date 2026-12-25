import math

import pytest

from power_systems_toolkit import (
    FaultResult,
    fault_3ph,
    source_impedance_ohm,
    transformer_impedance_ohm,
)


def test_impedance_conversion():
    # X/R = 4/3 gives the 3-4-5 triangle.
    assert source_impedance_ohm(1000, 20, 4 / 3) == pytest.approx(0.03 + 0.04j)
    assert transformer_impedance_ohm(400, 1000, 6, 0) == pytest.approx(0.0096)
    assert abs(source_impedance_ohm(11000, 250, 10)) == pytest.approx(0.484)


def test_radial_study():
    # Fixed references from the per-unit calculation in docs/short_circuit_analysis.md.
    source = source_impedance_ohm(400, 250, 10)
    transformer = transformer_impedance_ohm(400, 1000, 6, 10)
    bus = fault_3ph(400, source, transformer)
    assert isinstance(bus, FaultResult)
    assert bus.fault_current_a == pytest.approx(22552.745, abs=0.001)
    assert bus.fault_level_mva == pytest.approx(15.625)
    end = fault_3ph(400, source, transformer, 0.02 + 0.008j)
    assert end.equivalent_impedance_ohm == pytest.approx(0.021018918 + 0.018189181j)
    assert end.fault_current_a == pytest.approx(8308.267, abs=0.001)
    assert end.fault_level_mva == pytest.approx(5.756136)


@pytest.mark.parametrize("z", [1, 1j, 0.6 + 0.8j])
def test_unit_impedance(z):
    assert fault_3ph(400, z).fault_current_a == pytest.approx(230.940108)


def test_different_angles_add_as_vectors():
    assert fault_3ph(400, 3, 4j).fault_current_a == pytest.approx(46.188022)


def test_length_sensitivity():
    currents = [fault_3ph(400, 0.01j, length * (0.2 + 0.08j)).fault_current_a
                for length in (0, 0.05, 0.1, 0.2)]
    assert all(a > b for a, b in zip(currents, currents[1:]))


@pytest.mark.parametrize("args", [
    (), (0j,), (0, 0j), (-1,), (-1j,), (math.inf,), (complex(1, math.nan),),
])
def test_invalid_paths(args):
    with pytest.raises(ValueError):
        fault_3ph(400, *args)


@pytest.mark.parametrize("bad", [0, -1, math.nan, math.inf])
def test_invalid_ratings_and_voltage(bad):
    with pytest.raises(ValueError):
        source_impedance_ohm(400, bad, 10)
    with pytest.raises(ValueError):
        transformer_impedance_ohm(400, bad, 6, 10)
    with pytest.raises(ValueError):
        transformer_impedance_ohm(400, 1000, bad, 10)
    with pytest.raises(ValueError):
        fault_3ph(bad, 1j)


@pytest.mark.parametrize("bad", [-1, math.nan, math.inf])
def test_invalid_ratios(bad):
    with pytest.raises(ValueError):
        source_impedance_ohm(400, 250, bad)
    with pytest.raises(ValueError):
        transformer_impedance_ohm(400, 1000, 6, bad)
