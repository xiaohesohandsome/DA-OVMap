# DA-OVMap: Density-Adaptive Projection for Open-Vocabulary 3D Mapping

[![Interactive Visualizer](https://img.shields.io/badge/Interactive%20Demo-GitHub%20Pages-007769?style=for-the-badge)](https://xiaohesohandsome.github.io/DA-OVMap/)
[![Pretrained Weights](https://img.shields.io/badge/Weights-Release%20v1.0.0-1165A0?style=for-the-badge)](https://github.com/xiaohesohandsome/DA-OVMap/releases/tag/v1.0.0)
[![License: MIT](https://img.shields.io/badge/License-MIT-6547AA?style=for-the-badge)](LICENSE)

Official implementation, pretrained 3D checkpoints, and interactive mechanism visualizer for:

> **Density-adaptive projection for open-vocabulary 3D mapping**  
> Yiting He, Yu Fang\*, Xin Wang, Yan Chen  
> *School of Computer and Software, Southwest Petroleum University, Chengdu 610500, China*  
> Submitted to *Neurocomputing* (Elsevier)

---

## Interactive 3D Mechanism Studio

Explore the complete input-to-output pipeline and all three core innovations of **DA-OVMap** visually in an interactive 3D WebGL studio (supports **English / 中文** bilingual switching and zero-dependency offline execution):

👉 **[Launch Interactive 3D Mechanism Studio](https://xiaohesohandsome.github.io/DA-OVMap/)**

What you can interact with directly in the studio:
0. **360° Multi-View Pipeline Turntable + Offline Local 3D Inspector (Algorithm 1)**: Drag 360° across full-resolution pre-rendered 2D paper views of **Qingdao Area 4**, **Longhua Area 23**, and **Wuhu Area 38** (`12 azimuths × 2 elevations × 7 modes`, strictly 2D qualitative illustrations), play the full 5-stage pipeline animation (`Input RGB → Adaptive Scan → Blind-Spot Fix Map Δ → Pure 3D Student → Completed Map`), spotlight open-vocabulary text queries via chroma filtering, or open your own local `.txt` / `.ply` / `.bin` point cloud offline inside the browser (zero uploads).
1. **Zero-Overwrite Hole Filling (Eqs. 3–5)**: Animated 3D ↔ 2D optical ray-trace & back-projection cinema showing why traditional point expansion snaps real 3D correspondences while zero-overwrite filling keeps `100%` of rays intact, paired with an interactive drag-split & `24×6` pixel loupe on the Fig. 1 Helsinki roof-edge crop (`32/32` vs `9/32` pairs retained).
2. **Completing Unseen 3D Surfaces (Eqs. 6–14)**: Interactive split curtain & Fix Map (`Δ`) over the real occluded Qingdao skyscraper facade (`70.5% → 90.4%`, `+19.9 pp`, `3,716` repaired voxels), paired with a draggable LiDAR canyon cross-section and live Gaussian decay telemetry $\gamma(d_v)=b[1+\exp(-(d_v/\sigma)^2)]$.
3. **Density-Adaptive Scale Selection (Eqs. 1–2)**: Drag the logarithmic density slider (`6–598 pts/m²`) or trigger the `50×+` auto-sweep on an author-original `84,000`-point MIT procedural 3D urban block (6-story corner tower, pitched-roof pavilion, zebra crosswalk, 4 parked cars, 5 street trees) to visually compare projected images side-by-side (`Fixed 0.10 m` shattering when sparse vs `Fixed 0.50 m` turning blocky when dense vs `DA-OVMap Adaptive` staying crisp and `1.34×–2.90×` faster).
4. **Real-Scene SOTA Showdown (Fig. 3 & Tables 2, S1, S5)**: Interactive split curtain with clickable failure-mode hotspots comparing **DA-OVMap**, **SegEarth-OV**, **Mosaic3D**, and **Ground Truth** on Qingdao, Longhua, and Wuhu, plus a compact 4-benchmark visual scorecard (`52.6%` UrbanBIS, `48.8%` HK-B, `59.2%` Cambridge, `49.6%` Helsinki).

---

## Key Results

### Cross-City Open-Vocabulary Semantic Mapping (Common-5 / Native mIoU, %)

| Method | Supervision | UrbanBIS 6-cls ↑ | UrbanBIS Common-5 ↑ | HK-B 7-cls ↑ | HK-B Common-5 ↑ |
|---|---:|---:|---:|---:|---:|
| PTv3 | Source-supervised (Birmingham) | 35.30 ± 1.34 | 50.17 | 19.39 ± 2.76 | 30.30 |
| CAT-Seg | Open-vocabulary (2D) | 3.89 | -- | -- | -- |
| RegionPLC | Open-vocabulary (3D) | 4.81 | -- | -- | -- |
| OpenScene | Open-vocabulary (3D) | 7.14 | -- | -- | -- |
| Mosaic3D | Open-vocabulary (3D) | 12.66 | 16.84 | 9.69 | 14.00 |
| SegEarth-OV | Open-vocabulary (2D) | 20.59 | 29.71 | 12.55 | 19.68 |
| Mosaic3D + SegEarth-OV | Open-vocabulary (2D+3D) | 29.25 | 41.56 | 18.97 | 28.93 |
| **DA-OVMap (Ours)** | **Open-vocabulary (Label-free)** | **36.10 ± 1.06** | **52.60 ± 1.44** | **34.70 ± 0.41** | **48.80 ± 0.58** |

External cities evaluated without re-tuning under shared $b=0.100$: **Cambridge** `59.17 ± 0.82%` Common-5 mIoU (`597.9 pts/m²`) and **Helsinki (SUM-Parts)** `49.62 ± 2.05%` Common-5 mIoU (`11.0 pts/m²`).

---

## Repository Structure

```text
DA-OVMap/
├── configs/
│   ├── frozen_protocol.json         # Locked hyperparameters (η=0.90, r=1, M=68, T=1/50, α=0.60, σ=20m)
│   └── class_mappings.json          # SensatUrban-13, UrbanBIS-6, HRHD-HK-7, Common-5 mappings
├── da_ovmap/
│   ├── projection/
│   │   ├── density.py               # Eqs. (1)–(2): closed silhouette density & Poisson scale selection + 68-view schedule
│   │   └── zbuffer.py               # Eqs. (3)–(5): orthographic z-buffer, zero-overwrite hole filling & 2D lifting
│   ├── distillation/
│   │   ├── model.py                 # Eq. (6): 0.25m fine-voxel PTv3 open-vocabulary 3D student
│   │   └── losses.py                # Eqs. (7)–(10): margin-weighted KL + SAM 2/OpenCLIP cosine loss & 3D augmentation
│   ├── fusion/
│   │   └── distance_adaptive.py     # Eqs. (11)–(15): softmax calibration, voxel pooling, k-d tree distance-adaptive fusion & retrieval
│   ├── io_utils.py                  # Strictly label-free XYZRGB readers (UrbanBIS, HRHD-HK, SensatUrban, SUM-Parts)
│   └── pipeline.py                  # Algorithm 1 end-to-end target-block segmentation & free-text retrieval
├── scripts/
│   ├── download_checkpoints.py      # Fetch & SHA-256 verify v1.0.0 PTv3 student checkpoints from GitHub Releases
│   ├── run_inference.py             # Target-block CLI inference (supports --dry-run-projection on CPU)
│   ├── train_distill.py             # Offline label-free dual-teacher 3D distillation on unlabeled source blocks
│   ├── eval_benchmarks.py           # mIoU, stratified paired bootstrap CI & occlusion distance-bin evaluation
│   └── replay_scale_ablation.py     # CPU verification of Poisson adaptive scale ladder across benchmark densities
├── tests/
│   └── test_core_invariants.py      # CPU unit tests for zero-overwrite, Poisson ladder, monotonic decay & Algorithm 1
└── docs/                            # GitHub Pages interactive visualizer + offline single-file HTML bundler
```

---

## Quick Start

### 1. Installation
```bash
git clone https://github.com/xiaohesohandsome/DA-OVMap.git
cd DA-OVMap
pip install -r requirements.txt
```

For full GPU inference and offline distillation, also install the upstream 2D/3D foundation backbones:
- **3D backbone**: [PointTransformerV3 (Pointcept)](https://github.com/Pointcept/PointTransformerV3)
- **2D open-vocabulary teacher**: [SegEarth-OV](https://github.com/likyoo/SegEarth-OV) (CLIP ViT-B/16 + JBUOne)
- **Region visual teacher (distillation only)**: [SAM 2](https://github.com/facebookresearch/sam2) + [OpenCLIP ViT-L/14@336](https://github.com/mlfoundations/open_clip)

### 2. Verify Core Invariants (CPU, No GPU Required)
```bash
python -m unittest discover -s tests -v
python scripts/replay_scale_ablation.py
```

### 3. Download Pretrained 3D Student Checkpoints (`v1.0.0`)
The three independent-seed PTv3 student weights distilled label-free on 5 Birmingham blocks are hosted under [GitHub Releases `v1.0.0`](https://github.com/xiaohesohandsome/DA-OVMap/releases/tag/v1.0.0):

```bash
python scripts/download_checkpoints.py --out-dir checkpoints
```

| Checkpoint | Seed | Size | SHA-256 |
|---|---:|---:|---|
| `s2_feat_seed6400.pth` | 6400 | ~176 MiB | `864fcc94dd6e2bb789e4b52a8d7016c9086eebc26a3011eed10a75ac9cb53d85` |
| `s2_feat_seed6401.pth` | 6401 | ~176 MiB | `e6276bf9aed50f3d5c93d51b015ce9d24eb5c0d44152b00ece86eaf7443537ca` |
| `s2_feat_seed6402.pth` | 6402 | ~176 MiB | `3899604123189e2dd11204aabd2722da8c03507103727f0f34c571234deb1664` |

### 4. Target-Block Inference
```bash
# Dry-run Stage 1 density estimation & Poisson scale selection (CPU)
python scripts/run_inference.py --input /path/to/Area23.txt --dataset urbanbis --dry-run-projection

# Full Algorithm 1 open-vocabulary 3D mapping (GPU)
python scripts/run_inference.py \
  --input /path/to/Area23.txt \
  --dataset urbanbis \
  --ckpt-3d checkpoints/s2_feat_seed6400.pth \
  --text-emb assets/text_features_768d.npy \
  --segearth-repo /path/to/SegEarth-OV \
  --base-b 0.150 --sigma 20.0
```

---

## Datasets & Licensing Compliance

All benchmarks used in the paper are publicly available from their official repositories (please download directly from the original authors and adhere to each dataset's license):
- **SensatUrban** (Birmingham distillation & Cambridge test): https://github.com/QingyongHu/SensatUrban (`CC BY-NC-SA`)
- **UrbanBIS** (Lihu/Yuehai val & Longhua/Qingdao/Wuhu test): https://vcc.tech/UrbanBIS *(redistribution of raw or modified point clouds prohibited by the dataset authors)*
- **HRHD-HK** (Hong Kong val, HK-A, HK-B): https://github.com/maosuli/HRHD-HK
- **SUM-Parts** (Helsinki external test): https://huggingface.co/datasets/gwxgrxhyz/SUM-Parts (`CC BY-NC 4.0`)

> **Zero Third-Party Data Redistribution (see [NOTICE.md](NOTICE.md)):** This repository and its interactive HTML visualizer redistribute **zero** third-party 3D point cloud files (`.txt`, `.ply`, `.las`, `.bin`, `.dav`). Stage 0 and Stage 2 use strictly pre-rendered 2D qualitative illustrations (`docs/views/*.webp`, `docs/assets/*.webp`) accompanying Figs. 1, 3, and 6 of the manuscript; Stage 3 runs on an author-original `84,000`-point MIT procedural 3D urban block (`docs/webgl3d.js`); and Stage 0 includes an optional strictly browser-local `.txt`/`.ply` viewer for users who have downloaded datasets from their official portals.

---

## Citation

```bibtex
@article{he2026daovmap,
  title   = {Density-adaptive projection for open-vocabulary 3D mapping},
  author  = {He, Yiting and Fang, Yu and Wang, Xin and Chen, Yan},
  journal = {Neurocomputing},
  year    = {2026}
}
```
