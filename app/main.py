"""FastAPI application entry point: lifespan wiring, logging, CORS, routes.

Lifespan owns the long-lived resources (SQLite, the Coral MCP session, the LLM
provider, the daily-synthesis loop) and exposes them via ``app.state`` so the
dependency helpers in ``app.deps`` can hand them to routers.
"""

from __future__ import annotations

import sys
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from loguru import logger

from app.config import Settings, get_settings
from app.db.connection import Database


def configure_logging(settings: Settings) -> None:
    """Loguru sink at the configured level. Secrets are never passed to logger."""
    logger.remove()
    logger.add(
        sys.stderr,
        level=settings.log_level.upper(),
        backtrace=False,
        diagnose=False,
        enqueue=False,
    )


class AppState:
    """Container for the process's long-lived resources."""

    def __init__(self) -> None:
        self.settings: Settings = get_settings()
        self.db: Database | None = None
        self.coral = None  # set in step 2 (CoralClient)
        self.catalog = None  # set in step 3 (CatalogCache)
        self.llm = None  # set in step 4 (LLMProvider)
        self.synth_task = None  # daily-synthesis asyncio task (step 12)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    state: AppState = app.state.ctx
    settings = state.settings
    configure_logging(settings)
    logger.info("Starting Second Mind backend (v{})", __import__("app").__version__)
    settings.ensure_dirs()

    # --- SQLite ---
    state.db = Database(settings.database_file)
    await state.db.connect()
    from app.db import repository as repo

    await repo.ensure_user(state.db, settings.user_id)

    # --- Coral MCP session (long-lived) ---
    try:
        from app.coral.catalog import CatalogCache
        from app.coral.mcp_client import CoralClient

        coral = CoralClient(settings)
        await coral.start()
        state.coral = coral
        state.catalog = CatalogCache(coral)
        await state.catalog.refresh()
        logger.info("Coral MCP session established")
    except Exception as exc:  # degrade gracefully — never hard-fail on Coral
        logger.warning("Coral session unavailable at startup: {}", exc)
        state.coral = None
        state.catalog = None

    # --- LLM provider ---
    try:
        from app.llm import build_provider

        state.llm = build_provider(settings)
        logger.info("LLM provider ready: {}", settings.llm_provider)
    except Exception as exc:
        logger.warning("LLM provider unavailable at startup: {}", exc)
        state.llm = None

    # --- Daily synthesis loop ---
    if settings.synthesis_autorun:
        try:
            from app.core.synthesis_loop import start_synthesis_loop

            state.synth_task = start_synthesis_loop(state)
            logger.info("Daily synthesis loop scheduled (hour={})", settings.synthesis_hour)
        except Exception as exc:
            logger.warning("Synthesis loop not started: {}", exc)

    try:
        yield
    finally:
        logger.info("Shutting down Second Mind backend")
        if state.synth_task is not None:
            state.synth_task.cancel()
        if state.coral is not None:
            await state.coral.stop()
        if state.db is not None:
            await state.db.close()


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="Second Mind",
        version=__import__("app").__version__,
        description=(
            "Backend for Second Mind — surfaces the gap between who you say you are "
            "and how you actually live, via cross-source SQL JOINs over Coral."
        ),
        lifespan=lifespan,
    )
    app.state.ctx = AppState()

    # CORS: explicit origins + a permissive localhost regex for the dev frontend.
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$",
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    _mount_routers(app)

    @app.get("/healthz", tags=["health"])
    async def healthz() -> dict:
        state: AppState = app.state.ctx
        db_ok = await state.db.healthcheck() if state.db else False
        coral_ok = bool(state.coral and state.coral.is_alive())
        llm_ok = bool(state.llm and state.llm.is_configured())
        status = "ok" if (db_ok and coral_ok and llm_ok) else "degraded"
        return {
            "status": status,
            "database": db_ok,
            "coral_session": coral_ok,
            "llm": {
                "configured": llm_ok,
                "provider": state.settings.llm_provider,
            },
        }

    @app.get("/", tags=["health"])
    async def root() -> dict:
        return {"name": "Second Mind", "docs": "/docs", "health": "/healthz"}

    return app


def _mount_routers(app: FastAPI) -> None:
    """Mount API routers. Imported lazily so a partial build still boots."""
    routers = [
        ("app.api.onboarding", "router"),
        ("app.api.thoughts", "router"),
        ("app.api.twins", "router"),
        ("app.api.synthesis", "router"),
        ("app.api.checkin", "router"),
        ("app.api.sources", "router"),
        ("app.api.insights", "router"),
    ]
    for module_path, attr in routers:
        try:
            module = __import__(module_path, fromlist=[attr])
            app.include_router(getattr(module, attr))
        except Exception as exc:  # router not built yet — skip, keep booting
            logger.debug("Router {} not mounted: {}", module_path, exc)


app = create_app()
