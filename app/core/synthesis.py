"""The daily synthesis pipeline — the heart of Second Mind.

For a time window (default: yesterday in the user's tz):
  1. refresh the `second_mind` Parquet export (so the SQLite-backed tables are current)
  2. ensure the `second_mind` Coral source is installed
  3. for each twin, dynamically assemble + run ONE cross-source SQL query (best-effort,
     degrading gracefully when a source is missing or a query errors)
  4. score each twin's weight DETERMINISTICALLY from the evidence rows' signal_kinds
  5. generate todays_message with the LLM (or a deterministic fallback), citing row ids
  6. persist TwinStates + a SynthesisRun (with the exact SQL that ran, for transparency)
"""

from __future__ import annotations

import time
from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING

from loguru import logger
from pydantic import BaseModel, Field

from app.config import Settings
from app.coral.query_builder import build_evidence_query, build_evidence_subqueries
from app.core.twins import TWIN_NAMES, compute_momentum
from app.db import repository as repo
from app.db.connection import Database
from app.llm import generate_pydantic
from app.llm.base import Message
from app.llm.prompts import (
    TWIN_SYSTEM_PROMPTS,
    TWIN_TEMPERATURE,
    build_twin_user_message,
    mind_map_summary,
)
from app.sources.registry import get_source
from app.sources.second_mind_export import export_second_mind

if TYPE_CHECKING:
    from app.coral.catalog import CatalogCache
    from app.coral.mcp_client import CoralClient
    from app.llm.base import LLMProvider

# RESEARCH: Coral 0.4.1 can raise "Invalid argument error: First offset N in Utf8 is
# smaller than last offset 0" when a UNION ALL branch over a file-backed Parquet source
# returns zero rows (an Arrow string-buffer concat bug). We keep the single combined
# cross-source query as the primary/transparency path, and fall back to running each
# source block independently + merging in Python (see _run_twin_query) so an empty
# branch never drops the other sources' signals. Revisit if a newer Coral fixes this.
# Sources the evidence templates may reference (gated by has_schema at runtime).
EVIDENCE_SOURCES = [
    "second_mind",
    "apple_health",
    "spotify",
    "strava",
    "github",
    "notion",
    "slack",
    "todoist",
    "cal",
    "hn",
    "gmail",
    "google_calendar",
    "youtube",
    "reddit",
]

# Deterministic signal weights: signal_kind -> (twin, points). The LLM never invents
# the weight; it only describes what is already true in the tally.
SIGNAL_WEIGHTS: dict[str, tuple[str, float]] = {
    # Best Self (alignment / follow-through)
    "workout_completed": ("best", 0.5),
    "sleep_aligned_with_intention": ("best", 0.6),
    "training_session": ("best", 0.5),
    "intention_stated": ("best", 0.15),
    "commit_made": ("best", 0.4),
    "journal_entry_written": ("best", 0.3),
    "task_completed_as_promised": ("best", 0.4),
    "meeting_kept": ("best", 0.3),
    "deep_work_block_held": ("best", 0.4),
    "wrote_publicly": ("best", 0.25),
    # Present Self (the mirror — observed volume)
    "thought_written": ("present", 0.3),
    "steps_recorded": ("present", 0.4),
    "sleep_recorded": ("present", 0.4),
    "tracks_played": ("present", 0.3),
    "email_volume": ("present", 0.25),
    "youtube_activity": ("present", 0.2),
    "reddit_posting": ("present", 0.25),
    "slack_presence": ("present", 0.2),
    # Shadow Self (drift)
    "sleep_below_intention": ("shadow", 0.6),
    "late_night_listening": ("shadow", 0.35),
    "intention_at_risk": ("shadow", 0.2),
    "late_night_reddit": ("shadow", 0.35),
    "youtube_consumption_drift": ("shadow", 0.3),
    "task_overdue": ("shadow", 0.3),
    "unread_email_drift": ("shadow", 0.2),
    "meeting_skipped": ("shadow", 0.3),
    "meeting_cancelled": ("shadow", 0.3),
}

# Divisor that normalizes a twin's summed raw points into [0,1]. Bumped from
# (best 2.0, present 1.5, shadow 2.0) because wiring many new sources means a single
# active day can now stack many more high-point signals; without a higher ceiling a
# twin would trivially saturate to 1.0. Tuned so a few aligned/drift signals still
# move the needle while a maximal day approaches but does not instantly peg 1.0.
SATURATION = {"best": 3.0, "present": 2.0, "shadow": 3.0}


class TwinMessage(BaseModel):
    message: str
    cited_row_ids: list[str] = Field(default_factory=list)
    confidence: float = 0.5


