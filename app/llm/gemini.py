"""Gemini implementation of LLMProvider (google-genai SDK)."""

from __future__ import annotations

import copy
import json
from typing import Any

from app.config import Settings
from app.llm.base import LLMError, LLMProvider, LLMResponse, Message


def _sanitize_schema(schema: dict) -> dict:
    """Strip keys the Gemini structured-output API rejects (notably ``default``)."""

    def clean(obj: Any) -> Any:
        if isinstance(obj, dict):
            return {k: clean(v) for k, v in obj.items() if k not in ("default", "title")}
        if isinstance(obj, list):
            return [clean(x) for x in obj]
        return obj

    return clean(copy.deepcopy(schema))


class GeminiProvider(LLMProvider):
    name = "gemini"

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._api_key = settings.gemini_api_key
        self._model = settings.gemini_model
        self._embed_model = settings.gemini_embed_model
        self._client: Any | None = None

    def is_configured(self) -> bool:
        return bool(self._api_key)

    def _get_client(self) -> Any:
        if self._client is None:
            if not self._api_key:
                raise LLMError("GEMINI_API_KEY is not set")
            from google import genai

            self._client = genai.Client(api_key=self._api_key)
        return self._client

    @staticmethod
    def _to_contents(messages: list[Message]) -> list[dict]:
        contents: list[dict] = []
        for m in messages:
            role = "model" if m.role in ("model", "assistant") else "user"
            contents.append({"role": role, "parts": [{"text": m.content}]})
        return contents

    async def generate(
        self,
        system: str,
        messages: list[Message],
        *,
        response_schema: dict | None = None,
        max_tokens: int = 800,
        temperature: float = 0.7,
    ) -> LLMResponse:
        from google.genai import types

        client = self._get_client()
        cfg: dict[str, Any] = {
            "system_instruction": system,
            "temperature": temperature,
            "max_output_tokens": max_tokens,
        }
        if response_schema is not None:
            cfg["response_mime_type"] = "application/json"
            cfg["response_schema"] = _sanitize_schema(response_schema)
        config = types.GenerateContentConfig(**cfg)
        try:
            resp = await client.aio.models.generate_content(
                model=self._model, contents=self._to_contents(messages), config=config
            )
        except Exception as exc:
            raise LLMError(f"Gemini generate failed: {exc}") from exc
        text = getattr(resp, "text", None) or ""
        parsed = None
        if response_schema is not None and text:
            try:
                parsed = json.loads(text)
            except json.JSONDecodeError:
                parsed = None
        return LLMResponse(text=text, parsed=parsed, raw=resp)

    async def embed(self, text: str) -> list[float]:
        client = self._get_client()
        try:
            resp = await client.aio.models.embed_content(model=self._embed_model, contents=text)
        except Exception as exc:
            raise LLMError(f"Gemini embed failed: {exc}") from exc
        embeddings = getattr(resp, "embeddings", None)
        if not embeddings:
            raise LLMError("Gemini embed returned no embeddings")
        values = getattr(embeddings[0], "values", None)
        if values is None:
            raise LLMError("Gemini embedding has no values")
        return list(values)
