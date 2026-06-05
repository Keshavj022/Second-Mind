"""Typed-ish data-access functions over the SQLite ``Database``.

Every function takes the ``Database`` instance explicitly (no globals) so the
repository is trivially testable. JSON columns are (de)serialized here so callers
work with plain Python dicts/lists.
"""

from __future__ import annotations

import json
import uuid
from datetime import UTC, datetime
from typing import Any

from app.db.connection import Database


def new_id(prefix: str = "") -> str:
    raw = uuid.uuid4().hex[:24]
    return f"{prefix}_{raw}" if prefix else raw


def utcnow_iso() -> str:
    return datetime.now(UTC).isoformat()


def _loads(val: Any, default: Any) -> Any:
    if val is None or val == "":
        return default
    if isinstance(val, (dict, list)):
        return val
    try:
        return json.loads(val)
    except (json.JSONDecodeError, TypeError):
        return default


# ---------------------------------------------------------------- users -----
async def ensure_user(db: Database, user_id: str) -> None:
    await db.execute(
        "INSERT OR IGNORE INTO users (id, created_at) VALUES (?, ?)",
        (user_id, utcnow_iso()),
    )


# ------------------------------------------------------------- mind maps -----
async def save_mind_map(
    db: Database,
    *,
    user_id: str,
    personality: dict[str, float],
    shadow_traits: list[str],
    values: list[dict[str, Any]],
    identity: dict[str, str],
    identity_embeddings: dict[str, list[float]] | None = None,
    demographics: dict[str, Any] | None = None,
) -> str:
    mind_map_id = new_id("mm")
    await db.execute(
        """
        INSERT INTO mind_maps
            (id, user_id, personality_json, shadow_traits_json, values_json,
             identity_json, identity_embeddings_json, demographics_json, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            mind_map_id,
            user_id,
            json.dumps(personality),
            json.dumps(shadow_traits),
            json.dumps(values),
            json.dumps(identity),
            json.dumps(identity_embeddings or {}),
            json.dumps(demographics or {}),
            utcnow_iso(),
        ),
    )
    return mind_map_id


def _hydrate_mind_map(row: dict) -> dict:
    return {
        "id": row["id"],
        "user_id": row["user_id"],
        "personality": _loads(row["personality_json"], {}),
        "shadow_traits": _loads(row["shadow_traits_json"], []),
        "values": _loads(row["values_json"], []),
        "identity": _loads(row["identity_json"], {}),
        "identity_embeddings": _loads(row.get("identity_embeddings_json"), {}),
        "demographics": _loads(row.get("demographics_json"), {}),
        "created_at": row["created_at"],
    }


async def get_latest_mind_map(db: Database, user_id: str) -> dict | None:
    row = await db.fetch_one(
        "SELECT * FROM mind_maps WHERE user_id = ? ORDER BY created_at DESC LIMIT 1",
        (user_id,),
    )
    return _hydrate_mind_map(row) if row else None


# --------------------------------------------------------------- thoughts ----
async def insert_thought(
    db: Database,
    *,
    user_id: str,
    content: str,
    witness_only: bool = False,
    mood_tag: str | None = None,
    classification: dict[str, Any] | None = None,
    embedding: list[float] | None = None,
) -> dict:
    thought_id = new_id("th")
    created_at = utcnow_iso()
    await db.execute(
        """
        INSERT INTO thoughts
            (id, user_id, content, witness_only, mood_tag, classification_json,
             embedding_json, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            thought_id,
            user_id,
            content,
            1 if witness_only else 0,
            mood_tag,
            json.dumps(classification) if classification is not None else None,
            json.dumps(embedding) if embedding is not None else None,
            created_at,
        ),
    )
    return {
        "id": thought_id,
        "user_id": user_id,
        "content": content,
        "witness_only": witness_only,
        "mood_tag": mood_tag,
        "classification": classification,
        "created_at": created_at,
    }


def _hydrate_thought(row: dict) -> dict:
    return {
        "id": row["id"],
        "user_id": row["user_id"],
        "content": row["content"],
        "witness_only": bool(row["witness_only"]),
        "mood_tag": row["mood_tag"],
        "classification": _loads(row.get("classification_json"), None),
        "created_at": row["created_at"],
    }


async def get_thought(db: Database, thought_id: str) -> dict | None:
    row = await db.fetch_one("SELECT * FROM thoughts WHERE id = ?", (thought_id,))
    return _hydrate_thought(row) if row else None


