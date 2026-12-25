"""Strictly label-free point cloud readers and evaluation-only GT utilities."""
from __future__ import annotations

import hashlib
from pathlib import Path
from typing import Any

import numpy as np


PLY_TYPE_MAP: dict[str, tuple[str, int]] = {
    "char": ("i1", 1),
    "int8": ("i1", 1),
    "uchar": ("u1", 1),
    "uint8": ("u1", 1),
    "short": ("<i2", 2),
    "int16": ("<i2", 2),
    "ushort": ("<u2", 2),
    "uint16": ("<u2", 2),
    "int": ("<i4", 4),
    "int32": ("<i4", 4),
    "uint": ("<u4", 4),
    "uint32": ("<u4", 4),
    "float": ("<f4", 4),
    "float32": ("<f4", 4),
    "double": ("<f8", 8),
    "float64": ("<f8", 8),
}


def sha256_file(path: Path) -> str:
    """Compute hex SHA-256 checksum of a file."""
    h = hashlib.sha256()
    with Path(path).open("rb") as fh:
        for chunk in iter(lambda: fh.read(8 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def parse_ply_vertex_schema(path: Path) -> dict[str, Any]:
    """Parse binary_little_endian PLY header without reading vertex payload."""
    fmt = ""
    n_verts = 0
    props: list[tuple[str, str, str, int, int]] = []
    in_v = False
    off = 0
    with Path(path).open("rb") as f:
        while True:
            raw = f.readline()
            if not raw:
                raise ValueError(f"EOF before end_header in {path}")
            line = raw.strip()
            text = line.decode("ascii", errors="replace")
            if text.startswith("format "):
                fmt = text.split()[1]
            elif text.startswith("element "):
                parts = text.split()
                in_v = parts[1] == "vertex"
                if in_v:
                    n_verts = int(parts[2])
            elif in_v and text.startswith("property "):
                parts = text.split()
                if parts[1] == "list":
                    raise ValueError(f"Unsupported list property in vertex element: {text}")
                dtype_str, size = PLY_TYPE_MAP[parts[1]]
                props.append((parts[2], parts[1], dtype_str, off, size))
                off += size
            if line == b"end_header":
                header_end = f.tell()
                break
    return {
        "format": fmt,
        "n_vertices": n_verts,
        "properties": props,
        "itemsize": off,
        "header_end": header_end,
    }


def read_xyzrgb_label_free(dataset: str, path: Path) -> tuple[np.ndarray, np.ndarray]:
    """Read colored point cloud (XYZ float32, RGB uint8) without touching GT labels.

    Supports:
      - ``urbanbis``: ASCII .txt using columns 0..5 only.
      - ``hrhd_hk``: binary float64 PLY (subtracts float64 origin before float32 cast).
      - ``sensaturban``: 16-byte binary PLY (class byte unread).
      - ``sum_parts`` / ``ply``: generic binary_little_endian PLY reading x,y,z,red,green,blue only.
    """
    path = Path(path)
    ds = dataset.lower()
    if ds == "urbanbis":
        arr = np.loadtxt(path, usecols=(0, 1, 2, 3, 4, 5), dtype=np.float32, ndmin=2)
        xyz = np.ascontiguousarray(arr[:, :3], dtype=np.float32)
        rgb = np.clip(np.rint(arr[:, 3:6]), 0.0, 255.0).astype(np.uint8)
        return xyz, rgb

    schema = parse_ply_vertex_schema(path)
    if schema["format"] != "binary_little_endian":
        raise ValueError(f"Only binary_little_endian PLY is supported (got {schema['format']})")

    prop_map = {name: (dtype_str, offset) for name, _, dtype_str, offset, _ in schema["properties"]}
    r_key = "red" if "red" in prop_map else "r"
    g_key = "green" if "green" in prop_map else "g"
    b_key = "blue" if "blue" in prop_map else "b"
    required = ("x", "y", "z", r_key, g_key, b_key)
    for key in required:
        if key not in prop_map:
            raise KeyError(f"Missing required PLY property '{key}' in {path}")

    dt = np.dtype({
        "names": ["x", "y", "z", "red", "green", "blue"],
        "formats": [prop_map[k][0] for k in required],
        "offsets": [prop_map[k][1] for k in required],
        "itemsize": schema["itemsize"],
    })
    mm = np.memmap(path, mode="r", dtype=dt, offset=schema["header_end"], shape=(schema["n_vertices"],))

    # Subtract float64 origin prior to float32 conversion to preserve large UTM coordinates
    xyz64 = np.column_stack([mm["x"], mm["y"], mm["z"]]).astype(np.float64, copy=False)
    xyz = np.ascontiguousarray(xyz64 - xyz64.min(axis=0, keepdims=True), dtype=np.float32)

    if prop_map[r_key][0] == "u1":
        rgb = np.column_stack([mm["red"], mm["green"], mm["blue"]]).astype(np.uint8, copy=True)
    else:
        rgb64 = np.column_stack([mm["red"], mm["green"], mm["blue"]]).astype(np.float64, copy=False)
        if float(np.nanmax(rgb64)) <= 1.001 and float(np.nanmin(rgb64)) >= -0.001:
            rgb = np.clip(np.rint(rgb64 * 255.0), 0.0, 255.0).astype(np.uint8)
        else:
            rgb = np.clip(np.rint(rgb64), 0.0, 255.0).astype(np.uint8)
    del mm
    return xyz, rgb


def map_gt_to_common5(dataset: str, y_native: np.ndarray) -> np.ndarray:
    """Map dataset-native integer labels to the 5 shared Common-5 classes."""
    ds = dataset.lower()
    out = np.full(len(y_native), -1, dtype=np.int16)
    if ds == "urbanbis":
        out[y_native == 6] = 0  # Building
        out[y_native == 1] = 1  # Vegetation
        out[y_native == 0] = 2  # Ground
        out[y_native == 2] = 3  # Waterbody
        out[y_native == 4] = 4  # Vehicle
    elif ds == "hrhd_hk":
        out[y_native == 0] = 0
        out[y_native == 1] = 1
        out[(y_native == 2) | (y_native == 5)] = 2
        out[y_native == 3] = 3
        out[y_native == 6] = 4
    elif ds == "sensaturban":
        out[y_native == 2] = 0
        out[y_native == 1] = 1
        out[np.isin(y_native, (0, 5, 7, 10))] = 2
        out[y_native == 12] = 3
        out[np.isin(y_native, (9, 11))] = 4
    else:
        raise ValueError(f"Unsupported dataset for Common-5 mapping: {dataset}")
    return out
