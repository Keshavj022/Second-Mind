"""Twin state wire models."""

from __future__ import annotations

from pydantic import BaseModel


class Citation(BaseModel):
    source: str | None = None
    table: str | None = None
    row_id: str | None = None
    summary: str | None = None
    signal_kind: str | None = None


class TwinSnapshot(BaseModel):
    weight: float
    momentum: float
    synthesized_at: str


class TwinStateOut(BaseModel):
    name: str
    weight: float
    momentum: float
    todays_message: str
    cited_row_ids: list[str] = []
    citations: list[Citation] = []
    signal_counts: dict[str, int] = {}
    last_synthesized_at: str | None = None


class TwinsOut(BaseModel):
    best: TwinStateOut | None = None
    present: TwinStateOut | None = None
    shadow: TwinStateOut | None = None


class TrajectoryOut(BaseModel):
    name: str
    snapshots: list[TwinSnapshot]
