# Changelog

## v0.7.0

- Added A2 and B2 to method C for multicore cables. Compare copper with aluminium and PVC with XLPE insulation using current and voltage-drop constraints.
- Added two-to-six-relay grading, pair filters and multi-stage Excel reports. The Python `relay_chain` function accepts an ordered sequence of relays.
- Added the IEC 60909-0:2026 radial LV study with single-fed peak currents, calculation trace and 2016 compatibility. The CLI and website default to 2026. Existing direct Python calls retain the 2016 default.
- Extended CLI, CSV, workbook, browser and cross-language tests.

## v0.6.0

- Added native Excel export across GridLab and the Python CLI. Python reports use openpyxl. Browser reports work offline.
- Added method C cable screening for eight PVC copper sizes, temperature and grouping factors, and a feeder drop budget.
- Added an interactive relay curve comparison with missing pickup and grading interval checks.
- Added radial LV maximum and minimum fault calculations using a subset of IEC 60909-0:2016, with a browser comparison against reference maximum currents.
- Added cross-language tests, workbook readback, input validation and responsive browser checks.

## v0.5.0

- Integrated GridLab with an interactive IEEE 14-bus diagram, branch inspection, voltage profile, demand sweep, fault phasors and CSV export.
- Added five browser calculators and the offline `gridlab` CLI for network and feeder studies.
- Added browser-to-Python comparison tests, rejected disconnected networks and corrected a singular intermediate division in the browser LLG calculation.
- Completed the MIT disclaimer and included the PYPOWER data notice.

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
