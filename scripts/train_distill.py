#!/usr/bin/env python3
"""Offline label-free dual-teacher 3D distillation for PTv3 student (Section 3.3, Eqs. 6-10)."""
from __future__ import annotations

import argparse
import json
from pathlib import Path
import random
import sys
import time

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from da_ovmap.config import DISTILL_STEPS, KL_STUDENT_TAU, KL_TEACHER_BETA, VIS_LOSS_LAMBDA
from da_ovmap.distillation.losses import (
    compute_inv_freq_weights,
    dual_teacher_distillation_loss,
    standard3d_augment,
    standardize_teacher_logits,
)
from da_ovmap.distillation.model import build_ptv3_open_vocab_student


CROP_VOXELS = 128
CAP_VOXELS = 8192
MIN_TEACHER_VOXELS = 32


def load_cached_source_blocks(
    geom_dir: Path,
    segearth_dir: Path,
    visual_feat_dir: Path,
    block_names: list[str],
) -> tuple[list[dict], list[dict]]:
    """Load strictly label-free 0.25 m source block caches and dual-teacher targets."""
    blocks: list[dict] = []
    entries: list[dict] = []
    class_counts = np.zeros(13, dtype=np.int64)

    for b_idx, bname in enumerate(block_names):
        with np.load(geom_dir / f"{bname}_v025.npz", allow_pickle=False) as g:
            coords = g["coordinates"].astype(np.int32)
            xyz = g["xyz"].astype(np.float32)
            rgb = g["rgb_u8"].astype(np.float32) / 127.5 - 1.0
            normals = g["normals_int8"].astype(np.float32) / 127.0

        with np.load(segearth_dir / f"{bname}_segearth_v025.npz", allow_pickle=False) as se:
            assert bool(se.get("labels_loaded", False)) is False
            t_cov = se["covered"].astype(bool)
            t_logits = standardize_teacher_logits(se["logits"].astype(np.float32), t_cov)

        t_cls = np.where(t_cov, t_logits.argmax(axis=1), -1).astype(np.int16)
        valid_c = t_cls[t_cov]
        class_counts += np.bincount(valid_c[(valid_c >= 0) & (valid_c < 13)], minlength=13)

        with np.load(visual_feat_dir / f"{bname}_fvis_notext_v68_v025.npz", allow_pickle=False) as fn:
            assert bool(fn.get("labels_loaded", False)) is False
            f_cov = fn["covered"].astype(bool)
            f_lookup = np.full(len(coords), -1, dtype=np.int32)
            f_lookup[f_cov] = np.arange(int(f_cov.sum()), dtype=np.int32)
            feat_i8 = fn["feat_notext_int8_cov"]
            feat_scale = fn["feat_notext_scale_f16_cov"]

        active_cov = t_cov | f_cov
        blocks.append({
            "name": bname,
            "coordinates": coords,
            "xyz": xyz,
            "rgb": rgb,
            "normals": normals,
            "t_logits": t_logits,
            "t_cov": t_cov,
            "t_cls": t_cls,
            "f_cov": f_cov,
            "f_lookup": f_lookup,
            "feat_i8": feat_i8,
            "feat_scale": feat_scale,
            "active_cov": active_cov,
        })

        for x0 in range(0, int(coords[:, 0].max()) + 1, CROP_VOXELS):
            for y0 in range(0, int(coords[:, 1].max()) + 1, CROP_VOXELS):
                inside = np.flatnonzero(
                    (coords[:, 0] >= x0)
                    & (coords[:, 0] < x0 + CROP_VOXELS)
                    & (coords[:, 1] >= y0)
                    & (coords[:, 1] < y0 + CROP_VOXELS)
                )
                if int(active_cov[inside].sum()) >= MIN_TEACHER_VOXELS:
                    entries.append({"block_idx": b_idx, "inside": inside.astype(np.int32)})

    w_cls = compute_inv_freq_weights(class_counts)
    for blk in blocks:
        c_safe = np.maximum(blk["t_cls"], 0)
        blk["t_w"] = np.where(blk["t_cov"], w_cls[c_safe], 0.0).astype(np.float32)

    return blocks, entries


