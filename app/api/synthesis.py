"""Synthesis API: manual trigger + run inspection (transparency)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.config import Settings
from app.core.synthesis import run_synthesis
from app.db import repository as repo
from app.db.connection import Database
from app.deps import (
    current_user_id,
    get_catalog_optional,
    get_coral,
    get_db,
    get_llm_optional,
    settings_dep,
)
from app.models.synthesis import RunSummary, RunTriggerResult, SynthesisRunOut, TwinQueryInfo

router = APIRouter(prefix="/synthesis", tags=["synthesis"])


def _run_out(run: dict) -> SynthesisRunOut:
    queries = {k: TwinQueryInfo(**v) for k, v in (run.get("queries") or {}).items()}
    return SynthesisRunOut(
        id=run["id"],
        window_start=run["window_start"],
        window_end=run["window_end"],
        sources_used=run.get("sources_used", []),
        queries=queries,
        duration_ms=run.get("duration_ms", 0),
        error=run.get("error"),
        created_at=run["created_at"],
    )


@router.post("/run", response_model=RunTriggerResult)
async def trigger_run(
    days_back: int = 1,
    db: Database = Depends(get_db),
    coral=Depends(get_coral),
    catalog=Depends(get_catalog_optional),
    llm=Depends(get_llm_optional),
    settings: Settings = Depends(settings_dep),
) -> RunTriggerResult:
    run = await run_synthesis(db, coral, catalog, llm, settings, days_back=days_back)
    return RunTriggerResult(run_id=run["id"], status="completed")


@router.get("/runs", response_model=list[RunSummary])
async def list_runs(
    limit: int = 20, db: Database = Depends(get_db), user_id: str = Depends(current_user_id)
) -> list[RunSummary]:
    runs = await repo.list_synthesis_runs(db, user_id, limit=min(limit, 100))
    return [
        RunSummary(
            id=r["id"],
            window_start=r["window_start"],
            window_end=r["window_end"],
            sources_used=r.get("sources_used", []),
            duration_ms=r.get("duration_ms", 0),
            error=r.get("error"),
            created_at=r["created_at"],
        )
        for r in runs
    ]


@router.get("/runs/{run_id}", response_model=SynthesisRunOut)
async def get_run(run_id: str, db: Database = Depends(get_db)) -> SynthesisRunOut:
    run = await repo.get_synthesis_run(db, run_id)
    if run is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Run not found")
    return _run_out(run)
