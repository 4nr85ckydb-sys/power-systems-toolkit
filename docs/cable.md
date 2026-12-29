# How voltage drop changes a feeder choice

For the 37 A, 100 m copper/PVC example clipped to a wall, **16 mm²** is the
first tested size meeting both checks. A 10 mm² conductor carries the modeled load but loses 3.3002%
of line voltage, just above this example's 3% feeder budget.

Open [Cable sizing](../web/cable.html) locally or run the Python example.

```python
from power_systems_toolkit.cable import size_cable_3ph

study = size_cable_3ph(
    current_a=37, voltage_v=400, length_m=100, power_factor=0.9,
    ambient_c=40, circuits=2, max_drop_percent=3,
    method="C", material="Cu", insulation="PVC",
)
print(study.selected_mm2)  # 16
for c in study.candidates:
    print(c.area_mm2, c.capacity_a, c.voltage_drop_percent, c.current_ok, c.drop_ok)
```

## Assumptions and data

The model covers balanced three-phase AC up to 1000 V line-to-line with
one multicore cable per circuit and three loaded conductors. Assume steady
lagging or unity power factor, no neutral current and no significant
harmonics. Use one to four identical, equally loaded touching circuits.
Air temperature options run from 30 to 50 °C at 5 °C intervals.

| Method | Installation in this study | Grouping model |
|---|---|---|
| A2 | Conduit within a thermally insulated wall | Enclosed together |
| B2 | Conduit mounted on a wooden or masonry wall | Enclosed together |
| C | Clipped directly to a wall | Single layer |

The candidate sets are eight copper sizes (`Cu`, 4–70 mm²) or five
aluminium sizes (`Al`, 16–70 mm²), without interpolation. These are study
bounds. Check local minimum sections and actual product availability.

The [Schneider Electric Electrical Installation Guide](https://www.electrical-installation.org/enwiki/General_method_for_cable_sizing)
provides the IEC 60364-5-52 installation descriptions and 70 °C PVC
ratings in G20 (B.52.4). [TiSoft ElectricalDesign](https://www.ti-soft.com/en/support/help/electricaldesign/standards/iec-60364-5-52/current-carrying-capacity/table_b_52_5)
provides the corresponding 90 °C XLPE ratings (B.52.5). Both sets use
30 °C reference air. Schneider figures G12 and G16 supply temperature
and grouping factors (B.52.14 and B.52.17).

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

## Compare materials and installation methods

In the browser, choose the insulation and select any first match under
the table to inspect its candidates. The Excel comparison sheet keeps all
six alternatives at the selected insulation. For the same 37 A example,
moving the copper/PVC cable into conduit in an insulated wall (A2) changes
the first match to 25 mm². A 16 mm² cable now carries only
52 × 0.87 × 0.80 = 36.192 A after correction.

Try `method="B2", material="Al", insulation="XLPE"` instead. For 16 mm²
the corrected rating is 64 × 0.91 × 0.80 = 46.592 A. The estimated drop
is 3.4444%, so 25 mm² is the first match. The [Schneider XLPE model](https://www.electrical-installation.org/enwiki/Calculation_of_voltage_drop_in_steady_load_conditions)
uses resistivity estimates of 23.7 for copper and 37.6 for aluminium in
Ω mm²/km. For PVC the 2010 guide approximation uses 22.5 and 36 respectively.
All cases use X = 0.08 Ω/km.

## Limits

Choose a remaining feeder allowance after upstream drops. [Voltage drop
guidance](https://www.electrical-installation.org/enwiki/Maximum_voltage_drop_limit)
covers the whole path from installation origin to load. The 3% value is
illustrative. The approximation loses accuracy at large drops.

This educational comparison excludes protective device selection,
fault withstand, disconnection times, motor starting, harmonics, neutral
and protective conductor sizing, buried routes and other thermal effects.
Verify actual impedances, conduit fill, installation conditions, governing
standards and manufacturer data with a qualified engineer before design use.
Check terminal temperature limits before using a 90 °C rating and confirm
that terminations are compatible with the conductor material.
