"""Twin domain vocabulary + pure state-transition helpers."""

from __future__ import annotations

from typing import Literal

TwinName = Literal["best", "present", "shadow"]
TWIN_NAMES: tuple[str, str, str] = ("best", "present", "shadow")
TWIN_DISPLAY = {"best": "Best Self", "present": "Present Self", "shadow": "Shadow Self"}


def clamp(value: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, value))


def compute_momentum(prev_weight: float | None, new_weight: float) -> float:
    """Momentum is the day-over-day change in weight, clamped to [-1, 1]."""
    if prev_weight is None:
        return 0.0
    return clamp(new_weight - prev_weight, -1.0, 1.0)
