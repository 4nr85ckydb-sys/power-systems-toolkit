# Power Systems Toolkit

An open-source Python toolkit for transparent, testable power-systems calculations.

> **Status:** Early development (v0.1.0). This project is an educational and engineering-support tool, not a substitute for applicable codes, manufacturer data, protection studies, or review by a qualified engineer.

## Current features

- Balanced three-phase power: apparent power, active power, reactive power, and power factor.
- Three-phase voltage drop using user-supplied per-phase resistance and reactance.
- Power-factor correction capacitor-bank sizing.
- Transformer loading and percentage loading.

All calculations use SI units. Function docstrings state assumptions and input units.

## Quick start

Requires Python 3.10 or later.

```bash
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux:
source .venv/bin/activate

pip install -e ".[dev]"
pytest
```

## Example

```python
from power_systems_toolkit import three_phase_power, voltage_drop_3ph

power = three_phase_power(voltage_v=400, current_a=100, power_factor=0.9)
print(power)  # active_power_w, reactive_power_var, apparent_power_va

drop = voltage_drop_3ph(
    current_a=100,
    length_km=0.1,
    resistance_ohm_per_km=0.2,
    reactance_ohm_per_km=0.08,
    power_factor=0.9,
    voltage_v=400,
)
print(drop.voltage_drop_v, drop.voltage_drop_percent)
```

## Engineering conventions and limitations

- Three-phase formulas assume a balanced system and line-to-line RMS voltage.
- Voltage-drop calculation uses the approximate balanced three-phase expression:
  `sqrt(3) * I * L * (R*cos(phi) + X*sin(phi))`.
- `R` and `X` are per-phase ohms per kilometre; `L` is one-way route length in kilometres.
- Positive power factor is assumed; leading/lagging sign convention is not yet modeled.
- The package does not select cable sizes, determine ampacity, calculate fault levels, or certify compliance.
- Validate inputs against the actual system, installation method, temperature, conductor material, and governing standards.

## Roadmap

- [x] Core formulas and input validation
- [x] Automated unit tests
- [ ] CLI and CSV/Excel reporting
- [ ] Cable ampacity and derating workflow (with cited standards/data)
- [ ] Short-circuit calculations with clearly stated network assumptions
- [ ] Documentation examples and CI

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Issues and pull requests are welcome.

## License

MIT. See [LICENSE](LICENSE).
