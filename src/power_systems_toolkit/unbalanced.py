"""Single-location shunt faults with a balanced positive-sequence source."""

from dataclasses import dataclass
from typing import Literal

import numpy as np


@dataclass(frozen=True)
class UnbalancedResult:
    """Complex RMS phasors in pu, ordered ABC or zero, positive, negative."""

    phase_current: np.ndarray
    phase_voltage: np.ndarray
    sequence_current: np.ndarray
    sequence_voltage: np.ndarray

    @property
    def ground_current(self) -> complex:
        """Residual current into ground in pu."""
        return 3 * self.sequence_current[0]


def unbalanced_fault(
    kind: Literal["SLG", "LL", "LLG"], *, z1: complex, z2: complex,
    z0: complex | None = None, zf: complex = 0j, prefault: complex = 1+0j,
) -> UnbalancedResult:
    """Solve A-ground, B-C or B-C-common-ground faults, all inputs in pu.

    Supply driving-point sequence impedances at the fault. LL ignores z0.
    zf is the impedance between B and C for LL or the common ground path
    for ground faults. prefault is the phase-A positive-sequence voltage.
    """
    if kind not in ("SLG", "LL", "LLG"):
        raise ValueError("Expected SLG, LL or LLG")
    if kind == "LL":
        z0 = 0j
    elif z0 is None:
        raise ValueError("Ground faults require zero-sequence impedance")
    if not np.isfinite(prefault) or not prefault:
        raise ValueError("Expected a finite nonzero prefault voltage")
    z = np.array([z0, z1, z2], complex)
    if any(not np.isfinite(x) or x.real < 0 for x in (*z, zf)):
        raise ValueError("Use finite impedances with non-negative resistance")
    a = np.exp(2j * np.pi / 3)
    transform = np.array([[1, 1, 1], [1, a**2, a], [1, a, a**2]])
    # Each row enforces a boundary condition Mv Vabc + Mi Iabc = 0.
    va, vb, vc = np.eye(3)
    zero = np.zeros(3)
    if kind == "SLG":
        mv, mi = [va, zero, zero], [-zf*va, vb, vc]
    elif kind == "LL":
        mv, mi = [zero, zero, vb-vc], [va, vb+vc, -zf*vb]
    else:
        mv, mi = [zero, vb-vc, vb], [va, zero, -zf*(vb+vc)]
    source = np.array([0, prefault, 0], complex)
    v_map = mv @ transform
    matrix = v_map * z - mi @ transform
    if np.linalg.matrix_rank(matrix) < 3:
        raise ValueError("Singular fault circuit")
    currents = np.linalg.solve(matrix, v_map @ source)
    if kind == "LL":
        currents[0] = 0j
    volts = source - z * currents
    return UnbalancedResult(transform @ currents, transform @ volts, currents, volts)