def _utc_window(settings: Settings, days_back: int = 1) -> tuple[str, str, str]:
    """Return (window_start, window_end, label) as UTC strings for `days_back` ago."""
    tz = settings.tzinfo
    now_local = datetime.now(tz)
    day = (now_local - timedelta(days=days_back)).date()
    start_local = datetime(day.year, day.month, day.day, 0, 0, 0, tzinfo=tz)
    end_local = datetime(day.year, day.month, day.day, 23, 59, 59, tzinfo=tz)
    ws = start_local.astimezone(UTC).strftime("%Y-%m-%d %H:%M:%S")
    we = end_local.astimezone(UTC).strftime("%Y-%m-%d %H:%M:%S")
    label = day.isoformat()
    return ws, we, label


def score_twin(twin: str, rows: list[dict]) -> tuple[float, dict[str, int]]:
    """Deterministic weight in [0,1] + per-signal counts for a twin's evidence rows."""
    raw = 0.0
    counts: dict[str, int] = {}
    for r in rows:
        sk = r.get("signal_kind")
        if not sk:
            continue
        counts[sk] = counts.get(sk, 0) + 1
        mapped = SIGNAL_WEIGHTS.get(sk)
        if mapped and mapped[0] == twin:
            raw += mapped[1]
    weight = min(1.0, raw / SATURATION.get(twin, 2.0)) if raw > 0 else 0.0
    return round(weight, 3), counts


def _fallback_message(twin: str, rows: list[dict], counts: dict[str, int]) -> tuple[str, list[str]]:
    """Deterministic message when no LLM is configured (keeps synthesis runnable)."""
    ids = [str(r.get("id")) for r in rows[:3] if r.get("id")]
    if not rows:
        msgs = {
            "best": "No aligned signals surfaced for this window yet. A small step today still counts.",
            "present": "No tracked activity surfaced for this window.",
            "shadow": "No drift signals surfaced for this window.",
        }
        return msgs[twin], []
    summary = "; ".join(f"{r.get('summary')}" for r in rows[:3] if r.get("summary"))
    prefix = {
        "best": "Aligned with what you said you wanted: ",
        "present": "What the window shows: ",
        "shadow": "Worth noticing: ",
    }[twin]
    return (prefix + summary)[:600], ids


def _citations(rows: list[dict], cited_ids: list[str]) -> list[dict]:
    by_id = {str(r.get("id")): r for r in rows}
    out: list[dict] = []
    chosen = cited_ids or [str(r.get("id")) for r in rows[:3] if r.get("id")]
    for rid in chosen:
        r = by_id.get(str(rid))
        if r:
            out.append(
                {
                    "source": r.get("source"),
                    "table": r.get("table_name"),
                    "row_id": str(rid),
                    "summary": r.get("summary"),
                    "signal_kind": r.get("signal_kind"),
                }
            )
    return out


async def ensure_internal_source(
    db: Database, coral: CoralClient, catalog: CatalogCache | None, settings: Settings
) -> bool:
    """Make sure `second_mind` (our Parquet export) is installed and queryable."""
    if await coral.has_schema("second_mind"):
        return True
    await export_second_mind(db, settings)
    spec = get_source("second_mind")
    if spec is None:
        return False
    from app.sources.installer import install_source

    rc, out = await install_source(settings, spec)
    if catalog is not None:
        await catalog.refresh()
    else:
        await coral.refresh_catalog()
    ok = await coral.has_schema("second_mind")
    if not ok:
        logger.warning("second_mind install rc={} out={}", rc, out.strip()[-300:])
    return ok


async def _run_twin_query(
    coral: CoralClient, twin: str, installed: set[str], ws: str, we: str
) -> tuple[str, list[dict], list[str], bool]:
    """Run a twin's evidence with a resilient ladder.

    1. Try the ONE combined cross-source query (the product thesis; this string is
       what we log for transparency).
    2. If Coral errors (e.g. the 0.4.1 empty-UNION-branch string-buffer bug), run the
       base + each source block as INDEPENDENT queries and merge their rows in Python,
       so a single bad/empty branch never drops the other sources' signals.

    Returns (sql_for_transparency, rows, sources_used, fallback_used).
    """
    combined_sql, used, satisfiable = build_evidence_query(
        twin, installed, window_start=ws, window_end=we
    )
    if not satisfiable:
        return combined_sql, [], used, False
    try:
        rows = await coral.sql(combined_sql)
        return combined_sql, rows, used, False
    except Exception as exc:
        logger.warning("twin {} combined query failed, falling back to per-source: {}", twin, exc)

    subqueries, _sat = build_evidence_subqueries(twin, installed, window_start=ws, window_end=we)
    merged: list[dict] = []
    used_sources: set[str] = set()
    for sources, sub_sql in subqueries:
        try:
            sub_rows = await coral.sql(sub_sql)
            merged.extend(sub_rows)
            if sub_rows:
                used_sources.update(sources)
        except Exception as exc:
            logger.warning("twin {} sub-query for {} failed: {}", twin, sources, exc)
    return combined_sql, merged, sorted(used_sources), True


