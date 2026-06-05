"""Source management API: list, connect, disconnect, Apple Health import."""

from __future__ import annotations

import contextlib

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status

from app.config import Settings
from app.deps import get_catalog_optional, get_coral_optional, settings_dep
from app.models.source import ConnectRequest, SourceInfo, SourcesList, StatusResult
from app.sources import installer
from app.sources.registry import REQUIRED_SOURCES, USER_SOURCES, get_source

router = APIRouter(prefix="/sources", tags=["sources"])


async def _connected(catalog, name: str) -> bool:
    if catalog is None:
        return False
    try:
        return await catalog.has_schema(name)
    except Exception:
        return False


@router.get("", response_model=SourcesList)
async def list_sources(catalog=Depends(get_catalog_optional)) -> SourcesList:
    infos: list[SourceInfo] = []
    required_ok = True
    for spec in USER_SOURCES:
        connected = await _connected(catalog, spec.name)
        if spec.required and not connected:
            required_ok = False
        infos.append(
            SourceInfo(
                name=spec.name,
                display_name=spec.display_name,
                group=spec.group,
                required=spec.required,
                connected=connected,
                auth_kind=spec.auth_kind,
                description=spec.description,
                tables=spec.tables,
                env_vars=spec.env_vars,
            )
        )
    return SourcesList(sources=infos, required_connected=required_ok)


@router.post("/{name}/connect", response_model=StatusResult)
async def connect_source(
    name: str,
    body: ConnectRequest | None = None,
    settings: Settings = Depends(settings_dep),
    catalog=Depends(get_catalog_optional),
    coral=Depends(get_coral_optional),
) -> StatusResult:
    spec = get_source(name)
    if spec is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=f"Unknown source '{name}'"
        )
    env_extra = (body.inputs if body else None) or None
    rc, out = await installer.install_source(settings, spec, env_extra=env_extra)
    if catalog is not None:
        with contextlib.suppress(Exception):
            await catalog.refresh()
    elif coral is not None:
        await coral.refresh_catalog()
    connected = await _connected(catalog, name)
    detail = "\n".join(out.strip().splitlines()[-6:]) if out else ""
    if rc == 0 or connected:
        return StatusResult(name=name, status="connected", detail=detail)
    return StatusResult(name=name, status="error", detail=detail or f"exit {rc}")


@router.delete("/{name}", response_model=StatusResult)
async def disconnect_source(
    name: str,
    settings: Settings = Depends(settings_dep),
    catalog=Depends(get_catalog_optional),
    coral=Depends(get_coral_optional),
) -> StatusResult:
    spec = get_source(name)
    if spec is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=f"Unknown source '{name}'"
        )
    rc, out = await installer.remove_source(settings, spec)
    if catalog is not None:
        with contextlib.suppress(Exception):
            await catalog.refresh()
    elif coral is not None:
        await coral.refresh_catalog()
    detail = "\n".join(out.strip().splitlines()[-4:]) if out else ""
    return StatusResult(name=name, status="disconnected" if rc == 0 else "error", detail=detail)


@router.post("/apple_health/import")
async def import_apple_health(
    file: UploadFile = File(...),
    settings: Settings = Depends(settings_dep),
    catalog=Depends(get_catalog_optional),
) -> dict:
    from app.sources.apple_health_import import import_zip_bytes

    data = await file.read()
    try:
        summary = import_zip_bytes(data, settings.health_parquet_path)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to parse Apple Health export: {exc}",
        ) from exc
    spec = get_source("apple_health")
    assert spec is not None
    rc, _out = await installer.install_source(settings, spec)
    if catalog is not None:
        with contextlib.suppress(Exception):
            await catalog.refresh()
    return {
        "status": "imported",
        "records": summary,
        "source_install_rc": rc,
        "required": "apple_health" in REQUIRED_SOURCES,
    }
