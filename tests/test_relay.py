import math

import pytest

from power_systems_toolkit.relay import Relay, relay_coordination


DOWN = Relay("NI", 200, 0.1)
UP = Relay("NI", 300, 0.2)


@pytest.mark.parametrize(("curve", "seconds"), [
    ("NI", 0.4279720071), ("VI", 0.3375), ("EI", 1 / 3),
])
def test_five_times_pickup(curve, seconds):
    assert Relay(curve, 200, 0.1).time_s(1000) == pytest.approx(seconds)


def test_pickup_boundary():
    assert DOWN.time_s(0) is None
    assert DOWN.time_s(200) is None
    assert DOWN.time_s(math.nextafter(200, math.inf)) > 1e12


def test_margin_crossing_uses_unrounded_values():
    points = relay_coordination(DOWN, UP, 600, 4000, 0.3)
    assert len(points) == 101
    assert points[50].current_a == pytest.approx(math.sqrt(600 * 4000))
    assert points[0].current_a == 600
    assert all(p.meets_margin for p in points[:-1])
    assert points[-1].current_a == 4000
    assert points[-1].gap_s == pytest.approx(0.299870025)
    assert not points[-1].meets_margin


def test_missing_pickup_and_wrong_trip_order():
    a, b = relay_coordination(UP, DOWN, 250, 1000, 0.1, samples=2)
    assert a.downstream_s is None and a.gap_s is None
    assert b.gap_s < 0
    assert not a.meets_margin and not b.meets_margin


@pytest.mark.parametrize("args", [("EI", 0, 1), ("VI", 100, math.inf), ("X", 2, 1)])
def test_settings_validation(args):
    with pytest.raises(ValueError):
        Relay(*args)


@pytest.mark.parametrize("args", [
    (10, 10, 0.2), (2, 4, 0), (10, math.nan, 0.2), (2, 4, 0.2, 1), (2, 4, 0.2, 2.5),
])
def test_range_validation(args):
    with pytest.raises(ValueError):
        relay_coordination(DOWN, UP, *args)
