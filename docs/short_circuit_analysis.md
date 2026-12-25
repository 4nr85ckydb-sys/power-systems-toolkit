# How much does a feeder change the fault current?

A 100 m feeder reduces the modeled symmetrical RMS current by 63.2%,
from 22.55 kA to 8.31 kA. This example uses synthetic data. Each fault
is evaluated separately.

```text
11 kV utility     1 MVA, 6% Z          F1          100 m feeder      F2
250 MVA fault ── 11/0.4 kV transformer ──●──────── R + jX ────────────●
                                      400 V bus                    load end
```

Run `python examples/radial_fault_study.py` after installing the package.
The 150 m and 200 m rows represent hypothetical longer feeders.

## Model in ohms

Use line-to-line RMS voltage V and three-phase ratings in VA. Refer every
per-phase impedance to the same voltage side before adding it. For the
utility, 11,000² / 250,000,000 = 0.484 Ω on the MV side. Multiplying by
(400 / 11,000)² gives 0.00064 Ω on the LV side. The helper performs the
equivalent calculation directly using 400 V and the utility fault MVA.

- Source magnitude = V² / S_sc = 0.00064 Ω.
- Transformer magnitude = (Z% / 100) V² / S_rated = 0.0096 Ω.
- For each magnitude M and assumed X/R ratio k = 10, R = M / √(1 + k²) and X = kR.
- Feeder impedance = one-way length in km × (0.2 + j0.08) Ω/km per phase.
- Sum the complex impedances upstream of the fault. At F2 the result is
  0.021018918 + j0.018189181 Ω. Adding magnitudes would ignore angle differences.
- I_sc = V / (√3 × |Z_total|) in A. Fault MVA = √3 × V × I_sc / 10⁶.

## Independent per-unit check

Choose a 1 MVA, 400 V base. Base impedance is 0.16 Ω and base current is
1,443.3757 A. The utility contributes 1/250 = 0.004 pu and the transformer
0.06 pu. Their equal X/R ratios allow the magnitudes to add at F1.

| Location | Equivalent impedance (pu) | Magnitude (pu) | Base current / magnitude |
|---|---|---:|---:|
| F1 | 0.064 × (1 + j10) / √101 | 0.064 | 22,552.745 A |
| F2 | F1 + (0.020 + j0.008) / 0.16 | 0.1737276533 | 8,308.267 A |

The regression test uses these values with a 0.001 A rounding tolerance.
This checks numerical agreement between two calculation methods. It does
not establish field accuracy.

## Sensitivity to one-way distance

| m | RMS kA | Fault MVA |
|---:|---:|---:|
| 0 | 22.55 | 15.625 |
| 25 | 16.99 | 11.770 |
| 50 | 12.85 | 8.906 |
| 75 | 10.14 | 7.025 |
| 100 | 8.31 | 5.756 |
| 150 | 6.06 | 4.195 |
| 200 | 4.75 | 3.288 |

Doubling distance from 50 to 100 m reduces current by about 35%.
The source and transformer impedances stay fixed as the feeder grows.

## Scope and reference

The model assumes one radial supply, nominal prefault voltage (1 pu),
a balanced bolted three-phase fault, fixed impedances and no load current.
It excludes motors and other generation, parallel paths, earth faults,
DC offset, peak current, voltage and transformer correction factors,
and protection coordination. It does not implement IEC 60909 or determine
equipment suitability. The caller must verify voltage bases and input data.

See Schneider Electric’s [Electrical Installation Guide, chapter G, §4.2](https://fr.electrical-installation.org/frw/images/0/0a/G-Sizing-and-protection-of-conductors.pdf#page=25)
for the series impedance method. This example assumes 400 V at no load
and uses explicit X/R ratios for both upstream elements.
