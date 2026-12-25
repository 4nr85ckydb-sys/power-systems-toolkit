# Power Systems Toolkit

[![Tests](https://github.com/4nr85ckydb-sys/power-systems-toolkit/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/4nr85ckydb-sys/power-systems-toolkit/actions/workflows/tests.yml)
![Python 3.10–3.13](https://img.shields.io/badge/tested%20Python-3.10%20%E2%80%93%203.13-blue)
[![MIT License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

An open-source Python toolkit for transparent, testable power-systems calculations. Built for electrical engineering students and engineers who want to check common calculations and understand the underlying assumptions.

> **Status:** v0.4.0 (early development). This project is an educational and engineering-support tool, not a substitute for applicable codes, manufacturer data, protection studies, or review by a qualified engineer.

## GridLab browser simulator

Open [web/index.html](web/index.html) locally after downloading this branch. No server or Python installation is needed. The fixed IEEE 14-bus network uses PYPOWER case14 data. Load flow uses a numerical Newton Jacobian. Fault analysis uses independent, editable sequence equivalents with the solved prefault voltage.

With Node.js and the Python dev dependencies installed, run `python web/verify.py` to compare the browser implementation against the Python solvers at 50%, 100% and 150% demand and for SLG, LL and LLG faults.

## Current features

| Calculation | Function | Output |
|---|---|---|
| AC power flow | `build_ybus`, `solve_load_flow` | Admittance, voltages, injections, branch flows and losses |
| Unbalanced faults | `unbalanced_fault` | Phase and sequence phasors, ground current |
| Balanced three-phase power | `three_phase_power` | VA, W, var, power factor |
| Three-phase voltage drop | `voltage_drop_3ph` | V, % |
| Power-factor correction | `capacitor_bank_kvar` | kvar |
| Transformer loading | `transformer_loading_percent` | % |
| Source and transformer impedances | `source_impedance_ohm`, `transformer_impedance_ohm` | Complex Ω per phase |
| Radial three-phase bolted fault | `fault_3ph` | Ω, RMS A, MVA |

Inputs and units are documented in function docstrings. The library requires NumPy. The development extras include PYPOWER and SciPy for validation.

## Quick start

Requires Python 3.10 or later. Automated tests run on Python 3.10–3.13.

```bash
git clone https://github.com/4nr85ckydb-sys/power-systems-toolkit.git
cd power-systems-toolkit
python -m venv .venv
# Windows (Command Prompt): .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate

python -m pip install -e ".[dev]"
python -m pytest
```

For only the calculation library, use `python -m pip install .` instead. The project is not currently published to PyPI.

## Network studies

- Run `python examples/ieee14.py` to compare Newton–Raphson AC load flow against PYPOWER on the IEEE 14-bus case.
- Run `python examples/fault_study.py` to use a solved bus voltage in A-ground, B-C and B-C-ground calculations.

[Model assumptions, per-unit conventions and benchmarks](docs/network_analysis.md)

## Three-phase fault study

How does fault location affect current? In this illustrative 400 V network,
the transformer bus sees **22.55 kA** and the end of a 100 m feeder sees
**8.31 kA**. Run the distance sweep after installation.

```bash
python examples/radial_fault_study.py
```

[Review the single-line diagram, assumptions and per-unit check](docs/short_circuit_analysis.md).

## Worked example

Estimate the power and voltage drop of a balanced 400 V, 100 A three-phase load at 0.9 power factor, size ideal power-factor correction for a separate 100 kW load, and check transformer loading:

```python
from power_systems_toolkit import (
    three_phase_power,
    voltage_drop_3ph,
    capacitor_bank_kvar,
    transformer_loading_percent,
)

power = three_phase_power(voltage_v=400, current_a=100, power_factor=0.9)
drop = voltage_drop_3ph(
    current_a=100,
    length_km=0.1,
    resistance_ohm_per_km=0.2,
    reactance_ohm_per_km=0.08,
    power_factor=0.9,
    voltage_v=400,
)
capacitor = capacitor_bank_kvar(active_power_kw=100, initial_pf=0.8, target_pf=0.95)
loading = transformer_loading_percent(rated_kva=500, load_kva=375)

print(f"Active power: {power.active_power_w / 1000:.2f} kW")
print(f"Apparent power: {power.apparent_power_va / 1000:.2f} kVA")
print(f"Reactive power: {power.reactive_power_var / 1000:.2f} kvar")
print(f"Voltage drop: {drop.voltage_drop_v:.2f} V ({drop.voltage_drop_percent:.2f}%)")
print(f"Ideal capacitor bank: {capacitor:.2f} kvar")
print(f"Transformer loading: {loading:.1f}%")
```

Expected output:

```text
Active power: 62.35 kW
Apparent power: 69.28 kVA
Reactive power: 30.20 kvar
Voltage drop: 3.72 V (0.93%)
Ideal capacitor bank: 42.13 kvar
Transformer loading: 75.0%
```

## Engineering conventions and limitations

- Three-phase formulas assume a balanced system and line-to-line RMS voltage. Reactive power is reported as a magnitude.
- Voltage drop uses the approximate balanced, lagging-power-factor expression: `sqrt(3) * I * L * (R*cos(phi) + X*sin(phi))`.
- `R` and `X` are per-phase ohms per kilometre; `L` is one-way route length in kilometres.
- Ideal capacitor-bank sizing assumes constant active power; it does not account for harmonics, detuning, voltage variation, or discrete bank steps.
- Transformer loading is the ratio of supplied load kVA to nameplate rated kVA, not a thermal or overload study.
- The package does not select cable sizes, determine ampacity, or certify compliance.
- The radial three-phase calculation assumes one source and a common voltage base. They exclude motor contributions, earth faults, peak duty and IEC 60909 corrections.
- Validate inputs against actual equipment, installation method, temperature, conductor material, and governing standards.

## Roadmap

- [x] Core formulas and input validation
- [x] Automated unit tests and GitHub Actions CI
- [x] Worked examples for all four calculations
- [ ] CLI and CSV/Excel reporting
- [ ] Cable ampacity and derating workflow (with cited standards/data)
- [x] Balanced three-phase radial fault study with a per-unit check

See [CHANGELOG.md](CHANGELOG.md) for version history.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Issues and pull requests are welcome.

## License

MIT. See [LICENSE](LICENSE).
