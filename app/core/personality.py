"""Big Five Inventory-2 — 15-item short form, items, scoring, shadow-trait map.

A 15-item quiz (3 items per domain), drawn verbatim from the validated BFI-2-S
item pool (Soto & John, 2017), stem "I am someone who...". Reduced from the full
30-item BFI-2-S to 15 for a faster hackathon onboarding flow. Item wording and
reverse-keying are unchanged from the published instrument (item numbers preserved
from the BFI-2-S). Scoring is generic over whatever items are in ITEMS, so the
trait means + 0-100 rescale hold for the 15-item set. Do not paraphrase the items.
"""

from __future__ import annotations

from dataclasses import dataclass

TRAITS = [
    "extraversion",
    "agreeableness",
    "conscientiousness",
    "negative_emotionality",
    "open_mindedness",
]

TRAIT_DISPLAY = {
    "extraversion": "Extraversion",
    "agreeableness": "Agreeableness",
    "conscientiousness": "Conscientiousness",
    "negative_emotionality": "Negative Emotionality",
    "open_mindedness": "Open-Mindedness",
}

STEM = "I am someone who..."

SCALE_LABELS = {
    "1": "Disagree strongly",
    "2": "Disagree a little",
    "3": "Neutral; no opinion",
    "4": "Agree a little",
    "5": "Agree strongly",
}


@dataclass(frozen=True)
class Bfi2sItem:
    number: int
    text: str
    trait: str
    reverse: bool

    @property
    def item_id(self) -> str:
        return f"bfi2s_{self.number}"


# 15-item short form: 3 items per domain (2 forward + 1 reverse each), interleaved
# so consecutive questions aren't the same trait. Item numbers + wording + reverse
# flags are preserved from the BFI-2-S 30-item instrument.
ITEMS: list[Bfi2sItem] = [
    Bfi2sItem(11, "Is full of energy.", "extraversion", False),
    Bfi2sItem(2, "Is compassionate, has a soft heart.", "agreeableness", False),
    Bfi2sItem(13, "Is reliable, can always be counted on.", "conscientiousness", False),
    Bfi2sItem(4, "Worries a lot.", "negative_emotionality", False),
    Bfi2sItem(5, "Is fascinated by art, music, or literature.", "open_mindedness", False),
    Bfi2sItem(16, "Is outgoing, sociable.", "extraversion", False),
    Bfi2sItem(7, "Is sometimes rude to others.", "agreeableness", True),
    Bfi2sItem(3, "Tends to be disorganized.", "conscientiousness", True),
    Bfi2sItem(9, "Tends to feel depressed, blue.", "negative_emotionality", False),
    Bfi2sItem(15, "Is original, comes up with new ideas.", "open_mindedness", False),
    Bfi2sItem(21, "Prefers to have others take charge.", "extraversion", True),
    Bfi2sItem(12, "Assumes the best about people.", "agreeableness", False),
    Bfi2sItem(23, "Is persistent, works until the task is finished.", "conscientiousness", False),
    Bfi2sItem(14, "Is emotionally stable, not easily upset.", "negative_emotionality", True),
    Bfi2sItem(10, "Has little interest in abstract ideas.", "open_mindedness", True),
]

ITEMS_BY_ID: dict[str, Bfi2sItem] = {it.item_id: it for it in ITEMS}

SHADOW_MAP: dict[str, tuple[str, str]] = {
    "open_mindedness": ("Flightiness, lack of follow-through", "Rigidity, intellectual avoidance"),
    "conscientiousness": ("Rigidity, fear of spontaneity", "Drift, missed commitments"),
    "extraversion": ("Avoidance of solitude/depth", "Withdrawal, missed connection"),
    "agreeableness": ("Conflict avoidance, unspoken resentment", "Combativeness, isolation"),
    "negative_emotionality": ("Rumination, catastrophizing", "Emotional flatness, missed signals"),
}

HIGH_THRESHOLD = 70.0
LOW_THRESHOLD = 30.0


def score_personality(responses: dict[str, int]) -> dict[str, float]:
    """item_id->1..5 to 0-100 per trait. Reverse=6-raw; trait=mean; rescale (m-1)/4*100."""
    sums = dict.fromkeys(TRAITS, 0.0)
    counts = dict.fromkeys(TRAITS, 0)
    for item in ITEMS:
        raw = responses.get(item.item_id)
        if raw is None:
            continue
        raw = max(1, min(5, int(raw)))
        val = (6 - raw) if item.reverse else raw
        sums[item.trait] += val
        counts[item.trait] += 1
    scores: dict[str, float] = {}
    for t in TRAITS:
        scores[t] = 50.0 if counts[t] == 0 else round((sums[t] / counts[t] - 1.0) / 4.0 * 100.0, 1)
    return scores


def derive_shadow_traits(
    scores: dict[str, float], *, high: float = HIGH_THRESHOLD, low: float = LOW_THRESHOLD
) -> list[str]:
    active: list[str] = []
    for trait, score in scores.items():
        if trait not in SHADOW_MAP:
            continue
        high_shadow, low_shadow = SHADOW_MAP[trait]
        if score >= high:
            active.append(f"{trait}:high:{high_shadow}")
        elif score <= low:
            active.append(f"{trait}:low:{low_shadow}")
    return active


def items_payload() -> list[dict]:
    return [
        {
            "item_id": it.item_id,
            "number": it.number,
            "text": it.text,
            "trait": it.trait,
            "reverse_scored": it.reverse,
        }
        for it in ITEMS
    ]
