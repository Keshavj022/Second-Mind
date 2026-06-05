"""Onboarding API: personality test, values inventory, identity questions, mind map."""

from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status

from app.core import personality as P
from app.core import values as V
from app.core.mind_map import create_mind_map_from_identity
from app.db import repository as repo
from app.db.connection import Database
from app.deps import current_user_id, get_db, get_llm_optional
from app.models.personality import (
    DemographicsResult,
    DemographicsSubmission,
    IdentityResult,
    IdentitySubmission,
    MindMapOut,
    PersonalityItemsOut,
    PersonalityResult,
    PersonalitySubmission,
    ValueOut,
    ValuesItemsOut,
    ValuesResult,
    ValuesSubmission,
)

router = APIRouter(prefix="/onboarding", tags=["onboarding"])


def _age_from_dob(dob: str | None) -> int | None:
    """Whole years from a 'YYYY-MM-DD' DOB; None if missing/unparseable."""
    if not dob:
        return None
    try:
        d = date.fromisoformat(dob.strip()[:10])
    except (ValueError, AttributeError):
        return None
    today = date.today()
    age = today.year - d.year - ((today.month, today.day) < (d.month, d.day))
    return age if 0 <= age < 150 else None


def _mind_map_out(mm: dict) -> MindMapOut:
    return MindMapOut(
        id=mm["id"],
        personality=mm["personality"],
        shadow_traits=mm["shadow_traits"],
        values=[ValueOut(**v) for v in mm["values"]],
        identity=mm["identity"],
        demographics=mm.get("demographics") or {},
        created_at=mm["created_at"],
    )


@router.post("/demographics", response_model=DemographicsResult)
async def submit_demographics(
    body: DemographicsSubmission,
    db: Database = Depends(get_db),
    user_id: str = Depends(current_user_id),
) -> DemographicsResult:
    age = _age_from_dob(body.dob)
    demographics = {
        "name": body.name.strip(),
        "dob": body.dob,
        "age": age,
        "gender": body.gender,
        "occupation": body.occupation,
        "location": body.location,
    }
    await repo.ensure_user(db, user_id)
    await repo.upsert_onboarding_draft(db, user_id=user_id, demographics=demographics)
    return DemographicsResult(**demographics)


@router.get("/personality/items", response_model=PersonalityItemsOut)
async def personality_items() -> PersonalityItemsOut:
    return PersonalityItemsOut(scale_labels=P.SCALE_LABELS, stem=P.STEM, items=P.items_payload())


@router.post("/personality", response_model=PersonalityResult)
async def submit_personality(
    body: PersonalitySubmission,
    db: Database = Depends(get_db),
    user_id: str = Depends(current_user_id),
) -> PersonalityResult:
    responses = {r.item_id: r.value for r in body.responses}
    scores = P.score_personality(responses)
    shadow = P.derive_shadow_traits(scores)
    await repo.ensure_user(db, user_id)
    await repo.upsert_onboarding_draft(
        db, user_id=user_id, personality=scores, shadow_traits=shadow
    )
    return PersonalityResult(trait_scores=scores, shadow_traits=shadow)


@router.get("/values/items", response_model=ValuesItemsOut)
async def values_items() -> ValuesItemsOut:
    return ValuesItemsOut(items=V.items_payload())


@router.post("/values", response_model=ValuesResult)
async def submit_values(
    body: ValuesSubmission, db: Database = Depends(get_db), user_id: str = Depends(current_user_id)
) -> ValuesResult:
    ratings = {r.value_name: r.score for r in body.rankings}
    ranked = V.score_values(ratings)
    await repo.ensure_user(db, user_id)
    await repo.upsert_onboarding_draft(db, user_id=user_id, values=ranked)
    return ValuesResult(values=[ValueOut(**v) for v in ranked])


@router.post("/identity", response_model=IdentityResult)
async def submit_identity(
    body: IdentitySubmission,
    db: Database = Depends(get_db),
    user_id: str = Depends(current_user_id),
    llm=Depends(get_llm_optional),
) -> IdentityResult:
    mm = await create_mind_map_from_identity(
        db,
        llm,
        user_id=user_id,
        identity={"best": body.best, "present": body.present, "shadow": body.shadow},
    )
    return IdentityResult(mind_map_id=mm["id"])


@router.post("/complete", response_model=MindMapOut)
async def complete(
    db: Database = Depends(get_db), user_id: str = Depends(current_user_id)
) -> MindMapOut:
    mm = await repo.get_latest_mind_map(db, user_id)
    if mm is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Onboarding incomplete: submit identity first.",
        )
    return _mind_map_out(mm)


@router.get("/mind-map", response_model=MindMapOut)
async def get_mind_map(
    db: Database = Depends(get_db), user_id: str = Depends(current_user_id)
) -> MindMapOut:
    mm = await repo.get_latest_mind_map(db, user_id)
    if mm is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No mind map yet.")
    return _mind_map_out(mm)
