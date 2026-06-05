"""Daily check-in: a short conversation with the Best Self, grounded in real rows."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.db import repository as repo
from app.db.connection import Database
from app.deps import current_user_id, get_db, get_llm_optional
from app.llm import Message, generate_pydantic
from app.llm.prompts import CHECKIN_SYSTEM, format_evidence
from app.models.checkin import CheckinMessageIn, CheckinMessageOut, CheckinStart
from app.models.twin import Citation

router = APIRouter(prefix="/checkin", tags=["checkin"])


class _Reply(BaseModel):
    reply: str
    cited_row_ids: list[str] = Field(default_factory=list)


async def _recent_evidence(db: Database, user_id: str) -> list[dict]:
    run = await repo.latest_synthesis_run(db, user_id)
    if not run:
        return []
    ev = run.get("evidence") or {}
    rows: list[dict] = []
    for twin in ("best", "present", "shadow"):
        rows.extend(ev.get(twin, []) or [])
    # de-dup by id
    seen, uniq = set(), []
    for r in rows:
        rid = str(r.get("id"))
        if rid not in seen:
            seen.add(rid)
            uniq.append(r)
    return uniq[:40]


def _citations(rows: list[dict], ids: list[str]) -> list[Citation]:
    by_id = {str(r.get("id")): r for r in rows}
    return [
        Citation(
            source=by_id[i].get("source"),
            table=by_id[i].get("table_name"),
            row_id=i,
            summary=by_id[i].get("summary"),
            signal_kind=by_id[i].get("signal_kind"),
        )
        for i in ids
        if str(i) in by_id
    ]


@router.post("/start", response_model=CheckinStart)
async def start(
    db: Database = Depends(get_db),
    user_id: str = Depends(current_user_id),
    llm=Depends(get_llm_optional),
) -> CheckinStart:
    await repo.ensure_user(db, user_id)
    session_id = await repo.create_checkin_session(db, user_id)
    rows = await _recent_evidence(db, user_id)
    opening = "Hey — how are you arriving today? What's on your mind?"
    if llm is not None:
        try:
            sys = CHECKIN_SYSTEM + "\nThis is the opening line of the check-in."
            user = "Open the check-in.\n" + (
                format_evidence(rows) if rows else "(No recent evidence available.)"
            )
            res = await generate_pydantic(
                llm, sys, [Message("user", user)], _Reply, temperature=0.7, max_tokens=200
            )
            opening = res.reply or opening
        except Exception:
            pass
    await repo.add_checkin_message(db, session_id=session_id, role="twin", content=opening)
    return CheckinStart(session_id=session_id, opening_message=opening)


@router.post("/{session_id}/message", response_model=CheckinMessageOut)
async def message(
    session_id: str,
    body: CheckinMessageIn,
    db: Database = Depends(get_db),
    user_id: str = Depends(current_user_id),
    llm=Depends(get_llm_optional),
) -> CheckinMessageOut:
    if not await repo.checkin_session_exists(db, session_id):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Unknown check-in session"
        )
    await repo.add_checkin_message(db, session_id=session_id, role="user", content=body.text)
    rows = await _recent_evidence(db, user_id)
    history = await repo.list_checkin_messages(db, session_id)

    reply_text = "I'm here. Tell me more."
    cited: list[str] = []
    if llm is not None:
        msgs = [Message("model" if m["role"] == "twin" else "user", m["content"]) for m in history]
        msgs.insert(
            0,
            Message(
                "user",
                "Recent evidence to ground in:\n" + (format_evidence(rows) if rows else "(none)"),
            ),
        )
        try:
            res = await generate_pydantic(
                llm, CHECKIN_SYSTEM, msgs, _Reply, temperature=0.7, max_tokens=350
            )
            reply_text, cited = res.reply or reply_text, res.cited_row_ids
        except Exception:
            pass
    citations = _citations(rows, cited)
    await repo.add_checkin_message(
        db,
        session_id=session_id,
        role="twin",
        content=reply_text,
        cited_rows=[c.model_dump() for c in citations],
    )
    return CheckinMessageOut(reply=reply_text, cited_rows=citations)
