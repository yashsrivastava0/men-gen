"""Prompt 13 fix 4: a document must not create twins (unit level; the saved freight run is replayed in
``tests/replay/test_fix4_document_twins.py``).

A document's features and roles are compared with the list the way facts from the chat are: "dispatcher" is the
"dispatchers" already there, "Load booking" is "load booking and tracking". Kinds of people are matched strictly
("customer admin" is not "customers"). The element already there keeps the person's own name."""

from __future__ import annotations

from pydantic import JsonValue

from mde_compass.domain.claims import Claim, Statement
from mde_compass.engine.document_flow import DocumentWrite, plan_from_claims


def _c(i: int, type_: str, text: str, name: str = "") -> Claim:
    return Claim(
        id=f"CLM-{i:03d}",
        source_id="SRC-001",
        statement=Statement(
            type=type_,  # type: ignore[arg-type]
            text=text,
            quote=text,
            pointer="page 1",
            confidence=0.9,
            name=name,
        ),
        status="used",
    )


def _write(claims: list[Claim], existing: dict[str, JsonValue], slot: str) -> DocumentWrite | None:
    return next((w for w in plan_from_claims(claims, existing).writes if w.slot_id == slot), None)


def _names(write: DocumentWrite | None) -> list[str]:
    assert write is not None and isinstance(write.value, list)
    return [str(v["name"]) for v in write.value if isinstance(v, dict)]


def test_a_role_named_again_in_the_singular_is_the_persons_role() -> None:
    existing: dict[str, JsonValue] = {
        "roles.list": [{"name": "dispatchers", "goal": "assign trucks"}, {"name": "customers"}]
    }
    claims = [
        _c(1, "user_or_role", "A dispatcher is a platform role.", "dispatcher"),
        _c(2, "user_or_role", "A customer admin is a platform role.", "customer admin"),
        _c(3, "user_or_role", "A branch manager is a platform role.", "branch manager"),
    ]
    write = _write(claims, existing, "roles.list")
    assert _names(write) == ["dispatchers", "customers", "customer admin", "branch manager"]
    assert write is not None and write.claim_ids == ["CLM-002", "CLM-003"]  # the twin added nothing
    assert write.value[0] == {"name": "dispatchers", "goal": "assign trucks"}  # type: ignore[index]


def test_a_feature_named_in_fewer_words_is_the_persons_feature() -> None:
    existing: dict[str, JsonValue] = {
        "scope.features": [
            {"name": "load booking and tracking", "intent": "customers book and track loads"},
            {"name": "dispatch assignment", "intent": "dispatchers assign trucks"},
        ]
    }
    claims = [
        _c(1, "requirement", "Customers can book a load.", "Load booking"),
        _c(2, "requirement", "Dispatchers can see open bookings.", "Dispatch management"),
    ]
    names = _names(_write(claims, existing, "scope.features"))
    # "Dispatch management" is a different job in plain words: code cannot judge it is the same, so it stays
    assert names == ["load booking and tracking", "dispatch assignment", "Dispatch management"]


def test_the_document_fills_in_only_what_the_persons_element_was_missing() -> None:
    existing: dict[str, JsonValue] = {"scope.features": [{"name": "Load booking"}]}
    claims = [_c(1, "requirement", "Customers can book a load with a pickup date.", "load booking")]
    write = _write(claims, existing, "scope.features")
    assert write is not None and write.claim_ids == ["CLM-001"]
    assert write.value == [  # the person's name, the document's intent
        {"name": "Load booking", "intent": "Customers can book a load with a pickup date."}
    ]


def test_an_element_named_twice_in_the_same_document_is_added_once() -> None:
    claims = [
        _c(1, "user_or_role", "Drivers use the app.", "drivers"),
        _c(2, "user_or_role", "A driver is a platform role.", "driver"),
    ]
    assert _names(_write(claims, {}, "roles.list")) == ["drivers"]


def test_kinds_of_people_are_matched_strictly() -> None:
    existing: dict[str, JsonValue] = {"roles.list": [{"name": "customers"}]}
    claims = [_c(1, "user_or_role", "Customer admins manage users.", "customer admins")]
    assert _names(_write(claims, existing, "roles.list")) == ["customers", "customer admins"]


def test_text_items_still_compare_whole_sentences() -> None:
    existing: dict[str, JsonValue] = {"constraints.must_use": ["Data stays in India"]}
    claims = [_c(1, "constraint", "Data must stay in India.")]
    write = _write(claims, existing, "constraints.must_use")
    assert write is not None and write.value == ["Data stays in India", "Data must stay in India"]
