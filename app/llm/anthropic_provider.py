"""Anthropic implementation of LLMProvider — the swap target."""

from __future__ import annotations

import json
from typing import Any

from app.config import Settings
from app.llm.base import LLMError, LLMProvider, LLMResponse, Message


class AnthropicProvider(LLMProvider):
    name = "anthropic"

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._api_key = settings.anthropic_api_key
        self._model = settings.anthropic_model
        self._client: Any | None = None

    def is_configured(self) -> bool:
        return bool(self._api_key)

    def _get_client(self) -> Any:
        if self._client is None:
            if not self._api_key:
                raise LLMError("ANTHROPIC_API_KEY is not set")
            import anthropic

            self._client = anthropic.AsyncAnthropic(api_key=self._api_key)
        return self._client

    async def generate(
        self,
        system: str,
        messages: list[Message],
        *,
        response_schema: dict | None = None,
        max_tokens: int = 800,
        temperature: float = 0.7,
    ) -> LLMResponse:
        client = self._get_client()
        sys_prompt = system
        if response_schema is not None:
            sys_prompt += (
                "\n\nYou MUST respond with ONLY a single JSON object that conforms to this JSON "
                f"Schema. No prose, no code fences.\nJSON Schema:\n{json.dumps(response_schema)}"
            )
        msgs = [
            {
                "role": "assistant" if m.role in ("model", "assistant") else "user",
                "content": m.content,
            }
            for m in messages
        ]
        try:
            resp = await client.messages.create(
                model=self._model,
                system=sys_prompt,
                messages=msgs,
                max_tokens=max_tokens,
                temperature=temperature,
            )
        except Exception as exc:
            raise LLMError(f"Anthropic generate failed: {exc}") from exc
        text = "".join(b.text for b in resp.content if getattr(b, "type", "") == "text")
        parsed = None
        if response_schema is not None:
            try:
                parsed = json.loads(text)
            except json.JSONDecodeError:
                parsed = None
        return LLMResponse(text=text, parsed=parsed, raw=resp)

    async def embed(self, text: str) -> list[float]:
        # Anthropic has no embeddings API. Degrade gracefully (no embedding) rather
        # than raise — embeddings are a non-load-bearing enhancement (identity/thought
        # similarity). To enable embeddings, set LLM_PROVIDER=gemini or wire a dedicated
        # embeddings provider (e.g. Voyage AI).
        from loguru import logger

        logger.debug("AnthropicProvider.embed() is a no-op (no Anthropic embeddings API)")
        return []
