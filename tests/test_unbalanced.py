import numpy as np
import pytest

from power_systems_toolkit import unbalanced_fault


@pytest.mark.parametrize("kind", ["SLG", "LL", "LLG"])
@pytest.mark.parametrize("zf", [0j, 0.04+0.03j])
def test_sequence_network_reduction(kind, zf):
    e = 0.98-0.11j
    z1, z2, z0 = 0.01+0.2j, 0.02+0.25j, 0.05+0.6j
    f = unbalanced_fault(kind, prefault=e, z1=z1, z2=z2, z0=z0, zf=zf)
    ia, ib, ic = f.phase_current
    va, vb, vc = f.phase_voltage
    # Compare the phase-boundary solver with closed-form sequence networks.
    if kind == "SLG":
        expected = [e/(z1+z2+z0+3*zf)] * 3
        np.testing.assert_allclose([ib, ic, va-zf*ia], 0, atol=1e-12)
    elif kind == "LL":
        i = e/(z1+z2+zf)
        expected = [0, i, -i]
        np.testing.assert_allclose([ia, ib+ic, vb-vc-zf*ib], 0, atol=1e-12)
    else:
        zg = z0+3*zf
        i = e/(z1+z2*zg/(z2+zg))
        expected = [-i*z2/(z2+zg), i, -i*zg/(z2+zg)]
        np.testing.assert_allclose([ia, vb-vc, vb-zf*(ib+ic)], 0, atol=1e-12)
    np.testing.assert_allclose(f.sequence_current, expected, atol=1e-12)
    assert f.ground_current == pytest.approx(ia+ib+ic, abs=1e-12)


def test_ll_without_ground():
    f = unbalanced_fault("LL", z1=0.2j, z2=0.2j)
    assert f.phase_current[1] == pytest.approx(-np.sqrt(3)/0.4)
    assert f.ground_current == 0


@pytest.mark.parametrize("kind,z0,z1", [
    ("SLG", None, 1j), ("LLG", None, 1j), ("other", 1j, 1j),
    ("LL", None, np.nan), ("SLG", -1, 1j), ("SLG", 0, 0),
])
def test_invalid_fault(kind, z0, z1):
    with pytest.raises(ValueError):
        unbalanced_fault(kind, z1=z1, z2=z1, z0=z0)
