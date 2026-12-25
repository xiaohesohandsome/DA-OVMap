"""Dual-teacher 3D distillation targets, losses (Eqs. 7-10), and zero-GT 3D augmentation."""
from __future__ import annotations

import math
from typing import Any

import numpy as np

from ..config import KL_STUDENT_TAU, KL_TEACHER_BETA, VIS_LOSS_LAMBDA
from .model import quantize_unique_voxels


def aggregate_margin_weighted_teacher(
    obs_logits: np.ndarray,
    obs_voxel_ids: np.ndarray,
    n_voxels: int,
    view_rms: np.ndarray,
) -> tuple[np.ndarray, np.ndarray]:
    """Margin-weighted multi-view teacher score aggregation per fine voxel (Eq. 7)."""
    k_cls = obs_logits.shape[1]
    top2 = np.partition(obs_logits, -2, axis=1)[:, -2:]
    margin_norm = (top2[:, 1] - top2[:, 0]) / np.maximum(view_rms, np.float32(1e-6))
    omega = np.exp(2.0 * np.clip(margin_norm, 0.0, 4.0)).astype(np.float32)

    num = np.zeros((n_voxels, k_cls), dtype=np.float32)
    den = np.zeros(n_voxels, dtype=np.float32)
    np.add.at(num, obs_voxel_ids, obs_logits * omega[:, None])
    np.add.at(den, obs_voxel_ids, omega)

    covered = den > 0.0
    agg = np.zeros_like(num)
    agg[covered] = num[covered] / den[covered, None]
    return agg, covered


def standardize_teacher_logits(logits: np.ndarray, covered: np.ndarray) -> np.ndarray:
    """Center per voxel and divide by block-level RMS over supervised voxels."""
    out = np.zeros_like(logits, dtype=np.float32)
    if not np.any(covered):
        return out
    xc = logits[covered] - logits[covered].mean(axis=1, keepdims=True)
    rms = float(np.sqrt(np.mean(xc.astype(np.float64) ** 2)))
    out[covered] = xc / np.float32(max(rms, 1e-6))
    return out


def compute_inv_freq_weights(counts: np.ndarray, w_min: float = 0.25, w_max: float = 5.0) -> np.ndarray:
    """Normalized clipped inverse square-root class weights from teacher pseudo-class counts."""
    counts_f = counts.astype(np.float64)
    total = float(counts_f.sum())
    present = counts_f > 0
    raw = np.zeros_like(counts_f)
    raw[present] = np.sqrt(total / np.maximum(counts_f[present], 1.0))
    vox_mean = float(np.sum(counts_f[present] * raw[present]) / max(total, 1.0))
    w = np.zeros_like(counts_f)
    w[present] = np.clip(raw[present] / max(vox_mean, 1e-8), w_min, w_max)
    vox_mean2 = float(np.sum(counts_f[present] * w[present]) / max(total, 1.0))
    if vox_mean2 > 0:
        w[present] = np.minimum(w[present] / vox_mean2, w_max)
    return w.astype(np.float32)


def dual_teacher_distillation_loss(
    student_emb: Any,
    text_anchors: Any,
    cls_indices: Any,
    teacher_targets_y: Any,
    voxel_weights: Any,
    vis_indices: Any,
    region_visual_targets_g: Any,
    beta: float = KL_TEACHER_BETA,
    tau: float = KL_STUDENT_TAU,
    lam: float = VIS_LOSS_LAMBDA,
) -> tuple[Any, dict[str, float]]:
    """Compute joint dual-teacher distillation loss L = L_cls + lambda * L_vis (Eqs. 8-10)."""
    import torch.nn.functional as F

    emb = F.normalize(student_emb, dim=-1)

    # Eq. (8): weighted KL divergence on dense class scores
    if len(cls_indices) > 0:
        s_logits = emb[cls_indices] @ text_anchors.T
        log_q = F.log_softmax(tau * s_logits, dim=1)
        p_teacher = F.softmax(beta * teacher_targets_y, dim=1)
        kl_per_vox = F.kl_div(log_q, p_teacher, reduction="none").sum(dim=1)
        w_sum = voxel_weights.sum()
        loss_cls = (voxel_weights * kl_per_vox).sum() / w_sum.clamp_min(1e-6)
    else:
        loss_cls = emb.new_zeros(())

    # Eq. (9): cosine distance on class-agnostic SAM 2 + OpenCLIP region visual features
    if len(vis_indices) > 0:
        g_norm = F.normalize(region_visual_targets_g, dim=-1)
        loss_vis = (1.0 - (emb[vis_indices] * g_norm).sum(dim=1)).mean()
    else:
        loss_vis = emb.new_zeros(())

    # Eq. (10): total objective
    total = loss_cls + lam * loss_vis
    stats = {
        "loss_total": float(total.detach().item()),
        "loss_cls": float(loss_cls.detach().item()),
        "loss_vis": float(loss_vis.detach().item()),
    }
    return total, stats


