# Changelog

## v0.4.0

- Added Newton–Raphson AC load flow, branch flows and an IEEE 14-bus PYPOWER check.
- Added SLG, LL and LLG fault calculations with user-supplied sequence impedances.
- Added a coupled study and per-unit documentation. NumPy is now required.

## v0.2.0

- Added source and transformer impedance conversion and symmetrical three-phase fault current for radial circuits.
- Added a runnable feeder sensitivity study and a per-unit benchmark.
- Expanded tests for fault inputs, reactive power and transformer loading.
- The simplified model excludes protection coordination and IEC 60909 verification.

## v0.1.0

Initial alpha version of Power Systems Toolkit.

### Added

- Balanced three-phase active, reactive and apparent power calculations.
- Approximate three-phase voltage-drop calculation and percentage drop.
- Ideal power-factor correction capacitor-bank sizing in kvar.
- Transformer percentage loading based on nameplate and load kVA.
- Explicit input validation and documented engineering assumptions.
- Unit tests and automated GitHub Actions checks on Python 3.10–3.13.
- Installation instructions, worked examples and project roadmap.

### Limitations

Educational and engineering-support use only. Cable ampacity, protection and short-circuit studies, harmonics and standards-based design verification are outside the initial scope.
