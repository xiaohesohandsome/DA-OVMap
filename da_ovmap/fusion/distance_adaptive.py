"""Calibrated 2D-3D fusion and distance-adaptive uncovered-voxel completion (Eqs. 11-15)."""
from __future__ import annotations

import math
from typing import Any

import numpy as np

try:
    from scipy.spatial import cKDTree as _cKDTree
except ImportError:
    _cKDTree = None

from ..config import (
    CALIBRATION_TEMP_T,
    DISTANCE_SIGMA_M,
    MAP_VOXEL_SIZE_M,
    VISIBLE_3D_ALPHA,
)


def calibrate_softmax(
    scores: np.ndarray,
    mask: np.ndarray | None = None,
    temperature_T: float = CALIBRATION_TEMP_T,
) -> np.ndarray:
    """Apply temperature-scaled softmax across queries: softmax(s / T) (Eq. 11)."""
    inv_t = np.float32(1.0 / temperature_T)
    out = np.zeros_like(scores, dtype=np.float32)
    x = scores.astype(np.float32, copy=False) if mask is None else scores[mask].astype(np.float32, copy=False)
    if len(x) == 0:
        return out
    z = x * inv_t
    z = z - z.max(axis=1, keepdims=True)
    ez = np.exp(z)
    y = ez / np.maximum(ez.sum(axis=1, keepdims=True), np.float32(1e-12))
    if mask is None:
        return y.astype(np.float32, copy=False)
    out[mask] = y.astype(np.float32, copy=False)
    return out


def fuse_visible_points(
    p_2d: np.ndarray,
    p_3d: np.ndarray,
    visible_mask: np.ndarray,
    alpha: float = VISIBLE_3D_ALPHA,
) -> np.ndarray:
    """Combine calibrated 2D and 3D scores at visible points: u_i = alpha*p^3 + (1-alpha)*p^2 (Eq. 11)."""
    u = p_3d.astype(np.float32, copy=True)
    vis = np.asarray(visible_mask, dtype=bool)
    if np.any(vis):
        a = np.float32(alpha)
        u[vis] = a * p_3d[vis] + (np.float32(1.0) - a) * p_2d[vis]
    return u


