"""BFI-2-S scoring invariants (no LLM / no Coral needed)."""

from collections import Counter

from app.core import personality as P


def test_item_set_shape():
    # 15-item short form: 3 items per domain (2 forward + 1 reverse each).
    assert len(P.ITEMS) == 15
    assert sum(1 for it in P.ITEMS if it.reverse) == 5
    counts = Counter(it.trait for it in P.ITEMS)
    assert set(counts) == set(P.TRAITS)
    assert all(v == 3 for v in counts.values())


def test_uniform_neutral_scores_50():
    scores = P.score_personality({it.item_id: 3 for it in P.ITEMS})
    assert all(abs(v - 50.0) < 1e-6 for v in scores.values())


def test_uniform_max_agree_pulled_down_by_reverse_keying():
    # An undifferentiated "agree with everything" responder is pulled off the ceiling
    # by reverse-keying. With 2 forward + 1 reverse item per trait, all-5s scores
    # (5 + 5 + (6-5)) / 3 = 3.667 -> 66.67, not 100.
    scores = P.score_personality({it.item_id: 5 for it in P.ITEMS})
    assert all(abs(v - 66.67) < 0.1 for v in scores.values())


def test_differentiated_responder_maxes_traits():
    resp = {it.item_id: (5 if not it.reverse else 1) for it in P.ITEMS}
    scores = P.score_personality(resp)
    assert all(abs(v - 100.0) < 1e-6 for v in scores.values())


def test_missing_items_default_neutral():
    scores = P.score_personality({})
    assert all(v == 50.0 for v in scores.values())


def test_shadow_traits_high_and_low():
    high = P.derive_shadow_traits(dict.fromkeys(P.TRAITS, 95.0))
    assert len(high) == 5 and all(":high:" in s for s in high)
    low = P.derive_shadow_traits(dict.fromkeys(P.TRAITS, 5.0))
    assert len(low) == 5 and all(":low:" in s for s in low)
    none = P.derive_shadow_traits(dict.fromkeys(P.TRAITS, 50.0))
    assert none == []
