#!/usr/bin/env python3
"""Download and SHA-256 verify pretrained DA-OVMap PTv3 student checkpoints (Release v1.0.0)."""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
import sys
import urllib.request


ROOT = Path(__file__).resolve().parents[1]
PROTOCOL_JSON = ROOT / "configs" / "frozen_protocol.json"


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(8 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def download_file(url: str, dest: Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix(dest.suffix + ".part")
    print(f"[download] {url} -> {dest}")
    with urllib.request.urlopen(url) as resp, tmp.open("wb") as out:
        total = int(resp.headers.get("Content-Length", "0") or "0")
        done = 0
        while True:
            chunk = resp.read(1 << 20)
            if not chunk:
                break
            out.write(chunk)
            done += len(chunk)
            if total > 0:
                pct = 100.0 * done / total
                sys.stdout.write(f"\r  {done / (1 << 20):.1f} / {total / (1 << 20):.1f} MiB ({pct:.1f}%)")
                sys.stdout.flush()
    if total > 0:
        sys.stdout.write("\n")
    tmp.replace(dest)


def main() -> None:
    ap = argparse.ArgumentParser(description="Download DA-OVMap v1.0.0 pretrained checkpoints.")
    ap.add_argument("--out-dir", type=Path, default=ROOT / "checkpoints", help="Target directory for .pth files.")
    ap.add_argument(
        "--seeds",
        type=str,
        default="6400,6401,6402",
        help="Comma-separated seed checkpoints to fetch (subset of 6400,6401,6402).",
    )
    ap.add_argument("--verify-only", action="store_true", help="Only verify SHA-256 of existing local files.")
    args = ap.parse_args()

    cfg = json.loads(PROTOCOL_JSON.read_text(encoding="utf-8"))["checkpoints_v1_0_0"]
    base_url = cfg["base_url"].rstrip("/")
    files: dict[str, str] = cfg["files"]

    wanted = [f"s2_feat_seed{s.strip()}.pth" for s in args.seeds.split(",") if s.strip()]
    for fname in wanted:
        if fname not in files:
            raise ValueError(f"Unknown checkpoint {fname}; expected one of {list(files)}")
        expected_sha = files[fname]
        dest = args.out_dir / fname
        if dest.is_file():
            got = sha256_file(dest)
            if got == expected_sha:
                print(f"[OK] {fname} already verified (SHA-256={got[:16]}...)")
                continue
            if args.verify_only:
                raise RuntimeError(f"SHA-256 mismatch for {dest}: got {got}, expected {expected_sha}")
            print(f"[WARN] Re-downloading {fname} due to checksum mismatch...")
        elif args.verify_only:
            raise FileNotFoundError(f"Missing checkpoint: {dest}")

        download_file(f"{base_url}/{fname}", dest)
        got = sha256_file(dest)
        if got != expected_sha:
            raise RuntimeError(f"Downloaded {fname} failed SHA-256 check: got {got}, expected {expected_sha}")
        print(f"[VERIFIED] {fname} (SHA-256={got})")


if __name__ == "__main__":
    main()