def standard3d_augment(
    xyz: np.ndarray,
    rgb_norm: np.ndarray,
    normals: np.ndarray,
    seed: int,
    voxel_size_m: float = 0.25,
) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Label-free 3D geometric and photometric domain randomization used in PTv3 distillation."""
    rng = np.random.default_rng(seed)
    xyz_a = xyz.copy().astype(np.float32)
    rgb_a = rgb_norm.copy().astype(np.float32)
    nrm_a = normals.copy().astype(np.float32)

    xyz_a[:, :2] -= xyz_a[:, :2].mean(axis=0, keepdims=True)
    theta = float(rng.uniform(0.0, 2.0 * math.pi))
    ct, st = np.float32(math.cos(theta)), np.float32(math.sin(theta))
    x0, y0 = xyz_a[:, 0].copy(), xyz_a[:, 1].copy()
    xyz_a[:, 0], xyz_a[:, 1] = ct * x0 - st * y0, st * x0 + ct * y0
    nx0, ny0 = nrm_a[:, 0].copy(), nrm_a[:, 1].copy()
    nrm_a[:, 0], nrm_a[:, 1] = ct * nx0 - st * ny0, st * nx0 + ct * ny0

    if rng.random() < 0.5:
        xyz_a[:, 0] *= -1.0
        nrm_a[:, 0] *= -1.0
    if rng.random() < 0.5:
        xyz_a[:, 1] *= -1.0
        nrm_a[:, 1] *= -1.0
    nrm_a /= np.maximum(np.linalg.norm(nrm_a, axis=1, keepdims=True), np.float32(1e-6))

    xyz_a *= np.float32(rng.uniform(0.92, 1.08))
    xyz_a += rng.normal(0.0, 0.02, size=xyz_a.shape).astype(np.float32)
    xyz_a -= xyz_a.min(axis=0, keepdims=True)

    grid_raw = np.floor(xyz_a / np.float32(voxel_size_m)).astype(np.int32)
    coords, keep_idx, _ = quantize_unique_voxels(grid_raw)
    coords = coords - coords.min(axis=0, keepdims=True)

    rgb01 = (rgb_a[keep_idx] + np.float32(1.0)) * np.float32(0.5)
    contrast = np.float32(rng.uniform(0.85, 1.15))
    bright = np.float32(rng.uniform(-0.10, 0.10))
    tint = rng.uniform(0.92, 1.08, size=(1, 3)).astype(np.float32)
    rgb01 = ((rgb01 - np.float32(0.5)) * contrast + np.float32(0.5) + bright) * tint
    if rng.random() < 0.15:
        lum = 0.299 * rgb01[:, 0:1] + 0.587 * rgb01[:, 1:2] + 0.114 * rgb01[:, 2:3]
        rgb01 = 0.5 * rgb01 + 0.5 * lum
    rgb_out = np.clip(rgb01, 0.0, 1.0).astype(np.float32) * np.float32(2.0) - np.float32(1.0)
    return xyz_a[keep_idx], rgb_out, nrm_a[keep_idx], coords, keep_idx
