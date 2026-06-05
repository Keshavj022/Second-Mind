"""Daily check-in wire models."""

from __future__ import annotations

from pydantic import BaseModel

from app.models.twin import Citation


class CheckinStart(BaseModel):
    session_id: str
    opening_message: str


class CheckinMessageIn(BaseModel):
    text: str


class CheckinMessageOut(BaseModel):
    reply: str
    cited_rows: list[Citation] = []
