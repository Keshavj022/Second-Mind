"""Provider-agnostic LLM layer.

``LLMProvider`` is the abstract interface; ``GeminiProvider`` is primary and
``AnthropicProvider`` is the one-config-line swap target. ``build_provider``
selects the implementation from settings.
"""

from __future__ import annotations

from app.config import Settings
from app.llm.base import LLMProvider, LLMResponse, Message, generate_pydantic


def build_provider(settings: Settings) -> LLMProvider:
    if settings.llm_provider == "anthropic":
        from app.llm.anthropic_provider import AnthropicProvider

        return AnthropicProvider(settings)
    from app.llm.gemini import GeminiProvider

    return GeminiProvider(settings)


__all__ = ["LLMProvider", "LLMResponse", "Message", "build_provider", "generate_pydantic"]
