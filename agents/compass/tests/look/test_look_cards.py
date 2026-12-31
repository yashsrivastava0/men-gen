"""The look batch: what is proposed, what code repairs, what is asked, what is stored."""

from __future__ import annotations

import itertools
import re
from pathlib import Path
from typing import Any

import pytest

from mde_compass.calls.base import CallRunner
from mde_compass.calls.propose_look.adapter import LookAdapter
from mde_compass.calls.propose_look.fallback import wire_fallback
from mde_compass.calls.propose_look.spec import SPEC
from mde_compass.calls.testing import ScriptedGateway, make_client
from mde_compass.catalog import load_catalog
from mde_compass.domain.brief import Brief
from mde_compass.domain.cards import Card
from mde_compass.domain.common import BriefItem
from mde_compass.domain.package import FeatureCard, Line, Package, Palette, UserWords
from mde_compass.engine import look_cards as cards_mod
from mde_compass.engine import look_contrast as lc
from mde_compass.engine import look_words as lw
from mde_compass.engine.look_cards import (
    apply_look_answer,
    build_input,
    build_look_cards,
    check_proposal,
    complete_look,
    look_slots,
    others,
    propose_look,
    shown_palettes,
)
from mde_compass.engine.look_wire import (
    LayoutOut,
    LookOutput,
    PaletteOut,
    SketchItemOut,
    SketchOut,
    StyleOut,
)
from mde_compass.engine.ports import TurnContext

# The ideas name kinds of apps on purpose: the code must not know any of them.
IDEAS: dict[str, list[str]] = {
    "A dating app for trekkers": ["Profile", "Like", "Chat", "Plan a trek"],
    "Yoga classes near me": ["Timetable", "Book a mat"],
    "Stock for a pharmacy": ["Stock list", "Expiry warning"],
    "Lending tools between neighbours": ["Shelf", "Loans", "My tools"],
    "पड़ोस की दुकान से सामान मंगाना": ["सूची", "ऑर्डर"],
    "x": [],
}


def brief_of(
    idea: str, features: list[str] | None = None, *words: str, language: str = "en"
) -> Brief:
    pkg = Package(language=language)
    pkg.words = [UserWords(id=f"U{n:02d}", text=t) for n, t in enumerate((idea, *words), start=1)]
    pkg.app.sentence = Line(text=idea)
    pkg.features = [
        FeatureCard(id=f"F{n:02d}", name=name)
        for n, name in enumerate(features if features is not None else IDEAS.get(idea, []), start=1)
    ]
    return Brief(idea={"summary": BriefItem(value=idea)}, package=pkg)


class _Ports:
    def __init__(self, proposer: Any = None) -> None:
        self.look_proposer = proposer


def ctx(language: str = "en") -> TurnContext:
    return TurnContext(session_id="ses_look", tenant_id="t", language=language)


def no_model() -> Any:
    return _Ports()


def mock_ports() -> Any:
    return _Ports(LookAdapter(CallRunner(make_client([SPEC])), load_catalog()))


def ids() -> Any:
    n = itertools.count(1)
    return lambda: f"Q-{next(n):03d}"


def cards_for(brief: Brief, language: str = "en", out: LookOutput | None = None) -> list[Card]:
    proposal = check_proposal(out, brief, language=language)
    return build_look_cards(proposal, brief, language=language, new_id=ids())


def by_question(cards: list[Card]) -> dict[str, Card]:
    return {str(c.look_question): c for c in cards}


def all_readable_and_different(palettes: list[Palette]) -> None:
    assert len(palettes) == 4
    for p in palettes:
        assert lc.readable(p) and lc.told_apart(p), p
    for a, b in itertools.combinations(palettes, 2):
        assert lc.differ(a, b), (a, b)
    assert len({p.name for p in palettes}) == 4


