"""Protocol constants, prompt templates, and benchmark class mappings for DA-OVMap."""
from __future__ import annotations

from dataclasses import dataclass

# Stage 1: Density-adaptive projection & zero-overwrite hole filling
CANDIDATE_SCALES_M: tuple[float, ...] = (0.10, 0.15, 0.20, 0.25, 0.35, 0.50)
PROBE_AZIMUTH_DEG: float = 0.0
PROBE_ELEVATION_DEG: float = 45.0
REF_GRID_H_M: float = 0.25
CLOSING_RADIUS_M: float = 1.0
TARGET_OCCUPANCY_ETA: float = 0.90
GLOBAL_VIEW_GSD_M: float = 0.25
LOCAL_TILE_OVERLAP_M: float = 4.0
DEFAULT_FILL_RADIUS_PX: int = 1
BG_RGB: tuple[int, int, int] = (123, 117, 104)

GLOBAL_ELEVATIONS_DEG: tuple[float, ...] = (30.0, 45.0, 60.0)
GLOBAL_AZIMUTHS_DEG: tuple[float, ...] = (0.0, 90.0, 180.0, 270.0)
LOCAL_OBLIQUE_ELEV_DEG: float = 45.0
LOCAL_OBLIQUE_AZIMUTHS_DEG: tuple[float, ...] = (0.0, 90.0, 180.0, 270.0)

# Stage 2: Offline dual-teacher 3D distillation
FINE_VOXEL_SIZE_M: float = 0.25
EMBED_DIM: int = 768
DISTILL_STEPS: int = 1800
KL_TEACHER_BETA: float = 1.5
KL_STUDENT_TAU: float = 100.0
VIS_LOSS_LAMBDA: float = 25.0
DISTILL_SEEDS: tuple[int, ...] = (6400, 6401, 6402)

# Stage 3: Score calibration & distance-adaptive uncovered-voxel fusion
MAP_VOXEL_SIZE_M: float = 0.50
CALIBRATION_TEMP_T: float = 0.02
CALIBRATION_INV_TEMP: float = 50.0  # 1 / T
VISIBLE_3D_ALPHA: float = 0.60
VISIBLE_2D_WEIGHT: float = 0.40
DISTANCE_SIGMA_M: float = 20.0

BASE_B_BY_BENCHMARK: dict[str, float] = {
    "urbanbis": 0.150,
    "hrhd_hk": 0.075,
    "cambridge": 0.100,
    "helsinki": 0.100,
    "shared": 0.100,
}

DISTANCE_BINS_M: tuple[tuple[str, float, float], ...] = (
    ("[0,2)", 0.0, 2.0),
    ("[2,5)", 2.0, 5.0),
    ("[5,15)", 5.0, 15.0),
    ("[15,+inf)", 15.0, float("inf")),
)

# 13-class SensatUrban training vocabulary and prompt templates
CLASSES_13: tuple[str, ...] = (
    "ground",
    "vegetation",
    "building",
    "wall",
    "bridge",
    "parking",
    "rail",
    "road",
    "street furniture",
    "car",
    "footpath",
    "bicycle",
    "water",
)

PROMPTS_13: tuple[str, ...] = (
    "ground surface",
    "vegetation such as grass, tree, or shrub",
    "building facade or building roof",
    "freestanding wall, fence, barrier, or retaining wall, not a building facade",
    "bridge structure",
    "parking area",
    "railway rail or railroad track",
    "traffic road or drivable street",
    "street furniture such as street lamp, traffic sign, bollard, bench, or trash bin",
    "car automobile vehicle",
    "footpath or pedestrian sidewalk",
    "bicycle",
    "water surface",
)

TEMPLATES_3: tuple[str, ...] = (
    "a photo of {}",
    "an aerial or oblique rendering of {}",
    "{} in an urban scene",
)

# Benchmark native & Common-5 class groupings over the 13 queries
URBAN_CLASSES7: tuple[str, ...] = ("ground", "vegetation", "water", "bridge", "vehicle", "boat", "building")
URBAN_GROUPS7: tuple[tuple[int, ...], ...] = ((0, 3, 5, 6, 7, 8, 10), (1,), (12,), (4,), (9, 11), (), (2,))
URBAN_SUPPORTED6: tuple[int, ...] = (0, 1, 2, 3, 4, 6)

HK7_NAMES: tuple[str, ...] = ("Building", "Vegetation", "Road", "Waterbody", "Facility", "Terrain", "Vehicle")
HK7_GROUPS: tuple[tuple[int, ...], ...] = ((2,), (1,), (5, 7, 10), (12,), (3, 4, 6, 8), (0,), (9, 11))

COMMON5_NAMES: tuple[str, ...] = ("Building", "Vegetation", "Ground", "Waterbody", "Vehicle")
COMMON5_GROUPS: tuple[tuple[int, ...], ...] = ((2,), (1,), (0, 5, 7, 10), (12,), (9, 11))

SENSAT13_GROUPS: tuple[tuple[int, ...], ...] = tuple((i,) for i in range(13))


@dataclass(frozen=True)
class DAOVMapProtocol:
    """Immutable hyperparameter configuration matching the published paper."""

    eta: float = TARGET_OCCUPANCY_ETA
    fill_radius_px: int = DEFAULT_FILL_RADIUS_PX
    fine_voxel_m: float = FINE_VOXEL_SIZE_M
    map_voxel_m: float = MAP_VOXEL_SIZE_M
    temperature_T: float = CALIBRATION_TEMP_T
    alpha: float = VISIBLE_3D_ALPHA
    base_b: float = 0.100
    sigma_m: float = DISTANCE_SIGMA_M
    candidate_scales_m: tuple[float, ...] = CANDIDATE_SCALES_M


DEFAULT_PROTOCOL = DAOVMapProtocol()
