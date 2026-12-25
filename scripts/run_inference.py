#!/usr/bin/env python3
"""Run DA-OVMap target-block inference (Algorithm 1) on an unlabeled colored urban point cloud."""
from __future__ import annotations

import argparse
import json
from pathlib import Path
import sys

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from da_ovmap.config import (
    BASE_B_BY_BENCHMARK,
    COMMON5_GROUPS,
    DAOVMapProtocol,
    HK7_GROUPS,
    PROMPTS_13,
    SENSAT13_GROUPS,
    TEMPLATES_3,
    URBAN_GROUPS7,
)
from da_ovmap.distillation.model import build_ptv3_open_vocab_student, compute_fine_voxel_inputs, predict_3d_scores
from da_ovmap.io_utils import read_xyzrgb_label_free
from da_ovmap.pipeline import DAOVMapPipeline


GROUPS_BY_SPACE = {
    "common5": COMMON5_GROUPS,
    "urbanbis": URBAN_GROUPS7,
    "hrhd_hk": HK7_GROUPS,
    "sensaturban": SENSAT13_GROUPS,
}


def load_frozen_3d_predictor(ckpt_path: Path, text_embeddings_npy: Path, device: str = "cuda"):
    """Load distilled PTv3 open-vocabulary student checkpoint for Eq. (6) inference."""
    import torch
    import torch.nn.functional as F

    backbone, head = build_ptv3_open_vocab_student(embed_dim=768, device=device)
    state = torch.load(ckpt_path, map_location="cpu")
    backbone.load_state_dict(state["backbone"])
    head.load_state_dict(state["head"])
    backbone.eval()
    head.eval()

    text_emb = np.load(text_embeddings_npy).astype(np.float32)

    @torch.inference_mode()
    def _predict_3d(xyz: np.ndarray, rgb_u8: np.ndarray) -> np.ndarray:
        vox = compute_fine_voxel_inputs(xyz, rgb_u8)
        n_vox = len(vox["coord"])
        batch = {
            "feat": torch.from_numpy(vox["feat"]).to(device),
            "coord": torch.from_numpy(vox["coord"]).to(device),
            "grid_coord": torch.from_numpy(vox["grid_coord"]).to(device),
            "batch": torch.zeros(n_vox, dtype=torch.long, device=device),
        }
        emb = F.normalize(head(backbone(batch).feat), dim=-1).cpu().numpy()
        return predict_3d_scores(emb, text_emb, vox["point_to_fine_voxel"])

    return _predict_3d


def main() -> None:
    ap = argparse.ArgumentParser(description="DA-OVMap Algorithm 1 target-block inference.")
    ap.add_argument("--input", type=Path, required=True, help="Input point cloud (.txt for UrbanBIS, .ply otherwise).")
    ap.add_argument("--dataset", choices=("urbanbis", "hrhd_hk", "sensaturban", "sum_parts", "ply"), default="urbanbis")
    ap.add_argument("--label-space", choices=tuple(GROUPS_BY_SPACE.keys()), default="common5")
    ap.add_argument("--ckpt-3d", type=Path, default=None, help="Path to s2_feat_seed*.pth checkpoint.")
    ap.add_argument("--text-emb", type=Path, default=None, help="Path to normalized (K, 768) text embedding .npy.")
    ap.add_argument("--segearth-repo", type=Path, default=None, help="Path to local SegEarth-OV repo for 2D inference.")
    ap.add_argument("--eta", type=float, default=0.90, help="Target Poisson occupancy eta (Eq. 2).")
    ap.add_argument("--fill-radius", type=int, default=1, help="Zero-overwrite Chebyshev fill radius r (px).")
    ap.add_argument("--base-b", type=float, default=None, help="Uncovered baseline 2D weight b (defaults by dataset).")
    ap.add_argument("--sigma", type=float, default=20.0, help="Distance decay scale sigma in meters (Eq. 14).")
    ap.add_argument("--dry-run-projection", action="store_true", help="Run Stage 1 density estimation & scale selection only.")
    ap.add_argument("--output-dir", type=Path, default=Path("outputs/inference"))
    args = ap.parse_args()

    xyz, rgb = read_xyzrgb_label_free(args.dataset, args.input)
    base_b = args.base_b if args.base_b is not None else BASE_B_BY_BENCHMARK.get(args.dataset, 0.100)
    protocol = DAOVMapProtocol(eta=args.eta, fill_radius_px=args.fill_radius, base_b=base_b, sigma_m=args.sigma)

    if args.dry_run_projection:
        from da_ovmap.projection.density import estimate_effective_density, select_adaptive_scale

        dens = estimate_effective_density(xyz)
        sel = select_adaptive_scale(dens["rho_hat"], eta=args.eta)
        args.output_dir.mkdir(parents=True, exist_ok=True)
        report = {"input": str(args.input), "dataset": args.dataset, **dens, **sel}
        out_json = args.output_dir / f"{args.input.stem}_projection_summary.json"
        out_json.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
        print(json.dumps(report, indent=2))
        return

    if args.ckpt_3d is None or args.text_emb is None:
        raise ValueError("Full inference requires --ckpt-3d and --text-emb (or pass --dry-run-projection).")

    predict_3d = load_frozen_3d_predictor(args.ckpt_3d, args.text_emb)

    if args.segearth_repo is None:
        raise ValueError("Provide --segearth-repo pointing to a local SegEarth-OV checkout for 2D inference.")
    sys.path.insert(0, str(args.segearth_repo))
    from segearth_segmentor import SegEarthSegmentation  # type: ignore
    import torch

    seg2d = SegEarthSegmentation(
        clip_type="CLIP",
        vit_type="ViT-B/16",
        model_type="SegEarth",
        name_list=list(PROMPTS_13),
        template_list=list(TEMPLATES_3),
    ).cuda().eval()

    @torch.inference_mode()
    def predict_2d(rgb_img: np.ndarray) -> np.ndarray:
        t = torch.from_numpy(rgb_img).permute(2, 0, 1).unsqueeze(0).float().cuda() / 255.0
        logits = seg2d.predict_dense_logits(t)  # (1, K, H, W)
        return logits[0].permute(1, 2, 0).cpu().numpy().astype(np.float32)

    pipe = DAOVMapPipeline(protocol=protocol)
    result = pipe.segment_block(
        xyz=xyz,
        rgb_u8=rgb,
        predict_2d_fn=predict_2d,
        predict_3d_fn=predict_3d,
        class_groups=GROUPS_BY_SPACE[args.label_space],
        base_b=base_b,
    )

    args.output_dir.mkdir(parents=True, exist_ok=True)
    np.savez_compressed(
        args.output_dir / f"{args.input.stem}_daovmap.npz",
        voxel_coords_05m=result["voxel_coords_05m"],
        voxel_labels=result["voxel_labels"],
        voxel_covered=result["voxel_covered"],
    )
    summary = {
        "scene": args.input.stem,
        "n_points": int(len(xyz)),
        "n_voxels_05m": int(len(result["voxel_coords_05m"])),
        "coverage_ratio": round(result["coverage_ratio"], 6),
        "rho_hat_pts_per_m2": round(result["rho_hat"], 4),
        "selected_local_scale_m": result["selected_scale_m"],
        "base_b": base_b,
        "sigma_m": args.sigma,
    }
    (args.output_dir / f"{args.input.stem}_summary.json").write_text(
        json.dumps(summary, indent=2) + "\n", encoding="utf-8"
    )
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
