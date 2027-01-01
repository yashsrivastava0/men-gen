"""Plain words for what the structure checks found (CMP-13, audit D11): the person reads record names from the Brief,
never ids, and every access level reads as a sentence ("may not see that data at all", never "may only none it").
``Issue.detail`` is the machine text; it is never changed here."""

from __future__ import annotations

import re
from typing import Any

import pytest

from mde_compass.catalog.loader import load_catalog
from mde_compass.catalog.size_bands import get_band
from mde_compass.catalog.structure_rules import CHECK_CODES
from mde_compass.domain.brief import Brief
from mde_compass.domain.interview import InterviewBlock
from mde_compass.engine import structure_checks as checks
from mde_compass.engine.structure_testing import DOCTOR, FRONT_DESK, PATIENT, sample_app
from mde_compass.engine.structure_words import plain_claim

CATALOG = load_catalog()
MEDIUM = get_band("medium")
RECORD_ID = re.compile(r"\b[A-Z]{2,3}-\d{3,}\b")


def t_for(lang: str) -> Any:
    return lambda key, **values: CATALOG.t(key, lang, **values)


EN, HI = t_for("en"), t_for("hi")


def set_screen(brief: Brief, sid: str, **changes: object) -> Brief:
    out = brief.model_copy(deep=True)
    i = next(i for i, s in enumerate(out.screens) if s.id == sid)
    out.screens[i] = out.screens[i].model_copy(update=changes)
    return out


def set_entity(brief: Brief, eid: str, **changes: object) -> Brief:
    out = brief.model_copy(deep=True)
    i = next(i for i, e in enumerate(out.entities) if e.id == eid)
    out.entities[i] = out.entities[i].model_copy(update=changes)
    return out


def conflict(brief: Brief) -> checks.Issue:
    return next(
        i for i in checks.run_checks(brief, MEDIUM) if i.code == "screen_entity_access_conflict"
    )


# ------------------------------------------------------------------------------------ the access conflict


def test_a_role_with_no_access_reads_as_a_sentence_with_names_and_no_ids() -> None:
    brief = set_screen(
        sample_app(), "SCR-012", roles=[DOCTOR, FRONT_DESK]
    )  # notes: front desk "none"
    issue = conflict(brief)
    assert "may only none" in issue.detail  # the machine text the repair call reads is unchanged
    assert plain_claim(issue, brief, EN) == (
        "“Receptionist” can open the screen “Visit notes”, which changes “Visit note”, "
        "but may not see that data at all."
    )


def test_a_role_that_may_only_look_reads_as_only_look() -> None:
    brief = set_screen(sample_app(), "SCR-012", roles=[PATIENT])  # patients only view the notes
    text = plain_claim(conflict(brief), brief, EN)
    assert text == (
        "“Patient” can open the screen “Visit notes”, which changes “Visit note”, but may only look at it."
    )


def test_a_role_that_may_only_add_reads_as_only_add() -> None:
    brief = set_entity(
        sample_app(), "ENT-002", access={PATIENT: "create", DOCTOR: "edit", FRONT_DESK: "none"}
    )
    brief = set_screen(brief, "SCR-012", roles=[PATIENT])
    assert plain_claim(conflict(brief), brief, EN).endswith("but may only add to it.")


def test_several_roles_are_joined_and_mixed_levels_read_as_may_not_do_that() -> None:
    brief = set_entity(
        sample_app(), "ENT-002", access={PATIENT: "view", DOCTOR: "edit", FRONT_DESK: "none"}
    )
    brief = set_screen(
        brief, "SCR-012", roles=[PATIENT, FRONT_DESK]
    )  # nobody can edit: both blocked
    text = plain_claim(conflict(brief), brief, EN)
    assert text.startswith("“Patient” and “Receptionist” can open the screen “Visit notes”")
    assert text.endswith("but may not do that.")


def test_three_roles_read_as_a_list() -> None:
    brief = set_entity(sample_app(), "ENT-001", access={DOCTOR: "none"})
    issue = checks.make_issue(
        "screen_entity_access_conflict", ("SCR-009", "ENT-001", PATIENT, DOCTOR, FRONT_DESK)
    )
    assert plain_claim(issue, brief, EN).startswith(
        "“Patient”, “Doctor” and “Receptionist” can open the screen “Appointment details”, which shows “Appointment”"
    )


