"""Core power-systems calculations with explicit units and assumptions."""

from dataclasses import dataclass
import math


@dataclass(frozen=True)
class PowerResult:
    apparent_power_va: float
    active_power_w: float
    reactive_power_var: float
    power_factor: float


@dataclass(frozen=True)
class VoltageDropResult:
    voltage_drop_v: float
    voltage_drop_percent: float


def _positive(name: str, value: float) -> None:
    if not math.isfinite(value) or value <= 0:
        raise ValueError(f"{name} must be a finite value greater than zero")


def three_phase_power(voltage_v: float, current_a: float, power_factor: float) -> PowerResult:
    """Calculate balanced three-phase power from line-line RMS voltage and line current.

    Args:
        voltage_v: Line-to-line RMS voltage in volts.
        current_a: Line current in amperes.
        power_factor: Displacement power factor magnitude, from 0 (exclusive) to 1.
    """
    _positive("voltage_v", voltage_v)
    _positive("current_a", current_a)
    if not math.isfinite(power_factor) or not 0 < power_factor <= 1:
        raise ValueError("power_factor must be greater than 0 and no greater than 1")

    apparent = math.sqrt(3) * voltage_v * current_a
    active = apparent * power_factor
    reactive = math.sqrt(max(apparent**2 - active**2, 0.0))
    return PowerResult(apparent, active, reactive, power_factor)


def voltage_drop_3ph(
    current_a: float,
    length_km: float,
    resistance_ohm_per_km: float,
    reactance_ohm_per_km: float,
    power_factor: float,
    voltage_v: float,
) -> VoltageDropResult:
    """Estimate balanced three-phase voltage drop using the approximate formula.

    R and X are per-phase ohms/km; length_km is one-way route length.
    The formula assumes a lagging load power factor:
    dV = sqrt(3) * I * L * (R*cos(phi) + X*sin(phi)).
    """
    for name, value in (
        ("current_a", current_a),
        ("length_km", length_km),
        ("resistance_ohm_per_km", resistance_ohm_per_km),
        ("voltage_v", voltage_v),
    ):
        _positive(name, value)
    if not math.isfinite(reactance_ohm_per_km) or reactance_ohm_per_km < 0:
        raise ValueError("reactance_ohm_per_km must be finite and non-negative")
    if not math.isfinite(power_factor) or not 0 < power_factor <= 1:
        raise ValueError("power_factor must be greater than 0 and no greater than 1")

    sin_phi = math.sqrt(max(1 - power_factor**2, 0.0))
    drop = math.sqrt(3) * current_a * length_km * (
        resistance_ohm_per_km * power_factor + reactance_ohm_per_km * sin_phi
    )
    return VoltageDropResult(drop, 100 * drop / voltage_v)


def capacitor_bank_kvar(active_power_kw: float, initial_pf: float, target_pf: float) -> float:
    """Calculate ideal capacitor-bank rating in kvar for power-factor correction.

    Assumes constant active power and target_pf > initial_pf. Does not include
    harmonic detuning, step sizing, voltage variation, or manufacturer tolerances.
    """
    _positive("active_power_kw", active_power_kw)
    for name, pf in (("initial_pf", initial_pf), ("target_pf", target_pf)):
        if not math.isfinite(pf) or not 0 < pf <= 1:
            raise ValueError(f"{name} must be greater than 0 and no greater than 1")
    if target_pf <= initial_pf:
        raise ValueError("target_pf must be greater than initial_pf")

    return active_power_kw * (
        math.tan(math.acos(initial_pf)) - math.tan(math.acos(target_pf))
    )


def transformer_loading_percent(rated_kva: float, load_kva: float) -> float:
    """Return transformer loading as a percentage of nameplate kVA rating."""
    _positive("rated_kva", rated_kva)
    if not math.isfinite(load_kva) or load_kva < 0:
        raise ValueError("load_kva must be finite and non-negative")
    return 100 * load_kva / rated_kva
