"""spec.book.words: every text of the app in every language."""

from __future__ import annotations

import json

from mde_spec_agent.lanes.book.maker import make
from mde_spec_agent.lanes.book.words.mock import handle
from mde_spec_agent.lanes.book.words.schema import WordsIn, WordsOut
from mde_spec_core.book.texts import figures, placeholders

BUTTON_MAX = 32


def whole(given: WordsIn, out: WordsOut) -> list[str]:
    errors: list[str] = []
    drafts = {r["key"]: r for r in (json.loads(x) for x in given.texts.splitlines() if x.startswith("{"))}  # fmt: skip
    codes = given.codes
    known = {p for r in drafts.values() for p in placeholders(str(r["text"]))}
    have: dict[tuple[str, str], str] = {}
    for w in out.words:
        if w.key not in drafts or w.language not in codes:
            errors.append(f"{w.key} [{w.language}]: is no key or language you were given")
        elif (w.key, w.language) in have:
            errors.append(f"{w.key} [{w.language}]: stands twice")
        have[(w.key, w.language)] = w.text
    missing = [f"{k} [{c}]" for k in drafts for c in codes if not have.get((k, c), "").strip()]
    if missing:
        errors.append(f"{len(missing)} rows are missing or empty, for example {', '.join(missing[:6])}")  # fmt: skip
    for (key, code), text in have.items():
        draft = drafts.get(key)
        if draft is None:
            continue
        source = str(have.get((key, codes[0])) or draft["text"])
        if code == codes[0] or not have.get((key, codes[0])):
            wanted, new = placeholders(draft["text"]), placeholders(text)
            more = [
                p for p in dict.fromkeys(new) if p not in wanted
            ]  # in place of an example value
            same = [p for p in new if p not in more] == wanted and set(more) <= known
        else:
            wanted = placeholders(source)
            same = placeholders(text) == wanted
        if not same:
            errors.append(f"{key} [{code}]: keep exactly these placeholders: {wanted}")
        if figures(text) != figures(source):
            errors.append(f"{key} [{code}]: keep the figures of the first language ({figures(source)})")  # fmt: skip
        if draft["kind"] == "button" and len(draft["text"]) <= BUTTON_MAX < len(text):
            errors.append(f"{key} [{code}]: a button holds at most {BUTTON_MAX} characters, this has {len(text)}")  # fmt: skip
    return errors[:20]


CALL = make(
    "words",
    version=1,
    given=WordsIn,
    answer=WordsOut,
    route="standard",
    effort="medium",
    untrusted=(
        "texts",
        "about",
        "people",
        "first_language",
        "other_languages",
        "refused",
        "questions",
    ),  # fmt: skip
    fallback=handle,
    validators=(whole,),
)
