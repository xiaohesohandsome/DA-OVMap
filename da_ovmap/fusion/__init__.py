"""Stage 3: Score calibration, voxel pooling, distance-adaptive fusion, and retrieval."""

from .distance_adaptive import (
    calibrate_softmax,
    complete_uncovered_voxels,
    compute_distance_adaptive_weights,
    compute_nearest_covered_geometry,
    fuse_visible_points,
    group_argmax,
    standardize_retrieval_scores,
    voxel_max_pool,
)

__all__ = [
    "calibrate_softmax",
    "complete_uncovered_voxels",
    "compute_distance_adaptive_weights",
    "compute_nearest_covered_geometry",
    "fuse_visible_points",
    "group_argmax",
    "standardize_retrieval_scores",
    "voxel_max_pool",
]
