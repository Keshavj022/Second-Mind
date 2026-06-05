"""Typed application settings, loaded from environment / .env via pydantic-settings.

Every tunable lives here so the rest of the app never reads os.environ directly.
Secrets (API keys) are stored as plain strings but MUST NOT be logged — see
``Settings.safe_dump`` which redacts them, and the loguru config in main.py.
"""

from __future__ import annotations

import datetime as _dt
from functools import lru_cache
from pathlib import Path
from zoneinfo import ZoneInfo

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# Repo root = parent of the app/ package directory. Used to resolve relative paths
# (DATABASE_PATH, DATA_DIR, CORAL_REPO_PATH, ...) consistently no matter the CWD.
REPO_ROOT = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    """All runtime configuration. Field names are lower_snake; env vars are UPPER."""

    model_config = SettingsConfigDict(
        env_file=str(REPO_ROOT / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # ---- LLM (Gemini primary) ----
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    gemini_embed_model: str = "gemini-embedding-001"

    llm_provider: str = "anthropic"  # "anthropic" (primary) | "gemini"
    anthropic_api_key: str = ""
    anthropic_model: str = "claude-sonnet-4-6"

    # ---- Coral ----
    coral_bin: str = "coral"
    coral_repo_path: str = "vendor/coral"
    coral_specs_dir: str = "coral-specs"
    coral_features_duckdb_local_files: bool = True

    # ---- Local data ----
    database_path: str = "data/second_mind.db"
    data_dir: str = "data"
    parquet_export_dir: str = "data/second_mind"
    health_parquet_dir: str = "data/apple_health"
    youtube_takeout_dir: str = "data/youtube"

    # ---- User / single-tenant ----
    user_id: str = "default"
    user_timezone: str = ""  # blank => machine local zone
    synthesis_hour: int = Field(default=4, ge=0, le=23)
    synthesis_autorun: bool = True

    # ---- Server ----
    host: str = "127.0.0.1"
    port: int = 8000
    log_level: str = "INFO"
    cors_origins: str = "http://localhost:3000,http://localhost:5173"

    # ---- Debug ----
    allow_debug_sql: bool = False

    @field_validator("llm_provider")
    @classmethod
    def _provider_known(cls, v: str) -> str:
        v = v.strip().lower()
        if v not in {"gemini", "anthropic"}:
            raise ValueError("llm_provider must be 'gemini' or 'anthropic'")
        return v

    # ---- Derived helpers (not env-backed) ----

    @property
    def repo_root(self) -> Path:
        return REPO_ROOT

    def _abs(self, p: str) -> Path:
        path = Path(p)
        return path if path.is_absolute() else (REPO_ROOT / path)

    @property
    def database_file(self) -> Path:
        return self._abs(self.database_path)

    @property
    def data_path(self) -> Path:
        return self._abs(self.data_dir)

    @property
    def parquet_export_path(self) -> Path:
        return self._abs(self.parquet_export_dir)

    @property
    def health_parquet_path(self) -> Path:
        return self._abs(self.health_parquet_dir)

    @property
    def youtube_takeout_path(self) -> Path:
        return self._abs(self.youtube_takeout_dir)

    @property
    def coral_repo(self) -> Path:
        return self._abs(self.coral_repo_path)

    @property
    def coral_specs_path(self) -> Path:
        return self._abs(self.coral_specs_dir)

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def tzinfo(self) -> _dt.tzinfo:
        """Resolve the user's timezone, falling back to the machine local zone."""
        if self.user_timezone.strip():
            return ZoneInfo(self.user_timezone.strip())
        local = _dt.datetime.now().astimezone().tzinfo
        return local if local is not None else _dt.UTC

    @property
    def llm_configured(self) -> bool:
        if self.llm_provider == "gemini":
            return bool(self.gemini_api_key)
        return bool(self.anthropic_api_key)

    def ensure_dirs(self) -> None:
        """Create runtime directories if missing (idempotent)."""
        for p in (
            self.database_file.parent,
            self.data_path,
            self.parquet_export_path,
            self.health_parquet_path,
            self.youtube_takeout_path,
        ):
            p.mkdir(parents=True, exist_ok=True)

    def safe_dump(self) -> dict[str, object]:
        """Config snapshot with secrets redacted — safe to log."""
        secret_fields = {"gemini_api_key", "anthropic_api_key"}
        out: dict[str, object] = {}
        for name in self.model_fields:
            val = getattr(self, name)
            out[name] = (
                "***set***"
                if (name in secret_fields and val)
                else ("" if name in secret_fields else val)
            )
        return out


@lru_cache
def get_settings() -> Settings:
    """Process-wide singleton settings (cached)."""
    return Settings()
