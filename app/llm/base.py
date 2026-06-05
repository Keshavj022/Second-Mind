"""LLM provider interface + shared types and a structured-output helper."""

from __future__ import annotations

import json
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any, TypeVar

from loguru import logger
from pydantic import BaseModel, ValidationError

Role = str


@dataclass
class Message:
    role: Role
    content: str


@dataclass
class LLMResponse:
    text: str
    parsed: Any | None = None
    raw: Any = field(default=None, repr=False)


class LLMError(RuntimeError):
    pass


class LLMProvider(ABC):
    """Abstract LLM. Implementations must not log API keys."""

    name: str = "base"

    @abstractmethod
    def is_configured(self) -> bool: ...

    @abstractmethod
    async def generate(
        self,
        system: str,
        messages: list[Message],
        *,
        response_schema: dict | None = None,
        max_tokens: int = 800,
        temperature: float = 0.7,
    ) -> LLMResponse: ...

    @abstractmethod
    async def embed(self, text: str) -> list[float]: ...


T = TypeVar("T", bound=BaseModel)


def _extract_json(text: str) -> Any:
    text = text.strip()
    if text.startswith("```"):
        inner = text.split("```", 2)
        if len(inner) >= 2:
            body = inner[1]
            if body.lstrip().lower().startswith("json"):
                body = body.lstrip()[4:]
            text = body.strip()
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        for open_c, close_c in (("{", "}"), ("[", "]")):
            start = text.find(open_c)
            end = text.rfind(close_c)
            if start != -1 and end != -1 and end > start:
                try:
                    return json.loads(text[start : end + 1])
                except json.JSONDecodeError:
                    continue
    raise LLMError("Model did not return valid JSON")


async def generate_pydantic(
    provider: LLMProvider,
    system: str,
    messages: list[Message],
    model_cls: type[T],
    *,
    max_tokens: int = 800,
    temperature: float = 0.4,
) -> T:
    """Generate JSON and validate against ``model_cls``; retry once on failure."""
    schema = model_cls.model_json_schema()
    resp = await provider.generate(
        system, messages, response_schema=schema, max_tokens=max_tokens, temperature=temperature
    )
    payload = resp.parsed if resp.parsed is not None else None
    try:
        if payload is None:
            payload = _extract_json(resp.text)
        return model_cls.model_validate(payload)
    except (LLMError, ValidationError, ValueError) as exc:
        logger.warning("Structured output invalid, retrying once: {}", exc)
        retry = [
            *messages,
            Message(
                role="user",
                content=(
                    "Your previous response was not valid JSON matching the required schema "
                    f"({exc}). Respond with ONLY a single JSON object that matches the schema. "
                    "No prose, no code fences."
                ),
            ),
        ]
        resp2 = await provider.generate(
            system, retry, response_schema=schema, max_tokens=max_tokens, temperature=temperature
        )
        payload2 = resp2.parsed if resp2.parsed is not None else _extract_json(resp2.text)
        return model_cls.model_validate(payload2)
