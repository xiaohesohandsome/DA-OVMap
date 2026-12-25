"""PTv3 open-vocabulary 3D student backbone and fine-voxel preprocessing (Eq. 6)."""
from __future__ import annotations

from typing import Any

import numpy as np

try:
    from scipy.spatial import cKDTree as _cKDTree
except ImportError:
    _cKDTree = None

from ..config import EMBED_DIM, FINE_VOXEL_SIZE_M


def quantize_unique_voxels(grid_i32: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """FNV-1a voxel deduplication returning (unique_coords, unique_indices, point_to_voxel)."""
    values = np.asarray(grid_i32, dtype=np.uint64)
    keys = np.full(values.shape[0], np.uint64(14695981039346656037), dtype=np.uint64)
    for col in range(3):
        keys *= np.uint64(1099511628211)
        keys = np.bitwise_xor(keys, values[:, col])
    _, unique_idx, inverse = np.unique(keys, return_index=True, return_inverse=True)
    return grid_i32[unique_idx], unique_idx.astype(np.int64), inverse.astype(np.int32)


def estimate_surface_normals(xyz: np.ndarray, k_neighbors: int = 16) -> np.ndarray:
    """Estimate upward-oriented unit surface normals via local PCA."""
    n = len(xyz)
    if n < 3:
        normals = np.zeros((n, 3), dtype=np.float32)
        normals[:, 2] = 1.0
        return normals
    k = min(k_neighbors, n)
    if _cKDTree is not None:
        tree = _cKDTree(xyz)
        _, indices = tree.query(xyz, k=k, workers=-1)
    else:
        dists = np.sum((xyz[:, None, :] - xyz[None, :, :]) ** 2, axis=-1)
        indices = np.argpartition(dists, kth=k - 1, axis=1)[:, :k]
    if indices.ndim == 1:
        indices = indices[:, None]
    neighborhood = xyz[indices]
    centered = neighborhood - neighborhood.mean(axis=1, keepdims=True)
    cov = np.einsum("nki,nkj->nij", centered, centered) / max(k - 1, 1)
    _, vecs = np.linalg.eigh(cov)
    normals = vecs[:, :, 0].astype(np.float32)
    normals[normals[:, 2] < 0] *= -1.0
    norms = np.linalg.norm(normals, axis=1, keepdims=True)
    normals /= np.maximum(norms, np.float32(1e-6))
    return normals


def compute_fine_voxel_inputs(
    xyz: np.ndarray,
    rgb_u8: np.ndarray,
    voxel_size_m: float = FINE_VOXEL_SIZE_M,
) -> dict[str, np.ndarray]:
    """Quantize colored point cloud onto 0.25 m fine voxels and build 7-channel PTv3 inputs."""
    origin = xyz.min(axis=0, keepdims=True)
    discrete = np.floor((xyz - origin) / np.float32(voxel_size_m)).astype(np.int32)
    coords, uniq_idx, inverse = quantize_unique_voxels(discrete)
    xyz_vox = (xyz[uniq_idx] - origin).astype(np.float32)
    rgb_norm = rgb_u8[uniq_idx].astype(np.float32) / np.float32(127.5) - np.float32(1.0)
    normals = estimate_surface_normals(xyz_vox)
    h_scale = max(float(np.percentile(xyz_vox[:, 2], 95)), 1.0)
    rel_height = xyz_vox[:, 2:3] / np.float32(h_scale)
    feat_7ch = np.concatenate((rgb_norm, rel_height, normals), axis=1).astype(np.float32)
    return {
        "grid_coord": coords - coords.min(axis=0, keepdims=True),
        "coord": xyz_vox,
        "feat": feat_7ch,
        "rgb": rgb_norm,
        "normals": normals,
        "unique_indices": uniq_idx,
        "point_to_fine_voxel": inverse,
    }


def build_ptv3_open_vocab_student(embed_dim: int = EMBED_DIM, device: str = "cuda") -> tuple[Any, Any]:
    """Construct PTv3 backbone (7 input channels) + Linear(64, D) open-vocabulary head."""
    import torch.nn as nn

    try:
        from PointTransformerV3.model import PointTransformerV3
    except ImportError as exc:
        raise ImportError(
            "PointTransformerV3 package not found. Clone Pointcept/PointTransformerV3 and add it to PYTHONPATH."
        ) from exc

    backbone = PointTransformerV3(
        in_channels=7,
        enable_flash=False,
        enable_rpe=False,
        upcast_attention=True,
        upcast_softmax=True,
        enc_patch_size=(128, 128, 128, 128, 128),
        dec_patch_size=(128, 128, 128, 128),
    ).to(device)
    head = nn.Linear(64, embed_dim).to(device)
    return backbone, head


def predict_3d_scores(
    voxel_embeddings: np.ndarray,
    text_embeddings: np.ndarray,
    point_to_fine_voxel: np.ndarray,
) -> np.ndarray:
    """Compute per-point open-vocabulary 3D cosine scores s^3_{ik} = f_{a(i)}^T t^3(q_k) (Eq. 6)."""
    f_norm = voxel_embeddings.astype(np.float32, copy=False)
    f_norm = f_norm / np.maximum(np.linalg.norm(f_norm, axis=1, keepdims=True), np.float32(1e-8))
    t_norm = text_embeddings.astype(np.float32, copy=False)
    t_norm = t_norm / np.maximum(np.linalg.norm(t_norm, axis=1, keepdims=True), np.float32(1e-8))
    vox_scores = f_norm @ t_norm.T
    return vox_scores[point_to_fine_voxel]
