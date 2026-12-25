"""Compare independent fault locations along one 400 V feeder."""

from power_systems_toolkit import (
    fault_3ph,
    source_impedance_ohm,
    transformer_impedance_ohm,
)


def main() -> None:
    voltage_v = 400
    source = source_impedance_ohm(voltage_v, 250, x_over_r=10)
    transformer = transformer_impedance_ohm(voltage_v, 1000, 6, x_over_r=10)
    feeder_ohm_per_km = complex(0.2, 0.08)
    print("Distance (m)   Fault (kA RMS)   Fault level (MVA)")
    for metres in (0, 25, 50, 75, 100, 150, 200):
        feeder = feeder_ohm_per_km * (metres / 1000)
        result = fault_3ph(voltage_v, source, transformer, feeder)
        print(f"{metres:12d}   {result.fault_current_a / 1000:14.2f}   "
              f"{result.fault_level_mva:17.3f}")


if __name__ == "__main__":
    main()
