"""IEEE 14-bus benchmark data from PYPOWER case14, matching web/case.js."""

from .load_flow import Branch, Bus

BASE_MVA = 100

# Bus type, demand (MW, Mvar), shunt (Mvar at 1 pu), generation MW, initial V pu
_BUSES = (
    ("slack", 0.0, 0.0, 0.0, 232.4, 1.06),
    ("PV", 21.7, 12.7, 0.0, 40.0, 1.045),
    ("PV", 94.2, 19.0, 0.0, 0.0, 1.01),
    ("PQ", 47.8, -3.9, 0.0, 0, 1),
    ("PQ", 7.6, 1.6, 0.0, 0, 1),
    ("PV", 11.2, 7.5, 0.0, 0.0, 1.07),
    ("PQ", 0.0, 0.0, 0.0, 0, 1),
    ("PV", 0.0, 0.0, 0.0, 0.0, 1.09),
    ("PQ", 29.5, 16.6, 19.0, 0, 1),
    ("PQ", 9.0, 5.8, 0.0, 0, 1),
    ("PQ", 3.5, 1.8, 0.0, 0, 1),
    ("PQ", 6.1, 1.6, 0.0, 0, 1),
    ("PQ", 13.5, 5.8, 0.0, 0, 1),
    ("PQ", 14.9, 5.0, 0.0, 0, 1),
)

# Zero-based endpoints, series Z pu, total charging B pu, from-side tap
BRANCHES = (
    Branch(0, 1, (0.01938+0.05917j), 0.0528, 1),
    Branch(0, 4, (0.05403+0.22304j), 0.0492, 1),
    Branch(1, 2, (0.04699+0.19797j), 0.0438, 1),
    Branch(1, 3, (0.05811+0.17632j), 0.034, 1),
    Branch(1, 4, (0.05695+0.17388j), 0.0346, 1),
    Branch(2, 3, (0.06701+0.17103j), 0.0128, 1),
    Branch(3, 4, (0.01335+0.04211j), 0.0, 1),
    Branch(3, 6, 0.20912j, 0.0, 0.978),
    Branch(3, 8, 0.55618j, 0.0, 0.969),
    Branch(4, 5, 0.25202j, 0.0, 0.932),
    Branch(5, 10, (0.09498+0.1989j), 0.0, 1),
    Branch(5, 11, (0.12291+0.25581j), 0.0, 1),
    Branch(5, 12, (0.06615+0.13027j), 0.0, 1),
    Branch(6, 7, 0.17615j, 0.0, 1),
    Branch(6, 8, 0.11001j, 0.0, 1),
    Branch(8, 9, (0.03181+0.0845j), 0.0, 1),
    Branch(8, 13, (0.12711+0.27038j), 0.0, 1),
    Branch(9, 10, (0.08205+0.19207j), 0.0, 1),
    Branch(11, 12, (0.22092+0.19988j), 0.0, 1),
    Branch(12, 13, (0.17093+0.34802j), 0.0, 1),
)


def buses(load_percent: float) -> list[Bus]:
    """Scale all demands equally while retaining shunts and generator setpoints."""
    scale = load_percent / 100
    return [
        Bus(
            kind, p=(pg - pd * scale) / BASE_MVA, q=-qd * scale / BASE_MVA,
            vm=vm, shunt=1j * bs / BASE_MVA,
        )
        for kind, pd, qd, bs, pg, vm in _BUSES
    ]