@pytest.mark.parametrize("idea", list(IDEAS))
@pytest.mark.parametrize("ports", ["mock", "no model"])
async def test_five_cards_with_four_readable_palettes(idea: str, ports: str) -> None:
    brief = brief_of(idea)
    proposal = await propose_look(brief, mock_ports() if ports == "mock" else no_model(), ctx())
    assert proposal.used_fallback == (ports == "no model")
    cards = build_look_cards(proposal, brief, language="en", new_id=ids())
    q = by_question(cards)
    assert list(q) == ["style", "colours", "main_screen", "pictures", "liked_app"]
    assert q["pictures"].type == "choose_one" and len(q["pictures"].options) == 4
    all_readable_and_different(shown_palettes(q["colours"]))
    assert len(q["style"].options) == 4
    assert (
        len({o.look.style.model_dump_json() for o in q["style"].options if o.look and o.look.style})
        == 4
    )
    assert 2 <= len(q["main_screen"].options) <= 3
    for c in cards:
        assert c.origin == "look" and c.custom_input.enabled and c.you_decide.enabled
        assert sum(o.recommended for o in c.options) <= 1
        assert c.why_we_ask
    assert q["colours"].can_show_others and not q["style"].can_show_others
    assert q["liked_app"].type == "open_prompt" and q["liked_app"].skip.enabled
    assert all(c.type == "look" and c.sketch for c in cards[:3])
    assert 3 <= len(q["style"].sketch.items) <= 5  # type: ignore[union-attr]


def test_palettes_come_from_the_idea_and_are_stable() -> None:
    a = check_proposal(None, brief_of("A dating app for trekkers"), language="en")
    b = check_proposal(None, brief_of("A dating app for trekkers"), language="en")
    c = check_proposal(None, brief_of("Yoga classes near me"), language="en")
    assert a.palettes == b.palettes
    assert [p.main for p in a.palettes] != [p.main for p in c.palettes]


@pytest.mark.parametrize("ports", ["mock", "no model"])
@pytest.mark.parametrize("idea", ["A dating app for trekkers", "x"])
async def test_show_me_others_three_times_never_repeats(idea: str, ports: str) -> None:
    brief = brief_of(idea)
    model = mock_ports() if ports == "mock" else no_model()
    proposal = await propose_look(brief, model, ctx())
    card = by_question(build_look_cards(proposal, brief, language="en", new_id=ids()))["colours"]
    shown = shown_palettes(card)
    seen_ids = {o.id for o in card.options}
    for _ in range(3):
        proposal = await propose_look(brief, model, ctx(), shown=shown)
        new = others(card, proposal)
        assert new.id == card.id
        assert not seen_ids & {o.id for o in new.options}
        assert new.you_decide.assumes in {o.id for o in new.options}
        fresh = shown_palettes(new)
        all_readable_and_different(fresh)
        for p in fresh:
            assert all(lc.differ(p, old) for old in shown), p
        shown += fresh
        seen_ids |= {o.id for o in new.options}
        card = new
    assert len({(p.main, p.ground) for p in shown}) == 16


def test_show_me_others_asks_the_model_for_colours_only() -> None:
    brief = brief_of("Yoga classes near me")
    first = check_proposal(None, brief, language="en")
    assert build_input(brief, "en", []).wanted == "all"
    again = build_input(brief, "en", first.palettes)
    assert again.wanted == "colours" and len(again.shown) == 4


def hostile() -> LookOutput:
    pale = dict(
        ground="#FFFFFF",
        card="#FFFFFF",
        text="#EEEEEE",
        quiet_text="#EEEEEE",
        second="#C2410C",
        text_on_main="#1D4ED8",
        text_on_second="white",
    )
    good = {**pale, "text_on_second": "#FFFFFF"}
    return LookOutput(
        sketch=SketchOut(
            title="  ",
            items=[SketchItemOut(title="Offer ₹499", line="Rs 20 a day", badge="$5")] * 2
            + [SketchItemOut(title="x" * 200, line="only ₹ 30", badge="today")],
            main_action="",
            places=[],
        ),
        styles=[
            StyleOut(name="", line="", round=9, density="huge", letters="comic", dark=False),
            StyleOut(
                name="Same", line="y" * 500, round=9, density="huge", letters="comic", dark=False
            ),
            StyleOut(name="same", line="", round=0, density="calm", letters="classic", dark=True),
        ],
        palettes=[
            PaletteOut(name="A", line="", main="#1D4ED8", **good),
            PaletteOut(name="A", line="", main="#1E50D9", **good),  # the same blue again
            PaletteOut(name="", line="", main="blue", **good),  # not a colour
            PaletteOut(name="A", line="", main="#FFFFFF", **good),  # drowns
            PaletteOut(name="A", line="", main="#047857", **good),
            PaletteOut(name="B", line="", main="#7E22CE", **pale),  # text_on_second is a word
        ],
        layouts=[
            LayoutOut(layout="carousel", label="", line=""),
            LayoutOut(layout="MAP", label="", line=""),
            LayoutOut(layout="map", label="again", line=""),
        ],
        recommended_style=1,  # the dropped one
        style_reason="because",
        recommended_palette=5,
        palette_reason="it fits",
        recommended_layout=2,
        layout_reason="",  # no reason, no recommendation
    )


