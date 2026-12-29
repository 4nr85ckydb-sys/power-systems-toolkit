"""Screen a limited set of three-phase feeders. See docs/cable.md for sources."""

from dataclasses import dataclass
import math

from .calculations import _positive, voltage_drop_3ph


# Schneider Electrical Installation Guide G20 (method C), G12, G16.
# One copper/PVC multicore cable per circuit, one layer on a wall.
_RATINGS = {4: 32, 6: 41, 10: 57, 16: 76, 25: 96, 35: 119, 50: 144, 70: 184}
_TEMPERATURE = {30: 1.0, 35: 0.94, 40: 0.87, 45: 0.79, 50: 0.71}
_GROUPING = {1: 1.0, 2: 0.85, 3: 0.79, 4: 0.75}


@dataclass(frozen=True)
class CableCandidate:
    area_mm2: int
    reference_a: float
    capacity_a: float
    voltage_drop_v: float
    voltage_drop_percent: float
    current_ok: bool
    drop_ok: bool


@dataclass(frozen=True)
class CableStudy:
    temperature_factor: float
    grouping_factor: float
    candidates: tuple[CableCandidate, ...]

    @property
    def selected_mm2(self) -> int | None:
        """Smallest tested area meeting both checks, or None if no match."""
        return next(
            (c.area_mm2 for c in self.candidates if c.current_ok and c.drop_ok), None
        )


def size_cable_3ph(
    current_a: float,
    voltage_v: float,
    length_m: float,
    power_factor: float,
    *,
    ambient_c: int = 40,
    circuits: int = 2,
    max_drop_percent: float = 3.0,
) -> CableStudy:
    """Screen 4–70 mm² method C, 70 °C PVC copper feeders for two constraints.

    Use balanced lagging load, line-to-line RMS volts, one-way metres and a
    feeder-only drop budget. Assume three loaded conductors, no harmonics and
    one layer of 1–4 equally loaded touching multicore cables on a wall.
    Ambient air must be 30–50 °C in 5 °C steps. No interpolation, protection
    coordination, short-circuit withstand or complete installation assessment.
    """
    _positive("current_a", current_a)
    _positive("voltage_v", voltage_v)
    _positive("length_m", length_m)
    _positive("power_factor", power_factor)
    _positive("max_drop_percent", max_drop_percent)
    if voltage_v > 1000:
        raise ValueError("voltage_v must be at most 1000 V AC")
    if power_factor > 1:
        raise ValueError("power_factor must not exceed 1")
    if max_drop_percent >= 100:
        raise ValueError("max_drop_percent must be below 100")
    if ambient_c not in _TEMPERATURE:
        raise ValueError("ambient_c must be 30, 35, 40, 45 or 50")
    if isinstance(circuits, bool) or circuits not in _GROUPING:
        raise ValueError("circuits must be 1, 2, 3 or 4")

    kt, kg = _TEMPERATURE[ambient_c], _GROUPING[circuits]
    candidates = []
    for area, rating in _RATINGS.items():
        # Two hundredth-precision factors give four exact decimal places.
        capacity = round(rating * kt * kg, 4)
        drop = voltage_drop_3ph(
            current_a, length_m / 1000, 22.5 / area, 0.08, power_factor, voltage_v
        )
        if not math.isfinite(drop.voltage_drop_percent) or drop.voltage_drop_percent <= 0:
            raise ValueError("voltage drop outside numeric range")
        candidates.append(CableCandidate(
            area, rating, capacity, drop.voltage_drop_v, drop.voltage_drop_percent,
            current_a <= capacity, drop.voltage_drop_percent <= max_drop_percent,
        ))
    return CableStudy(kt, kg, tuple(candidates))
