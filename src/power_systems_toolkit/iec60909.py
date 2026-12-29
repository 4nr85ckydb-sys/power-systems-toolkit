"""IEC 60909-0:2016 study subset. See docs/iec60909.md for assumptions."""

from dataclasses import dataclass
import math
from numbers import Real


@dataclass(frozen=True)
class RadialCase:
    """Per-phase LV impedances in ohms and initial symmetrical RMS kA."""

    c: float
    kt: float
    source_ohm: complex
    transformer_ohm: complex
    feeder_ohm: complex
    bus_ka: float
    feeder_ka: float


@dataclass(frozen=True)
class RadialStudy:
    maximum: RadialCase
    minimum: RadialCase


def iec60909_3ph(
    *, voltage_v: float, supply_kv: float, max_ka: float, min_ka: float,
    r_over_x: float, rated_lv_v: float, rated_kva: float, uk_percent: float,
    loss_kw: float, length_m: float, r20_ohm_km: float, x_ohm_km: float,
    end_temp_c: float, tolerance_percent: int,
) -> RadialStudy:
    """Compare bolted three-phase faults at a transformer bus and feeder end.

    Supply nominal kV equals rated primary kV. Specify utility fault currents
    in kA at that point and a common R/X. Use nominal LV line voltage for
    voltage_v, nameplate secondary volts for rated_lv_v and total rated load
    loss for loss_kw. Use equivalent per-phase cable data, one-way metres and
    conductor temperature at fault end. LV tolerance is 6 or 10 percent.

    One two-winding network transformer, no local infeed. Educational subset
    of the 2016 method. No assessment of compliance or protective devices.
    """
    for name, value in locals().copy().items():
        if not isinstance(value, Real) or isinstance(value, bool) or not math.isfinite(value):
            raise ValueError(f"{name} must be a finite number")
        if value < 0:
            raise ValueError(f"{name} cannot be negative")
    if not 100 <= voltage_v <= 1000 or not 1 < supply_kv <= 35:
        raise ValueError("Use 100–1000 V nominal LV and a supply above 1 through 35 kV")
    if tolerance_percent not in (6, 10):
        raise ValueError("Choose 6% or 10% LV tolerance")
    if not 0 < min_ka <= max_ka:
        raise ValueError("Require 0 < minimum supply current ≤ maximum supply current")
    if not 0 < rated_lv_v < supply_kv * 1000 or not rated_kva:
        raise ValueError("Use a positive kVA rating and a step-down transformer")
    if not 0 <= loss_kw / rated_kva < uk_percent / 100:
        raise ValueError("Require rated loss in pu below the transformer impedance in pu")
    if end_temp_c < 20 or (length_m and not r20_ohm_km):
        raise ValueError("Use at least 20 °C and positive resistance for a nonzero route")

    cmax, cmin = (1.05, 0.95) if tolerance_percent == 6 else (1.10, 0.90)
    r = loss_kw / rated_kva
    z = uk_percent / 100
    x = math.sqrt((z - r) * (z + r))
    transformer = complex(r, x) * rated_lv_v**2 / (rated_kva * 1000)

    def scenario(maximum: bool) -> RadialCase:
        c, cq, current = (cmax, 1.10, max_ka) if maximum else (cmin, 1.00, min_ka)
        # IEC 60909-0:2016, eqs. 4–6. Refer the MV source through the rated ratio.
        zq = cq * supply_kv / (math.sqrt(3) * current)
        xq = zq / math.hypot(1, r_over_x)
        source = complex(r_over_x * xq, xq) * (rated_lv_v / (supply_kv * 1000))**2
        kt = 0.95 * cmax / (1 + 0.6 * x) if maximum else 1.0
        kl = 1.0 if maximum else 1 + 0.004 * (end_temp_c - 20)
        line = complex(kl * r20_ohm_km, x_ohm_km) * (length_m / 1000)
        bus = source + kt * transformer
        phase_kv = c * voltage_v / (math.sqrt(3) * 1000)
        if not all(0 < abs(v) < math.inf for v in (source, transformer, bus, bus + line)):
            raise ValueError("Impedance outside numeric range")
        return RadialCase(c, kt, source, kt * transformer, line,
                          phase_kv / abs(bus), phase_kv / abs(bus + line))

    return RadialStudy(scenario(True), scenario(False))
