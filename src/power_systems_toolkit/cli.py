"""Command-line studies for the Power Systems Toolkit."""

import argparse
import cmath
import csv
import math
from dataclasses import asdict
import sys
from contextlib import nullcontext

from ._ieee14 import BASE_MVA, BRANCHES, buses
from .load_flow import solve_load_flow
from .short_circuit import fault_3ph, source_impedance_ohm, transformer_impedance_ohm
from .cable import size_cable_3ph
from .iec60909 import iec60909_3ph
from .relay import Relay, relay_chain
from .report import write_report
from .unbalanced import unbalanced_fault


def _flow(args):
    if not 50 <= args.load_percent <= 150:
        raise ValueError("--load-percent must be between 50 and 150")
    nodes = buses(args.load_percent)
    flow = solve_load_flow(nodes, BRANCHES)
    if args.study == "fault":
        voltage = flow.voltage[args.bus - 1]
        fault = unbalanced_fault(
            args.kind, z1=args.z1, z2=args.z2, z0=args.z0, zf=args.zf, prefault=voltage
        )
        return [{
            "bus": args.bus,
            "fault": args.kind,
            "prefault_pu": abs(voltage),
            "ia_pu": abs(fault.phase_current[0]),
            "ib_pu": abs(fault.phase_current[1]),
            "ic_pu": abs(fault.phase_current[2]),
            "ig_pu": abs(fault.ground_current),
        }]
    if args.table == "branches":
        return [
            {
                "from_bus": line.start + 1,
                "to_bus": line.end + 1,
                "from_mw": start.real,
                "from_mvar": start.imag,
                "to_mw": end.real,
                "to_mvar": end.imag,
                "loss_mw": (start + end).real,
            }
            for line, start, end in zip(
                BRANCHES, flow.from_power * BASE_MVA, flow.to_power * BASE_MVA
            )
        ]
    return [
        {
            "bus": i,
            "type": node.kind,
            "voltage_pu": abs(voltage),
            "angle_deg": math.degrees(cmath.phase(voltage)),
            "net_mw": power.real,
            "net_mvar": power.imag,
        }
        for i, (node, voltage, power) in enumerate(
            zip(nodes, flow.voltage, flow.injection * BASE_MVA), 1
        )
    ]


def _radial(args):
    source = source_impedance_ohm(args.voltage_v, args.source_mva, args.source_xr)
    transformer = transformer_impedance_ohm(
        args.voltage_v, args.rated_kva, args.z_percent, args.transformer_xr
    )
    rows = []
    if args.feeder_ohm_km.real < 0 or args.feeder_ohm_km.imag < 0:
        raise ValueError("Feeder R and X must be non-negative")
    for distance in args.distance_m:
        if not math.isfinite(distance) or distance < 0:
            raise ValueError("Distances must be finite and non-negative")
        feeder = args.feeder_ohm_km * (distance / 1000)
        result = fault_3ph(args.voltage_v, source, transformer, feeder)
        rows.append({
            "distance_m": distance,
            "current_ka": result.fault_current_a / 1000,
            "level_mva": result.fault_level_mva,
        })
    return rows


def _additional(args):
    params = {k: v for k, v in vars(args).items() if k not in ("study", "csv", "xlsx")}
    if args.study == "cable":
        result = size_cable_3ph(**params)
        return [dict(**asdict(c), selected=c.area_mm2 == result.selected_mm2,
                     method=args.method, material=args.material, insulation=args.insulation)
                for c in result.candidates]
    if args.study == "relay":
        relays = [
            Relay(args.down_curve, args.down_a, args.down_tms),
            Relay(args.up_curve, args.up_a, args.up_tms),
        ]
        for curve, pickup, tms in args.add_relay:
            relays.append(Relay(curve, float(pickup), float(tms)))
        if len(relays) > 6:
            raise ValueError("Use at most four --add-relay options for six relays")
        pairs = relay_chain(relays, args.minimum_a, args.maximum_a, args.required_s)
        return [
            dict(**asdict(p), gap_s=p.gap_s, meets_margin=p.meets_margin,
                 pair=f"R{i}-R{i + 1}")
            for i, points in enumerate(pairs, 1) for p in points
        ]
    result = iec60909_3ph(**params)
    return [
        dict(case=name, c=case.c, kt=case.kt, bus_ka=case.bus_ka, feeder_ka=case.feeder_ka,
             bus_kappa=case.bus_kappa, feeder_kappa=case.feeder_kappa,
             bus_peak_ka=case.bus_peak_ka, feeder_peak_ka=case.feeder_peak_ka,
             edition=result.edition)
        for name, case in [("Maximum", result.maximum), ("Minimum", result.minimum)]
    ]


