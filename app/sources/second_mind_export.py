"""Export our SQLite tables to Parquet so Coral's `second_mind` file source is fresh.

The linchpin of the cross-source JOIN: once exported, synthesis can JOIN
``second_mind.thoughts``/``intentions``/``values`` against lived-behavior sources in one
Coral SQL statement. Runs debounced on thought capture and awaited before each synthesis.
"""

from __future__ import annotations

import asyncio
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import pyarrow as pa
import pyarrow.parquet as pq
from loguru import logger

from app.config import Settings
from app.db import repository as repo
from app.db.connection import Database

_TS = pa.timestamp("us")

SCHEMAS: dict[str, pa.Schema] = {
    "thoughts": pa.schema(
        [
            ("id", pa.string()),
            ("content", pa.string()),
            ("created_at", _TS),
            ("mood_tag", pa.string()),
            ("witness_only", pa.bool_()),
        ]
    ),
    "intentions": pa.schema(
        [
            ("id", pa.string()),
            ("thought_id", pa.string()),
            ("intention", pa.string()),
            ("domain", pa.string()),
            ("created_at", _TS),
        ]
    ),
    "values": pa.schema(
        [
            ("value_name", pa.string()),
            ("rank", pa.int64()),
            ("score", pa.float64()),
            ("description", pa.string()),
        ]
    ),
    "identity": pa.schema(
        [("identity_kind", pa.string()), ("content", pa.string()), ("created_at", _TS)]
    ),
    "personality": pa.schema(
        [("trait_name", pa.string()), ("score", pa.float64()), ("percentile", pa.float64())]
    ),
    "twin_states": pa.schema(
        [
            ("twin_name", pa.string()),
            ("weight", pa.float64()),
            ("momentum", pa.float64()),
            ("todays_message", pa.string()),
            ("synthesized_at", _TS),
        ]
    ),
}


def _ts(value: Any) -> datetime | None:
    if not value:
        return None
    if isinstance(value, datetime):
        dt = value
    else:
        try:
            dt = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
        except ValueError:
            return None
    if dt.tzinfo is not None:
        dt = dt.astimezone(UTC).replace(tzinfo=None)
    return dt


def _write(table: str, records: list[dict], out_dir: Path) -> int:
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
    pq.write_table(arr, tdir / "data.parquet")
    return len(records)


async def export_second_mind(db: Database, settings: Settings) -> dict[str, int]:
    user_id = settings.user_id
    out = settings.parquet_export_path
    out.mkdir(parents=True, exist_ok=True)
    summary: dict[str, int] = {}

    thoughts = await db.fetch_all(
        "SELECT id, content, created_at, mood_tag, witness_only FROM thoughts WHERE user_id = ?",
        (user_id,),
    )
    for t in thoughts:
        t["created_at"] = _ts(t["created_at"])
        t["witness_only"] = bool(t["witness_only"])
    summary["thoughts"] = _write("thoughts", thoughts, out)

    intentions = await db.fetch_all(
        "SELECT id, thought_id, intention, domain, created_at FROM intentions WHERE user_id = ?",
        (user_id,),
    )
    for i in intentions:
        i["created_at"] = _ts(i["created_at"])
    summary["intentions"] = _write("intentions", intentions, out)

    mm = await repo.get_latest_mind_map(db, user_id)
    values_rows: list[dict] = []
    identity_rows: list[dict] = []
    personality_rows: list[dict] = []
    if mm:
        for v in mm.get("values", []):
            values_rows.append(
                {
                    "value_name": v.get("value_name"),
                    "rank": v.get("rank"),
                    "score": float(v["score"]) if v.get("score") is not None else None,
                    "description": v.get("description"),
                }
            )
        created = _ts(mm.get("created_at"))
        for kind, content in (mm.get("identity") or {}).items():
            identity_rows.append({"identity_kind": kind, "content": content, "created_at": created})
        for trait, score in (mm.get("personality") or {}).items():
            personality_rows.append(
                {"trait_name": trait, "score": float(score), "percentile": float(score)}
            )
    summary["values"] = _write("values", values_rows, out)
    summary["identity"] = _write("identity", identity_rows, out)
    summary["personality"] = _write("personality", personality_rows, out)

    twin_rows: list[dict] = []
    for name in ("best", "present", "shadow"):
        st = await repo.latest_twin_state(db, user_id, name)
        if st:
            twin_rows.append(
                {
                    "twin_name": name,
                    "weight": float(st["weight"]),
                    "momentum": float(st["momentum"]),
                    "todays_message": st["todays_message"],
                    "synthesized_at": _ts(st["synthesized_at"]),
                }
            )
    summary["twin_states"] = _write("twin_states", twin_rows, out)
    logger.debug("second_mind export: {}", summary)
    return summary


_pending: dict[str, Any] = {"task": None}


def trigger_export(db: Database, settings: Settings, *, delay: float = 2.0) -> None:
    async def _run() -> None:
        try:
            await asyncio.sleep(delay)
            await export_second_mind(db, settings)
        except asyncio.CancelledError:
            pass
        except Exception as exc:
            logger.warning("second_mind export failed: {}", exc)

    task = _pending.get("task")
    if task is not None and not task.done():
        task.cancel()
    try:
        _pending["task"] = asyncio.create_task(_run())
    except RuntimeError:
        asyncio.run(export_second_mind(db, settings))
