"""Background daily-synthesis loop (simple asyncio wallclock scheduler)."""

from __future__ import annotations

import asyncio
from datetime import datetime, timedelta
from typing import Any

from loguru import logger

from app.core.synthesis import run_synthesis


def start_synthesis_loop(state: Any) -> asyncio.Task:
    async def loop() -> None:
        settings = state.settings
        while True:
            tz = settings.tzinfo
            now = datetime.now(tz)
            target = now.replace(hour=settings.synthesis_hour, minute=0, second=0, microsecond=0)
            if target <= now:
                target = target + timedelta(days=1)
            sleep_s = max(60.0, (target - now).total_seconds())
            logger.info("Next synthesis at {} ({:.0f}s)", target.isoformat(), sleep_s)
            try:
                await asyncio.sleep(sleep_s)
            except asyncio.CancelledError:
                return
            try:
                if state.coral is not None and state.coral.is_alive():
                    await run_synthesis(state.db, state.coral, state.catalog, state.llm, settings)
            except Exception as exc:
                logger.warning("Scheduled synthesis failed: {}", exc)

    return asyncio.create_task(loop())
