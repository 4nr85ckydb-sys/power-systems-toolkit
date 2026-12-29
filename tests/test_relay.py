import math

import pytest

from power_systems_toolkit.relay import Relay, relay_chain, relay_coordination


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


def test_chain_order_and_shared_current():
    third = Relay("NI", 400, 0.3)
    first, second = relay_chain([DOWN, UP, third], 600, 4000, 0.3)
    assert first == relay_coordination(DOWN, UP, 600, 4000, 0.3)
    for one, two in zip(first, second):
        assert one.current_a == two.current_a
        assert one.upstream_s == two.downstream_s
    assert second[-1].gap_s == pytest.approx(0.3645739254)
    assert second[-1].meets_margin and not first[-1].meets_margin


def test_chain_checks_middle_pairs_and_missing_pickup():
    primary = Relay("VI", 100, 0.1)
    second = Relay("VI", 100, 0.4)
    third = Relay("VI", 100, 0.2)
    fourth = Relay("EI", 900, 0.4)
    a, b, c = relay_chain([primary, second, third, fourth], 500, 1000, 0.3, samples=2)
    assert a[0].meets_margin and a[1].meets_margin
    assert all(r.gap_s < 0 and not r.meets_margin for r in b)
    assert c[0].gap_s is None and c[1].meets_margin


@pytest.mark.parametrize("stages", [[], [DOWN], [DOWN, None]])
def test_invalid_chain(stages):
    with pytest.raises(ValueError):
        relay_chain(stages, 500, 1000, 0.3)
