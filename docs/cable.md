# How voltage drop changes a feeder choice

A 37 A load on a 100 m run needs **16 mm²** to meet both checks among the
tested sizes. A 10 mm² conductor carries the modeled load but loses 3.3002%
of line voltage, just above this example's 3% feeder budget.

Open [Cable sizing](../web/cable.html) locally or run the Python example.

```python
from power_systems_toolkit.cable import size_cable_3ph

study = size_cable_3ph(
    current_a=37, voltage_v=400, length_m=100, power_factor=0.9,
    ambient_c=40, circuits=2, max_drop_percent=3,
)
print(study.selected_mm2)  # 16
for c in study.candidates:
    print(c.area_mm2, c.capacity_a, c.voltage_drop_percent, c.current_ok, c.drop_ok)
```

## Assumptions and data

The model covers balanced three-phase AC up to 1000 V line-to-line, one
copper multicore cable per circuit, PVC insulation rated 70 °C and three
loaded conductors. Assume steady lagging or unity power factor, no neutral
current and no significant harmonics. Method C here means a single layer
clipped directly to a wall with one to four identical, equally loaded
circuits touching. Air temperature options run from 30 to 50 °C at 5 °C
intervals. The eight candidates cover 4 to 70 mm² without interpolation.

The [Schneider Electric Electrical Installation Guide](https://www.electrical-installation.org/enwiki/General_method_for_cable_sizing)
provides the underlying IEC 60364-5-52 data. Figure G20 gives the method C
ratings at 30 °C (B.52.4). Figures G12 and G16 supply air temperature and
single-layer wall grouping factors (B.52.14 and B.52.17).

For a cross-check, the guide's [37 A example](https://www.electrical-installation.org/enwiki/Sizing_the_neutral_conductor)
chooses 6 mm² without harmonics. Set 30 °C and one circuit, with an assumed
5 m run to keep voltage drop small. Both implementations return 6 mm².
The guide's simplified example uses 40 A for that size while this model
uses 41 A from G20. Both exceed 37 A. This checks the selection at one
operating point and does not validate other installation methods.

## Reproduce the 100 m result

1. At 40 °C and two circuits the combined factor is 0.87 × 0.85 = 0.7395.
   The required base rating is 37 / 0.7395 ≈ 50.03 A. The 10 mm²
   candidate gives 57 × 0.7395 = 42.1515 A after correction.
2. Use the copper approximation from [Schneider's 2010 guide, chapter G §3.2](https://fr.electrical-installation.org/frw/images/0/0a/G-Sizing-and-protection-of-conductors.pdf).
   With area in mm², per-phase R = 22.5 / area and X = 0.08 in Ω/km.
   For one-way length L in km, ΔV ≈ √3 I L (R PF + X √(1 − PF²)).
   For 10 mm², R = 2.25 Ω/km and ΔV ≈ 13.201 V. The budget is 12 V.
3. At 16 mm², capacity is 56.202 A and ΔV ≈ 8.334 V (2.084%).
   Raising the feeder budget to 3.31% changes the first match to 10 mm².

The screen compares unrounded voltage drop and exact decimal capacities.
If every candidate fails, Python returns `None` for `selected_mm2`. Review
the individual checks instead of extrapolating to untested sizes.

## Limits

Choose a remaining feeder allowance after upstream drops. [Voltage drop
guidance](https://www.electrical-installation.org/enwiki/Maximum_voltage_drop_limit)
covers the whole path from installation origin to load. The 3% value is
illustrative. The approximation loses accuracy at large drops.

This educational comparison excludes protective device selection,
fault withstand, disconnection times, motor starting, harmonics, neutral
and protective conductor sizing, buried routes and other thermal effects.
Verify actual impedances, installation conditions, governing standards
and manufacturer data with a qualified engineer before design use.
