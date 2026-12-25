"""CPU-only unit tests verifying DA-OVMap mathematical and algorithmic invariants."""
from __future__ import annotations

import math
from pathlib import Path
import sys
import unittest

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from da_ovmap.config import COMMON5_GROUPS, DAOVMapProtocol
from da_ovmap.fusion.distance_adaptive import (
    calibrate_softmax,
    complete_uncovered_voxels,
    compute_distance_adaptive_weights,
    compute_nearest_covered_geometry,
    fuse_visible_points,
    group_argmax,
    voxel_max_pool,
)
from da_ovmap.pipeline import DAOVMapPipeline
from da_ovmap.projection.density import (
    estimate_effective_density,
    poisson_expected_occupancy,
    select_adaptive_scale,
)
from da_ovmap.projection.zbuffer import render_orthographic_zbuffer


class TestDAOVMapInvariants(unittest.TestCase):
    def test_zero_overwrite_preserves_100pct_correspondences_while_expansion_overwrites(self) -> None:
        # Two overlapping planar surfaces at different depths with sparse perforations
        rng = np.random.default_rng(42)
        xs = np.repeat(np.arange(0, 12, 0.30, dtype=np.float32), 20)
        ys = np.tile(np.linspace(0, 6.0, 20, dtype=np.float32), 40)
        zs_fg = np.full_like(xs, 10.0) + rng.uniform(0.0, 0.5, size=len(xs)).astype(np.float32)
        zs_bg = np.full_like(xs, 2.0)
        xyz = np.vstack([
            np.column_stack([xs, ys, zs_fg]),
            np.column_stack([xs + 0.12, ys + 0.12, zs_bg]),
        ])
        rgb = rng.integers(30, 230, size=(len(xyz), 3), dtype=np.uint8)
        idx = np.arange(len(xyz), dtype=np.int32)

        raw = render_orthographic_zbuffer(xyz, rgb, idx, 0.0, 45.0, 0.10, fill_mode="raw", radius_px=0)
        zho = render_orthographic_zbuffer(
            xyz, rgb, idx, 0.0, 45.0, 0.10, fill_mode="zero_overwrite", radius_px=2, verify_zero_overwrite=True
        )
        exp = render_orthographic_zbuffer(xyz, rgb, idx, 0.0, 45.0, 0.10, fill_mode="point_expansion", radius_px=2)

        # Both fill identical pixel sets, but ONLY zero_overwrite retains 100% original pixel-point pairs
        self.assertEqual(zho["n_valid_out"], exp["n_valid_out"])
        self.assertGreater(zho["n_filled_holes"], 0)
        self.assertEqual(zho["n_overwritten"], 0)
        self.assertEqual(len(zho["bp_point_ids"]), raw["n_valid_r0"])
        self.assertTrue(np.array_equal(zho["bp_point_ids"], raw["bp_point_ids"]))
        self.assertGreater(exp["n_overwritten"], 0)
        self.assertLess(len(exp["bp_point_ids"]), raw["n_valid_r0"])

    def test_poisson_adaptive_scale_ladder_across_city_densities(self) -> None:
        # Dense Cambridge (~598 pts/m^2) -> 0.10 m; typical UrbanBIS/HK (~20 pts/m^2) -> 0.35 m; very sparse -> capped 0.50 m
        cam = select_adaptive_scale(597.9, eta=0.90)
        self.assertAlmostEqual(cam["g_selected_m"], 0.10)
        self.assertGreaterEqual(poisson_expected_occupancy(597.9, 0.10), 0.90)

        ub = select_adaptive_scale(19.3, eta=0.90)
        self.assertAlmostEqual(ub["g_selected_m"], 0.35)

        sparse = select_adaptive_scale(4.0, eta=0.90)
        self.assertAlmostEqual(sparse["g_selected_m"], 0.50)

        # Synthetic dense planar patch density estimation sanity check
        gx, gy = np.meshgrid(np.linspace(0, 10, 201), np.linspace(0, 10, 201))
        pts = np.column_stack([gx.ravel(), gy.ravel(), np.zeros(gx.size)]).astype(np.float32)
        est = estimate_effective_density(pts)
        self.assertGreater(est["rho_hat"], 250.0)
        self.assertAlmostEqual(select_adaptive_scale(est["rho_hat"])["g_selected_m"], 0.10)

    def test_distance_adaptive_weights_monotonic_and_zero_covered_flips(self) -> None:
        d = np.array([0.0, 1.8027756, 5.0, 15.0, 20.0, 31.626729, 100.0], dtype=np.float32)
        b = 0.150
        sigma = 20.0
        gamma = compute_distance_adaptive_weights(d, base_b=b, sigma_m=sigma)

        # Matches paper Fig. 2(c) Points B & C values (~29.9% at 1.80m, ~16.2% at 31.63m)
        self.assertAlmostEqual(float(gamma[0]), 0.300, places=5)
        self.assertAlmostEqual(float(gamma[1]), 0.2988, places=3)
        self.assertAlmostEqual(float(gamma[5]), 0.1623, places=3)
        self.assertTrue(np.all(np.diff(gamma) <= 1e-7))
        self.assertGreaterEqual(float(gamma.min()), b - 1e-6)
        self.assertLessEqual(float(gamma.max()), 2.0 * b + 1e-6)

        # Verify 0 covered-voxel flips under completion
        rng = np.random.default_rng(7)
        coords = np.column_stack([np.arange(40, dtype=np.int32), np.zeros(40, dtype=np.int32), np.zeros(40, dtype=np.int32)])
        vox_cov = np.arange(40) < 20
        r0 = rng.uniform(0.0, 1.0, size=(40, 13)).astype(np.float32)
        a2d = rng.uniform(0.0, 1.0, size=(40, 13)).astype(np.float32)
        geom = compute_nearest_covered_geometry(coords, vox_cov, map_voxel_m=0.50)
        r_final, _ = complete_uncovered_voxels(r0, a2d, geom, base_b=b, sigma_m=sigma)

        self.assertTrue(np.array_equal(r_final[vox_cov], r0[vox_cov]))
        p_before = group_argmax(r0[vox_cov], COMMON5_GROUPS)
        p_after = group_argmax(r_final[vox_cov], COMMON5_GROUPS)
        self.assertEqual(int(np.count_nonzero(p_before != p_after)), 0)

    def test_end_to_end_algorithm1_pipeline_cpu_smoke(self) -> None:
        rng = np.random.default_rng(123)
        xyz = rng.uniform(0.0, 8.0, size=(600, 3)).astype(np.float32)
        rgb = rng.integers(0, 255, size=(600, 3), dtype=np.uint8)

        def mock_2d(img: np.ndarray) -> np.ndarray:
            h, w, _ = img.shape
            out = np.zeros((h, w, 13), dtype=np.float32)
            out[:, :, 2] = 0.8  # building score
            return out

        def mock_3d(pts: np.ndarray, colors: np.ndarray) -> np.ndarray:
            out = np.zeros((len(pts), 13), dtype=np.float32)
            out[:, 1] = 0.7  # vegetation score
            return out

        pipe = DAOVMapPipeline(DAOVMapProtocol(base_b=0.150))
        res = pipe.segment_block(xyz, rgb, mock_2d, mock_3d, class_groups=COMMON5_GROUPS)
        self.assertEqual(len(res["voxel_labels"]), len(res["voxel_coords_05m"]))
        self.assertGreater(res["coverage_ratio"], 0.5)
        self.assertIn(res["selected_scale_m"], DAOVMapProtocol().candidate_scales_m)


if __name__ == "__main__":
    unittest.main()
