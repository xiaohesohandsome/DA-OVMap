"""Stage 2: Label-free dual-teacher 3D distillation for unobserved points."""

from .losses import (
    aggregate_margin_weighted_teacher,
    compute_inv_freq_weights,
    dual_teacher_distillation_loss,
    standard3d_augment,
    standardize_teacher_logits,
)
from .model import (
    build_ptv3_open_vocab_student,
    compute_fine_voxel_inputs,
    estimate_surface_normals,
    predict_3d_scores,
    quantize_unique_voxels,
)

__all__ = [
    "aggregate_margin_weighted_teacher",
    "build_ptv3_open_vocab_student",
    "compute_fine_voxel_inputs",
    "compute_inv_freq_weights",
    "dual_teacher_distillation_loss",
    "estimate_surface_normals",
    "predict_3d_scores",
    "quantize_unique_voxels",
    "standard3d_augment",
    "standardize_teacher_logits",
]
