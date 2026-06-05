"""Async SQLite connection management.

A single long-lived ``aiosqlite`` connection is held for the process lifetime
(SQLite handles serialize writes internally; for a local single-user app one
connection with WAL is more than enough and avoids open/close churn).
"""

from __future__ import annotations

import sqlite3
from collections.abc import AsyncIterator
from pathlib import Path

import aiosqlite
from loguru import logger

SCHEMA_PATH = Path(__file__).resolve().parent / "schema.sql"


class Database:
    """Holds the process-wide aiosqlite connection and applies the schema."""

    def __init__(self, db_path: Path) -> None:
        self._db_path = db_path
        self._conn: aiosqlite.Connection | None = None

    @property
    def connected(self) -> bool:
        return self._conn is not None

    async def connect(self) -> None:
        if self._conn is not None:
            return
        self._db_path.parent.mkdir(parents=True, exist_ok=True)
        conn = await aiosqlite.connect(self._db_path)
        # Return rows as dict-like sqlite3.Row objects.
        conn.row_factory = sqlite3.Row
        await conn.execute("PRAGMA journal_mode = WAL;")
        await conn.execute("PRAGMA foreign_keys = ON;")
        await conn.commit()
        self._conn = conn
        await self._apply_schema()
        await self._migrate()
        logger.info("SQLite connected at {}", self._db_path)

    async def _apply_schema(self) -> None:
        assert self._conn is not None
        ddl = SCHEMA_PATH.read_text(encoding="utf-8")
        await self._conn.executescript(ddl)
        await self._conn.commit()

    async def _migrate(self) -> None:
        """Idempotent additive migrations for columns added after a DB was created
        (CREATE TABLE IF NOT EXISTS won't add columns to a pre-existing table)."""
        assert self._conn is not None
        additions = [
            ("mind_maps", "demographics_json", "TEXT NOT NULL DEFAULT '{}'"),
            ("onboarding_drafts", "demographics_json", "TEXT"),
        ]
        for table, column, decl in additions:
            async with self._conn.execute(f"PRAGMA table_info({table})") as cur:
                cols = {r[1] for r in await cur.fetchall()}
            if column not in cols:
                await self._conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {decl}")
                logger.info("Migrated: added {}.{}", table, column)
        await self._conn.commit()

    async def close(self) -> None:
        if self._conn is not None:
            await self._conn.close()
            self._conn = None
            logger.info("SQLite connection closed")

    @property
    def conn(self) -> aiosqlite.Connection:
        if self._conn is None:
            raise RuntimeError("Database not connected. Call connect() first.")
        return self._conn

    async def execute(self, sql: str, params: tuple | dict | None = None) -> None:
        await self.conn.execute(sql, params or ())
        await self.conn.commit()

    async def fetch_one(self, sql: str, params: tuple | dict | None = None) -> dict | None:
        async with self.conn.execute(sql, params or ()) as cur:
            row = await cur.fetchone()
            return dict(row) if row is not None else None

    async def fetch_all(self, sql: str, params: tuple | dict | None = None) -> list[dict]:
        async with self.conn.execute(sql, params or ()) as cur:
            rows = await cur.fetchall()
            return [dict(r) for r in rows]

    async def healthcheck(self) -> bool:
        try:
            await self.fetch_one("SELECT 1 AS ok")
            return True
        except Exception:  # pragma: no cover - defensive
            return False


async def open_database(db_path: Path) -> AsyncIterator[Database]:
    """Context-managed Database for tests / scripts."""
    db = Database(db_path)
    await db.connect()
    try:
        yield db
    finally:
        await db.close()
