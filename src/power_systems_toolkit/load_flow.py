"""Dense polar Newton-Raphson AC power flow, all electrical quantities in pu."""

from dataclasses import dataclass
import math
from numbers import Complex, Integral, Real
from typing import Literal, Sequence

import numpy as np


@dataclass(frozen=True)
class Bus:
    """Net scheduled injections (generation minus load), voltage and shunt admittance."""

    kind: Literal["slack", "PV", "PQ"]
    p: float = 0.0
    q: float = 0.0
    vm: float = 1.0
    angle_deg: float = 0.0
    shunt: complex = 0j


@dataclass(frozen=True)
class Branch:
    """Zero-based endpoints, series impedance, total charging B and from-side tap."""

    start: int
    end: int
    z: complex
    b: float = 0.0
    tap: float = 1.0
    shift_deg: float = 0.0


@dataclass(frozen=True)
class FlowResult:
    """Complex voltage and injection per bus, power into each end per branch."""

    voltage: np.ndarray
    injection: np.ndarray
    from_power: np.ndarray
    to_power: np.ndarray
    iterations: int
    max_mismatch: float

    @property
    def branch_losses(self) -> np.ndarray:
        """Net complex absorption including charging, in pu."""
        return self.from_power + self.to_power


def _real(value):
    return isinstance(value, Real) and not isinstance(value, bool) and math.isfinite(value)


def _network(buses, branches):
    n = len(buses)
    if sum(bus.kind == "slack" for bus in buses) != 1:
        raise ValueError("Exactly one slack bus required")
    y = np.zeros((n, n), complex)
    links = [set() for _ in buses]
    terms = []
    for i, bus in enumerate(buses):
        if (
            bus.kind not in ("slack", "PV", "PQ")
            or not all(_real(x) for x in (bus.p, bus.q, bus.vm, bus.angle_deg))
            or bus.vm <= 0
            or not isinstance(bus.shunt, Complex) or not np.isfinite(bus.shunt)
        ):
            raise ValueError(f"Invalid bus {i}")
        y[i, i] = bus.shunt
    for line in branches:
        i, j = line.start, line.end
        # NumPy treats boolean indices as masks, not bus numbers.
        if any(not isinstance(k, Integral) or isinstance(k, bool) or not 0 <= k < n
               for k in (i, j)) or i == j:
            raise ValueError("Invalid branch endpoints")
        if (
            not isinstance(line.z, Complex) or not np.isfinite(line.z)
            or not line.z or line.z.real < 0
            or not all(_real(x) for x in (line.b, line.tap, line.shift_deg))
            or line.tap <= 0
        ):
            raise ValueError("Invalid branch data")
        links[i].add(j)
        links[j].add(i)
        series = 1 / line.z
        diagonal = series + 0.5j * line.b
        tap = line.tap * np.exp(1j * np.deg2rad(line.shift_deg))
        ff, ft = diagonal / line.tap**2, -series / tap.conjugate()
        tf, tt = -series / tap, diagonal
        y[i, i] += ff
        y[i, j] += ft
        y[j, i] += tf
        y[j, j] += tt
        terms.append((i, j, ff, ft, tf, tt))
    seen, stack = {0}, [0]
    while stack:
        new = links[stack.pop()] - seen
        stack.extend(new)
        seen.update(new)
    if len(seen) != n:
        raise ValueError("Disconnected network")
    return y, terms


def build_ybus(buses: Sequence[Bus], branches: Sequence[Branch]) -> np.ndarray:
    """Return the complex bus admittance matrix in pu."""
    return _network(buses, branches)[0]


def solve_load_flow(
    buses: Sequence[Bus], branches: Sequence[Branch], *,
    tolerance: float = 1e-9, max_iterations: int = 30,
) -> FlowResult:
    """Solve fixed-type AC power flow or raise RuntimeError on solver failure.

    Slack holds magnitude and angle. PV holds P and magnitude. PQ holds P and Q.
    Remaining voltage inputs initialize Newton. Tolerance is max absolute pu mismatch.
    """
    if (
        not _real(tolerance) or tolerance <= 0
        or not isinstance(max_iterations, Integral)
        or isinstance(max_iterations, bool) or max_iterations < 0
    ):
        raise ValueError("Invalid solver limits")
    y, terms = _network(buses, branches)
    free = np.flatnonzero([b.kind != "slack" for b in buses])
    pq = np.flatnonzero([b.kind == "PQ" for b in buses])
    vm = np.array([b.vm for b in buses], float)
    angle = np.deg2rad([b.angle_deg for b in buses])
    schedule = np.array([complex(b.p, b.q) for b in buses])
    for iteration in range(max_iterations + 1):
        v = vm * np.exp(1j * angle)
        current = y @ v
        s = v * current.conj()
        delta = schedule - s
        mismatch = np.r_[delta.real[free], delta.imag[pq]]
        error = float(np.max(np.abs(mismatch), initial=0.0))
        if not np.all(np.isfinite(s)):
            raise RuntimeError("Non-finite power injections")
        if error <= tolerance:
            sf = [v[i] * (ff*v[i] + ft*v[j]).conjugate()
                  for i, j, ff, ft, tf, tt in terms]
            st = [v[j] * (tf*v[i] + tt*v[j]).conjugate()
                  for i, j, ff, ft, tf, tt in terms]
            return FlowResult(v, s, np.array(sf, complex), np.array(st, complex),
                              iteration, error)
        if iteration == max_iterations:
            break
        # Differentiate S = diag(V) conj(YV) with respect to angle and magnitude.
        d_angle = 1j * (np.diag(s) - v[:, None] * (y * v).conj())
        d_vm = (np.diag(s) + v[:, None] * (y * v).conj()) / vm
        jac = np.block([
            [d_angle.real[np.ix_(free, free)], d_vm.real[np.ix_(free, pq)]],
            [d_angle.imag[np.ix_(pq, free)], d_vm.imag[np.ix_(pq, pq)]],
        ])
        try:
            step = np.linalg.solve(jac, mismatch)
        except np.linalg.LinAlgError as exc:
            raise RuntimeError("Singular load-flow Jacobian") from exc
        angle[free] += step[:len(free)]
        vm[pq] += step[len(free):]
        if np.any(vm <= 0) or not np.all(np.isfinite(step)):
            raise RuntimeError("Invalid Newton step")
    raise RuntimeError(f"No convergence after {max_iterations} steps, mismatch {error:g} pu")
