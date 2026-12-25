"""Orthographic depth buffering, zero-overwrite hole filling, and 2D lifting (Eqs. 3-5)."""
from __future__ import annotations

from typing import Any

import numpy as np

from ..config import BG_RGB
from .density import camera_basis


def render_orthographic_zbuffer(
    xyz: np.ndarray,
    rgb: np.ndarray,
    point_indices: np.ndarray,
    azimuth_deg: float,
    elevation_deg: float,
    resolution_m: float,
    fill_mode: str = "zero_overwrite",
    radius_px: int = 1,
    bg_rgb: tuple[int, int, int] = BG_RGB,
    verify_zero_overwrite: bool = True,
) -> dict[str, Any]:
    """Render an orthographic RGB view and build the pixel-to-point back-projection map (Eqs. 3-4).

    Parameters
    ----------
    fill_mode : {"raw", "zero_overwrite", "point_expansion"}
        - ``raw``: raw orthographic z-buffer without hole filling.
        - ``zero_overwrite`` (DA-OVMap default, Eq. 4): fills ONLY empty pixels (u not in U_j)
          using the closest-to-camera occupied pixel in the Chebyshev radius-r neighborhood,
          while strictly preserving original valid pixels U_j and correspondences pi_j(u).
        - ``point_expansion`` (ablation baseline): dilates points across all pixels in radius r
          by depth comparison, overwriting original correspondences pi_j(u).
    """
    raw_sub = np.asarray(point_indices, dtype=np.int32)
    right, up, direction = camera_basis(azimuth_deg, elevation_deg)

    if len(raw_sub) == 0:
        empty_img = np.full((1, 1, 3), bg_rgb, dtype=np.uint8)
        return {
            "image": empty_img,
            "valid_mask_r0": np.zeros((1, 1), dtype=bool),
            "bp_rows": np.empty(0, dtype=np.int32),
            "bp_cols": np.empty(0, dtype=np.int32),
            "bp_point_ids": np.empty(0, dtype=np.int32),
            "n_valid_r0": 0,
            "n_overwritten": 0,
            "n_filled_holes": 0,
        }

    pts = xyz[raw_sub]
    u = pts @ right
    v = pts @ up
    depth = pts @ direction

    u_min, u_max = float(u.min()), float(u.max())
    v_min, v_max = float(v.min()), float(v.max())
    width = max(1, int(np.floor((u_max - u_min) / resolution_m)) + 1)
    height = max(1, int(np.floor((v_max - v_min) / resolution_m)) + 1)

    col = np.clip(np.floor((u - u_min) / resolution_m).astype(np.int64), 0, width - 1)
    row = np.clip(height - 1 - np.floor((v - v_min) / resolution_m).astype(np.int64), 0, height - 1)
    cell = row * width + col

    # Eq. (3): depth buffering records nearest-to-camera point pi_j(u) per occupied pixel
    order = np.lexsort((raw_sub, -depth, cell))
    cells_sorted = cell[order]
    keep = np.r_[True, cells_sorted[1:] != cells_sorted[:-1]]
    selected = order[keep]
    sel_cells = cell[selected]
    sel_pids = raw_sub[selected].astype(np.int32, copy=False)
    sel_depth = depth[selected].astype(np.float32, copy=False)
    vis_rows_r0 = (sel_cells // width).astype(np.int32)
    vis_cols_r0 = (sel_cells % width).astype(np.int32)

    img_r0 = np.empty((height, width, 3), dtype=np.uint8)
    img_r0[:] = bg_rgb
    depth_r0 = np.full((height, width), -np.inf, dtype=np.float32)
    pid_r0 = np.full((height, width), -1, dtype=np.int32)

    img_r0[vis_rows_r0, vis_cols_r0] = rgb[sel_pids]
    depth_r0[vis_rows_r0, vis_cols_r0] = sel_depth
    pid_r0[vis_rows_r0, vis_cols_r0] = sel_pids
    valid_r0 = pid_r0 >= 0
    n_valid_r0 = int(valid_r0.sum())

    if fill_mode == "raw" or radius_px <= 0:
        img_out, depth_out, pid_out = img_r0, depth_r0, pid_r0
        bp_rows, bp_cols, bp_ids = vis_rows_r0, vis_cols_r0, sel_pids
        n_overwritten = 0

    elif fill_mode == "zero_overwrite":
        # Eq. (4): only modify u not in U_j; original pixels & pi_j(u) are strictly untouched
        best_d = depth_r0.copy()
        best_p = pid_r0.copy()
        best_rgb = img_r0.copy()
        for dy in range(-radius_px, radius_px + 1):
            sy0, sy1 = max(0, -dy), min(height, height - dy)
            dy0, dy1 = max(0, dy), min(height, height + dy)
            for dx in range(-radius_px, radius_px + 1):
                if dy == 0 and dx == 0:
                    continue
                sx0, sx1 = max(0, -dx), min(width, width - dx)
                dx0, dx1 = max(0, dx), min(width, width + dx)
                empty_dst = ~valid_r0[dy0:dy1, dx0:dx1]
                cand_d = depth_r0[sy0:sy1, sx0:sx1]
                cur_d = best_d[dy0:dy1, dx0:dx1]
                better = empty_dst & (cand_d > cur_d)
                if np.any(better):
                    cur_d[better] = cand_d[better]
                    best_p[dy0:dy1, dx0:dx1][better] = pid_r0[sy0:sy1, sx0:sx1][better]
                    best_rgb[dy0:dy1, dx0:dx1][better] = img_r0[sy0:sy1, sx0:sx1][better]
        img_out, depth_out, pid_out = best_rgb, best_d, best_p
        bp_rows, bp_cols, bp_ids = vis_rows_r0, vis_cols_r0, sel_pids
        n_overwritten = 0

        if verify_zero_overwrite:
            assert np.array_equal(img_out[valid_r0], img_r0[valid_r0]), "Zero-overwrite RGB invariant violated"
            assert np.array_equal(pid_out[valid_r0], pid_r0[valid_r0]), "Zero-overwrite PID invariant violated"
            assert np.array_equal(depth_out[valid_r0], depth_r0[valid_r0]), "Zero-overwrite depth invariant violated"

    elif fill_mode == "point_expansion":
        best_d = depth_r0.copy()
        best_p = pid_r0.copy()
        best_rgb = img_r0.copy()
        for dy in range(-radius_px, radius_px + 1):
            sy0, sy1 = max(0, -dy), min(height, height - dy)
            dy0, dy1 = max(0, dy), min(height, height + dy)
            for dx in range(-radius_px, radius_px + 1):
                if dy == 0 and dx == 0:
                    continue
                sx0, sx1 = max(0, -dx), min(width, width - dx)
                dx0, dx1 = max(0, dx), min(width, width + dx)
                cand_d = depth_r0[sy0:sy1, sx0:sx1]
                cur_d = best_d[dy0:dy1, dx0:dx1]
                better = cand_d > cur_d
                if np.any(better):
                    cur_d[better] = cand_d[better]
                    best_p[dy0:dy1, dx0:dx1][better] = pid_r0[sy0:sy1, sx0:sx1][better]
                    best_rgb[dy0:dy1, dx0:dx1][better] = img_r0[sy0:sy1, sx0:sx1][better]
        img_out, depth_out, pid_out = best_rgb, best_d, best_p
        retained = best_p[vis_rows_r0, vis_cols_r0] == sel_pids
        n_overwritten = int(np.count_nonzero(~retained))
        bp_rows = vis_rows_r0[retained]
        bp_cols = vis_cols_r0[retained]
        bp_ids = sel_pids[retained]
    else:
        raise ValueError(f"Unsupported fill_mode: {fill_mode!r}")

    n_valid_out = int((pid_out >= 0).sum())
    return {
        "image": img_out,
        "valid_mask_r0": valid_r0,
        "pid_map_r0": pid_r0,
        "pid_map_out": pid_out,
        "depth_map_out": depth_out,
        "bp_rows": bp_rows,
        "bp_cols": bp_cols,
        "bp_point_ids": bp_ids,
        "n_valid_r0": n_valid_r0,
        "n_valid_out": n_valid_out,
        "n_filled_holes": n_valid_out - n_valid_r0,
        "n_overwritten": n_overwritten,
    }


def accumulate_2d_scores(
    n_points: int,
    view_predictions: list[tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]],
) -> tuple[np.ndarray, np.ndarray]:
    """Back-project and average multi-view 2D pixel scores over original valid pixels (Eq. 5).

    Each tuple in ``view_predictions`` is ``(pixel_scores_HWK, bp_rows, bp_cols, bp_point_ids)``.
    Returns ``(scores_2d, obs_counts)`` where ``scores_2d`` has shape ``(n_points, K)``.
    """
    if not view_predictions:
        raise ValueError("view_predictions must be non-empty")
    k_queries = int(view_predictions[0][0].shape[-1])
    accum = np.zeros((n_points, k_queries), dtype=np.float32)
    counts = np.zeros(n_points, dtype=np.int32)

    for pixel_scores, rows, cols, pids in view_predictions:
        if len(pids) == 0:
            continue
        lifted = pixel_scores[rows, cols].astype(np.float32, copy=False)
        np.add.at(accum, pids, lifted)
        np.add.at(counts, pids, 1)

    scores_2d = np.zeros_like(accum, dtype=np.float32)
    vis = counts > 0
    scores_2d[vis] = accum[vis] / counts[vis, None].astype(np.float32)
    return scores_2d, counts
