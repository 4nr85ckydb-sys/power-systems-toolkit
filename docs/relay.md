# Relay coordination

[Open the study](../web/relay.html) in the downloaded website. Compare
series overcurrent elements carrying the same steady through-fault current.
Refer all pickups to a common primary RMS ampere base.

## Reproduce the example

```python
from power_systems_toolkit.relay import Relay, relay_coordination

primary = Relay("NI", pickup_a=200, tms=0.1)
backup = Relay("NI", pickup_a=300, tms=0.2)
points = relay_coordination(primary, backup, minimum_a=600, maximum_a=4000,
                            required_s=0.3)
for point in points:
    if not point.meets_margin:
        print(point.current_a, point.downstream_s, point.upstream_s, point.gap_s)
```

At 4,000 A the primary sees 20 times pickup. The backup sees 13⅓ times
pickup. Their operating times are 0.226735637 s and 0.526605662 s, respectively.
The difference of **0.299870025 s** falls short of the illustrative 0.3 s
target even though both round to 0.300 s. The comparison uses full precision.
Only one of the 101 sampled currents misses the target in this example.
Changing the backup multiplier to 0.21 meets the target at all 101 points.

Run `gridlab relay` to print the same sweep or
`gridlab relay --up-tms 0.21 --csv graded.csv` to save the second case.

On the website, click the plot or move the slider to inspect individual currents, select
**Issues only** to isolate missed targets and missing pickup, or export an Excel
workbook containing the inputs and every sample.

## Grade a chain of relays

Order the relays from the fault toward the source. In a three-relay example,
R2 backs up R1 and R3 backs up R2. Each pair must meet the required interval.
A large time separation between R1 and R3 can hide a problem at R2.
See [ABB’s grading-time discussion, §8.2, p. 7](https://library.e.abb.com/public/eccfd9ab4d23ca1dc125795f0042c8db/DAHandbook_Section_08p02_Relay_Coordination_757285_ENa.pdf#page=7)
and [Schneider Electric’s explanation of successive protection zones](https://www.se.com/in/en/faqs/FAQ000238461/).

```python
from power_systems_toolkit.relay import Relay, relay_chain

stages = [Relay("NI", 200, 0.1), Relay("NI", 300, 0.2), Relay("NI", 400, 0.3)]
series = relay_chain(stages, minimum_a=600, maximum_a=4000, required_s=0.3)
for i, pair in enumerate(series, 1):
    print(f"R{i} to R{i + 1}", pair[-1].gap_s, pair[-1].meets_margin)
```

At 4,000 A the R1–R2 gap remains 0.299870025 s and misses the target.
The R2–R3 gap is 0.364573925 s and meets it. At 600 A, R3 sees just
1.5 times pickup, so its ideal time is an extrapolation.

The browser supports two to six stages. Use **Add upstream** to append a
stage, **Jump to** to edit an earlier one, and **Remove last** to shorten
the chain. Each strip below the curves flags one adjacent pair. Choosing a
pair filters the plot, sample readout and table. The summary and Excel file
always include every pair. Reset restores the original two relays.

Python returns one tuple of samples for each adjacent pair, in order.
All pairs share one required interval and one current range. If transformer
ratios, multiple sources or different fault locations change the currents
seen by individual relays, this common-current model needs separate studies.

## Model and interpretation

For current multiple `M = I / pickup` above 1, the ideal operating time in
seconds is `t = TMS × β / (M^α − 1)`. TMS is a dimensionless time multiplier.
The coefficients follow the
[ABB REF601 manual, §4.7.2](https://library.e.abb.com/public/b22ec718635f225cc1257b130056cc6a/REF601_IEC_UM_1MDU07204-YN_ENc.pdf#page=32).

| Code | IEC curve | β | α | At M = 5, TMS = 0.1 |
|---|---|---:|---:|---:|
| NI | Normal inverse | 0.14 | 0.02 | 0.427972 s |
| VI | Very inverse | 13.5 | 1 | 0.337500 s |
| EI | Extremely inverse | 80 | 2 | 0.333333 s |

- The time gap is backup time minus primary time. A negative value means the
  backup operates first.
- At or below pickup, `time_s` returns `None`. If either element fails to pick
  up, the gap is undefined and `meets_margin` is false.
- The range includes both endpoints. Python accepts 2–10,001 logarithmically
  spaced samples. The website uses 101 and requires a span of at least 0.01%
  for plotting. A passing sample set cannot rule out violations in between.
- The [ABB REF 610 manual, §5.1.4.9](https://library.e.abb.com/public/aa4bbdfabeaff605c1257b0c005609c6/REF610_TRM_755535_ENb_ANSI.pdf#page=45)
  gives 2–20 times pickup as the normal current range for these characteristics.
  The website flags results beyond this range. Actual starting thresholds,
  timing floors and valid ranges depend on the relay.

## Limits

The required interval is an input, not a universal setting. Include allowance
for breaker interruption, timing tolerances, overshoot and a safety margin.
See [ABB Distribution Automation Handbook, §8.2](https://library.e.abb.com/public/eccfd9ab4d23ca1dc125795f0042c8db/DAHandbook_Section_08p02_Relay_Coordination_757285_ENa.pdf).
The model excludes CT saturation, instantaneous elements, load and inrush
checks, changing currents, parallel sources and device-specific logic.
Use a full protection study and qualified review before applying field settings.
