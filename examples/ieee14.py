"""Run with the dev dependencies installed. Compare a flat start with PYPOWER."""

import numpy as np
from pypower.api import case14, ppoption, runpf

from power_systems_toolkit import Branch, Bus, solve_load_flow


def benchmark():
    case = case14()
    base = case["baseMVA"]
    buses = []
    for row in case["bus"]:
        number, kind, pd, qd, gs, bs = row[:6]
        gens = [g for g in case["gen"] if g[0] == number and g[7] > 0]
        pg = sum(g[1] for g in gens)
        buses.append(Bus({1: "PQ", 2: "PV", 3: "slack"}[kind],
                         (pg-pd)/base, -qd/base, gens[0][5] if gens else 1.0,
                         shunt=complex(gs, bs)/base))
    lines = [Branch(int(r[0])-1, int(r[1])-1, complex(r[2], r[3]), r[4],
                    r[8] or 1.0, r[9]) for r in case["branch"] if r[10]]
    flow = solve_load_flow(buses, lines, tolerance=1e-11)
    ref, success = runpf(case, ppoption(VERBOSE=0, OUT_ALL=0, PF_TOL=1e-11))
    if not success:
        raise RuntimeError("PYPOWER benchmark failed")
    return flow, ref


if __name__ == "__main__":
    flow, ref = benchmark()
    print("Bus   V (pu)    Angle (deg)")
    for i, v in enumerate(flow.voltage, 1):
        print(f"{i:3}   {abs(v):.6f}  {np.angle(v, deg=True):10.5f}")
    print(f"Newton steps {flow.iterations}, max mismatch {flow.max_mismatch:.3e} pu")
    print(f"Active branch losses {flow.branch_losses.real.sum()*ref['baseMVA']:.6f} MW")
    print("Max voltage magnitude difference (pu)",
          max(abs(abs(flow.voltage) - ref["bus"][:, 7])))