def main() -> None:
    ap = argparse.ArgumentParser(description="Label-free dual-teacher PTv3 3D distillation (DA-OVMap Stage 2).")
    ap.add_argument("--geom-dir", type=Path, required=True, help="Directory with 0.25 m geometry caches.")
    ap.add_argument("--segearth-dir", type=Path, required=True, help="Directory with SegEarth-OV class-score targets.")
    ap.add_argument("--visual-feat-dir", type=Path, required=True, help="Directory with SAM 2 + OpenCLIP visual targets.")
    ap.add_argument("--text-emb", type=Path, required=True, help="Normalized (13, 768) OpenCLIP ViT-L/14 text embeddings.")
    ap.add_argument(
        "--blocks",
        type=str,
        default="birmingham_block_7,birmingham_block_10,birmingham_block_11,birmingham_block_12,birmingham_block_13",
    )
    ap.add_argument("--seed", type=int, default=6400)
    ap.add_argument("--total-steps", type=int, default=DISTILL_STEPS)
    ap.add_argument("--beta", type=float, default=KL_TEACHER_BETA)
    ap.add_argument("--tau", type=float, default=KL_STUDENT_TAU)
    ap.add_argument("--lam", type=float, default=VIS_LOSS_LAMBDA)
    ap.add_argument("--out-ckpt", type=Path, required=True)
    args = ap.parse_args()

    import torch

    random.seed(args.seed)
    np.random.seed(args.seed)
    torch.manual_seed(args.seed)
    torch.cuda.manual_seed_all(args.seed)

    block_names = [b.strip() for b in args.blocks.split(",") if b.strip()]
    blocks, entries = load_cached_source_blocks(args.geom_dir, args.segearth_dir, args.visual_feat_dir, block_names)
    text_np = np.load(args.text_emb).astype(np.float32)
    text_np /= np.maximum(np.linalg.norm(text_np, axis=1, keepdims=True), 1e-8)
    text_gpu = torch.from_numpy(text_np).cuda()

    backbone, head = build_ptv3_open_vocab_student(embed_dim=text_np.shape[1], device="cuda")
    optimizer = torch.optim.AdamW(
        [{"params": backbone.parameters(), "lr": 6e-4}, {"params": head.parameters(), "lr": 2e-3}],
        weight_decay=0.02,
    )
    scheduler = torch.optim.lr_scheduler.OneCycleLR(
        optimizer, max_lr=[6e-4, 2e-3], total_steps=args.total_steps, pct_start=0.10, anneal_strategy="cos"
    )

    step_plan = []
    ep = 0
    while len(step_plan) < args.total_steps:
        idxs = list(range(len(entries)))
        random.Random(args.seed * 1000 + ep).shuffle(idxs)
        step_plan.extend(idxs)
        ep += 1
    step_plan = step_plan[: args.total_steps]

    t0 = time.time()
    backbone.train()
    head.train()
    for step, e_idx in enumerate(step_plan, start=1):
        entry = entries[e_idx]
        blk = blocks[entry["block_idx"]]
        inside = entry["inside"]
        rng = np.random.default_rng(args.seed * 1_000_000 + step)
        sel = inside if len(inside) <= CAP_VOXELS else np.sort(rng.choice(inside, size=CAP_VOXELS, replace=False))

        xyz_a, rgb_a, nrm_a, grid_a, keep_idx = standard3d_augment(
            blk["xyz"][sel], blk["rgb"][sel], blk["normals"][sel], seed=args.seed * 100_000 + step
        )
        sel_a = sel[keep_idx]
        h_scale = max(float(np.percentile(xyz_a[:, 2], 95)), 1.0)
        feat = np.concatenate((rgb_a, xyz_a[:, 2:3] / h_scale, nrm_a), axis=1).astype(np.float32)

        batch = {
            "feat": torch.from_numpy(feat).cuda(),
            "coord": torch.from_numpy(xyz_a).cuda(),
            "grid_coord": torch.from_numpy(grid_a).cuda(),
            "batch": torch.zeros(len(feat), dtype=torch.long, device="cuda"),
        }
        emb = head(backbone(batch).feat)

        cls_pos = np.flatnonzero(blk["t_cov"][sel_a] & (blk["t_w"][sel_a] > 0))
        fl = blk["f_lookup"][sel_a]
        vis_pos = np.flatnonzero(fl >= 0)
        f_rows = fl[vis_pos]
        f_tgt = (
            blk["feat_i8"][f_rows].astype(np.float32) * blk["feat_scale"][f_rows].astype(np.float32)[:, None]
            if len(vis_pos) > 0
            else np.zeros((0, text_np.shape[1]), dtype=np.float32)
        )

        loss, stats = dual_teacher_distillation_loss(
            student_emb=emb,
            text_anchors=text_gpu,
            cls_indices=torch.from_numpy(cls_pos).long().cuda(),
            teacher_targets_y=torch.from_numpy(blk["t_logits"][sel_a[cls_pos]]).cuda(),
            voxel_weights=torch.from_numpy(blk["t_w"][sel_a[cls_pos]]).cuda(),
            vis_indices=torch.from_numpy(vis_pos).long().cuda(),
            region_visual_targets_g=torch.from_numpy(f_tgt).cuda(),
            beta=args.beta,
            tau=args.tau,
            lam=args.lam,
        )
        optimizer.zero_grad(set_to_none=True)
        loss.backward()
        torch.nn.utils.clip_grad_norm_(list(backbone.parameters()) + list(head.parameters()), 1.0)
        optimizer.step()
        scheduler.step()

        if step == 1 or step % 300 == 0 or step == args.total_steps:
            print(
                f"[step {step:4d}/{args.total_steps}] total={stats['loss_total']:.4f} "
                f"cls={stats['loss_cls']:.4f} vis={stats['loss_vis']:.4f} elapsed={time.time()-t0:.1f}s"
            )

    args.out_ckpt.parent.mkdir(parents=True, exist_ok=True)
    torch.save(
        {
            "backbone": backbone.state_dict(),
            "head": head.state_dict(),
            "config": vars(args),
        },
        args.out_ckpt,
    )
    print(f"Saved distilled student checkpoint to {args.out_ckpt}")


if __name__ == "__main__":
    main()
