"""Density estimation, Poisson scale selection (Eqs. 1-2), and 68-view scheduling."""
from __future__ import annotations

import math
from typing import Any

import numpy as np

try:
    from scipy import ndimage as _scipy_ndimage
except ImportError:  # Pure-NumPy fallback for lightweight CPU environments
    _scipy_ndimage = None

from ..config import (
    CANDIDATE_SCALES_M,
    CLOSING_RADIUS_M,
    GLOBAL_AZIMUTHS_DEG,
    GLOBAL_ELEVATIONS_DEG,
    GLOBAL_VIEW_GSD_M,
    LOCAL_OBLIQUE_AZIMUTHS_DEG,
    LOCAL_OBLIQUE_ELEV_DEG,
    LOCAL_TILE_OVERLAP_M,
    PROBE_AZIMUTH_DEG,
    PROBE_ELEVATION_DEG,
    REF_GRID_H_M,
    TARGET_OCCUPANCY_ETA,
)


def camera_basis(azimuth_deg: float, elevation_deg: float) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Return orthonormal orthographic basis (right, up, view_dir) for (azim, elev) in degrees."""
    a, e = np.deg2rad([azimuth_deg, elevation_deg])
    direction = np.array([np.cos(a) * np.cos(e), np.sin(a) * np.cos(e), np.sin(e)], dtype=np.float32)
    right = np.array([-np.sin(a), np.cos(a), 0.0], dtype=np.float32)
    up = np.cross(direction, right).astype(np.float32)
    return right, up, direction


def _separable_filter_1d_numpy(arr: np.ndarray, size: int, axis: int, op: str) -> np.ndarray:
    """Exact separable max/min 1D box filter with constant zero padding (matches scipy.ndimage)."""
    pad_left = (size - 1) // 2
    pad_right = size - 1 - pad_left
    pad_width = [(0, 0), (0, 0)]
    pad_width[axis] = (pad_left, pad_right)
    padded = np.pad(arr, pad_width, mode="constant", constant_values=0)
    windows = np.lib.stride_tricks.sliding_window_view(padded, size, axis=axis)
    if op == "max":
        return windows.max(axis=-1)
    return windows.min(axis=-1)


def compute_silhouette_closed_no_fill(
    valid_mask: np.ndarray,
    resolution_m: float,
    phys_radius_m: float = CLOSING_RADIUS_M,
) -> np.ndarray:
    """Bounded separable morphological closing (no binary_fill_holes) yielding \\bar{B}.

    Bridges point-cloud perforation holes up to diameter ~2*phys_radius_m without
    filling macro architectural voids (courtyards, rivers, or occlusion shadows).
    """
    if not np.any(valid_mask):
        return valid_mask.copy()
    rad = max(1, min(25, int(round(phys_radius_m / max(resolution_m, 0.05)))))
    size = 2 * rad + 1
    v_u8 = valid_mask.astype(np.uint8, copy=False)
    if _scipy_ndimage is not None:
        dil = _scipy_ndimage.maximum_filter1d(v_u8, size=size, axis=0, mode="constant", cval=0)
        dil = _scipy_ndimage.maximum_filter1d(dil, size=size, axis=1, mode="constant", cval=0)
        ero = _scipy_ndimage.minimum_filter1d(dil, size=size, axis=0, mode="constant", cval=0)
        ero = _scipy_ndimage.minimum_filter1d(ero, size=size, axis=1, mode="constant", cval=0)
    else:
        dil = _separable_filter_1d_numpy(v_u8, size=size, axis=0, op="max")
        dil = _separable_filter_1d_numpy(dil, size=size, axis=1, op="max")
        ero = _separable_filter_1d_numpy(dil, size=size, axis=0, op="min")
        ero = _separable_filter_1d_numpy(ero, size=size, axis=1, op="min")
    return (ero > 0) | valid_mask


def poisson_expected_occupancy(rho_hat: float, pixel_size_g: float) -> float:
    """Expected occupied-pixel probability o_hat(g) = 1 - exp(-rho_hat * g^2) (Eq. 2)."""
    if rho_hat <= 0.0 or pixel_size_g <= 0.0:
        return 0.0
    exponent = min(float(rho_hat) * (float(pixel_size_g) ** 2), 50.0)
    return 1.0 - math.exp(-exponent)


def estimate_effective_density(
    xyz: np.ndarray,
    ref_grid_h: float = REF_GRID_H_M,
    closing_radius_m: float = CLOSING_RADIUS_M,
    azimuth_deg: float = PROBE_AZIMUTH_DEG,
    elevation_deg: float = PROBE_ELEVATION_DEG,
) -> dict[str, float]:
    """Estimate projected silhouette area A and effective point density rho_hat (Eq. 1).

    Strictly label-free and zero-render: projects XYZ onto a single 45-deg reference
    occupancy grid of spacing h = 0.25 m, applies 1.0 m morphological closing, and
    returns rho_hat = N / max(A, 1 m^2).
    """
    n_pts = int(len(xyz))
    if n_pts == 0:
        return {"n_pts": 0, "projected_area_m2": 0.0, "rho_hat": 0.0}

    right, up, _ = camera_basis(azimuth_deg, elevation_deg)
    u = xyz @ right
    v = xyz @ up
    u0, u1 = float(u.min()), float(u.max())
    v0, v1 = float(v.min()), float(v.max())
    w = int(np.floor((u1 - u0) / ref_grid_h)) + 1
    h = int(np.floor((v1 - v0) / ref_grid_h)) + 1

    col = np.clip(np.floor((u - u0) / ref_grid_h).astype(np.int32), 0, w - 1)
    row = np.clip(h - 1 - np.floor((v - v0) / ref_grid_h).astype(np.int32), 0, h - 1)
    occ_b = np.zeros((h, w), dtype=bool)
    occ_b[row, col] = True

    closed_b = compute_silhouette_closed_no_fill(occ_b, ref_grid_h, phys_radius_m=closing_radius_m)
    area_m2 = float(int(closed_b.sum())) * (ref_grid_h * ref_grid_h)
    rho_hat = float(n_pts) / max(area_m2, 1.0)
    return {
        "n_pts": n_pts,
        "projected_area_m2": area_m2,
        "rho_hat": rho_hat,
    }


def select_adaptive_scale(
    rho_hat: float,
    eta: float = TARGET_OCCUPANCY_ETA,
    candidate_scales_m: tuple[float, ...] = CANDIDATE_SCALES_M,
) -> dict[str, Any]:
    """Select smallest discrete scale g* in candidate_scales_m achieving o_hat(g) >= eta (Eq. 2)."""
    if not (0.0 < eta < 1.0):
        raise ValueError(f"Target occupancy eta must lie in (0, 1), got {eta}")
    if rho_hat <= 0.0:
        g_cont = float("inf")
        g_star = float(candidate_scales_m[-1])
    else:
        g_cont = math.sqrt(-math.log(1.0 - eta) / rho_hat)
        g_star = float(candidate_scales_m[-1])
        for g in sorted(candidate_scales_m):
            if poisson_expected_occupancy(rho_hat, g) >= eta:
                g_star = float(g)
                break

    occ_curve = {f"{g:.2f}": poisson_expected_occupancy(rho_hat, g) for g in candidate_scales_m}
    return {
        "rho_hat": float(rho_hat),
        "eta": float(eta),
        "g_continuous_m": g_cont,
        "g_selected_m": g_star,
        "expected_occupancy": occ_curve,
    }


def build_v68_view_schedule(
    xyz: np.ndarray,
    local_gsd_m: float,
    global_gsd_m: float = GLOBAL_VIEW_GSD_M,
    tile_overlap_m: float = LOCAL_TILE_OVERLAP_M,
    max_local_views: int = 56,
) -> list[dict[str, Any]]:
    """Build the default M=68 view schedule: 12 global views + up to 56 local 4x4 oblique views."""
    n = int(len(xyz))
    all_ids = np.arange(n, dtype=np.int32)
    views: list[dict[str, Any]] = []

    for elev in GLOBAL_ELEVATIONS_DEG:
        for azim in GLOBAL_AZIMUTHS_DEG:
            views.append({
                "name": f"global_e{int(elev):02d}_a{int(azim):03d}",
                "is_local": False,
                "elev_deg": float(elev),
                "azim_deg": float(azim),
                "gsd_m": float(global_gsd_m),
                "point_indices": all_ids,
            })

    xy = xyz[:, :2]
    lo, hi = xy.min(axis=0), xy.max(axis=0)
    span = hi - lo

    local_candidates: list[dict[str, Any]] = []
    for iy in range(4):
        for ix in range(4):
            low = lo + span * np.array([ix / 4.0, iy / 4.0], dtype=np.float32) - tile_overlap_m
            high = lo + span * np.array([(ix + 1) / 4.0, (iy + 1) / 4.0], dtype=np.float32) + tile_overlap_m
            sub = np.flatnonzero(((xy >= low) & (xy <= high)).all(axis=1)).astype(np.int32)
            if len(sub) == 0:
                continue
            for azim in LOCAL_OBLIQUE_AZIMUTHS_DEG:
                local_candidates.append({
                    "name": f"local_{ix}_{iy}_e{int(LOCAL_OBLIQUE_ELEV_DEG):02d}_a{int(azim):03d}",
                    "is_local": True,
                    "tile_xy": (ix, iy),
                    "elev_deg": float(LOCAL_OBLIQUE_ELEV_DEG),
                    "azim_deg": float(azim),
                    "gsd_m": float(local_gsd_m),
                    "point_indices": sub,
                })

    # Prioritize tiles with the highest point counts up to the 56 local-view budget
    if len(local_candidates) > max_local_views:
        local_candidates.sort(key=lambda item: (-len(item["point_indices"]), item["name"]))
        local_candidates = local_candidates[:max_local_views]
    views.extend(local_candidates)
    return views
