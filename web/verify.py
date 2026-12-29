"""Run python web/verify.py with Node and the toolkit dev extras installed."""
import json
from pathlib import Path
import subprocess

import numpy as np
from power_systems_toolkit import Branch, Bus, solve_load_flow, unbalanced_fault

root = Path(__file__).resolve().parent
js = "".join((root / name).read_text(encoding="utf-8") for name in ("case.js", "engine.js"))
js += """
const assert = require("node:assert/strict");
const studies=[0.5,1,1.5].map(f=>solve(...ieee,f));
const E=studies[1].V[3];
const faults=['SLG','LL','LLG'].flatMap(k=>[[0,0],[0.01,0.03]].map(zf=>
 faultStudy(E,k,[0.02,0.1],[0.03,0.12],[0.06,0.3],zf)));
faults.push(faultStudy(E,"LLG",[0,0.1],[0,0.2],[0,-0.2]));
assert.deepEqual(fault(E,"LL",[0.02,0.1],[0.03,0.12]),faults[2].currents);
assert.throws(()=>fault(E,"LL",[0,0.2],[0,-0.2]),/Singular/);
assert.throws(()=>fault(E,"SLG",[0,0.2],[0,0.1],[-1,0]),/resistance/);
assert.throws(()=>solve(...ieee,NaN),/multiplier/);
assert.throws(()=>solve(ieee[0],[[0,1,0,0,0,1]],1),/branch/);
assert.throws(()=>solve([ieee[0][0],[1,0,0,0,0,1]],[],1),/Disconnected/);
assert.equal(solve([ieee[0][0]],[],1).err,0);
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
    np.testing.assert_allclose([complex(*z) for z in case["S"]], result.injection,
                               atol=1e-8, rtol=0)
    flows = np.column_stack([result.from_power.real, result.from_power.imag,
                             result.to_power.real, result.to_power.imag])
    np.testing.assert_allclose(case["flows"], flows*100, atol=1e-6, rtol=0)
scenarios = [(kind, .02+.1j, .03+.12j, .06+.3j, zf)
             for kind in ("SLG", "LL", "LLG") for zf in (0, .01+.03j)]
scenarios.append(("LLG", .1j, .2j, -.2j, 0))
for (kind, z1, z2, z0, zf), study in zip(scenarios, faults, strict=True):
    f = unbalanced_fault(kind, prefault=prefault, z1=z1, z2=z2, z0=z0, zf=zf)
    for key, expected in (
        ("currents", [*f.phase_current, f.ground_current]),
        ("phaseVoltage", f.phase_voltage),
        ("sequenceCurrent", f.sequence_current),
        ("sequenceVoltage", f.sequence_voltage),
    ):
        np.testing.assert_allclose([complex(*z) for z in study[key]], expected,
                                   atol=1e-8, rtol=0, err_msg=f"{kind} {key}")
print("Three load levels, seven fault cases and input checks passed.")
