"""Screen a limited set of three-phase feeders. See docs/cable.md for sources."""

from dataclasses import dataclass
import math

from .calculations import _positive, voltage_drop_3ph


# Three loaded cores. Schneider G20, G12, G16 and TiSoft B.52.5.
_AREAS = {"Cu": (4, 6, 10, 16, 25, 35, 50, 70), "Al": (16, 25, 35, 50, 70)}
_RATINGS = {
    ("Cu", "PVC"): {
        "A2": (23, 29, 39, 52, 68, 83, 99, 125),
        "B2": (27, 34, 46, 62, 80, 99, 118, 149),
        "C": (32, 41, 57, 76, 96, 119, 144, 184),
    },
    ("Al", "PVC"): {
        "A2": (41, 53, 65, 78, 98),
        "B2": (48, 62, 77, 92, 116),
        "C": (59, 73, 90, 110, 140),
    },
    ("Cu", "XLPE"): {
        "A2": (30, 38, 51, 68, 89, 109, 130, 164),
        "B2": (35, 44, 60, 80, 105, 128, 154, 194),
        "C": (40, 52, 71, 96, 119, 147, 179, 229),
    },
    ("Al", "XLPE"): {
        "A2": (55, 71, 87, 104, 131),
        "B2": (64, 84, 103, 124, 156),
        "C": (76, 90, 112, 136, 174),
    },
}
_RESISTIVITY = {  # Ω mm²/km
    "PVC": {"Cu": 22.5, "Al": 36.0},
    "XLPE": {"Cu": 23.7, "Al": 37.6},
}
_TEMPERATURE = {
    "PVC": {30: 1.0, 35: 0.94, 40: 0.87, 45: 0.79, 50: 0.71},
    "XLPE": {30: 1.0, 35: 0.96, 40: 0.91, 45: 0.87, 50: 0.82},
}
_ON_WALL = {1: 1.0, 2: 0.85, 3: 0.79, 4: 0.75}
_ENCLOSED = {1: 1.0, 2: 0.80, 3: 0.70, 4: 0.65}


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
    method: str = "C",
    material: str = "Cu",
    insulation: str = "PVC",
) -> CableStudy:
    """Check capacity and voltage drop for 70 °C PVC or 90 °C XLPE feeders.

    Use balanced lagging load, line-to-line RMS volts, one-way metres and a
    feeder-only drop budget. Assume three loaded conductors, no harmonics and
    1–4 equally loaded touching multicore cables. Use Cu (4–70 mm²) or Al
    (16–70 mm²). For A2 and B2 the cables share a conduit in an insulated
    wall or on a wall respectively. C means a single layer clipped to a wall.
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
    if insulation not in ("PVC", "XLPE"):
        raise ValueError("insulation must be PVC or XLPE")
    if ambient_c not in _TEMPERATURE[insulation]:
        raise ValueError("ambient_c must be 30, 35, 40, 45 or 50")
    if material not in ("Cu", "Al"):
        raise ValueError("material must be Cu or Al")
    if method not in ("A2", "B2", "C"):
        raise ValueError("method must be A2, B2 or C")
    grouping = _ON_WALL if method == "C" else _ENCLOSED
    if isinstance(circuits, bool) or circuits not in grouping:
        raise ValueError("circuits must be 1, 2, 3 or 4")

    kt, kg = _TEMPERATURE[insulation][ambient_c], grouping[circuits]
    rho = _RESISTIVITY[insulation][material]
    ratings = _RATINGS[material, insulation][method]
    candidates = []
    for area, rating in zip(_AREAS[material], ratings, strict=True):
        # Two hundredth-precision factors give four exact decimal places.
        capacity = round(rating * kt * kg, 4)
        drop = voltage_drop_3ph(
            current_a, length_m / 1000, rho / area, 0.08, power_factor, voltage_v
        )
        if not math.isfinite(drop.voltage_drop_percent) or drop.voltage_drop_percent <= 0:
            raise ValueError("voltage drop outside numeric range")
        candidates.append(CableCandidate(
            area, rating, capacity, drop.voltage_drop_v, drop.voltage_drop_percent,
            current_a <= capacity, drop.voltage_drop_percent <= max_drop_percent,
        ))
    return CableStudy(kt, kg, tuple(candidates))
