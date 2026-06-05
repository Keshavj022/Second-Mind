"""Run the Coral CLI to install/remove sources (subprocess), with safe path handling."""

from __future__ import annotations

import asyncio
import os
import re

from loguru import logger

from app.config import Settings
from app.sources.registry import SourceSpec, install_argv, remove_argv


async def run_coral(
    settings: Settings,
    argv: list[str],
    *,
    env_extra: dict[str, str] | None = None,
    timeout: float = 180.0,
) -> tuple[int, str]:
    env = dict(os.environ)
    if env_extra:
        env.update({k: v for k, v in env_extra.items() if v is not None})
    logger.info("coral: {} {}", argv[1] if len(argv) > 1 else "", argv[2] if len(argv) > 2 else "")
    try:
        proc = await asyncio.create_subprocess_exec(
            *argv,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.STDOUT,
            env=env,
            cwd=str(settings.repo_root),
        )
    except FileNotFoundError:
        return 127, f"coral binary not found: {settings.coral_bin}"
    try:
        out, _ = await asyncio.wait_for(proc.communicate(), timeout)
    except TimeoutError:
        proc.kill()
        return 124, "coral command timed out"
    return proc.returncode or 0, out.decode(errors="replace")


def resolve_manifest(settings: Settings, spec: SourceSpec) -> str:
    src = settings.coral_specs_path / spec.name / "manifest.yaml"
    text = src.read_text(encoding="utf-8")
    text = text.replace("__SM_DATA__", str(settings.data_path))
    text = re.sub(r"file:/{3,}", "file:///", text)
    out_dir = settings.data_path / ".resolved"
    out_dir.mkdir(parents=True, exist_ok=True)
    out = out_dir / f"{spec.name}.yaml"
    out.write_text(text, encoding="utf-8")
    return str(out)


async def install_source(
    settings: Settings, spec: SourceSpec, *, env_extra: dict[str, str] | None = None
) -> tuple[int, str]:
    resolved = resolve_manifest(settings, spec) if spec.file_backed else None
    return await run_coral(
        settings, install_argv(spec, settings, resolved_file=resolved), env_extra=env_extra
    )


async def remove_source(settings: Settings, spec: SourceSpec) -> tuple[int, str]:
    return await run_coral(settings, remove_argv(spec, settings))