async def list_thoughts(
    db: Database, user_id: str, *, limit: int = 50, before: str | None = None
) -> list[dict]:
    if before:
        rows = await db.fetch_all(
            """SELECT * FROM thoughts WHERE user_id = ? AND created_at < ?
               ORDER BY created_at DESC LIMIT ?""",
            (user_id, before, limit),
        )
    else:
        rows = await db.fetch_all(
            "SELECT * FROM thoughts WHERE user_id = ? ORDER BY created_at DESC LIMIT ?",
            (user_id, limit),
        )
    return [_hydrate_thought(r) for r in rows]


# ------------------------------------------------------------- intentions ----
async def insert_intention(
    db: Database,
    *,
    user_id: str,
    intention: str,
    thought_id: str | None = None,
    domain: str | None = None,
) -> str:
    intention_id = new_id("int")
    await db.execute(
        """INSERT INTO intentions (id, thought_id, user_id, intention, domain, created_at)
           VALUES (?, ?, ?, ?, ?, ?)""",
        (intention_id, thought_id, user_id, intention, domain, utcnow_iso()),
    )
    return intention_id


async def list_intentions(db: Database, user_id: str, *, limit: int = 100) -> list[dict]:
    rows = await db.fetch_all(
        "SELECT * FROM intentions WHERE user_id = ? ORDER BY created_at DESC LIMIT ?",
        (user_id, limit),
    )
    return [dict(r) for r in rows]


# ------------------------------------------------------------ twin states ----
async def insert_twin_state(
    db: Database,
    *,
    user_id: str,
    twin_name: str,
    weight: float,
    momentum: float,
    todays_message: str,
    cited_row_ids: list[str],
    citations: list[dict[str, Any]],
    signal_counts: dict[str, int],
    synthesis_run_id: str | None,
    synthesized_at: str,
) -> str:
    state_id = new_id("ts")
    await db.execute(
        """
        INSERT INTO twin_states
            (id, user_id, twin_name, weight, momentum, todays_message,
             cited_row_ids_json, citations_json, signal_counts_json,
             synthesis_run_id, synthesized_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            state_id,
            user_id,
            twin_name,
            weight,
            momentum,
            todays_message,
            json.dumps(cited_row_ids),
            json.dumps(citations),
            json.dumps(signal_counts),
            synthesis_run_id,
            synthesized_at,
        ),
    )
    return state_id


def _hydrate_twin_state(row: dict) -> dict:
    return {
        "id": row["id"],
        "user_id": row["user_id"],
        "name": row["twin_name"],
        "weight": row["weight"],
        "momentum": row["momentum"],
        "todays_message": row["todays_message"],
        "cited_row_ids": _loads(row.get("cited_row_ids_json"), []),
        "citations": _loads(row.get("citations_json"), []),
        "signal_counts": _loads(row.get("signal_counts_json"), {}),
        "synthesis_run_id": row.get("synthesis_run_id"),
        "synthesized_at": row["synthesized_at"],
    }


async def latest_twin_state(db: Database, user_id: str, twin_name: str) -> dict | None:
    row = await db.fetch_one(
        """SELECT * FROM twin_states WHERE user_id = ? AND twin_name = ?
           ORDER BY synthesized_at DESC LIMIT 1""",
        (user_id, twin_name),
    )
    return _hydrate_twin_state(row) if row else None


async def twin_trajectory(
    db: Database, user_id: str, twin_name: str, *, limit: int = 7
) -> list[dict]:
    rows = await db.fetch_all(
        """SELECT * FROM twin_states WHERE user_id = ? AND twin_name = ?
           ORDER BY synthesized_at DESC LIMIT ?""",
        (user_id, twin_name, limit),
    )
    return [_hydrate_twin_state(r) for r in rows]


# ---------------------------------------------------------- synthesis runs ----
async def insert_synthesis_run(
    db: Database,
    *,
    user_id: str,
    window_start: str,
    window_end: str,
    queries: dict[str, Any],
    sources_used: list[str],
    evidence: dict[str, Any],
    duration_ms: int,
    error: str | None = None,
) -> str:
    run_id = new_id("run")
    await db.execute(
        """
        INSERT INTO synthesis_runs
            (id, user_id, window_start, window_end, queries_json, sources_used_json,
             evidence_json, duration_ms, error, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            run_id,
            user_id,
            window_start,
            window_end,
            json.dumps(queries),
            json.dumps(sources_used),
            json.dumps(evidence),
            duration_ms,
            error,
            utcnow_iso(),
        ),
    )
    return run_id


