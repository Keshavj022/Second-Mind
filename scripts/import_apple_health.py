#!/usr/bin/env python3
"""CLI: parse an Apple Health export.zip into Parquet for the Coral apple_health source.

Usage:
    python scripts/import_apple_health.py /path/to/export.zip [--out data/apple_health]
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.sources.apple_health_import import import_zip_path


def main() -> int:
    ap = argparse.ArgumentParser(description="Import Apple Health export.zip -> Parquet")
    ap.add_argument("zip_path", help="Path to export.zip from the Health app")
    ap.add_argument("--out", default="data/apple_health", help="Output Parquet directory")
    args = ap.parse_args()
    summary = import_zip_path(args.zip_path, args.out)
    print("Imported Apple Health records:")
    for table, count in summary.items():
        print(f"  {table:16s} {count:>8d}")
    print(f"\nParquet written under: {args.out}")
    print("Now install/refresh the Coral source:")
    print("  coral source add --file coral-specs/apple_health/manifest.yaml  (path-substituted by the app)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
