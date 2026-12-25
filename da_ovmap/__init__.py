"""DA-OVMap: Density-adaptive projection for open-vocabulary 3D mapping."""

__version__ = "1.0.0"

from .config import (
    CANDIDATE_SCALES_M,
    CLASSES_13,
    COMMON5_GROUPS,
    COMMON5_NAMES,
    DEFAULT_PROTOCOL,
    HK7_GROUPS,
    HK7_NAMES,
    PROMPTS_13,
    TEMPLATES_3,
    URBAN_CLASSES7,
    URBAN_GROUPS7,
    URBAN_SUPPORTED6,
)
from .projection import (
    build_v68_view_schedule,
    camera_basis,
    estimate_effective_density,
    render_orthographic_zbuffer,
    select_adaptive_scale,
)
from .fusion import (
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
    "__version__",
    "CANDIDATE_SCALES_M",
    "CLASSES_13",
    "COMMON5_GROUPS",
    "COMMON5_NAMES",
    "DEFAULT_PROTOCOL",
    "HK7_GROUPS",
    "HK7_NAMES",
    "PROMPTS_13",
    "TEMPLATES_3",
    "URBAN_CLASSES7",
    "URBAN_GROUPS7",
    "URBAN_SUPPORTED6",
    "build_v68_view_schedule",
    "camera_basis",
    "estimate_effective_density",
    "render_orthographic_zbuffer",
    "select_adaptive_scale",
    "calibrate_softmax",
    "complete_uncovered_voxels",
    "compute_distance_adaptive_weights",
    "compute_nearest_covered_geometry",
    "fuse_visible_points",
    "group_argmax",
    "standardize_retrieval_scores",
    "voxel_max_pool",
]
