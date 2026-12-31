"""A kind of person can be taken out on the approval page, and what is only theirs goes with them."""

from __future__ import annotations

from mde_compass.domain.package import Package
from mde_compass.engine.package_walk import numbers_in, pointed_at, text_spots
from mde_compass.views.package_view import approval_view

from .test_package_change import applied, touch


def test_a_person_goes_with_what_is_only_theirs(example: Package) -> None:
    who = example.people[-1]
    theirs = {s.id for s in example.screens if s.people == [who.id]}
    plan = touch(example, action="remove_person", target=who.id)
    out = applied(example, plan)
    assert out.find(who.id) is None and who.id not in pointed_at(out)
    assert not theirs & {s.id for s in out.screens}
    assert all(who.id not in numbers_in(spot.value) for spot in text_spots(out))
    assert all(r.applies_to != [] or example.find(r.id).applies_to == [] for r in out.rules)  # type: ignore[union-attr]
    assert any(who.name in n for n in plan.notices)


def test_who_the_app_is_for_stays(example: Package) -> None:
    plan = touch(example, action="remove_person", target=example.people[0].id)
    assert plan.error and not plan.ops


def test_a_person_line_offers_to_remove_them(example: Package) -> None:
    from mde_compass.domain.brief import Brief

    example.written = True
    lines = approval_view(Brief(package=example)).summary
    offered = [x.target for x in lines if x.remove_label]
    assert offered == [f"{w.id}.name" for w in example.people[1:]]