def test_a_wrong_answer_of_the_model_is_repaired_or_replaced() -> None:
    brief = brief_of("Lending tools between neighbours")
    proposal = check_proposal(hostile(), brief, language="en")
    all_readable_and_different(proposal.palettes)
    assert [p.main for p in proposal.palettes[:2]] == ["#1D4ED8", "#047857"]
    assert [p.name for p in proposal.palettes[:2]] == ["A", "A 2"]
    names = [s.name for s in proposal.styles]
    assert len(names) == 4 == len({n.casefold() for n in names}) and all(names)
    assert all(len(s.line) <= 80 for s in proposal.styles)
    assert [x.layout for x in proposal.layouts] == ["map", "list"]
    assert all(x.label and x.line for x in proposal.layouts)
    assert proposal.recommended_palette == 1 and proposal.palette_reason == "it fits"
    assert proposal.recommended_layout == -1
    sketch = proposal.sketch
    text = sketch.model_dump_json()
    assert not re.search(r"₹|\$|Rs 20", text)
    assert sketch.title and sketch.main_action and len(sketch.places) >= 2
    assert 3 <= len(sketch.items) <= 5 and all(0 < len(i.title) <= 40 for i in sketch.items)


async def test_a_failing_model_gives_the_code_look() -> None:
    gateway = ScriptedGateway(TimeoutError())
    ports: Any = _Ports(LookAdapter(CallRunner(gateway), load_catalog()))  # type: ignore[arg-type]
    proposal = await propose_look(brief_of("Yoga classes near me"), ports, ctx())
    assert proposal.used_fallback
    all_readable_and_different(proposal.palettes)


def test_the_call_fallback_is_a_usable_answer() -> None:
    inp = build_input(brief_of("x", []), "hi", [])
    out = wire_fallback(inp)
    assert len(out.palettes) == 4 and len(out.styles) == 4 and len(out.layouts) == 3


@pytest.mark.parametrize(
    ("said", "dropped"),
    [
        ("The app should look calm and minimal.", "style"),
        ("Our colour is #1F6F43.", "colours"),
        ("It must be our green.", "colours"),
        ("The home screen should open on a map.", "main_screen"),
        ("I like the look, similar to Strava.", "liked_app"),
        ("डिज़ाइन सादा और शांत लुक वाला हो।", "style"),
    ],
)
def test_a_question_already_answered_is_not_asked(said: str, dropped: str) -> None:
    asked = [str(c.look_question) for c in cards_for(brief_of("x", ["One"], said))]
    assert dropped not in asked
    assert len(asked) == 4, asked


@pytest.mark.parametrize(
    "said",
    [
        "Members see a green dot when somebody is free.",
        "We show a list of orders and a map of the route.",
        "Booking must be simple.",
        "No black money, we take cards.",
    ],
)
def test_words_about_the_business_answer_no_look_question(said: str) -> None:
    assert len(cards_for(brief_of("x", ["One"], said))) == 5


def test_the_argument_for_words_outside_the_brief() -> None:
    brief = brief_of("x", ["One"])
    proposal = check_proposal(None, brief, language="en")
    cards = build_look_cards(
        proposal, brief, language="en", new_id=ids(), extra=["our colour is #123456"]
    )
    assert "colours" not in by_question(cards)


def test_hindi_cards_are_in_hindi() -> None:
    brief = brief_of("पड़ोस की दुकान से सामान मंगाना", language="hi")
    for c in cards_for(brief, "hi"):
        assert re.search(r"[ऀ-ॿ]", c.question) and c.language == "hi"


# ------------------------------------------------------------------------------------------------ answers
def answered(question: str, **kw: Any) -> tuple[Package, Card, Brief]:
    brief = brief_of("Lending tools between neighbours")
    card = by_question(cards_for(brief))[question]
    package = brief.package
    assert package is not None
    kw.setdefault("value", None)
    kw.setdefault("custom_text", None)
    apply_look_answer(package, card, word_id="U09", **kw)
    return package, card, brief


def test_a_tap_is_a_wish() -> None:
    package, card, _ = answered("colours", value="B")
    look = package.look
    assert look.palette == card.options[1].look.palette  # type: ignore[union-attr]
    assert (look.colours.mark, look.colours.strength, look.colours.words) == (
        "said",
        "wish",
        ["U09"],
    )
    assert look.colours.label == card.options[1].label
    assert look.sketch is not None


