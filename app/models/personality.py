"""Onboarding wire models: personality test, values inventory, identity, mind map."""

from __future__ import annotations

from pydantic import BaseModel, Field


# ---- Demographics (collected first, before the quiz) ----
class DemographicsSubmission(BaseModel):
    name: str = Field(min_length=1)
    dob: str | None = None  # "YYYY-MM-DD"
    gender: str | None = None
    occupation: str | None = None
    location: str | None = None


class DemographicsResult(BaseModel):
    name: str
    dob: str | None = None
    age: int | None = None
    gender: str | None = None
    occupation: str | None = None
    location: str | None = None


# ---- Personality (BFI-2-S) ----
class PersonalityItem(BaseModel):
    item_id: str
    number: int
    text: str
    trait: str
    reverse_scored: bool


class PersonalityItemsOut(BaseModel):
    scale_min: int = 1
    scale_max: int = 5
    scale_labels: dict[str, str]
    stem: str
    items: list[PersonalityItem]


class PersonalityResponseItem(BaseModel):
    item_id: str
    value: int = Field(ge=1, le=5)


class PersonalitySubmission(BaseModel):
    responses: list[PersonalityResponseItem]


class PersonalityResult(BaseModel):
    trait_scores: dict[str, float]  # 0-100 per trait
    shadow_traits: list[str]


# ---- Values (Schwartz) ----
class ValueItem(BaseModel):
    value_name: str
    description: str


class ValuesItemsOut(BaseModel):
    scale_min: int = 1
    scale_max: int = 6
    items: list[ValueItem]


class ValueRatingIn(BaseModel):
    value_name: str
    score: int = Field(ge=1, le=7)


class ValuesSubmission(BaseModel):
    rankings: list[ValueRatingIn]


class ValueOut(BaseModel):
    value_name: str
    rank: int
    score: float
    description: str


class ValuesResult(BaseModel):
    values: list[ValueOut]


# ---- Identity ----
class IdentitySubmission(BaseModel):
    best: str
    present: str
    shadow: str


class IdentityResult(BaseModel):
    mind_map_id: str


# ---- Mind map ----
class MindMapOut(BaseModel):
    id: str
    personality: dict[str, float]
    shadow_traits: list[str]
    values: list[ValueOut]
    identity: dict[str, str]
    demographics: dict = Field(default_factory=dict)
    created_at: str
