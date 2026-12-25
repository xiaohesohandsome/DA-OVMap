"""End-to-end Algorithm 1 target-block segmentation and retrieval pipeline for DA-OVMap."""
from __future__ import annotations

from typing import Any, Callable

import numpy as np

from .config import COMMON5_GROUPS, DAOVMapProtocol, DEFAULT_PROTOCOL
from .distillation.model import quantize_unique_voxels
from .fusion.distance_adaptive import (
    calibrate_softmax,
    complete_uncovered_voxels,
    compute_nearest_covered_geometry,
    fuse_visible_points,
    group_argmax,
    standardize_retrieval_scores,
    voxel_max_pool,
)
from .projection.density import (
    build_v68_view_schedule,
    estimate_effective_density,
    select_adaptive_scale,
)
from .projection.zbuffer import accumulate_2d_scores, render_orthographic_zbuffer


class DAOVMapPipeline:
    """Implements Algorithm 1 (Target-block open-vocabulary 3D semantic segmentation).

    Decouples the 2D vision-language predictor and frozen 3D PTv3 student via callable
    interfaces so users can plug in SegEarth-OV, SCLIP, or custom VLM backends without
    modifying core projection or fusion logic.
    """

    def __init__(self, protocol: DAOVMapProtocol = DEFAULT_PROTOCOL):
        self.protocol = protocol

    def segment_block(
        self,
        xyz: np.ndarray,
        rgb_u8: np.ndarray,
        predict_2d_fn: Callable[[np.ndarray], np.ndarray],
        predict_3d_fn: Callable[[np.ndarray, np.ndarray], np.ndarray],
        class_groups: tuple[tuple[int, ...], ...] = COMMON5_GROUPS,
        base_b: float | None = None,
    ) -> dict[str, Any]:
        """Run Algorithm 1 end-to-end on a colored point cloud (xyz, rgb_u8)."""
        p = self.protocol
        b_use = p.base_b if base_b is None else float(base_b)
        n_pts = int(len(xyz))

        # Line 1: Density estimation & Poisson adaptive local pixel scale selection (Eqs. 1-2)
        dens = estimate_effective_density(xyz)
        scale_info = select_adaptive_scale(
            dens["rho_hat"], eta=p.eta, candidate_scales_m=p.candidate_scales_m
        )
        g_local = scale_info["g_selected_m"]

        # Lines 2-13: Multi-view rendering, zero-overwrite local hole filling, and 2D lifting (Eqs. 3-5)
        views = build_v68_view_schedule(xyz, local_gsd_m=g_local)
        view_preds: list[tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]] = []
        for view in views:
            mode = "zero_overwrite" if view["is_local"] else "raw"
            radius = p.fill_radius_px if view["is_local"] else 0
            rendered = render_orthographic_zbuffer(
                xyz=xyz,
                rgb=rgb_u8,
                point_indices=view["point_indices"],
                azimuth_deg=view["azim_deg"],
                elevation_deg=view["elev_deg"],
                resolution_m=view["gsd_m"],
                fill_mode=mode,
                radius_px=radius,
                verify_zero_overwrite=True,
            )
            pixel_scores = predict_2d_fn(rendered["image"])
            view_preds.append((
                pixel_scores,
                rendered["bp_rows"],
                rendered["bp_cols"],
                rendered["bp_point_ids"],
            ))

        s2d, obs_counts = accumulate_2d_scores(n_pts, view_preds)
        visible_mask = obs_counts > 0

        # Line 14: Frozen 3D student scores over all input points (Eq. 6)
        s3d = predict_3d_fn(xyz, rgb_u8)

        # Line 15: Score calibration & visible-point fusion (Eq. 11)
        p2d = calibrate_softmax(s2d, mask=visible_mask, temperature_T=p.temperature_T)
        p3d = calibrate_softmax(s3d, mask=None, temperature_T=p.temperature_T)
        u_pts = fuse_visible_points(p2d, p3d, visible_mask=visible_mask, alpha=p.alpha)

        # Lines 16-17: 0.50 m map voxelization & max pooling (Eq. 12)
        origin = xyz.min(axis=0, keepdims=True)
        grid_raw = np.floor((xyz - origin) / np.float32(p.map_voxel_m)).astype(np.int32)
        vox_coords, _, pt_to_vox = quantize_unique_voxels(grid_raw)
        n_vox = int(len(vox_coords))
        r0_vox, a_2d_cov, vox_cov = voxel_max_pool(
            point_scores_fused=u_pts,
            point_scores_2d=p2d,
            point_scores_3d=p3d,
            visible_mask=visible_mask,
            point_to_map_voxel=pt_to_vox,
            n_map_voxels=n_vox,
        )

        # Lines 18-23: Non-recursive 3D k-d tree lookup & distance-adaptive update (Eqs. 13-14)
        geom = compute_nearest_covered_geometry(vox_coords, vox_cov, map_voxel_m=p.map_voxel_m)
        r_final, gamma_uncov = complete_uncovered_voxels(
            r0_vox=r0_vox,
            a_2d_cov_vox=a_2d_cov,
            geom=geom,
            base_b=b_use,
            sigma_m=p.sigma_m,
        )

        # Lines 24-25: Class grouping and argmax
        pred_labels = group_argmax(r_final, class_groups)
        return {
            "voxel_coords_05m": vox_coords,
            "point_to_voxel": pt_to_vox,
            "voxel_scores": r_final,
            "voxel_labels": pred_labels,
            "voxel_covered": vox_cov,
            "coverage_ratio": float(vox_cov.mean()) if n_vox > 0 else 0.0,
            "selected_scale_m": g_local,
            "rho_hat": dens["rho_hat"],
            "gamma_uncovered": gamma_uncov,
        }

    def retrieve_free_text(
        self,
        scores_2d: np.ndarray,
        visible_mask: np.ndarray,
        scores_3d_fine_voxels: np.ndarray,
        point_to_fine_voxel: np.ndarray,
        point_to_map_voxel: np.ndarray,
        n_map_voxels: int,
    ) -> np.ndarray:
        """Rank 0.50 m map voxels for free-text open-vocabulary queries (Eq. 15)."""
        fused_z, z3_pts = standardize_retrieval_scores(
            scores_2d=scores_2d,
            visible_mask=visible_mask,
            scores_3d_fine_voxels=scores_3d_fine_voxels,
            point_to_fine_voxel=point_to_fine_voxel,
            alpha=self.protocol.alpha,
        )
        r0_vox, _, _ = voxel_max_pool(
            point_scores_fused=fused_z,
            point_scores_2d=fused_z,
            point_scores_3d=z3_pts,
            visible_mask=visible_mask,
            point_to_map_voxel=point_to_map_voxel,
            n_map_voxels=n_map_voxels,
        )
        return r0_vox
