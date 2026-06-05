"""Integration test against a real `coral mcp-stdio` (skipped if coral is absent)."""

import shutil

import pytest
from app.config import Settings
from app.coral.mcp_client import CoralClient

pytestmark = pytest.mark.skipif(shutil.which("coral") is None, reason="coral CLI not installed")


async def test_sql_roundtrip_and_catalog():
    coral = CoralClient(Settings(gemini_api_key=""))
    await coral.start()
    try:
        rows = await coral.sql("SELECT 1 AS one, 'hi' AS greet")
        assert rows and rows[0].get("one") == 1 and rows[0].get("greet") == "hi"
        assert isinstance(coral.schemas(), list)
    finally:
        await coral.stop()
