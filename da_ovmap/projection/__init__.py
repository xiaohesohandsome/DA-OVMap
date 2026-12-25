"""Stage 1: Density-adaptive projection and zero-overwrite hole filling."""

from .density import (
    build_v68_view_schedule,
    camera_basis,
    compute_silhouette_closed_no_fill,
    estimate_effective_density,
    poisson_expected_occupancy,
    select_adaptive_scale,
)
from .zbuffer import accumulate_2d_scores, render_orthographic_zbuffer

__all__ = [
    "accumulate_2d_scores",
    "build_v68_view_schedule",
    "camera_basis",
    "compute_silhouette_closed_no_fill",
    "estimate_effective_density",
    "poisson_expected_occupancy",
    "render_orthographic_zbuffer",
    "select_adaptive_scale",
]
