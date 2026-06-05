"""Assemble onboarding answers (personality + values + identity) into a MindMap."""

from __future__ import annotations

from typing import TYPE_CHECKING

from loguru import logger

from app.db import repository as repo
from app.db.connection import Database

if TYPE_CHECKING:
    from app.llm.base import LLMProvider


async def embed_identity(
    llm: LLMProvider | None, identity: dict[str, str]
) -> dict[str, list[float]]:
    if llm is None or not llm.is_configured():
        return {}
    out: dict[str, list[float]] = {}
    for kind in ("best", "present", "shadow"):
        text = (identity.get(kind) or "").strip()
        if not text:
            continue
        try:
            out[kind] = await llm.embed(text)
        except Exception as exc:
            logger.warning("Identity embedding failed for {}: {}", kind, exc)
    return out


async def create_mind_map_from_identity(
    db: Database, llm: LLMProvider | None, *, user_id: str, identity: dict[str, str]
) -> dict:
    from app.core.personality import derive_shadow_traits, score_personality
    from app.core.values import score_values

    draft = await repo.get_onboarding_draft(db, user_id)
    personality = draft.get("personality") or score_personality({})
    shadow_traits = draft.get("shadow_traits")
    if shadow_traits is None:
        shadow_traits = derive_shadow_traits(personality)
    values = draft.get("values") or score_values({})
    demographics = draft.get("demographics") or {}
    embeddings = await embed_identity(llm, identity)
    await repo.ensure_user(db, user_id)
    await repo.save_mind_map(
        db,
        user_id=user_id,
        personality=personality,
        shadow_traits=shadow_traits,
        values=values,
        identity=identity,
        identity_embeddings=embeddings,
        demographics=demographics,
    )
    await repo.clear_onboarding_draft(db, user_id)
    mm = await repo.get_latest_mind_map(db, user_id)
    assert mm is not None
    return mm
