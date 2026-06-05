"""Catalog discovery + caching on top of CoralClient."""

from __future__ import annotations

from typing import Any

from loguru import logger

from app.coral.mcp_client import CoralClient, CoralError


class CatalogCache:
    def __init__(self, coral: CoralClient) -> None:
        self._coral = coral
        self._schema_tables: dict[str, list[dict]] = {}
        self._columns: dict[tuple[str, str], list[dict]] = {}

    async def refresh(self) -> None:
        await self._coral.refresh_catalog()
        self._schema_tables = {}
        self._columns = {}
        try:
            rows = await self._coral.sql(
                "SELECT schema_name, table_name, description FROM coral.tables "
                "ORDER BY schema_name, table_name"
            )
        except CoralError as exc:
            logger.warning("Catalog refresh failed: {}", exc)
            return
        for r in rows:
            schema = str(r.get("schema_name") or "")
            if not schema:
                continue
            self._schema_tables.setdefault(schema, []).append(
                {"name": r.get("table_name"), "description": r.get("description")}
            )

    async def has_schema(self, name: str) -> bool:
        return await self._coral.has_schema(name)

    def schemas(self) -> list[str]:
        return sorted(self._schema_tables) if self._schema_tables else self._coral.schemas()

    def tables(self, schema: str) -> list[dict]:
        return self._schema_tables.get(schema, [])

    def table_names(self, schema: str) -> list[str]:
        return [t["name"] for t in self._schema_tables.get(schema, []) if t.get("name")]

    async def columns(self, schema: str, table: str) -> list[dict]:
        key = (schema, table)
        if key in self._columns:
            return self._columns[key]
        cols: list[dict] = []
        try:
            payload = await self._coral.list_columns(schema, table, limit=500)
            if isinstance(payload, dict):
                raw = payload.get("columns") or payload.get("rows") or []
                for c in raw:
                    if isinstance(c, dict):
                        cols.append(
                            {
                                "name": c.get("name") or c.get("column_name"),
                                "type": c.get("type") or c.get("data_type"),
                                "description": c.get("description"),
                            }
                        )
        except CoralError as exc:
            logger.debug("list_columns({}, {}) failed: {}", schema, table, exc)
        self._columns[key] = cols
        return cols

    async def as_dict(self, *, include_columns: bool = False) -> dict[str, Any]:
        out: dict[str, Any] = {"schemas": {}}
        for schema in self.schemas():
            entry: dict[str, Any] = {"tables": self.tables(schema)}
            if include_columns:
                entry["columns"] = {
                    t: await self.columns(schema, t) for t in self.table_names(schema)
                }
            out["schemas"][schema] = entry
        return out
