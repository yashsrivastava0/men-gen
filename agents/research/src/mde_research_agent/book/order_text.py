"""The package's words about one thing, ready to read for the calls that write and check.

A guess of the package is marked as one, because a guess may be corrected by a find and a said word may not. Numbers
of other records stay numbers and get their name once, so a reader never has to look them up.
"""

from __future__ import annotations

from collections.abc import Callable, Iterable, Mapping
from typing import Any

from mde_research_agent.intake.package import Said, said, sayings
from mde_research_agent.intake.tolerant import m, rows, s, strs

Name = Callable[[str], str]  # number -> "F02 Borrow a tool", "" when the package has no such record


PURPOSE, SHOWS = "What one wants to know here", "Shows, in the order of importance"
PREVIEW = "What the preview shows"
"""How the line begins that says what the preview pretends: the same for every thing an app keeps."""


def tell(value: Said) -> str:
    """A sentence, with the remark that it is only a guess."""
    return f"{value.text} (our guess)" if value.text and value.mark == "guess" else value.text


def _block(pairs: Iterable[tuple[str, str]]) -> str:
    return "\n".join(f"{head}: {text}" if head else text for head, text in pairs if text)


def _list(values: Iterable[str]) -> str:
    return "; ".join(v for v in values if v)


def _named(name: Name, numbers: Any) -> str:
    return _list(name(n) for n in strs(numbers))


def _tells(value: Any) -> str:
    return _list(tell(x) for x in sayings(value))


def rule_line(rule: Mapping[str, Any]) -> str:
    """A rule with who decided it: the person's own rules are never judged."""
    who = "said by the user" if s(rule.get("mark")) == "said" else "our guess"
    return f"{rule['id']} ({who}): {s(rule.get('text'))}"


def message_line(r: Mapping[str, Any]) -> str:
    """A message of the app: its words, when it comes, and what it opens."""
    parts = [f"“{s(r.get('text'))}”", s(r.get("when"))]
    parts += [f"Opens {to}." if (to := s(r.get("opens"))) else ""]
    return f"{r['id']} (message): " + " ".join(p for p in parts if p)


def feature_text(r: Mapping[str, Any], name: Name, rules: Mapping[str, Mapping[str, Any]]) -> str:
    return _block(
        [
            ("", tell(said(r.get("sentence")))),
            ("Why", tell(said(r.get("why")))),
            ("Who", _named(name, r.get("people"))),
            ("Starts", tell(said(r.get("starts")))),
            ("What one does", tell(said(r.get("does")))),
            ("What follows", tell(said(r.get("follows")))),
            ("The other side", tell(said(r.get("other_side")))),
            ("What if", _tells(r.get("what_if"))),
            ("Not part of it", _tells(r.get("not_part"))),
            ("Done when", tell(said(r.get("done_when")))),
            ("Rules", _rules(r, rules)),
            ("Screens", _named(name, r.get("screens"))),
            ("Remembers", _named(name, r.get("remembers"))),
            ("Needs", _named(name, r.get("needs"))),
            ("Leads to", _named(name, r.get("leads_to"))),
        ]
    )


def _rules(r: Mapping[str, Any], rules: Mapping[str, Mapping[str, Any]]) -> str:
    return " ".join(rule_line(rules[n]) for n in strs(r.get("rules")) if n in rules)


def path_text(r: Mapping[str, Any], name: Name) -> str:
    steps = [
        f"{n}. {s(step.get('text'))}" + (f" [{name(on)}]" if (on := s(step.get("screen"))) else "")
        for n, step in enumerate(rows(r.get("steps"), "text"), 1)
    ]
    return _block(
        [
            ("Who", _named(name, r.get("people"))),
            ("Steps", " ".join(steps)),
            ("What if", _tells(r.get("what_if"))),
            ("Done when", tell(said(r.get("done_when")))),
            ("Screens", _named(name, r.get("screens"))),
        ]
    )


def _action(a: Mapping[str, Any], name: Name) -> str:
    follows, to = s(a.get("follows")), name(s(a.get("to")))
    return s(a.get("text")) + (f" -> {follows}" if follows else "") + (f" [{to}]" if to else "")


def screen_text(r: Mapping[str, Any], name: Name, rules: Mapping[str, Mapping[str, Any]]) -> str:
    place = r.get("main_place")
    return _block(
        [
            (PURPOSE, tell(said(r.get("purpose")))),
            ("Main place at the bottom", str(place) if isinstance(place, int) and place else ""),
            ("Who", _named(name, r.get("people"))),
            ("Opened from", _named(name, r.get("comes_from"))),
            (SHOWS, _tells(r.get("shows"))),
            ("What one can do", _list(_action(a, name) for a in rows(r.get("does"), "text"))),
            ("Special cases", _tells(r.get("special"))),
            ("Rules", _rules(r, rules)),
            ("Features", _named(name, r.get("features"))),
        ]
    )


def thing_text(r: Mapping[str, Any], pretend: Said, languages: str) -> str:
    states = [
        f"{s(x.get('name'))}: {s(x.get('how'))}"
        + (f" ({s(x.get('others'))})" if x.get("others") else "")
        for x in rows(r.get("states"), "name")
    ]
    return _block(
        [
            ("Keeps", _list(strs(r.get("details")))),
            ("How many", tell(said(r.get("how_many")))),
            ("States", _list(states)),
            (PREVIEW, tell(pretend)),
            ("Languages of the app", languages),
        ]
    )


def rule_text(r: Mapping[str, Any], name: Name) -> str:
    figures = [
        " ".join(x for x in (s(f.get("value")), s(f.get("unit"))) if x)
        + (f" for {s(f.get('of'))}" if s(f.get("of")) else "")
        for f in rows(r.get("figures"), "value")
    ]
    return _block(
        [
            ("Our guess", s(r.get("text"))),
            ("Figures", _list(figures)),
            ("Features", _named(name, r.get("features"))),
            ("Screens", _named(name, r.get("screens"))),
        ]
    )


def look_up_text(r: Mapping[str, Any], name: Name) -> str:
    return _block(
        [
            ("Please look up", s(r.get("question"))),
            ("Where", s(r.get("here"))),
            ("Helps", _named(name, r.get("helps"))),
        ]
    )


def look_text(look: Mapping[str, Any]) -> str:
    def choice(part: str) -> str:
        c = m(look.get(part))
        words = _list(dict.fromkeys([s(c.get("label")), s(c.get("own_words"))]))
        who = {"said": "chosen by the user", "guess": "left to us"}.get(s(c.get("mark")), "")
        return f"{words} ({who})" if words and who else words

    drawn, palette, sketch = (m(look.get(k)) for k in ("style_look", "palette", "sketch"))
    colours = [f"{role} {code}" for role, code in palette.items() if s(code).startswith("#")]
    return _block(
        [
            ("Style", choice("style")),
            ("Density", s(drawn.get("density"))),
            ("Colours", choice("colours")),
            ("Set of colours", _list(colours)),
            ("Main screen", choice("main_screen")),
            ("An app the user likes", choice("liked_app")),
            ("What catches the eye first", tell(said(look.get("first_sight")))),
            ("Letters", tell(said(look.get("letters")))),
            ("Tone", tell(said(look.get("tone")))),
            ("Pictures", tell(said(look.get("pictures")))),
            ("Avoid", _tells(look.get("avoid"))),
            ("Words on the main button", s(sketch.get("main_action"))),
        ]
    )
