"""Source management wire models."""

from __future__ import annotations

from pydantic import BaseModel


class SourceInfo(BaseModel):
    name: str
    display_name: str
    group: str  # bundled | community | custom | internal
    required: bool
    connected: bool
    auth_kind: str  # token | oauth | none | file
    description: str
    tables: list[str] = []
    env_vars: list[str] = []


class SourcesList(BaseModel):
    sources: list[SourceInfo]
    required_connected: bool


class ConnectRequest(BaseModel):
    # Optional credential inputs (key -> value). If omitted, coral reads matching
    # environment variables. Values are passed to `coral source add` and never logged.
    inputs: dict[str, str] | None = None


class StatusResult(BaseModel):
    name: str
    status: str  # connected | disconnected | error
    detail: str | None = None
