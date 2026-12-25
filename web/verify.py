"""Run python web/verify.py with Node and the toolkit dev extras installed."""
import json
from pathlib import Path
import subprocess

import numpy as np
from power_systems_toolkit import Branch, Bus, solve_load_flow, unbalanced_fault

root = Path(__file__).resolve().parent
js = (root / "case.js").read_text() + (root / "engine.js").read_text()
js += """
const studies=[0.5,1,1.5].map(f=>solve(...ieee,f));
const faults=['SLG','LL','LLG'].map(k=>fault(studies[1].V[3],k,
 [0.02,0.1],[0.02,0.1],[0.06,0.3],[0.01,0]));
console.log(JSON.stringify([ieee,studies,faults]));
"""
(buses, lines), cases, faults = json.loads(subprocess.check_output(["node", "-e", js]))
branches = [Branch(i, j, complex(r, x), b, t) for i, j, r, x, b, t in lines]
for factor, case in zip([0.5, 1, 1.5], cases):
    nodes = [Bus(["", "PQ", "PV", "slack"][kind], (g-p*factor)/100,
                 -q*factor/100, vm, shunt=1j*s/100)
             for kind, p, q, s, g, vm in buses]
    result = solve_load_flow(nodes, branches)
    if factor == 1:
        prefault = result.voltage[3]
        np.testing.assert_allclose(case["loss"], 13.39327236, atol=1e-7)
    np.testing.assert_allclose(case["volts"], abs(result.voltage), atol=1e-8, rtol=0)
    np.testing.assert_allclose(case["angles"], np.angle(result.voltage), atol=1e-8, rtol=0)
    flows = np.column_stack([result.from_power.real, result.from_power.imag,
                             result.to_power.real, result.to_power.imag])
    np.testing.assert_allclose(case["flows"], flows*100, atol=1e-6, rtol=0)
for kind, rows in zip(["SLG", "LL", "LLG"], faults):
    f = unbalanced_fault(kind, prefault=prefault, z1=.02+.1j, z2=.02+.1j,
                         z0=.06+.3j, zf=.01)
    np.testing.assert_allclose([complex(*z) for z in rows],
                               [*f.phase_current, f.ground_current], atol=1e-8, rtol=0)
print("Three load levels and three fault types passed.")
