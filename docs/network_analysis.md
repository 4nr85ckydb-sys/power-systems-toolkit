# AC load flow and unbalanced faults

Install with `python -m pip install -e ".[dev]"` and run the examples from the
repository root. NumPy powers the calculations and openpyxl writes reports. PYPOWER and SciPy
provide an independent load-flow reference during testing.

## Load flow

Use a common three-phase MVA base and line-line kV bases consistent with
nominal transformer ratios. Divide MW and Mvar by base MVA. Generation is
positive, demand negative. Divide ohms by kV²/MVA to obtain pu impedance.

```python
from power_systems_toolkit import Bus, Branch, solve_load_flow

buses = [Bus("slack"), Bus("PV", p=0.45, vm=1.02), Bus("PQ", p=-0.8, q=-0.3)]
lines = [Branch(0, 1, 0.01+0.1j), Branch(1, 2, 0.02+0.12j)]
flow = solve_load_flow(buses, lines)
print(abs(flow.voltage), flow.injection, flow.branch_losses)
```

Branch endpoints index the bus list from zero. Each branch uses a pi model,
total charging susceptance b, and a complex tap at the start with magnitude
tap and angle shift_deg. Bus shunt is admittance. Parallel branches add.
Use build_ybus(buses, lines) to inspect the admittance matrix.

The solver forms S = V × conjugate(YV) elementwise. It solves P mismatches
at non-slack buses and Q mismatches at PQ buses. The analytic polar Jacobian
updates non-slack angles and PQ magnitudes. Scheduled slack P/Q and PV Q
are ignored. Read solved net injections from flow.injection. Both terminal
powers point into the branch. Multiply by base MVA for MW + j Mvar.
The sum gives net absorption including charging, excluding bus shunts.

A successful return meets the maximum absolute mismatch tolerance in pu.
Invalid networks raise ValueError. Singular Jacobians, invalid steps and
iteration exhaustion raise RuntimeError. This dense, undamped solver assumes
one connected balanced network with fixed bus types. It does not enforce
generator reactive limits, thermal limits or automatic tap control.

### Reproduce the IEEE 14-bus check

Run `python examples/ieee14.py`. The converter targets PYPOWER 5.1.21 case14
specifically. It starts all angles at zero and PQ magnitudes at 1 pu, retaining
controlled voltage setpoints. On a 100 MVA base the case converged in four
steps with 13.393272 MW active branch losses. Tests compare all 14 complex
voltages within 1e-9 pu and both terminal powers on 20 branches within 1e-6 MVA.
See [MATPOWER AC power flow](https://matpower.app/manual/matpower/ACPowerFlow.html).

## Unbalanced fault study

Run `python examples/fault_study.py`. It uses the solved bus voltage and
assumes a stiff source behind a feeder with independently specified sequence
data. The load only sets the prefault operating point. Fault currents exclude
load current. The load-flow model alone cannot determine grounding paths.

Provide positive, negative and (for ground faults) zero-sequence Thevenin
impedances at the fault location on the same pu base. Include grounding and
transformer effects in those inputs. Use a balanced ABC positive-sequence
prefault phasor, default 1 pu. Here zf is a physical fault-path impedance in pu.

| Kind | Connection | Conditions |
|---|---|---|
| SLG | A to ground | Ib = Ic = 0, Va = zf Ia |
| LL | B to C | Ia = 0, Ib = −Ic, Vb − Vc = zf Ib |
| LLG | B and C tied together, then grounded | Ia = 0, Vb = Vc = zf (Ib + Ic) |

The solver transforms V012 = [0, E, 0] − diag(Z012) I012 to the phase
domain and solves these three constraints. Outputs are complex RMS pu phasors
in ABC and 0/1/2 order. Ground current is 3I0. Multiply current magnitudes by
MVA/(√3 × kV) for kA and phase voltages by kV/√3 for line-neutral kV.
Tests independently reduce each sequence network for bolted and resistive-reactive
faults. See [NPTEL sequence analysis](https://archive.nptel.ac.in/content/storage2/courses/108104051/chapter_8/8_4.html).

This is a single-point equivalent. It does not derive sequence networks,
model an open zero-sequence path using infinity, simulate transients or
implement IEC 60909. Results are educational and require independent review
before any equipment or protection decision.
