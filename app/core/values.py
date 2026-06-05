"""Schwartz Theory of Basic Human Values — 10 values + a short inventory (signal, not clinical)."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class SchwartzValue:
    name: str
    description: str
    higher_order: str
    portrait: str


VALUES: list[SchwartzValue] = [
    SchwartzValue(
        "Self-Direction",
        "Independent thought and action — choosing, creating, exploring.",
        "openness_to_change",
        "Thinking up new ideas and being creative is important to this person; they like to do things in their own original way.",
    ),
    SchwartzValue(
        "Stimulation",
        "Excitement, novelty, and challenge in life.",
        "openness_to_change",
        "This person likes surprises and is always looking for new things to do.",
    ),
    SchwartzValue(
        "Hedonism",
        "Pleasure and enjoyment for oneself.",
        "openness_to_change",
        "Having a good time is important to this person; they like to treat themselves.",
    ),
    SchwartzValue(
        "Achievement",
        "Personal success through demonstrating competence.",
        "self_enhancement",
        "Being very successful is important to this person; they like to stand out and be admired.",
    ),
    SchwartzValue(
        "Power",
        "Status, prestige, and control over people and resources.",
        "self_enhancement",
        "It is important to this person to be in charge and have influence.",
    ),
    SchwartzValue(
        "Security",
        "Safety, harmony, and stability of self, relationships, and society.",
        "conservation",
        "Living in secure, stable surroundings is important to this person.",
    ),
    SchwartzValue(
        "Conformity",
        "Restraint of actions likely to upset others or violate norms.",
        "conservation",
        "This person believes people should follow the rules, even when no one is watching.",
    ),
    SchwartzValue(
        "Tradition",
        "Respect and commitment to the customs and ideas of one's culture or faith.",
        "conservation",
        "Tradition is important to this person; they follow customs handed down to them.",
    ),
    SchwartzValue(
        "Benevolence",
        "Preserving and enhancing the welfare of people close to you.",
        "self_transcendence",
        "It is very important to this person to help the people around them.",
    ),
    SchwartzValue(
        "Universalism",
        "Understanding, tolerance, and protection for all people and for nature.",
        "self_transcendence",
        "This person believes people should care for nature and for each other.",
    ),
]

VALUES_BY_NAME: dict[str, SchwartzValue] = {v.name: v for v in VALUES}

OPPOSITIONS = {
    "openness_to_change": "conservation",
    "conservation": "openness_to_change",
    "self_enhancement": "self_transcendence",
    "self_transcendence": "self_enhancement",
}


def items_payload() -> list[dict]:
    return [{"value_name": v.name, "description": v.description} for v in VALUES]


def score_values(ratings: dict[str, int]) -> list[dict]:
    """Rank values by score (desc). Unrated default to a neutral midpoint."""
    scored = [
        (v.name, float(ratings[v.name]) if ratings.get(v.name) is not None else 3.5) for v in VALUES
    ]
    scored.sort(key=lambda x: x[1], reverse=True)
    return [
        {
            "value_name": name,
            "rank": rank,
            "score": score,
            "description": VALUES_BY_NAME[name].description,
        }
        for rank, (name, score) in enumerate(scored, start=1)
    ]
