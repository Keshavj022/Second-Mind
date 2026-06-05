"""Parse an Apple Health ``export.zip`` (export.xml) into per-record-type Parquet.

Stream-parses the XML (iterparse, for multi-hundred-MB files) and writes one Parquet
directory per record type under ``HEALTH_PARQUET_DIR/<table>/records.parquet``. Column
shapes match coral-specs/apple_health/manifest.yaml exactly. Timestamps are tz-naive UTC.
"""

from __future__ import annotations

import io
import zipfile
from datetime import UTC, datetime
from pathlib import Path
from typing import Any
from xml.etree import ElementTree as ET

import pyarrow as pa
import pyarrow.parquet as pq

QUANTITY_TYPES = {
    "HKQuantityTypeIdentifierStepCount": "steps",
    "HKQuantityTypeIdentifierHeartRate": "heart_rate",
    "HKQuantityTypeIdentifierActiveEnergyBurned": "active_energy",
}
SLEEP_TYPE = "HKCategoryTypeIdentifierSleepAnalysis"
MINDFUL_TYPE = "HKCategoryTypeIdentifierMindfulSession"

_TS = pa.timestamp("us")

SCHEMAS: dict[str, pa.Schema] = {
    "steps": pa.schema(
        [
            ("start_date", _TS),
            ("end_date", _TS),
            ("value", pa.float64()),
            ("source_name", pa.string()),
        ]
    ),
    "heart_rate": pa.schema(
        [
            ("start_date", _TS),
            ("end_date", _TS),
            ("value", pa.float64()),
            ("source_name", pa.string()),
        ]
    ),
    "active_energy": pa.schema(
        [
            ("start_date", _TS),
            ("end_date", _TS),
            ("value", pa.float64()),
            ("unit", pa.string()),
            ("source_name", pa.string()),
        ]
    ),
    "sleep": pa.schema(
        [
            ("start_date", _TS),
            ("end_date", _TS),
            ("value", pa.string()),
            ("source_name", pa.string()),
            ("duration_minutes", pa.float64()),
        ]
    ),
    "mindful_minutes": pa.schema(
        [
            ("start_date", _TS),
            ("end_date", _TS),
            ("duration_minutes", pa.float64()),
            ("source_name", pa.string()),
        ]
    ),
    "workouts": pa.schema(
        [
            ("workout_type", pa.string()),
            ("start_date", _TS),
            ("end_date", _TS),
            ("duration_minutes", pa.float64()),
            ("total_distance", pa.float64()),
            ("total_energy_burned", pa.float64()),
            ("source_name", pa.string()),
        ]
    ),
}

ALL_TABLES = list(SCHEMAS.keys())


def _parse_dt(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        dt = datetime.strptime(value, "%Y-%m-%d %H:%M:%S %z")
    except ValueError:
        try:
            dt = datetime.fromisoformat(value)
        except ValueError:
            return None
    if dt.tzinfo is not None:
        dt = dt.astimezone(UTC).replace(tzinfo=None)
    return dt


def _to_float(value: str | None) -> float | None:
    if value is None or value == "":
        return None
    try:
        return float(value)
    except ValueError:
        return None


def _minutes(start: datetime | None, end: datetime | None) -> float | None:
    if start and end:
        return round((end - start).total_seconds() / 60.0, 3)
    return None


def parse_export_xml(xml_source: Any) -> dict[str, list[dict]]:
    rows: dict[str, list[dict]] = {t: [] for t in ALL_TABLES}
    for _event, elem in ET.iterparse(xml_source, events=("end",)):
        tag = elem.tag
        if tag == "Record":
            rtype = elem.get("type")
            start = _parse_dt(elem.get("startDate"))
            end = _parse_dt(elem.get("endDate"))
            source = elem.get("sourceName")
            if rtype in QUANTITY_TYPES:
                table = QUANTITY_TYPES[rtype]
                row = {
                    "start_date": start,
                    "end_date": end,
                    "value": _to_float(elem.get("value")),
                    "source_name": source,
                }
                if table == "active_energy":
                    row["unit"] = elem.get("unit")
                rows[table].append(row)
            elif rtype == SLEEP_TYPE:
                rows["sleep"].append(
                    {
                        "start_date": start,
                        "end_date": end,
                        "value": elem.get("value"),
                        "source_name": source,
                        "duration_minutes": _minutes(start, end),
                    }
                )
            elif rtype == MINDFUL_TYPE:
                rows["mindful_minutes"].append(
                    {
                        "start_date": start,
                        "end_date": end,
                        "duration_minutes": _minutes(start, end),
                        "source_name": source,
                    }
                )
            elem.clear()
        elif tag == "Workout":
            start = _parse_dt(elem.get("startDate"))
            end = _parse_dt(elem.get("endDate"))
            dur = _to_float(elem.get("duration")) or _minutes(start, end)
            rows["workouts"].append(
                {
                    "workout_type": elem.get("workoutActivityType"),
                    "start_date": start,
                    "end_date": end,
                    "duration_minutes": dur,
                    "total_distance": _to_float(elem.get("totalDistance")),
                    "total_energy_burned": _to_float(elem.get("totalEnergyBurned")),
                    "source_name": elem.get("sourceName"),
                }
            )
            elem.clear()
    return rows


def _write_parquet(table: str, records: list[dict], out_dir: Path) -> int:
    schema = SCHEMAS[table]
    cols: dict[str, list] = {f.name: [] for f in schema}
    for r in records:
        for name in cols:
            cols[name].append(r.get(name))
    arr = pa.table(
        {name: pa.array(vals, type=schema.field(name).type) for name, vals in cols.items()},
        schema=schema,
    )
    tdir = out_dir / table
    tdir.mkdir(parents=True, exist_ok=True)
    pq.write_table(arr, tdir / "records.parquet")
    return len(records)


def write_tables(rows: dict[str, list[dict]], out_dir: Path) -> dict[str, int]:
    out_dir.mkdir(parents=True, exist_ok=True)
    return {table: _write_parquet(table, rows.get(table, []), out_dir) for table in ALL_TABLES}


def _find_export_xml(zf: zipfile.ZipFile) -> str:
    for name in zf.namelist():
        if name.endswith("export.xml") and "export_cda" not in name:
            return name
    raise ValueError("export.xml not found inside the zip")


def import_zip_bytes(data: bytes, out_dir: Path) -> dict[str, int]:
    with zipfile.ZipFile(io.BytesIO(data)) as zf, zf.open(_find_export_xml(zf)) as fh:
        rows = parse_export_xml(fh)
    return write_tables(rows, Path(out_dir))


def import_zip_path(zip_path: str | Path, out_dir: str | Path) -> dict[str, int]:
    with open(zip_path, "rb") as f:
        return import_zip_bytes(f.read(), Path(out_dir))
