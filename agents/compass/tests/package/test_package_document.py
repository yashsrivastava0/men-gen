"""A document is kept word for word: every line is one of the person's sentences, whatever its reader noticed (D-285)."""

from __future__ import annotations

from typing import Any

from mde_compass.compose import product_config
from mde_compass.domain.claims import Chunk
from mde_compass.domain.events import BatchAnswer, BatchAnswerItem
from mde_compass.domain.package import Package
from mde_compass.engine.feature_card import word_for
from mde_compass.engine.package_words import Talk, collect_words, document_text, keep_document
from mde_compass.testing import Conversation

LINES = [
    "Members reserve a drill and pick a day.",
    "Languages: Estonian and English.",
    "No chat, no payments. Lending of books maybe later.",
    "Colours: dark green on cream. The main screen is a list with large photos. No cartoon animals.",
]
DOCUMENT = f"# What we want\n- {LINES[0]}\n- **Languages**: Estonian and English.\n## Not wanted\n{LINES[2]}\n## Look\n{LINES[3]}\n"


def _pack() -> Package:
    pack = Package()
    text = "\n".join(["What we want", LINES[0], LINES[1], "Not wanted", LINES[2], "Look", LINES[3]])
    chunk = Chunk(id="CHK-1", source_id="SRC-001", index=0, text=text)
    assert keep_document(pack, [chunk], ["What we want", "Not wanted", "Look"]) == 4
    return pack


def test_every_line_is_kept_with_its_heading_and_never_twice() -> None:
    pack = _pack()
    assert [u.text for u in pack.words] == LINES
    assert [u.asked for u in pack.words] == ["What we want", "What we want", "Not wanted", "Look"]
    chunk = Chunk(id="CHK-2", source_id="SRC-001", index=1, text=f"Look\n{LINES[3]}")
    assert keep_document(pack, [chunk], ["Look"]) == 0
    assert document_text(pack).startswith("[What we want]\nMembers reserve")


def test_a_piece_of_a_line_points_to_the_line() -> None:
    pack = _pack()
    assert word_for(pack, "Lending of books", source="SRC-001", origin="document") == "U03"
    assert len(pack.words) == 4


def test_a_pasted_document_does_not_stand_there_a_second_time() -> None:
    pack = _pack()
    rows = collect_words(
        Talk(messages=[("t1", "\n".join(LINES)), ("t2", "Thank you, go on")]), pack
    )
    assert [u.text for u in rows if u.origin == "document"] == LINES
    assert [u.text for u in rows if u.origin == "message"] == ["Thank you, go on"]
    assert [u.id for u in rows][:4] == ["U01", "U02", "U03", "U04"]


async def test_an_uploaded_document_reaches_the_planner_the_look_and_the_package() -> None:
    from mde_compass.compose import build_service

    svc = build_service(memory=True, compass_config=product_config())
    conv = await Conversation.start(svc)
    res = await svc.ingest_upload(conv.caller, conv.session_id, "want.md", DOCUMENT.encode())
    conv.events.extend(res.events)
    await conv.say("Here is our document.")
    seen: set[str] = set()
    for _ in range(8):
        form: Any = [e.payload for e in conv.events if e.type == "question_batch"][-1]
        if form["batch_id"] in seen or await conv.state() != "INTERVIEWING":
            break
        seen.add(form["batch_id"])
        cards = [c for g in form["groups"] for c in g["cards"]]
        assert "colours" not in [c.get("look_question") for c in cards], "the document names them"
        answers = [BatchAnswerItem(card_id=c["id"], action="you_decide") for c in cards]
        await conv.send(
            BatchAnswer(event_id=conv._id(), batch_id=form["batch_id"], answers=answers)
        )
    assert await conv.state() == "BRIEF_REVIEW"
    brief: Any = await conv.brief()
    words = [w["text"] for w in brief["package"]["words"]]
    assert all(line in words for line in LINES)
    assert brief["package"]["look"]["colours"]["own_words"] == "Colours: dark green on cream."
    forms: list[Any] = [e.payload for e in conv.events if e.type == "question_batch"]
    shown = {
        (c["id"], c["question"]) for form in forms for g in form["groups"] for c in g["cards"]
    }  # a form that comes back is the same form
    assert len(shown) == len({n for n, _ in shown}), "a question number was given twice"


async def test_a_document_on_the_approval_page_is_written_into_the_package() -> None:
    from mde_compass.compose import build_service

    svc = build_service(memory=True, compass_config=product_config())
    conv = await Conversation.start(svc)
    await conv.say("Neighbours lend each other tools, you decide everything")
    await conv.command("finish_with_defaults")
    assert await conv.state() == "BRIEF_REVIEW"
    before: Any = await conv.brief()
    res = await svc.ingest_upload(conv.caller, conv.session_id, "want.md", DOCUMENT.encode())
    conv.events.extend(res.events)
    assert await conv.state() == "BRIEF_REVIEW"
    after: Any = await conv.brief()
    words = [w["text"] for w in after["package"]["words"]]
    assert all(line in words for line in LINES) and after["package"]["written"]
    names = {f["name"] for f in before["package"]["features"]}
    assert names <= {f["name"] for f in after["package"]["features"]}, "nothing chosen is lost"
    # the package was written again: every line of the document has its place, or a reason why not
    used = str({k: v for k, v in after["package"].items() if k != "words"})
    for w in after["package"]["words"]:
        assert w["id"] in used or w["no_place"], w["text"]
    assert before["package"]["words"][0] in after["package"]["words"]