def test_hindi_reads_in_hindi_with_the_same_names() -> None:
    brief = set_screen(sample_app(), "SCR-012", roles=[DOCTOR, FRONT_DESK])
    text = plain_claim(conflict(brief), brief, HI)
    assert re.search(r"[ऀ-ॿ]", text) and "“Receptionist”" in text and "“Visit notes”" in text
    assert not RECORD_ID.search(text) and "none" not in text


# ----------------------------------------------------------------------------------------- every code


def _sample_issue(code: str, brief: Brief) -> checks.Issue:
    """One issue of ``code`` that names records of the sample app."""
    ids: dict[str, tuple[str, ...]] = {
        "dangling_ref": ("SCR-006", "ENT-099"),
        "screen_without_module": ("SCR-006",),
        "module_without_screens": ("MOD-002",),
        "module_entry_missing": ("MOD-002",),
        "screen_duplicate_name": ("SCR-006", "SCR-007"),
        "screen_near_duplicate": ("SCR-006", "SCR-009"),
        "flow_too_short": ("FLW-001",),
        "flow_role_cannot_access_step": ("FLW-001", "SCR-010", PATIENT),
        "entity_without_fields": ("ENT-001",),
        "entity_unused": ("ENT-001",),
        "entity_access_missing": ("ENT-001",),
        "screen_entity_access_conflict": ("SCR-012", "ENT-002", FRONT_DESK),
        "entity_key_invalid": ("ENT-001",),
        "field_key_invalid": ("ENT-001", "fee"),
        "field_type_money": ("ENT-001", "fee"),
        "field_type_hint": ("ENT-003", "due_date"),
        "role_without_access": (PATIENT,),
        "role_without_home": (FRONT_DESK,),
        "app_without_screens": ("APP-001",),
        "feature_without_screen": ("FTR-001",),
        "must_feature_without_flow": ("FTR-001",),
        "feature_thin": ("FTR-001",),
        "module_thin": ("MOD-002",),
        "screen_for_excluded_feature": ("SCR-006",),
        "screen_unreachable": ("SCR-006",),
        "screen_without_roles": ("SCR-006",),
        "module_too_big": ("MOD-002",),
        "thin_draft": (),
        "over_band": (),
        "fact_orphan": ("FCT-001",),
        "rule_unmet": ("health_data", "consent_privacy"),
        "unknown_pattern": ("SCR-006",),
        "unknown_field_type": ("ENT-001", "fee"),
    }
    detail = {
        "rule_unmet": "Health information needs a consent and privacy screen.",
    }.get(code, f"machine text naming {' '.join(ids[code])}")
    return checks.make_issue(code, ids[code], detail=detail)


def _app_with_a_date_hint() -> Brief:
    brief = sample_app()
    brief.meta.interview = InterviewBlock(size_band="medium", size_source="tier")
    doctor = next(e for e in brief.entities if e.id == "ENT-003")
    fields = [
        *doctor.fields,
        doctor.fields[0].model_copy(update={"key": "due_date", "name": "Due"}),
    ]
    return set_entity(brief, "ENT-003", fields=fields)


@pytest.mark.parametrize("code", CHECK_CODES)
@pytest.mark.parametrize("lang", ["en", "hi"])
def test_every_check_code_has_plain_words_without_ids(code: str, lang: str) -> None:
    brief = _app_with_a_date_hint()
    issue = _sample_issue(code, brief)
    text = plain_claim(issue, brief, t_for(lang))
    assert (
        text and text != issue.detail
    ) or code == "rule_unmet"  # rule_unmet is plain words already
    assert not RECORD_ID.search(text), text
    assert (
        "brief.structure" not in text and "{" not in text
    )  # no missing string, no unfilled placeholder
    if lang == "hi" and code != "rule_unmet":
        assert re.search(r"[ऀ-ॿ]", text), text


def test_a_fact_that_reached_no_module_is_quoted() -> None:
    brief = sample_app()
    text = plain_claim(_sample_issue("fact_orphan", brief), brief, EN)
    assert "“Patients can only see their own visit notes”" in text


def test_an_unknown_code_or_a_record_that_is_gone_keeps_todays_text() -> None:
    brief = sample_app()
    odd = checks.Issue("not_a_code", "warn", "none", ("SCR-001",), detail="today's text")
    assert plain_claim(odd, brief, EN) == "today's text"
    gone = checks.make_issue("entity_unused", ("ENT-404",), detail="no screen shows ENT-404")
    assert plain_claim(gone, brief, EN) == "no screen shows ENT-404"
    bare = checks.Issue("not_a_code", "warn", "none")
    assert plain_claim(bare, brief, EN) == "not_a_code"