@pytest.mark.parametrize(
    ("words", "strength"),
    [
        ("It must be our green", "rule"),
        ("हमारा हरा रंग होना चाहिए", "rule"),
        ("tiene que ser nuestro verde", "rule"),
        ("maybe something green", "wish"),
    ],
)
def test_rule_or_wish(words: str, strength: str) -> None:
    package, _, _ = answered("colours", custom_text=words)
    assert package.look.colours.strength == strength
    assert package.look.colours.own_words == words


def test_the_persons_hex_stays_exactly_and_text_on_it_is_readable() -> None:
    for code in ("#1F6F43", "#FFEE00", "#777777", "#FFFFFF", "#000000", "#FAF9F7"):
        package, _, _ = answered("colours", custom_text=f"Our colour is {code}, no other")
        palette = package.look.palette
        assert palette is not None and palette.main == code, code
        assert lc.readable(palette), code
        assert lc.distance(palette.main, palette.ground) >= lc.APART, code
        assert package.look.colours.reason == ""


def test_their_two_colours_and_their_background() -> None:
    package, _, _ = answered(
        "colours", custom_text="blue #1D4E89 and orange #E8650A, background #FFF8E7"
    )
    palette = package.look.palette
    assert palette is not None
    assert (palette.main, palette.second, palette.ground) == ("#1D4E89", "#E8650A", "#FFF8E7")
    assert lc.readable(palette)


def test_a_named_colour_is_theirs_but_the_shade_is_marked_as_ours() -> None:
    package, _, _ = answered("colours", custom_text="our green", value="A")
    look = package.look
    assert look.palette is not None and look.palette.main == "#2E7D32"
    assert "shade" in look.colours.reason and look.colours.mark == "said"


def test_a_refused_colour_is_kept_and_never_chosen() -> None:
    brief = brief_of("x", ["One"])
    card = by_question(cards_for(brief))["colours"]
    pink = card.options[0].look.palette.model_copy(update={"main": "#D63384"})  # type: ignore[union-attr]
    card.options[0].look.palette = pink  # type: ignore[union-attr]
    package = brief.package
    assert package is not None
    apply_look_answer(package, card, value=None, custom_text="no pink", word_id="U05")
    assert [a.text for a in package.look.avoid] == ["no pink"]
    assert package.look.colours.mark == "guess" and package.look.colours.own_words == "no pink"
    assert package.look.colours.label == card.options[1].label
    assert package.look.palette is not None and package.look.palette.main != "#D63384"
    assert lw.colours_in("pink nahi chahiye")[0].refused
    assert lw.colours_in("गुलाबी नहीं")[0].refused


@pytest.mark.parametrize("said", ["Something warm, but no red please.", "earthy, nothing red"])
def test_a_wish_without_a_colour_name_still_chooses_the_set(said: str) -> None:
    package, _, _ = answered("colours", custom_text=said)
    palette = package.look.palette
    assert palette is not None and lw.fits_temperature(palette, "warm")
    assert not lw.is_refused(palette, ["#C62828"])
    assert package.look.colours.own_words == said
    assert lc.with_status(palette, ["#C62828"]).error == lc.STATUS_ERROR_NOT_RED
    assert lc.with_status(palette).error != lc.STATUS_ERROR_NOT_RED


def test_refused_colours_are_not_offered() -> None:
    brief = brief_of("x", ["One"], "no blue please", "no green please", "no red")
    proposal = check_proposal(None, brief, language="en")
    refused = ["#1D4ED8", "#2E7D32", "#C62828"]
    assert len(proposal.palettes) == 4
    assert not any(lw.is_refused(p, refused) for p in proposal.palettes)


def test_you_decide_takes_the_recommended_one_as_a_guess() -> None:
    brief = brief_of("Yoga classes near me")
    out = hostile()
    proposal = check_proposal(out, brief, language="en")
    card = by_question(build_look_cards(proposal, brief, language="en", new_id=ids()))["colours"]
    package = brief.package
    assert package is not None
    apply_look_answer(package, card, value=None, custom_text=None, word_id="U02", you_decide=True)
    assert package.look.palette == proposal.palettes[1]
    assert (package.look.colours.mark, package.look.colours.words) == ("guess", [])
    assert package.look.colours.reason == "it fits"


