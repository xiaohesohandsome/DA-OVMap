#!/usr/bin/env python3
"""Benchmark evaluation utilities: mIoU, per-class IoU, paired bootstrap CIs, and distance-bin analysis."""
from __future__ import annotations

import argparse
import json
from pathlib import Path
import sys

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from da_ovmap.config import DISTANCE_BINS_M


def confusion_matrix(pred: np.ndarray, target: np.ndarray, n_cls: int, mask: np.ndarray | None = None) -> np.ndarray:
    """Compute (n_cls+1, n_cls+1) confusion matrix where last row/col captures invalid predictions."""
    valid = (target >= 0) & (target < n_cls)
    if mask is not None:
        valid &= mask
    if not np.any(valid):
        return np.zeros((n_cls + 1, n_cls + 1), dtype=np.int64)
    p = np.where((pred >= 0) & (pred < n_cls), pred, n_cls)[valid].astype(np.int64)
    t = target[valid].astype(np.int64)
    return np.bincount(p * (n_cls + 1) + t, minlength=(n_cls + 1) ** 2).reshape(n_cls + 1, n_cls + 1)


def iou_from_confusion(
    cm: np.ndarray,
    n_cls: int,
    supported: tuple[int, ...] | None = None,
    zero_fill: bool = False,
) -> tuple[float, np.ndarray]:
    """Compute mIoU (%) and per-class IoU (%) from a confusion matrix."""
    tp = np.diag(cm)[:n_cls].astype(np.float64)
    gt = cm.sum(axis=0)[:n_cls].astype(np.float64)
    pr = cm.sum(axis=1)[:n_cls].astype(np.float64)
    union = gt + pr - tp
    if zero_fill:
        iou = np.divide(tp, union, out=np.zeros(n_cls, dtype=np.float64), where=union > 0)
        ids = list(supported) if supported is not None else list(range(n_cls))
        return float(iou[ids].mean() * 100.0), iou * 100.0
    iou = np.divide(tp, union, out=np.full(n_cls, np.nan, dtype=np.float64), where=union > 0)
    ids = [i for i in (supported if supported is not None else range(n_cls)) if gt[i] > 0]
    miou = float(np.nanmean(iou[ids]) * 100.0) if ids else float("nan")
    return miou, iou * 100.0


def paired_bootstrap_ci(
    deltas: np.ndarray,
    strata: list[str] | None = None,
    n_reps: int = 5000,
    seed: int = 20261216,
) -> dict[str, float]:
    """Compute stratified paired bootstrap mean and 95% percentile CI (pp)."""
    arr = np.asarray(deltas, dtype=np.float64)
    rng = np.random.default_rng(seed)
    if strata is None:
        point = float(arr.mean())
        idx = rng.integers(len(arr), size=(n_reps, len(arr)))
        samples = arr[idx].mean(axis=1)
    else:
        uniq = sorted(set(strata))
        w_sum = np.zeros(n_reps, dtype=np.float64)
        point = 0.0
        for st in uniq:
            pos = np.array([i for i, s in enumerate(strata) if s == st], dtype=np.int64)
            vals = arr[pos]
            point += float(vals.mean()) / len(uniq)
            idx = rng.integers(len(vals), size=(n_reps, len(vals)))
            w_sum += vals[idx].mean(axis=1) / len(uniq)
        samples = w_sum
    lo, hi = np.percentile(samples, [2.5, 97.5])
    return {"mean_pp": float(point), "ci_low_pp": float(lo), "ci_high_pp": float(hi)}


def evaluate_distance_bins(
    pred_method: np.ndarray,
    pred_ref: np.ndarray,
    gt: np.ndarray,
    d_vis_m: np.ndarray,
    n_cls: int,
) -> list[dict[str, float | str | int]]:
    """Compute paired mIoU differences across the four occlusion distance bins (Fig. 6b)."""
    rows = []
    for label, lo, hi in DISTANCE_BINS_M:
        in_bin = (d_vis_m >= lo) & (d_vis_m < hi)
        cm_m = confusion_matrix(pred_method, gt, n_cls, mask=in_bin)
        cm_r = confusion_matrix(pred_ref, gt, n_cls, mask=in_bin)
        m_m, _ = iou_from_confusion(cm_m, n_cls)
        m_r, _ = iou_from_confusion(cm_r, n_cls)
        rows.append({
            "bin": label,
            "n_voxels": int(in_bin.sum()),
            "method_miou": round(m_m, 4) if np.isfinite(m_m) else None,
            "ref_miou": round(m_r, 4) if np.isfinite(m_r) else None,
            "delta_pp": round(m_m - m_r, 4) if np.isfinite(m_m) and np.isfinite(m_r) else None,
        })
    return rows


def main() -> None:
    ap = argparse.ArgumentParser(description="Evaluate saved DA-OVMap prediction archive (.npz) against GT.")
    ap.add_argument("--pred-npz", type=Path, required=True, help="Saved .npz containing voxel_labels.")
    ap.add_argument("--gt-npy", type=Path, required=True, help="Matching voxel-level ground truth .npy.")
    ap.add_argument("--n-cls", type=int, default=5, help="Number of classes (5 for Common-5, 7 for native).")
    args = ap.parse_args()

    with np.load(args.pred_npz, allow_pickle=False) as d:
        pred = d["voxel_labels"].astype(np.int16)
    gt = np.load(args.gt_npy).astype(np.int16)
    cm = confusion_matrix(pred, gt, args.n_cls)
    miou, per_cls = iou_from_confusion(cm, args.n_cls)
    print(json.dumps({"mIoU_pct": round(miou, 4), "per_class_IoU_pct": [round(float(x), 4) for x in per_cls]}, indent=2))


if __name__ == "__main__":
    main()
