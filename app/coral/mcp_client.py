"""CoralClient — a long-lived MCP stdio session to ``coral mcp-stdio``.

Verified against coral 0.4.1 / mcp 1.21.0:
  * the ``sql`` tool's argument name is read from its inputSchema at startup
    (coral 0.4.1 uses ``sql``); we don't hardcode it.
  * results arrive as a JSON object with a ``rows`` array (structuredContent or text).
  * ``coral.tables`` exposes ``schema_name`` / ``table_name`` for introspection.
mcp's stdio default env is a stripped allowlist, so we pass the full environment.
"""

from __future__ import annotations

import asyncio
import json
import os
from contextlib import AsyncExitStack
from typing import Any

from loguru import logger

from app.config import Settings

try:
    from mcp import ClientSession, StdioServerParameters
    from mcp.client.stdio import stdio_client
except Exception as exc:  # pragma: no cover
    raise RuntimeError("The 'mcp' package is required (pip install mcp).") from exc


class CoralError(RuntimeError):
    """Raised when a Coral MCP call fails or the session is unavailable."""


class CoralClient:
    """Thin async wrapper over a single, long-lived Coral MCP session."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._stack: AsyncExitStack | None = None
        self._session: ClientSession | None = None
        self._alive = False
        self._lock = asyncio.Lock()
        self._schemas: set[str] = set()
        self._sql_arg = "sql"  # discovered from the tool schema in start()

    async def start(self) -> None:
        env = dict(os.environ)
        params = StdioServerParameters(
            command=self._settings.coral_bin, args=["mcp-stdio"], env=env,
            cwd=str(self._settings.repo_root),
        )
        stack = AsyncExitStack()
        try:
            read, write = await stack.enter_async_context(stdio_client(params))
            session = await stack.enter_async_context(ClientSession(read, write))
            await session.initialize()
            await self._discover_sql_arg(session)
        except Exception:
            await stack.aclose()
            raise
        self._stack = stack
        self._session = session
        self._alive = True
        await self.refresh_catalog()

    async def _discover_sql_arg(self, session: ClientSession) -> None:
        """Read the `sql` tool's argument name from its inputSchema (robust to versions)."""
        try:
            tools = await session.list_tools()
            for t in tools.tools:
                if t.name == "sql":
                    schema = t.inputSchema or {}
                    required = schema.get("required") or []
                    props = list((schema.get("properties") or {}).keys())
                    self._sql_arg = required[0] if required else (props[0] if props else "sql")
                    break
        except Exception as exc:  # pragma: no cover
            logger.debug("Could not discover sql arg name, defaulting to 'sql': {}", exc)

    def is_alive(self) -> bool:
        return self._alive and self._session is not None

    async def stop(self) -> None:
        self._alive = False
        if self._stack is not None:
            try:
                await self._stack.aclose()
            except Exception as exc:  # pragma: no cover
                logger.debug("Error closing Coral session: {}", exc)
            finally:
                self._stack = None
                self._session = None

    async def _call(self, name: str, args: dict[str, Any]) -> Any:
        if self._session is None:
            raise CoralError("Coral session not started")
        async with self._lock:
            result = await self._session.call_tool(name, args)
        if getattr(result, "isError", False):
            raise CoralError(self._result_text(result) or f"Coral tool '{name}' errored")
        return result

    @staticmethod
    def _result_text(result: Any) -> str:
        parts: list[str] = []
        for block in getattr(result, "content", None) or []:
            text = getattr(block, "text", None)
            if text:
                parts.append(text)
        return "\n".join(parts)

    @classmethod
    def _parse_json_result(cls, result: Any) -> Any:
        sc = getattr(result, "structuredContent", None)
        if sc is not None:
            return sc
        text = cls._result_text(result)
        if not text:
            return None
        try:
            return json.loads(text)
        except json.JSONDecodeError:
            return {"_raw": text}

    @staticmethod
    def _coerce_rows(data: Any) -> list[dict]:
        if data is None:
            return []
        if isinstance(data, list):
            return [r if isinstance(r, dict) else {"_value": r} for r in data]
        if isinstance(data, dict):
            for key in ("rows", "data", "results", "result"):
                val = data.get(key)
                if isinstance(val, list):
                    return [r if isinstance(r, dict) else {"_value": r} for r in val]
            return [data]
        return [{"_value": data}]

    async def sql(self, statement: str) -> list[dict]:
        result = await self._call("sql", {self._sql_arg: statement})
        return self._coerce_rows(self._parse_json_result(result))

    async def list_catalog(self, *, schema=None, kind=None, limit=None, offset=None) -> Any:
        args: dict[str, Any] = {}
        for k, v in (("schema", schema), ("kind", kind), ("limit", limit), ("offset", offset)):
            if v is not None:
                args[k] = v
        return self._parse_json_result(await self._call("list_catalog", args))

    async def search_catalog(self, pattern, *, schema=None, kind=None, ignore_case=None, limit=None, offset=None) -> Any:
        args: dict[str, Any] = {"pattern": pattern}
        for k, v in (("schema", schema), ("kind", kind), ("ignore_case", ignore_case), ("limit", limit), ("offset", offset)):
            if v is not None:
                args[k] = v
        return self._parse_json_result(await self._call("search_catalog", args))

    async def describe_table(self, schema: str, table: str) -> Any:
        return self._parse_json_result(await self._call("describe_table", {"schema": schema, "table": table}))

    async def list_columns(self, schema: str, table: str, *, pattern=None, ignore_case=None, required_only=None, limit=None, offset=None) -> Any:
        args: dict[str, Any] = {"schema": schema, "table": table}
        for k, v in (("pattern", pattern), ("ignore_case", ignore_case), ("required_only", required_only), ("limit", limit), ("offset", offset)):
            if v is not None:
                args[k] = v
        return self._parse_json_result(await self._call("list_columns", args))

    async def refresh_catalog(self) -> set[str]:
        try:
            rows = await self.sql("SELECT DISTINCT schema_name FROM coral.tables")
            self._schemas = {str(r.get("schema_name")) for r in rows if r.get("schema_name") is not None}
        except CoralError as exc:
            logger.warning("refresh_catalog failed: {}", exc)
        return self._schemas

    async def has_schema(self, name: str) -> bool:
        if not self._schemas:
            await self.refresh_catalog()
        return name in self._schemas

    def schemas(self) -> list[str]:
        return sorted(self._schemas)

    async def ping(self) -> bool:
        try:
            await self.sql("SELECT 1 AS ok")
            return True
        except Exception:
            return False