async def run_synthesis(
    db: Database,
    coral: CoralClient,
    catalog: CatalogCache | None,
    llm: LLMProvider | None,
    settings: Settings,
    *,
    days_back: int = 1,
) -> dict:
    """Run one synthesis cycle and persist results. Returns the SynthesisRun dict."""
    started = time.monotonic()
    ws, we, label = _utc_window(settings, days_back=days_back)
    user_id = settings.user_id

    await export_second_mind(db, settings)
    await ensure_internal_source(db, coral, catalog, settings)

    installed: set[str] = set()
    for src in EVIDENCE_SOURCES:
        try:
            if await coral.has_schema(src):
                installed.add(src)
        except Exception:
            pass

    mm = await repo.get_latest_mind_map(db, user_id) or {}
    mm_summary = mind_map_summary(mm)

    queries: dict[str, dict] = {}
    evidence_by_twin: dict[str, list[dict]] = {}
    sources_used: set[str] = set()
    run_id = repo.new_id("run")

    for twin in TWIN_NAMES:
        q_started = time.monotonic()
        sql, rows, used, fallback = await _run_twin_query(coral, twin, installed, ws, we)
        duration_ms = int((time.monotonic() - q_started) * 1000)
        evidence_by_twin[twin] = rows
        sources_used.update(used)
        queries[twin] = {
            "twin": twin,
            "sql": sql,
            "row_count": len(rows),
            "duration_ms": duration_ms,
            "sources": used,
            "fallback": fallback,
        }

    for twin in TWIN_NAMES:
        rows = evidence_by_twin[twin]
        weight, counts = score_twin(twin, rows)
        prev = await repo.latest_twin_state(db, user_id, twin)
        momentum = compute_momentum(prev["weight"] if prev else None, weight)

        message = ""
        cited: list[str] = []
        if llm is not None and llm.is_configured() and rows:
            try:
                signal_summary = ", ".join(f"{k}={v}" for k, v in counts.items()) or "no signals"
                user_msg = build_twin_user_message(
                    twin=twin,
                    evidence_rows=rows,
                    window_label=label,
                    mind_map_summary=mm_summary or None,
                    signal_summary=signal_summary,
                )
                result = await generate_pydantic(
                    llm,
                    TWIN_SYSTEM_PROMPTS[twin],
                    [Message("user", user_msg)],
                    TwinMessage,
                    temperature=TWIN_TEMPERATURE.get(twin, 0.5),
                    max_tokens=400,
                )
                message, cited = result.message, result.cited_row_ids
            except Exception as exc:
                logger.warning("twin {} message generation failed: {}", twin, exc)
        if not message:
            message, cited = _fallback_message(twin, rows, counts)

        citations = _citations(rows, cited)
        await repo.insert_twin_state(
            db,
            user_id=user_id,
            twin_name=twin,
            weight=weight,
            momentum=momentum,
            todays_message=message,
            cited_row_ids=[str(c["row_id"]) for c in citations],
            citations=citations,
            signal_counts=counts,
            synthesis_run_id=run_id,
            synthesized_at=repo.utcnow_iso(),
        )

    duration_ms = int((time.monotonic() - started) * 1000)
    evidence_persisted = {t: rows[:40] for t, rows in evidence_by_twin.items()}
    await db.execute(
        """INSERT INTO synthesis_runs
           (id, user_id, window_start, window_end, queries_json, sources_used_json, evidence_json, duration_ms, error, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (
            run_id,
            user_id,
            ws,
            we,
            __import__("json").dumps(queries),
            __import__("json").dumps(sorted(sources_used)),
            __import__("json").dumps(evidence_persisted),
            duration_ms,
            None,
            repo.utcnow_iso(),
        ),
    )
    # refresh the export so twin_states are reflected in second_mind
    await export_second_mind(db, settings)
    run = await repo.get_synthesis_run(db, run_id)
    logger.info("synthesis {} done in {}ms, sources={}", run_id, duration_ms, sorted(sources_used))
    return run or {"id": run_id}
