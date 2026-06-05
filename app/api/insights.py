"""Transparency / insights API: surface the exact SQL that produced each insight."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.config import Settings
from app.db import repository as repo
from app.db.connection import Database
from app.deps import current_user_id, get_catalog, get_coral, get_db, settings_dep
from app.models.insights import (
    CatalogOut,
    LastQueriesOut,
    LastQueryInfo,
    SqlRequest,
    SqlResult,
    TodayMetric,
    TodayOut,
)

router = APIRouter(prefix="/insights", tags=["insights"])


def _aggregate_parquet(health_dir, table: str, value_col: str | None, date_col: str, agg: str):
    """Sum/count a parquet column over [today 00:00, now] in naive local time.

    Reads the Apple-Health-style parquet directly (no Coral dependency) so the
    dashboard works even if the Coral session is down. Returns None if no data.
    """
    import glob
    from datetime import datetime, time as dtime

    import pyarrow.parquet as pq

    files = glob.glob(str(health_dir / table / "*.parquet"))
    if not files:
        return None
    try:
        tbl = pq.read_table(files[0])
    except Exception:
        return None
    if tbl.num_rows == 0 or date_col not in tbl.column_names:
        return None

    now = datetime.now()
    start = datetime.combine(now.date(), dtime(0, 0))
    dates = tbl.column(date_col).to_pylist()
    vals = tbl.column(value_col).to_pylist() if value_col and value_col in tbl.column_names else None

    total = 0.0
    count = 0
    for i, d in enumerate(dates):
        if d is None:
            continue
        dd = d if isinstance(d, datetime) else None
        if dd is None:
            try:
                dd = datetime.fromisoformat(str(d)[:19])
            except ValueError:
                continue
        if dd.tzinfo is not None:
            dd = dd.replace(tzinfo=None)
        if start <= dd <= now:
            count += 1
            if vals is not None and vals[i] is not None:
                total += float(vals[i])
    if count == 0:
        return None
    return count if agg == "count" else total


@router.get("/last-queries", response_model=LastQueriesOut)
async def last_queries(
    db: Database = Depends(get_db), user_id: str = Depends(current_user_id)
) -> LastQueriesOut:
    run = await repo.latest_synthesis_run(db, user_id)
    if not run:
        return LastQueriesOut()
    queries = [LastQueryInfo(**q) for q in (run.get("queries") or {}).values()]
    return LastQueriesOut(
        run_id=run["id"],
        window_start=run["window_start"],
        window_end=run["window_end"],
        queries=queries,
    )


@router.get("/catalog", response_model=CatalogOut)
async def catalog_view(catalog=Depends(get_catalog), include_columns: bool = False) -> CatalogOut:
    data = await catalog.as_dict(include_columns=include_columns)
    return CatalogOut(schemas=data.get("schemas", {}))


@router.post("/sql", response_model=SqlResult)
async def debug_sql(
    body: SqlRequest, settings: Settings = Depends(settings_dep), coral=Depends(get_coral)
) -> SqlResult:
    if not settings.allow_debug_sql:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Debug SQL disabled. Start with ALLOW_DEBUG_SQL=true.",
        )
    rows = await coral.sql(body.sql)
    return SqlResult(rows=rows, row_count=len(rows))


@router.get("/today", response_model=TodayOut)
async def today_metrics(settings: Settings = Depends(settings_dep)) -> TodayOut:
    """Today's lived-behavior metrics for the dashboard, read straight from the
    Apple Health parquet (steps + energy are REAL from the uploaded export; sleep,
    screen, and workouts are seeded demo data). '—' when a metric has no data."""
    from datetime import date as _date

    health = settings.health_parquet_path
    steps = _aggregate_parquet(health, "steps", "value", "start_date", "sum")
    energy = _aggregate_parquet(health, "active_energy", "value", "start_date", "sum")
    sleep_min = _aggregate_parquet(health, "sleep", "duration_minutes", "end_date", "sum")
    screen_min = _aggregate_parquet(health, "screen_time", "duration_minutes", "start_date", "sum")
    workouts = _aggregate_parquet(health, "workouts", None, "start_date", "count")

    def fmt_int(v: float | None) -> str:
        return f"{int(round(v)):,}" if v is not None else "—"

    def fmt_h(v: float | None) -> str:
        return f"{v:.1f}" if v is not None else "—"

    sleep_h = (sleep_min / 60.0) if sleep_min is not None else None
    screen_h = (screen_min / 60.0) if screen_min is not None else None

    metrics = [
        TodayMetric(key="sleep", label="Sleep", value=round(sleep_h, 1) if sleep_h is not None else None,
                    unit="h", display=fmt_h(sleep_h), source="apple_health", real=False),
        TodayMetric(key="screen", label="Screen", value=round(screen_h, 1) if screen_h is not None else None,
                    unit="h", display=fmt_h(screen_h), source="apple_health", real=False),
        TodayMetric(key="steps", label="Steps", value=round(steps) if steps is not None else None,
                    unit="", display=fmt_int(steps), source="apple_health", real=True),
        TodayMetric(key="energy", label="Energy", value=round(energy) if energy is not None else None,
                    unit="kcal", display=fmt_int(energy), source="apple_health", real=True),
        TodayMetric(key="workouts", label="Workouts", value=float(workouts) if workouts is not None else None,
                    unit="", display=(str(int(workouts)) if workouts is not None else "—"),
                    source="apple_health", real=False),
    ]
    return TodayOut(date=_date.today().isoformat(), metrics=metrics, sources=["apple_health"])
