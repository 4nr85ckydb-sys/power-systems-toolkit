import numpy as np
import pytest

from examples.ieee14 import benchmark
from power_systems_toolkit import Branch, Bus, build_ybus, solve_load_flow


def test_ieee14_against_pypower():
    flow, ref = benchmark()
    v = ref["bus"][:, 7] * np.exp(1j*np.deg2rad(ref["bus"][:, 8]))
    assert flow.max_mismatch < 1e-11
    assert 0 < flow.iterations <= 8
    np.testing.assert_allclose(flow.voltage, v, atol=1e-9, rtol=0)
    for result, k in [(flow.from_power, 13), (flow.to_power, 15)]:
        expected = ref["branch"][:, k] + 1j*ref["branch"][:, k+1]
        np.testing.assert_allclose(result*ref["baseMVA"], expected, atol=1e-6, rtol=0)
    assert flow.branch_losses.real.sum()*100 == pytest.approx(13.393272, abs=1e-6)
    assert flow.injection.real.sum() == pytest.approx(flow.branch_losses.real.sum())


PAIR = [Bus("slack"), Bus("PQ", p=-0.9)]


def test_resistive_high_voltage_solution():
    # V(1-V)/0.1 = 0.9, roots 0.9 and 0.1.
    line = Branch(0, 1, 0.1)
    np.testing.assert_allclose(build_ybus(PAIR, [line]), [[10, -10], [-10, 10]])
    flow = solve_load_flow(PAIR, [line])
    assert flow.voltage[1] == pytest.approx(0.9)
    assert flow.branch_losses[0] == pytest.approx(0.1)


def test_tap_and_phase_shift_at_no_load():
    flow = solve_load_flow([Bus("slack"), Bus("PQ")],
                           [Branch(0, 1, 0.1j, tap=1.05, shift_deg=10)])
    assert flow.voltage[1] == pytest.approx(np.exp(-1j*np.deg2rad(10))/1.05)
    assert abs(flow.from_power[0]) < 1e-8


def test_slack_only():
    assert solve_load_flow([Bus("slack")], []).iterations == 0


@pytest.mark.parametrize("buses,lines", [
    ([], []), ([Bus("PQ")], []), ([Bus("slack")]*2, []), (PAIR, []),
    (PAIR, [Branch(0, 2, 1j)]), (PAIR, [Branch(0, 1, 0)]),
    (PAIR, [Branch(0, 1, 1j, tap=0)]), ([Bus("slack", vm=np.nan)], []),
])
def test_invalid_network(buses, lines):
    with pytest.raises(ValueError):
        solve_load_flow(buses, lines)


def test_iteration_limit():
    with pytest.raises(RuntimeError, match="convergence"):
        solve_load_flow(PAIR, [Branch(0, 1, 0.1)], max_iterations=0)
