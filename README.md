# Power Systems Toolkit

[![Tests](https://github.com/4nr85ckydb-sys/power-systems-toolkit/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/4nr85ckydb-sys/power-systems-toolkit/actions/workflows/tests.yml)
![Python 3.10–3.13](https://img.shields.io/badge/tested%20Python-3.10%20%E2%80%93%203.13-blue)
[![MIT License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

**[Launch GridLab](https://4nr85ckydb-sys.github.io/power-systems-toolkit/)** · [Engineering calculators](https://4nr85ckydb-sys.github.io/power-systems-toolkit/calculators.html) · [Command line](docs/cli.md) · [Python quick start](#quick-start)

Explore an IEEE 14-bus network, run fault studies and check electrical calculations. GridLab runs entirely in your browser. The Python package provides the same models for scripts, independent checks and repeatable CSV reports.

[![GridLab showing voltage, power flow and study controls for the IEEE 14-bus benchmark](docs/gridlab.jpg)](https://4nr85ckydb-sys.github.io/power-systems-toolkit/)

## Start with a study

| Question | Try it | What to check |
|---|---|---|
| How does demand affect losses? | [Network simulator](https://4nr85ckydb-sys.github.io/power-systems-toolkit/) → Study results → Load sweep | Compare 50–150% demand. At 100%, 272.39 MW of generation serves 259 MW of load with 13.39 MW of losses. |
| Where does power flow? | Select a line or transformer on the diagram | Inspect terminal MW, series impedance, tap and loss. Select a bus to edit demand or a setpoint. |
| What changes during a fault? | Switch to Fault analysis and compare SLG, LL and LLG | See phase and sequence phasors. Only the prefault voltage comes from load flow. Supply separate sequence equivalents. |
| How much current reaches a feeder fault? | [Radial fault](https://4nr85ckydb-sys.github.io/power-systems-toolkit/calculators.html#radial) | Compare the transformer terminals with a point 100 m downstream. |
| How large is the load or voltage drop? | [Power](https://4nr85ckydb-sys.github.io/power-systems-toolkit/calculators.html#power) · [Voltage drop](https://4nr85ckydb-sys.github.io/power-systems-toolkit/calculators.html#drop) · [PF correction](https://4nr85ckydb-sys.github.io/power-systems-toolkit/calculators.html#correction) · [Loading](https://4nr85ckydb-sys.github.io/power-systems-toolkit/calculators.html#loading) | Edit the worked inputs and inspect the equations, units and assumptions. |

### Feeder and protection studies

| Study | Worked example | Model and sources |
|---|---|---|
| [Cable sizing](https://4nr85ckydb-sys.github.io/power-systems-toolkit/cable.html) | At 37 A and 100 m, 10 mm² carries the load but exceeds the 3% drop budget. Compare copper and aluminium across three installation methods with PVC or XLPE insulation. | [IEC 60364-5-52 methods A2, B2 and C](docs/cable.md) |
| [Relay coordination](https://4nr85ckydb-sys.github.io/power-systems-toolkit/relay.html) | Add upstream relays and inspect each adjacent pair. Try filtering to the pair with the smallest gap. | [Two to six relays, 101 samples per pair](docs/relay.md) |
| [IEC 60909 verification](https://4nr85ckydb-sys.github.io/power-systems-toolkit/iec.html) | Compare initial RMS and peak currents at the LV bus and feeder end. Check maximum RMS results against a reference. | [IEC 60909-0:2026 and 2016 radial LV scope](docs/iec60909.md) |

Use **Export Excel** on any study to save a multi-sheet snapshot with inputs and results. The network simulator also offers **CSV** for the active table. For offline use, [download the repository](https://github.com/4nr85ckydb-sys/power-systems-toolkit/archive/refs/heads/main.zip), extract it and open `web/index.html` in a modern browser.

> Educational model, version 0.7.0. The network has fixed bus types and no automatic generator limit enforcement. Verify inputs and results independently before engineering use. These studies do not establish protection settings or standards compliance.

## Python API

| Calculation | Function | Output |
|---|---|---|
| Cable screening | `size_cable_3ph` | Corrected capacity, drop and first matching candidate |
| Relay grading | `Relay`, `relay_coordination`, `relay_chain` | Operating times, margins and missing pickup |
| Radial LV study | `iec60909_3ph` | Source, transformer and cable impedances, initial RMS and peak kA for both cases |
| AC power flow | `build_ybus`, `solve_load_flow` | Admittance, voltages, injections, branch flows and losses |
| Unbalanced faults | `unbalanced_fault` | Phase and sequence phasors, ground current |
| Balanced three-phase power | `three_phase_power` | VA, W, var, power factor |
| Three-phase voltage drop | `voltage_drop_3ph` | V, % |
| Power-factor correction | `capacitor_bank_kvar` | kvar |
| Transformer loading | `transformer_loading_percent` | % |
| Source and transformer impedances | `source_impedance_ohm`, `transformer_impedance_ohm` | Complex Ω per phase |
| Radial three-phase bolted fault | `fault_3ph` | Ω, RMS A, MVA |

Inputs and units are documented in function docstrings. The library uses NumPy and exports Excel reports with openpyxl. The development extras include PYPOWER and SciPy for validation.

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

### Command line

```bash
gridlab flow --load-percent 120 --table branches --csv branches.csv
gridlab fault LL --bus 4 --z1 0.1j --z2 0.1j
gridlab radial --distance-m 0 100 200
gridlab cable --method B2 --material Al --insulation XLPE --xlsx cable.xlsx
gridlab relay --up-tms 0.21 --add-relay NI 400 0.35 --xlsx relay.xlsx
gridlab iec --edition 2026 --xlsx feeder.xlsx
```

See the [CLI guide](docs/cli.md) for examples and output conventions. Existing output files are preserved.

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
- Cable screening only checks derated capacity and voltage drop for the listed multicore installations with three loaded conductors. Verify overload protection and short-circuit withstand independently.
- Relay grading samples ideal curves for a common through-fault current. It cannot establish selectivity between samples or account for actual device tolerances.
- The IEC 60909-0 study covers bolted three-phase faults with one supply, a network transformer and an equivalent feeder. Both editions share the equations for this subset. GridLab and the CLI default to 2026. The Python API retains 2016 unless you pass `edition=2026`.
- The basic `fault_3ph` calculation assumes one source and a common voltage base. It excludes motor contributions, earth faults, peak duty and IEC 60909 corrections.
- Validate inputs against actual equipment, installation method, temperature, conductor material, and governing standards.

## Validation

- Compare AC voltages and both ends of each branch against PYPOWER case14 using `python -m pytest`.
- With Node.js 22+ installed, the suite also checks browser results against Python at three demand levels and seven fault scenarios, plus the three feeder and protection studies, Excel readback and calculator regression tests.
- For desktop and mobile end-to-end checks, see [Contributing](CONTRIBUTING.md).

See [CHANGELOG.md](CHANGELOG.md) for version history.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Issues and pull requests are welcome.

## License

[MIT](LICENSE) for toolkit code. The IEEE 14-bus benchmark uses [PYPOWER data under its BSD terms](web/NOTICE.txt).
