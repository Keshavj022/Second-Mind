"""Thought capture wire models."""

from __future__ import annotations

from pydantic import BaseModel


class ThoughtCreate(BaseModel):
    content: str


class TwinResponse(BaseModel):
    name: str  # best | present | shadow
    message: str
    cited_row_ids: list[str] = []


class ThoughtOut(BaseModel):
    id: str
    content: str
    witness_only: bool
    mood_tag: str | None = None
    created_at: str


class ThoughtCaptureResult(BaseModel):
    id: str
    witness_only: bool
    mood_tag: str | None = None
    category: str | None = None
    intentions: list[str] = []
    twin_responses: list[TwinResponse] | None = None
    acknowledgement: str | None = None