def _hydrate_run(row: dict) -> dict:
    return {
        "id": row["id"],
        "user_id": row["user_id"],
        "window_start": row["window_start"],
        "window_end": row["window_end"],
        "queries": _loads(row["queries_json"], {}),
        "sources_used": _loads(row["sources_used_json"], []),
        "evidence": _loads(row.get("evidence_json"), {}),
        "duration_ms": row["duration_ms"],
        "error": row["error"],
        "created_at": row["created_at"],
    }


async def get_synthesis_run(db: Database, run_id: str) -> dict | None:
    row = await db.fetch_one("SELECT * FROM synthesis_runs WHERE id = ?", (run_id,))
    return _hydrate_run(row) if row else None


async def list_synthesis_runs(db: Database, user_id: str, *, limit: int = 20) -> list[dict]:
    rows = await db.fetch_all(
        "SELECT * FROM synthesis_runs WHERE user_id = ? ORDER BY created_at DESC LIMIT ?",
        (user_id, limit),
    )
    return [_hydrate_run(r) for r in rows]


async def latest_synthesis_run(db: Database, user_id: str) -> dict | None:
    runs = await list_synthesis_runs(db, user_id, limit=1)
    return runs[0] if runs else None


# --------------------------------------------------------------- check-in ----
async def create_checkin_session(db: Database, user_id: str) -> str:
    session_id = new_id("ci")
    await db.execute(
        "INSERT INTO checkin_sessions (id, user_id, created_at) VALUES (?, ?, ?)",
        (session_id, user_id, utcnow_iso()),
    )
    return session_id


async def checkin_session_exists(db: Database, session_id: str) -> bool:
    row = await db.fetch_one("SELECT id FROM checkin_sessions WHERE id = ?", (session_id,))
    return row is not None


async def add_checkin_message(
    db: Database,
    *,
    session_id: str,
    role: str,
    content: str,
    cited_rows: list[dict[str, Any]] | None = None,
) -> str:
    msg_id = new_id("cm")
    await db.execute(
        """INSERT INTO checkin_messages (id, session_id, role, content, cited_rows_json, created_at)
           VALUES (?, ?, ?, ?, ?, ?)""",
        (msg_id, session_id, role, content, json.dumps(cited_rows or []), utcnow_iso()),
    )
    return msg_id


async def list_checkin_messages(db: Database, session_id: str) -> list[dict]:
    rows = await db.fetch_all(
        "SELECT * FROM checkin_messages WHERE session_id = ? ORDER BY created_at ASC",
        (session_id,),
    )
    return [
        {
            "id": r["id"],
            "role": r["role"],
            "content": r["content"],
            "cited_rows": _loads(r.get("cited_rows_json"), []),
            "created_at": r["created_at"],
        }
        for r in rows
    ]


# -------------------------------------------------- onboarding drafts -----
async def upsert_onboarding_draft(
    db: Database,
    *,
    user_id: str,
    personality: dict[str, float] | None = None,
    shadow_traits: list[str] | None = None,
    values: list[dict] | None = None,
    demographics: dict[str, Any] | None = None,
) -> None:
    existing = await db.fetch_one("SELECT * FROM onboarding_drafts WHERE user_id = ?", (user_id,))
    p = json.dumps(personality) if personality is not None else (existing["personality_json"] if existing else None)
    s = json.dumps(shadow_traits) if shadow_traits is not None else (existing["shadow_traits_json"] if existing else None)
    v = json.dumps(values) if values is not None else (existing["values_json"] if existing else None)
    d = json.dumps(demographics) if demographics is not None else (existing.get("demographics_json") if existing else None)
    await db.execute(
        """
        INSERT INTO onboarding_drafts (user_id, personality_json, shadow_traits_json, values_json, demographics_json, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(user_id) DO UPDATE SET
            personality_json=excluded.personality_json,
            shadow_traits_json=excluded.shadow_traits_json,
            values_json=excluded.values_json,
            demographics_json=excluded.demographics_json,
            updated_at=excluded.updated_at
        """,
        (user_id, p, s, v, d, utcnow_iso()),
    )


async def get_onboarding_draft(db: Database, user_id: str) -> dict:
    row = await db.fetch_one("SELECT * FROM onboarding_drafts WHERE user_id = ?", (user_id,))
    if not row:
        return {"personality": None, "shadow_traits": None, "values": None, "demographics": None}
    return {
        "personality": _loads(row.get("personality_json"), None),
        "shadow_traits": _loads(row.get("shadow_traits_json"), None),
        "values": _loads(row.get("values_json"), None),
        "demographics": _loads(row.get("demographics_json"), None),
    }


async def clear_onboarding_draft(db: Database, user_id: str) -> None:
    await db.execute("DELETE FROM onboarding_drafts WHERE user_id = ?", (user_id,))