def voxel_max_pool(
    point_scores_fused: np.ndarray,
    point_scores_2d: np.ndarray,
    point_scores_3d: np.ndarray,
    visible_mask: np.ndarray,
    point_to_map_voxel: np.ndarray,
    n_map_voxels: int,
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Pool point scores into 0.50 m map voxels (Eq. 12) and direct 2D scores a_u for covered voxels.

    Returns ``(R0_vox, a_2d_cov_vox, voxel_covered_mask)``.
    """
    k_queries = point_scores_3d.shape[1]
    inv = np.asarray(point_to_map_voxel, dtype=np.int32)
    vis = np.asarray(visible_mask, dtype=bool)

    vox_cov = np.bincount(inv[vis], minlength=n_map_voxels) > 0
    order = np.argsort(inv, kind="stable")
    inv_ord = inv[order]
    starts = np.r_[0, np.flatnonzero(np.diff(inv_ord)) + 1]
    uniq_vox = inv_ord[starts]

    # Uncovered voxels pool all calibrated 3D point scores; covered voxels pool visible fused points
    r3_vox = np.full((n_map_voxels, k_queries), -np.inf, dtype=np.float32)
    r3_vox[uniq_vox] = np.maximum.reduceat(point_scores_3d[order], starts, axis=0)

    r0_vox = r3_vox.copy()
    a_2d_vox = np.full((n_map_voxels, k_queries), -np.inf, dtype=np.float32)

    if np.any(vis):
        vis_idx = np.flatnonzero(vis)
        inv_v = inv[vis_idx]
        ord_v = np.argsort(inv_v, kind="stable")
        inv_v_ord = inv_v[ord_v]
        starts_v = np.r_[0, np.flatnonzero(np.diff(inv_v_ord)) + 1]
        cov_vox_ids = inv_v_ord[starts_v]
        r0_vox[cov_vox_ids] = np.maximum.reduceat(point_scores_fused[vis_idx[ord_v]], starts_v, axis=0)
        a_2d_vox[cov_vox_ids] = np.maximum.reduceat(point_scores_2d[vis_idx[ord_v]], starts_v, axis=0)

    return r0_vox, a_2d_vox, vox_cov


def compute_nearest_covered_geometry(
    voxel_coords_05m: np.ndarray,
    voxel_covered: np.ndarray,
    map_voxel_m: float = MAP_VOXEL_SIZE_M,
) -> dict[str, Any]:
    """Retrieve nearest covered voxel u*(v) and 3D Euclidean distance d_v for every uncovered voxel (Eq. 13).

    Strictly label-free and non-recursive (covered set V_+ is fixed before lookup).
    """
    vox_cov = np.asarray(voxel_covered, dtype=bool)
    n_vox = int(len(vox_cov))
    cov_idx = np.flatnonzero(vox_cov).astype(np.int32)
    uncov_idx = np.flatnonzero(~vox_cov).astype(np.int32)

    if len(uncov_idx) == 0 or len(cov_idx) == 0:
        return {
            "n_vox": n_vox,
            "cov_idx": cov_idx,
            "uncov_idx": uncov_idx,
            "nn_cov_idx": np.empty(0, dtype=np.int32),
            "d_vis_m": np.empty(0, dtype=np.float32),
        }

    centers_m = voxel_coords_05m.astype(np.float32) * np.float32(map_voxel_m)
    if _cKDTree is not None:
        tree = _cKDTree(centers_m[cov_idx], leafsize=32, compact_nodes=False, balanced_tree=False)
        d_raw, nn_pos = tree.query(centers_m[uncov_idx], k=1)
        d_vis_m = np.asarray(d_raw, dtype=np.float32)
        nn_cov_idx = cov_idx[np.asarray(nn_pos, dtype=np.int64)].astype(np.int32)
    else:
        # Chunked exact brute-force Euclidean distance fallback when scipy is absent
        c_pts = centers_m[cov_idx]
        u_pts = centers_m[uncov_idx]
        nn_list, d_list = [], []
        chunk = 1024
        for s in range(0, len(u_pts), chunk):
            diff = u_pts[s : s + chunk, None, :] - c_pts[None, :, :]
            d2 = np.sum(diff * diff, axis=-1)
            pos = np.argmin(d2, axis=1)
            nn_list.append(cov_idx[pos])
            d_list.append(np.sqrt(d2[np.arange(len(pos)), pos]))
        nn_cov_idx = np.concatenate(nn_list).astype(np.int32)
        d_vis_m = np.concatenate(d_list).astype(np.float32)

    return {
        "n_vox": n_vox,
        "cov_idx": cov_idx,
        "uncov_idx": uncov_idx,
        "nn_cov_idx": nn_cov_idx,
        "d_vis_m": d_vis_m,
    }


def compute_distance_adaptive_weights(
    d_vis_m: np.ndarray,
    base_b: float,
    sigma_m: float = DISTANCE_SIGMA_M,
) -> np.ndarray:
    """Compute Gaussian distance-decaying neighbor weight gamma(d_v) = b * [1 + exp(-(d_v/sigma)^2)] (Eq. 14)."""
    bf = float(base_b)
    if not math.isfinite(bf) or bf < 0.0 or bf > 0.5:
        raise ValueError(f"base_b must satisfy 0 <= b <= 0.5, got {base_b}")
    if sigma_m <= 0.0:
        raise ValueError(f"sigma_m must be positive, got {sigma_m}")
    d64 = np.asarray(d_vis_m, dtype=np.float64)
    if d64.size == 0:
        return np.empty(d64.shape, dtype=np.float32)
    if np.any(~np.isfinite(d64)) or np.any(d64 < 0.0):
        raise ValueError("Distances d_vis_m must be finite and non-negative")
    u = d64 / float(sigma_m)
    gamma = bf * (1.0 + np.exp(-(u * u)))
    return gamma.astype(np.float32)


def complete_uncovered_voxels(
    r0_vox: np.ndarray,
    a_2d_cov_vox: np.ndarray,
    geom: dict[str, Any],
    base_b: float,
    sigma_m: float = DISTANCE_SIGMA_M,
) -> tuple[np.ndarray, np.ndarray]:
    """Update uncovered voxels once via convex combination R_v = (1-gamma)*R^0_v + gamma*a_{u*(v)} (Eq. 14).

    Covered voxels V_+ are never modified (0 covered-voxel flips invariant).
    """
    r_final = r0_vox.astype(np.float32, copy=True)
    uncov_idx = geom["uncov_idx"]
    cov_idx = geom["cov_idx"]
    if len(uncov_idx) == 0 or len(cov_idx) == 0:
        return r_final, np.empty(0, dtype=np.float32)

    gamma = compute_distance_adaptive_weights(geom["d_vis_m"], base_b=base_b, sigma_m=sigma_m)
    nn_cov_idx = geom["nn_cov_idx"]
    r_final[uncov_idx] = (
        (np.float32(1.0) - gamma[:, None]) * r0_vox[uncov_idx]
        + gamma[:, None] * a_2d_cov_vox[nn_cov_idx]
    )
    return r_final, gamma


def standardize_retrieval_scores(
    scores_2d: np.ndarray,
    visible_mask: np.ndarray,
    scores_3d_fine_voxels: np.ndarray,
    point_to_fine_voxel: np.ndarray,
    alpha: float = VISIBLE_3D_ALPHA,
) -> tuple[np.ndarray, np.ndarray]:
    """Branch-wise z-score standardization for single-query free-text retrieval (Eq. 15)."""
    vis = np.asarray(visible_mask, dtype=bool)
    z2 = np.zeros_like(scores_2d, dtype=np.float32)
    if np.any(vis):
        s2_vis = scores_2d[vis].astype(np.float64)
        mu2 = float(s2_vis.mean())
        sd2 = max(float(s2_vis.std()), 1e-6)
        z2[vis] = ((s2_vis - mu2) / sd2).astype(np.float32)

    s3_vox = scores_3d_fine_voxels.astype(np.float64)
    mu3 = float(s3_vox.mean())
    sd3 = max(float(s3_vox.std()), 1e-6)
    z3_pts = ((s3_vox - mu3) / sd3).astype(np.float32)[point_to_fine_voxel]

    fused = z3_pts.copy()
    if np.any(vis):
        a = np.float32(alpha)
        fused[vis] = a * z3_pts[vis] + (np.float32(1.0) - a) * z2[vis]
    return fused, z3_pts


def group_argmax(scores: np.ndarray, groups: tuple[tuple[int, ...], ...]) -> np.ndarray:
    """Assign each voxel label y_hat = argmax_c max_{k in G_c} R_{vk}."""
    n = len(scores)
    k = len(groups)
    if n == 0:
        return np.empty(0, dtype=np.int16)
    grouped = np.full((n, k), -np.inf, dtype=np.float32)
    for c_idx, grp in enumerate(groups):
        if grp:
            grouped[:, c_idx] = scores[:, grp].max(axis=1)
    pred = grouped.argmax(axis=1).astype(np.int16)
    pred[~np.isfinite(grouped).any(axis=1)] = -1
    return pred
