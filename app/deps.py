"""FastAPI dependency helpers reaching the long-lived resources on ``app.state.ctx``."""

from __future__ import annotations

from typing import TYPE_CHECKING

from fastapi import Depends, HTTPException, Request, status

from app.config import Settings, get_settings
from app.db.connection import Database

if TYPE_CHECKING:
    from app.coral.catalog import CatalogCache
    from app.coral.mcp_client import CoralClient
    from app.llm.base import LLMProvider


def settings_dep() -> Settings:
    return get_settings()


def get_db(request: Request) -> Database:
    db = request.app.state.ctx.db
    if db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Database not ready"
        )
    return db


def get_coral(request: Request) -> CoralClient:
    coral = request.app.state.ctx.coral
    if coral is None or not coral.is_alive():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Coral MCP session is not available. Is `coral` installed and on PATH?",
        )
    return coral


def get_catalog(request: Request) -> CatalogCache:
    catalog = request.app.state.ctx.catalog
    if catalog is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Coral catalog not available."
        )
    return catalog


def get_llm(request: Request) -> LLMProvider:
    llm = request.app.state.ctx.llm
    if llm is None or not llm.is_configured():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="LLM provider not configured. Set GEMINI_API_KEY (or ANTHROPIC_API_KEY) in .env.",
        )
    return llm


def get_llm_optional(request: Request) -> LLMProvider | None:
    llm = request.app.state.ctx.llm
    if llm is None or not llm.is_configured():
        return None
    return llm


def get_coral_optional(request: Request) -> CoralClient | None:
    coral = request.app.state.ctx.coral
    if coral is None or not coral.is_alive():
        return None
    return coral


def get_catalog_optional(request: Request) -> CatalogCache | None:
    return request.app.state.ctx.catalog


def current_user_id(settings: Settings = Depends(settings_dep)) -> str:
    return settings.user_id