def _study_options(studies):
    def options(name, description, **defaults):
        parser = studies.add_parser(name, help=description, description=description)
        for key, value in defaults.items():
            parser.add_argument("--" + key.replace("_", "-"), default=value, type=type(value),
                                help=f"example default {value}")
        return parser

    cable = options(
        "cable", "Multicore cable, three loaded conductors. Capacity and feeder drop.",
        current_a=37.0, voltage_v=400.0, length_m=100.0, power_factor=0.9,
        ambient_c=40, circuits=2, max_drop_percent=3.0,
    )
    cable.add_argument("--method", choices=("A2", "B2", "C"), default="C", type=str.upper,
                       help="Installation method (default C)")
    cable.add_argument("--material", choices=("Cu", "Al"), default="Cu", type=str.capitalize,
                       help="Copper (Cu, default) or aluminium (Al)")
    cable.add_argument("--insulation", choices=("PVC", "XLPE"), default="PVC", type=str.upper,
                       help="PVC (default) or XLPE")
    relay = options(
        "relay", "Two to six series inverse-time relays. Sampled gaps in seconds, primary amperes.",
        down_a=200.0, up_a=300.0, down_tms=0.1, up_tms=0.2,
        minimum_a=600.0, maximum_a=4000.0, required_s=0.3,
    )
    for side in ("down", "up"):
        relay.add_argument(f"--{side}-curve", choices=("NI", "VI", "EI"), default="NI")
    relay.add_argument("--add-relay", action="append", nargs=3, default=[],
                       metavar=("CURVE", "PICKUP_A", "TMS"),
                       help="Append upstream relay after R2, e.g. --add-relay VI 400 0.4. "
                            "Repeat for each additional relay.")
    iec = options(
        "iec", "IEC 60909-0 radial LV study. One source, three-phase RMS and peak.",
        voltage_v=400.0, supply_kv=20.0, max_ka=10.0, min_ka=8.0, r_over_x=0.1,
        rated_lv_v=410.0, rated_kva=630.0, uk_percent=4.0, loss_kw=6.5,
        length_m=10.0, r20_ohm_km=0.0385, x_ohm_km=0.0395,
        end_temp_c=160.0, tolerance_percent=6,
    )
    iec.add_argument("--edition", type=int, choices=(2016, 2026), default=2026,
                     help="IEC 60909-0 edition (default 2026)")
    return cable, relay, iec


def _report(rows, destination):
    fields = list(rows[0])
    if destination is not None:
        stream = (nullcontext(sys.stdout) if destination == "-"
                  else open(destination, "x", encoding="utf-8", newline=""))
        with stream as output:
            writer = csv.DictWriter(output, fieldnames=fields, lineterminator="\n")
            writer.writeheader()
            writer.writerows(rows)
        return

    table = [fields]
    for row in rows:
        table.append([
            "No pickup" if value is None else (str(value) if isinstance(value, (int, str)) else f"{value:.6f}")
            for value in row.values()
        ])
    widths = [max(map(len, column)) for column in zip(*table)]
    for line in table:
        print("  ".join(cell.rjust(width) for cell, width in zip(line, widths)))


def main(argv=None):
    """Parse a study request and print a table or create a new CSV file."""
    parser = argparse.ArgumentParser(
        prog="gridlab", description="Educational steady-state power system studies."
    )
    studies = parser.add_subparsers(dest="study", required=True)
    flow = studies.add_parser("flow", help="IEEE 14-bus AC load flow")
    fault = studies.add_parser("fault", help="sequence fault at an IEEE 14-bus location")
    radial = studies.add_parser(
        "radial", help="bolted three-phase faults along a radial feeder",
        formatter_class=argparse.ArgumentDefaultsHelpFormatter,
    )
    for study in (flow, fault, radial, *_study_options(studies)):
        output = study.add_mutually_exclusive_group()
        output.add_argument("--xlsx", metavar="PATH", help="new Excel snapshot (.xlsx)")
        output.add_argument("--csv", metavar="PATH", help="new CSV file or - for stdout")
    for study in (flow, fault):
        study.add_argument(
            "--load-percent", type=float, default=100, help="scale demand, 50 to 150 (default 100)"
        )
    flow.add_argument("--table", choices=("buses", "branches"), default="buses")
    fault.add_argument("kind", type=str.upper, choices=("SLG", "LL", "LLG"))
    fault.add_argument("--bus", required=True, type=int, choices=range(1, 15))
    for number, name in enumerate(("zero", "positive", "negative")):
        fault.add_argument(
            f"--z{number}", required=number != 0, type=complex,
            help=f"{name}-sequence impedance in pu (R+Xj)" +
                 (" for SLG and LLG" if number == 0 else ""),
        )
    fault.add_argument("--zf", type=complex, default=0j, help="fault path in pu (default 0)")
    radial.add_argument("--voltage-v", type=float, default=400, help="line-line RMS volts")
    radial.add_argument("--source-mva", type=float, default=250, help="utility fault MVA")
    radial.add_argument("--source-xr", type=float, default=10, help="source X/R")
    radial.add_argument("--rated-kva", type=float, default=1000, help="transformer kVA")
    radial.add_argument("--z-percent", type=float, default=6, help="transformer impedance (%%)")
    radial.add_argument("--transformer-xr", type=float, default=10, help="transformer X/R")
    radial.add_argument(
        "--feeder-ohm-km", type=complex, default=0.2+0.08j, help="phase R+Xj in ohms/km"
    )
    radial.add_argument(
        "--distance-m", nargs="+", type=float, default=[0, 25, 50, 75, 100, 150, 200],
        help="one-way distances in metres",
    )
    args = parser.parse_args(argv)
    try:
        run = {"radial": _radial, "flow": _flow, "fault": _flow}.get(args.study, _additional)
        rows = run(args)
        if args.xlsx is not None:
            write_report(args.xlsx, args.study, vars(args), rows)
        else:
            _report(rows, args.csv)
    except (ValueError, ArithmeticError, RuntimeError, OSError) as error:
        parser.error(str(error))
