"""Balanced three-phase bolted faults on a single radial supply."""

from dataclasses import dataclass
import math

from .calculations import _positive


@dataclass(frozen=True)
class FaultResult:
    """Per-phase impedance, symmetrical RMS line current and fault level."""

    equivalent_impedance_ohm: complex
    fault_current_a: float
    fault_level_mva: float


def _from_magnitude(magnitude_ohm: float, x_over_r: float) -> complex:
    _positive("magnitude_ohm", magnitude_ohm)
    if not math.isfinite(x_over_r) or x_over_r < 0:
        raise ValueError("X/R must be finite and non-negative")
    scale = math.hypot(1, x_over_r)
    return complex(magnitude_ohm / scale, magnitude_ohm * (x_over_r / scale))


def source_impedance_ohm(
    voltage_v: float, short_circuit_mva: float, x_over_r: float
) -> complex:
    """Return per-phase source ohms referred to the chosen line-line RMS voltage.

    Use the utility three-phase fault level in MVA and dimensionless source X/R.
    For an LV fault use LV volts, even when the utility specifies MVA at MV.
    """
    _positive("voltage_v", voltage_v)
    _positive("short_circuit_mva", short_circuit_mva)
    magnitude = voltage_v * voltage_v / (short_circuit_mva * 1e6)
    return _from_magnitude(magnitude, x_over_r)


def transformer_impedance_ohm(
    voltage_v: float, rated_kva: float, z_percent: float, x_over_r: float
) -> complex:
    """Return per-phase transformer ohms on the selected winding side.

    Use winding line-line RMS volts, three-phase nameplate kVA, impedance
    in percent (6 for 6%) and dimensionless transformer X/R.
    """
    _positive("voltage_v", voltage_v)
    _positive("rated_kva", rated_kva)
    _positive("z_percent", z_percent)
    magnitude = (z_percent / 100) * voltage_v * voltage_v / (rated_kva * 1000)
    return _from_magnitude(magnitude, x_over_r)


def fault_3ph(voltage_v: float, *series_impedances_ohm: complex) -> FaultResult:
    """Calculate a bolted three-phase fault at the given line-line RMS volts.

    Pass per-phase R + jX in ohms, all referred to the fault voltage.
    Only passive, non-capacitive series elements are supported. The model
    assumes nominal prefault voltage and no other source contributions.
    """
    _positive("voltage_v", voltage_v)
    if not series_impedances_ohm:
        raise ValueError("At least one impedance is required")
    for z in series_impedances_ohm:
        if any(not math.isfinite(v) or v < 0 for v in (z.real, z.imag)):
            raise ValueError("R and X must be finite and non-negative")

    z_eq = sum(series_impedances_ohm, 0j)
    magnitude = abs(z_eq)
    _positive("Equivalent impedance", magnitude)
    current = voltage_v / math.sqrt(3) / magnitude
    level = math.sqrt(3) * voltage_v * current / 1e6
    _positive("Fault current", current)
    _positive("Fault level", level)
    return FaultResult(z_eq, current, level)
