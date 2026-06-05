#!/usr/bin/env python3
"""Seed realistic DEMO health data for the hackathon: sleep, workouts, and screen
time for the last 7 days (including today / last night).

Steps + active energy come from the REAL uploaded Apple Health export and are left
untouched. The seeded files are written with source_name "SecondMind Demo Seed" so
it's obvious they're synthetic. Idempotent — overwrites the seeded files each run.

Run from the repo root:  python scripts/seed_demo_health.py
"""

from __future__ import annotations

import glob
import os
from datetime import datetime, time, timedelta

import pyarrow as pa
import pyarrow.parquet as pq

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
HEALTH = os.path.join(ROOT, "data", "apple_health")
SEED_SRC = "SecondMind Demo Seed"
DAYS = 7

TS = pa.timestamp("us")


def _schema(table: str, fallback: pa.Schema) -> pa.Schema:
    """Reuse the existing parquet schema (so Coral keeps reading it); else fallback."""
    files = glob.glob(os.path.join(HEALTH, table, "*.parquet"))
    if files:
        try:
            return pq.read_schema(files[0])
        except Exception:
            pass
    return fallback


def _write(table: str, rows: list[dict], schema: pa.Schema) -> None:
    d = os.path.join(HEALTH, table)
    os.makedirs(d, exist_ok=True)
    tbl = pa.Table.from_pylist(rows, schema=schema)
    pq.write_table(tbl, os.path.join(d, "records.parquet"))
    print(f"  {table}: wrote {len(rows)} rows")


def main() -> None:
    now = datetime.now()
    midnight = datetime.combine(now.date(), time(0, 0))
    print(f"Seeding demo health data into {HEALTH} (today = {now.date()})")

    # --- Sleep: one asleep block per night for the last 7 nights. The most recent
    #     block ends this morning (~06:30), so it counts as "last night / today". ---
    sleep_schema = _schema(
        "sleep",
        pa.schema(
            [
                ("start_date", TS),
                ("end_date", TS),
                ("value", pa.string()),
                ("source_name", pa.string()),
                ("duration_minutes", pa.float64()),
            ]
        ),
    )
    hours = [7.3, 6.1, 7.8, 5.9, 7.0, 6.7, 7.4]  # index 0 = last night
    sleep_rows = []
    for i in range(DAYS):
        wake = midnight - timedelta(days=i) + timedelta(hours=6, minutes=30)
        dur = hours[i % len(hours)]
        start = wake - timedelta(hours=dur)
        sleep_rows.append(
            {
                "start_date": start,
                "end_date": wake,
                "value": "HKCategoryValueSleepAnalysisAsleepUnspecified",
                "source_name": SEED_SRC,
                "duration_minutes": round(dur * 60, 1),
            }
        )
    _write("sleep", sleep_rows, sleep_schema)

    # --- Workouts: a few across the week, including one this morning. ---
    workout_schema = _schema(
        "workouts",
        pa.schema(
            [
                ("workout_type", pa.string()),
                ("start_date", TS),
                ("end_date", TS),
                ("duration_minutes", pa.float64()),
                ("total_distance", pa.float64()),
                ("total_energy_burned", pa.float64()),
                ("source_name", pa.string()),
            ]
        ),
    )
    plan = [
        (0, "Running", 32.0, 5.4, 380.0),
        (2, "Walking", 46.0, 4.1, 210.0),
        (4, "TraditionalStrengthTraining", 41.0, 0.0, 290.0),
        (6, "Running", 28.0, 4.8, 340.0),
    ]
    workout_rows = []
    for days_ago, wtype, mins, dist_km, kcal in plan:
        start = midnight - timedelta(days=days_ago) + timedelta(hours=7)
        workout_rows.append(
            {
                "workout_type": wtype,
                "start_date": start,
                "end_date": start + timedelta(minutes=mins),
                "duration_minutes": mins,
                "total_distance": dist_km * 1000.0,
                "total_energy_burned": kcal,
                "source_name": SEED_SRC,
            }
        )
    _write("workouts", workout_rows, workout_schema)

    # --- Screen time: a daytime block per day (Apple Health has no screen time;
    #     this is a seeded source the /insights/today endpoint reads directly). ---
    screen_schema = pa.schema(
        [
            ("start_date", TS),
            ("end_date", TS),
            ("duration_minutes", pa.float64()),
            ("source_name", pa.string()),
        ]
    )
    screen_hours = [2.4, 3.1, 1.9, 4.0, 2.2, 2.8, 3.4]  # index 0 = today
    screen_rows = []
    for i in range(DAYS):
        start = midnight - timedelta(days=i) + timedelta(hours=8, minutes=30)
        dur = screen_hours[i % len(screen_hours)]
        screen_rows.append(
            {
                "start_date": start,
                "end_date": start + timedelta(hours=dur),
                "duration_minutes": round(dur * 60, 1),
                "source_name": SEED_SRC,
            }
        )
    _write("screen_time", screen_rows, screen_schema)

    print("Done. Steps + active energy remain REAL (from the uploaded export).")


if __name__ == "__main__":
    main()
