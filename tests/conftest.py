"""Shared pytest fixtures."""

from __future__ import annotations

import pytest
import pytest_asyncio
from app.config import Settings
from app.db.connection import Database


@pytest_asyncio.fixture
async def db(tmp_path):
    database = Database(tmp_path / "test.db")
    await database.connect()
    try:
        yield database
    finally:
        await database.close()


@pytest.fixture
def tmp_settings(tmp_path) -> Settings:
    data = tmp_path / "data"
    return Settings(
        database_path=str(tmp_path / "t.db"),
        data_dir=str(data),
        parquet_export_dir=str(data / "second_mind"),
        health_parquet_dir=str(data / "apple_health"),
        youtube_takeout_dir=str(data / "youtube"),
        gemini_api_key="",
        user_timezone="UTC",
    )
