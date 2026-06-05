"""Mind-map assembly from the onboarding draft (no LLM needed)."""

from app.core import personality as P
from app.core import values as V
from app.core.mind_map import create_mind_map_from_identity
from app.db import repository as repo


async def test_draft_then_mind_map(db):
    uid = "default"
    await repo.ensure_user(db, uid)
    sc = P.score_personality({it.item_id: 3 for it in P.ITEMS})
    await repo.upsert_onboarding_draft(
        db, user_id=uid, personality=sc, shadow_traits=P.derive_shadow_traits(sc)
    )
    await repo.upsert_onboarding_draft(db, user_id=uid, values=V.score_values({"Power": 7}))
    mm = await create_mind_map_from_identity(
        db, None, user_id=uid, identity={"best": "b", "present": "p", "shadow": "d"}
    )
    assert mm["personality"]["extraversion"] == 50.0
    assert mm["identity"]["best"] == "b"
    assert mm["values"][0]["value_name"] == "Power"
    draft = await repo.get_onboarding_draft(db, uid)
    assert draft["personality"] is None  # cleared after mind map creation
    got = await repo.get_latest_mind_map(db, uid)
    assert got is not None and got["id"] == mm["id"]


async def test_mind_map_without_draft_uses_defaults(db):
    uid = "default"
    await repo.ensure_user(db, uid)
    mm = await create_mind_map_from_identity(
        db, None, user_id=uid, identity={"best": "x", "present": "y", "shadow": "z"}
    )
    assert set(mm["personality"]) == set(P.TRAITS)
    assert len(mm["values"]) == 10
