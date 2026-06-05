"""Twin state API: current states + per-twin trajectory."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.db import repository as repo
from app.db.connection import Database
from app.deps import current_user_id, get_db
from app.models.twin import Citation, TrajectoryOut, TwinSnapshot, TwinsOut, TwinStateOut

router = APIRouter(prefix="/twins", tags=["twins"])
_VALID = {"best", "present", "shadow"}


def _to_out(st: dict) -> TwinStateOut:
    return TwinStateOut(
        name=st["name"],
        weight=st["weight"],
        momentum=st["momentum"],
        todays_message=st["todays_message"],
        cited_row_ids=st.get("cited_row_ids", []),
        citations=[Citation(**c) for c in st.get("citations", [])],
        signal_counts=st.get("signal_counts", {}),
        last_synthesized_at=st.get("synthesized_at"),
    )


@router.get("", response_model=TwinsOut)
async def get_twins(
    db: Database = Depends(get_db), user_id: str = Depends(current_user_id)
) -> TwinsOut:
    out = TwinsOut()
    for name in _VALID:
        st = await repo.latest_twin_state(db, user_id, name)
        if st:
            setattr(out, name, _to_out(st))
    return out


@router.get("/{name}", response_model=TwinStateOut)
async def get_twin(
    name: str, db: Database = Depends(get_db), user_id: str = Depends(current_user_id)
) -> TwinStateOut:
    if name not in _VALID:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Unknown twin")
    st = await repo.latest_twin_state(db, user_id, name)
    if st is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="No state yet; run synthesis."
        )
    return _to_out(st)


@router.get("/{name}/trajectory", response_model=TrajectoryOut)
async def get_trajectory(
    name: str,
    days: int = 7,
    db: Database = Depends(get_db),
    user_id: str = Depends(current_user_id),
) -> TrajectoryOut:
    if name not in _VALID:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Unknown twin")
    rows = await repo.twin_trajectory(db, user_id, name, limit=min(days, 60))
    snaps = [
        TwinSnapshot(weight=r["weight"], momentum=r["momentum"], synthesized_at=r["synthesized_at"])
        for r in rows
    ]
    snaps.reverse()
    return TrajectoryOut(name=name, snapshots=snaps)
