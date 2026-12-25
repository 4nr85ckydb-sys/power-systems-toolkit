"""Use the load-flow voltage with independently supplied sequence impedances."""

from math import sqrt

from power_systems_toolkit import Branch, Bus, solve_load_flow, unbalanced_fault

flow = solve_load_flow([Bus("slack"), Bus("PQ", p=-0.6, q=-0.25)],
                       [Branch(0, 1, 0.02+0.1j)])
base_ka = 10 / (sqrt(3) * 11)  # 10 MVA, 11 kV
print(f"Prefault voltage {abs(flow.voltage[1]):.5f} pu")
print("Fault   |Ia|   |Ib|   |Ic|   |Ig|  (kA RMS)")
for kind in ("SLG", "LL", "LLG"):
    result = unbalanced_fault(kind, z1=0.02+0.1j, z2=0.02+0.1j,
                              z0=0.06+0.3j, zf=0.01, prefault=flow.voltage[1])
    values = [*result.phase_current, result.ground_current]
    print(kind.ljust(5), " ".join(f"{abs(i)*base_ka:6.3f}" for i in values))
