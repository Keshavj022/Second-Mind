"""Synthesis run wire models (incl. the transparency surface)."""

from __future__ import annotations

from pydantic import BaseModel


class TwinQueryInfo(BaseModel):
    twin: str
    sql: str
    row_count: int
    duration_ms: int
    sources: list[str] = []
    fallback: bool = False


class SynthesisRunOut(BaseModel):
    id: str
    window_start: str
    window_end: str
    sources_used: list[str]
    queries: dict[str, TwinQueryInfo]
    duration_ms: int
    error: str | None = None
    created_at: str


class RunSummary(BaseModel):
    id: str
    window_start: str
    window_end: str
    sources_used: list[str]
    duration_ms: int
    error: str | None = None
    created_at: str


class RunTriggerResult(BaseModel):
    run_id: str
    status: str
