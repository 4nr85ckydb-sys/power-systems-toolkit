# Run a study from the command line

Install from the repository root with `python -m pip install .`. Use
`gridlab --help` to see the studies. If the scripts directory is outside
your PATH, replace `gridlab` with `python -m power_systems_toolkit`.

Every command prints a table by default. Append `--csv results.csv` to create
a UTF-8 file for spreadsheet import or `--csv -` to pipe unrounded CSV to
another program. Existing files are preserved. Input and file errors print a
message to standard error and exit with status 2.

## Compare operating points

```sh
gridlab flow
gridlab flow --table branches --csv branches.csv
gridlab flow --load-percent 120 --csv buses-120.csv
```

The IEEE 14-bus case uses a 100 MVA base and bus numbers 1–14. At 100% load,
bus 14 should read 1.035530 pu. Summing the 20 branch `loss_mw` values gives
13.393272 MW. Positive bus power indicates net injection. Positive terminal
power enters the branch. Set `--load-percent` from 50 to 150 to scale real and
reactive demands together. Shunts, PV generation schedules and controlled
voltage setpoints stay fixed.

## Study a fault at a bus

```sh
gridlab fault SLG --bus 14 --z1 0.02+0.1j --z2 0.02+0.1j --z0 0.06+0.3j
gridlab fault LL --bus 4 --z1 0.1j --z2 0.1j --load-percent 120
gridlab fault LLG --bus 4 --z1 0.1j --z2 0.1j --z0 0.3j --zf 0.01
```

The solver uses the selected bus's AC prefault voltage. Supply independent
positive, negative and (for ground faults) zero-sequence impedances on the
same per-unit base. The values above are illustrative. The IEEE case alone
does not specify these equivalents. Enter complex numbers as `R+Xj` without
spaces. The optional fault path `--zf` defaults to zero. Current columns give
RMS magnitudes in pu for phases A, B, C and the ground return. For the first
command the A and ground currents are both 6.092524 pu.

See [network models and assumptions](network_analysis.md) for fault
connections, conversions and solver limitations.

## Compare fault levels along a feeder

```sh
gridlab radial --distance-m 0 100 200
gridlab radial --source-mva 200 --rated-kva 630 --z-percent 5 --feeder-ohm-km 0.3+0.09j --csv feeder.csv
```

Each distance represents a separate bolted three-phase fault. Defaults use
400 V line-to-line, a 250 MVA utility fault level, a 1,000 kVA transformer
with 6% impedance, source and transformer X/R of 10, and 0.2 + j0.08 Ω/km
per phase. The first command gives 22.553 kA at the transformer terminals
and 4.745 kA at 200 m. Use `gridlab radial --help` for all options.

See [radial model limits](short_circuit_analysis.md). These are educational
calculations. Independently verify inputs and results before engineering use.

## Excel reports and additional studies

Use one output option per run. All six commands accept `--xlsx NAME.xlsx`.
Reports are fixed snapshots with Results, Inputs and Report notes sheets.
Rerun a study to recalculate. Excel and CSV exports refuse existing filenames.

```sh
gridlab flow --load-percent 125 --xlsx buses.xlsx
gridlab cable --ambient-c 40 --circuits 2 --max-drop-percent 3 --xlsx cable.xlsx
gridlab relay --down-curve NI --up-curve NI --up-tms 0.21 --xlsx grading.xlsx
gridlab iec --length-m 10 --xlsx fault-levels.xlsx
```

Defaults reproduce the educational examples. Consult each command's
`--help` for the input flags. Replace every example value with verified
study data when comparing cases.

### Compare cables

```sh
gridlab cable --method B2 --material Al --insulation XLPE --csv aluminium.csv
gridlab cable --method A2 --material Cu --insulation PVC --xlsx conduit.xlsx
```

Choose A2 for conduit in a thermally insulated wall, B2 for conduit on
a wall, or C for direct attachment to a wall. The defaults are C, Cu
and PVC. The first command screens 16–70 mm² aluminium candidates.
At 37 A over 100 m, 16 mm² passes the current check but exceeds the 3%
drop budget. The first match is 25 mm². If no row is selected, no tested
size passed both checks. [See assumptions and data sources](cable.md).

### Grade multiple relays

```sh
gridlab relay --add-relay NI 400 0.3 --add-relay VI 500 0.6 --xlsx chain.xlsx
```

The downstream and upstream settings define R1 and R2. Append up to four
relays in order toward the source, each with a curve (NI, VI or EI), primary
pickup in amperes and time multiplier. The example grades R1–R2, R2–R3 and
R3–R4 at the same 101 currents, producing 303 rows. A blank exported time
means no pickup. A missing gap never qualifies as a pass. The required
interval applies separately to each pair. [Read the relay model](relay.md).

### Select the fault-study edition

```sh
gridlab iec --edition 2026 --xlsx radial-2026.xlsx
gridlab iec --edition 2016 --csv radial-2016.csv
```

The CLI and website default to 2026. The direct Python function keeps
2016 as its default for existing callers. Both editions share the radial
equations implemented here. The output records the edition, factors,
initial symmetrical RMS and prospective peak currents at each location.
The browser also compares maximum RMS currents with reference values.
[Review the scope and edition cross-reference](iec60909.md).
