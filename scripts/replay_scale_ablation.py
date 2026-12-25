#!/usr/bin/env python3
"""Lightweight CPU demonstration of Poisson adaptive scale selection across urban point densities."""
from __future__ import annotations

import argparse
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from da_ovmap.config import CANDIDATE_SCALES_M, TARGET_OCCUPANCY_ETA
from da_ovmap.projection.density import select_adaptive_scale


BENCHMARK_DENSITIES_PTS_M2 = {
    "Helsinki (SUM-Parts, 32 tiles)": 11.0,
    "UrbanBIS Validation (8 blocks)": 14.4,
    "UrbanBIS Test (35 blocks)": 19.3,
    "HRHD-HK Split B (30 tiles)": 24.3,
    "HRHD-HK Validation (15 tiles)": 26.9,
    "Cambridge (SensatUrban, 6 blocks)": 597.9,
    "UrbanBIS 1/4 Subsampled": 4.8,
    "HRHD-HK 1/4 Subsampled": 6.1,
}


def main() -> None:
    ap = argparse.ArgumentParser(description="Verify DA-OVMap Poisson adaptive scale ladder across benchmark densities.")
    ap.add_argument("--eta", type=float, default=TARGET_OCCUPANCY_ETA, help="Target pixel occupancy eta.")
    ap.add_argument("--json", action="store_true", help="Emit JSON output.")
    args = ap.parse_args()

    results = []
    for name, rho in BENCHMARK_DENSITIES_PTS_M2.items():
        info = select_adaptive_scale(rho, eta=args.eta, candidate_scales_m=CANDIDATE_SCALES_M)
        results.append({
            "benchmark": name,
            "density_pts_m2": rho,
            "g_continuous_m": round(info["g_continuous_m"], 4),
            "g_selected_m": info["g_selected_m"],
            "occupancy_at_selected": round(info["expected_occupancy"][f"{info['g_selected_m']:.2f}"], 4),
        })

    if args.json:
        print(json.dumps(results, indent=2))
        return

    print(f"DA-OVMap Poisson Scale Selection (eta={args.eta:.2f}, ladder={CANDIDATE_SCALES_M})\n")
    print(f"{'Benchmark':<38} {'Density':>10} {'g_eta (m)':>10} {'Selected g*':>12} {'o_hat(g*)':>10}")
    print("-" * 84)
    for r in results:
        print(
            f"{r['benchmark']:<38} {r['density_pts_m2']:>10.1f} {r['g_continuous_m']:>10.3f} "
            f"{r['g_selected_m']:>10.2f} m {r['occupancy_at_selected']:>10.4f}"
        )


if __name__ == "__main__":
    main()