def test_style_and_main_screen_answers() -> None:
    package, card, _ = answered("style", value="B", custom_text="but dark")
    assert package.look.style_look is not None and package.look.style_look.dark
    assert package.look.style.own_words == "but dark"
    assert package.look.style.label == card.options[1].label
    package, _, _ = answered("main_screen", custom_text="a map please")
    assert package.look.main_layout == "map"
    assert package.look.sketch is not None and package.look.sketch.layout == "map"


def test_the_liked_app_may_be_skipped_or_said() -> None:
    package, _, _ = answered("liked_app", skipped=True)
    assert package.look.liked_app.mark == "open" and not package.look.liked_app.label
    brief = brief_of("x", ["One"])
    assert brief.package is not None
    card = by_question(cards_for(brief))["liked_app"]
    apply_look_answer(
        brief.package, card, value=None, custom_text=None, word_id="U02", skipped=True
    )
    assert "liked_app" not in by_question(cards_for(brief))  # not asked a second time
    words = "Strava, how the walks are shown. Our logo is #1F6F43"
    package, _, _ = answered("liked_app", custom_text=words)
    assert package.look.liked_app.label == "Strava"
    assert package.look.liked_app.own_words == "Strava, how the walks are shown."
    assert package.look.colours.own_words == "Our logo is #1F6F43"  # each half where it belongs
    assert package.look.palette is not None and package.look.palette.main == "#1F6F43"


def test_only_colours_after_the_liked_app_are_not_an_app() -> None:
    package, _, _ = answered("liked_app", custom_text="Our colour is blue, that is a must.")
    assert package.look.liked_app.mark == "open" and not package.look.liked_app.label
    assert package.look.colours.strength == "rule"


def test_a_long_wish_is_not_cut_in_the_middle() -> None:
    words = "The photo must be large. It should not look like a shop."
    package, _, _ = answered("main_screen", custom_text=words)
    assert package.look.main_screen.label == "The photo must be large."
    assert package.look.main_screen.own_words == words


@pytest.mark.parametrize("language", ["en", "hi"])
def test_complete_look_fills_the_rest_with_marked_guesses(language: str) -> None:
    brief = brief_of("Stock for a pharmacy", language=language)
    package = brief.package
    assert package is not None
    complete_look(package, brief)
    look = package.look
    assert look.palette is not None and lc.readable(look.palette)
    assert look.style_look and look.main_layout and look.sketch and look.avoid
    for line in (look.first_sight, look.letters, look.tone, look.pictures, *look.avoid):
        assert line.text and line.mark == "guess" and line.reason
    assert {look.style.mark, look.colours.mark, look.main_screen.mark} == {"guess"}


def test_complete_look_keeps_what_was_said_and_not_asked() -> None:
    brief = brief_of(
        "x", ["One"], "It must be our green, #1F6F43.", "The home screen opens on a map."
    )
    package = brief.package
    assert package is not None
    complete_look(package, brief)
    assert package.look.palette is not None and package.look.palette.main == "#1F6F43"
    assert (package.look.colours.strength, package.look.colours.words) == ("rule", ["U02"])
    assert package.look.main_layout == "map" and package.look.main_screen.words == ["U03"]
    assert package.look.main_screen.mark == "said"


def test_look_slots_mirror_only_what_there_is() -> None:
    assert look_slots(Package()) == {}
    package, _, _ = answered("liked_app", custom_text="Strava, the lines")
    apply_style = by_question(cards_for(brief_of("x", ["One"])))["style"]
    apply_look_answer(package, apply_style, value="C", custom_text=None, word_id="U03")
    slots = look_slots(package)
    catalog = load_catalog()
    assert set(slots) <= set(catalog.slots)
    assert slots["look.tone_words"] == ["friendly_playful"]
    assert slots["scope.references"] == [
        {"label": "Strava", "borrow": ["Strava, the lines"], "avoid": []}
    ]


def test_the_templates_render_and_user_words_are_wrapped() -> None:
    assert set(SPEC.spec.untrusted_inputs) >= {"project", "features", "said", "shown"}


def test_no_word_of_the_test_ideas_in_code_or_data() -> None:
    root = Path(cards_mod.__file__).parents[1]
    files = [
        *root.glob("engine/look_*.py"),
        *root.glob("calls/propose_look/*"),
        root / "catalog/look.yaml",
    ]
    banned = re.compile(
        r"\b(dating|trek\w*|yoga|pharmacy|medicine|clinic|neighbour\w*|lending|दवा|योग)\b",
        re.IGNORECASE,
    )
    for path in files:
        if path.is_file():
            found = banned.search(path.read_text(encoding="utf-8"))
            assert not found, (path.name, found)
