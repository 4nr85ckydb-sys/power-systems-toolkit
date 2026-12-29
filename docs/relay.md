# Relay coordination

[Open the study](../web/relay.html) in the downloaded website. Compare two
series overcurrent elements carrying the same steady through-fault current,
with both pickups referred to the same primary RMS ampere base.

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
