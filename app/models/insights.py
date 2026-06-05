"""Transparency / insights wire models."""

from __future__ import annotations

from pydantic import BaseModel


class LastQueryInfo(BaseModel):
    twin: str
    sql: str
    row_count: int
    duration_ms: int
    sources: list[str] = []
    fallback: bool = False


class LastQueriesOut(BaseModel):
    run_id: str | None = None
    window_start: str | None = None
    window_end: str | None = None
    queries: list[LastQueryInfo] = []


class CatalogOut(BaseModel):
    schemas: dict[str, dict]


class SqlRequest(BaseModel):
    sql: str


class SqlResult(BaseModel):
    rows: list[dict]
    row_count: int


# ---- Today's dashboard metrics ----
class TodayMetric(BaseModel):
    key: str  # "sleep" | "screen" | "steps" | "energy" | "workouts"
    label: str
    value: float | None = None
    unit: str = ""
    display: str  # formatted for the pill, e.g. "7.4", "8,431", "—"
    source: str  # e.g. "apple_health"
    real: bool  # True = from the real uploaded export; False = seeded demo data


class TodayOut(BaseModel):
    date: str  # ISO local date
    metrics: list[TodayMetric] = []
    sources: list[str] = []
