"""Dynamic SQL assembly: @if/@endif gating, @requires, placeholder binding."""

from app.coral.query_builder import assemble, build_evidence_query

TEMPLATE = """-- @requires source:second_mind
SELECT 1 AS a, '{{window_start}}' AS ws
-- @if source:spotify
UNION ALL SELECT 2 AS a
-- @endif
-- @if source:apple_health
UNION ALL SELECT 3 AS a
-- @endif
"""


def test_only_installed_blocks_kept():
    sql, used, satisfiable = assemble(TEMPLATE, {"second_mind", "apple_health"})
    assert satisfiable is True
    assert "SELECT 3" in sql
    assert "SELECT 2" not in sql
    assert used == ["apple_health"]


def test_all_blocks_when_all_installed():
    sql, used, _ = assemble(TEMPLATE, {"second_mind", "apple_health", "spotify"})
    assert "SELECT 2" in sql and "SELECT 3" in sql
    assert set(used) == {"apple_health", "spotify"}


def test_requires_makes_unsatisfiable_when_missing():
    _sql, _used, satisfiable = assemble(TEMPLATE, {"spotify"})
    assert satisfiable is False  # second_mind required but absent


def test_real_templates_bind_window_and_gate_sources():
    # With apple_health present, the window bounds are both bound and the gated
    # apple_health block (which references window_start) is included.
    sql, used, sat = build_evidence_query(
        "best", {"second_mind", "apple_health"},
        window_start="2026-05-29 00:00:00", window_end="2026-05-29 23:59:59",
    )
    assert sat is True
    assert "{{window_start}}" not in sql and "{{window_end}}" not in sql
    assert "2026-05-29 00:00:00" in sql and "2026-05-29 23:59:59" in sql
    assert "second_mind.intentions" in sql
    assert "apple_health" in used


def test_real_template_second_mind_only():
    sql, _used, sat = build_evidence_query(
        "shadow", {"second_mind"}, window_start="2026-05-29 00:00:00", window_end="2026-05-29 23:59:59"
    )
    assert sat is True
    assert "second_mind.intentions" in sql
    assert "apple_health" not in sql  # gated out


def test_subqueries_split_per_source():
    from app.coral.query_builder import build_evidence_subqueries

    subs, sat = build_evidence_subqueries(
        "best", {"second_mind", "apple_health"},
        window_start="2026-05-29 00:00:00", window_end="2026-05-29 23:59:59",
    )
    assert sat is True
    # base (second_mind) + the apple_health blocks, each an independent SELECT
    assert len(subs) >= 2
    assert subs[0][0] == ["second_mind"]
    assert "second_mind.intentions" in subs[0][1]
    # no sub-query starts with UNION ALL (they must be standalone)
    for _sources, sql in subs:
        assert not sql.strip().upper().startswith("UNION")
        assert "{{window" not in sql
    # strava block excluded (not installed)
    assert all("strava" not in srcs for srcs, _ in subs)
