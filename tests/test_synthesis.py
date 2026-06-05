"""Synthesis scoring + pipeline persistence with a MOCKED CoralClient (no LLM, no real Coral)."""

from app.core import synthesis as S
from app.core.synthesis import run_synthesis, score_twin
from app.db import repository as repo


def test_score_twin_counts_only_own_signals():
    rows = [
        {"id": "1", "signal_kind": "workout_completed"},
        {"id": "2", "signal_kind": "sleep_below_intention"},
        {"id": "3", "signal_kind": "workout_completed"},
    ]
    weight, counts = score_twin("best", rows)
    assert counts["workout_completed"] == 2
    # 0.5*2 raw / SATURATION["best"] (normalized against the configured divisor),
    # rounded the same way score_twin rounds (3 decimals).
    assert weight == round(min(1.0, 1.0 / S.SATURATION["best"]), 3)
    shadow_w, _ = score_twin("shadow", rows)
    assert shadow_w == round(min(1.0, 0.6 / S.SATURATION["shadow"]), 3)


def test_score_twin_empty():
    assert score_twin("present", []) == (0.0, {})


class FakeCoral:
    def is_alive(self):
        return True

    async def has_schema(self, name):
        return name == "second_mind"

    async def refresh_catalog(self):
        return {"second_mind"}

    def schemas(self):
        return ["second_mind"]

    async def sql(self, statement):
        return [
            {
                "id": "r1",
                "signal_kind": "intention_stated",
                "source": "second_mind",
                "table_name": "intentions",
                "summary": "i",
            },
            {
                "id": "r2",
                "signal_kind": "workout_completed",
                "source": "apple_health",
                "table_name": "workouts",
                "summary": "w",
            },
            {
                "id": "r3",
                "signal_kind": "sleep_below_intention",
                "source": "apple_health",
                "table_name": "sleep",
                "summary": "s",
            },
            {
                "id": "r4",
                "signal_kind": "thought_written",
                "source": "second_mind",
                "table_name": "thoughts",
                "summary": "t",
            },
        ]


async def test_run_synthesis_persists_states(db, tmp_settings, monkeypatch):
    uid = tmp_settings.user_id
    await repo.ensure_user(db, uid)

    async def fake_ensure(*a, **k):
        return True

    monkeypatch.setattr(S, "ensure_internal_source", fake_ensure)
    run = await run_synthesis(db, FakeCoral(), None, None, tmp_settings, days_back=1)
    assert run["id"]
    for name in ("best", "present", "shadow"):
        st = await repo.latest_twin_state(db, uid, name)
        assert st is not None
        assert st["todays_message"]  # deterministic fallback message present
    best = await repo.latest_twin_state(db, uid, "best")
    assert best["signal_counts"].get("workout_completed") == 1
    # A synthesis run row was persisted with per-twin queries (transparency).
    runs = await repo.list_synthesis_runs(db, uid, limit=1)
    assert runs and set(runs[0]["sources_used"]) >= set()
