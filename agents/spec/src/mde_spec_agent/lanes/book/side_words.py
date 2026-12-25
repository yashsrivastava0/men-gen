"""All texts of the app in every language (step ``book_words``)."""

from __future__ import annotations

import json
from collections.abc import Collection

from mde_spec_agent.calls.base import Truncated
from mde_spec_agent.lanes.book.blocks import app_text, people_text, refused_text, words_text
from mde_spec_agent.lanes.book.engine import BookRun, TooLong, side_by_side
from mde_spec_agent.lanes.book.sorting import chunks
from mde_spec_agent.lanes.book.words.schema import WordsIn
from mde_spec_agent.lanes.book.words.spec import CALL as WORDS
from mde_spec_core.book.languages import language
from mde_spec_core.book.texts import kind_of, message_key, texts_of
from mde_spec_core.book.works import Word


def _named(code: str) -> str:
    x = language(code)
    return f"{x.name} ({code}, {'right to left' if x.direction == 'rtl' else 'left to right'})"


def _given(run: BookRun, batch: list[Word], questions: str) -> WordsIn:
    book = run.book
    codes = book.meta.languages
    character = [book.character.in_short, *book.character.must_hold]
    said = words_text(book, [x.id for x in book.lines if x.kind == "words"])
    return WordsIn(
        texts="\n".join(
            json.dumps(
                {"key": w.key, "kind": kind_of(w.key, book), "where": w.where, "text": w.text},
                ensure_ascii=False,
            )  # fmt: skip
            for w in batch
        ),
        about="\n".join(x for x in (app_text(book), *character, said) if x),
        people=people_text(book),
        first_language=_named(codes[0]),
        other_languages=", ".join(_named(c) for c in codes[1:]) or "none",
        refused=refused_text(book),
        questions=questions,
        keys=[w.key for w in batch],
        codes=list(codes),
    )


def _kept(run: BookRun, drafts: list[Word]) -> list[Word]:
    """Texts whose draft did not change keep their words, in every language."""
    before = run.final
    if before is None or not run.same_version:
        return []
    old = {w.key: w.text for w in texts_of(before)}
    have: dict[str, list[Word]] = {}
    for w in before.words:
        have.setdefault(w.key, []).append(w)
    wanted = set(run.book.meta.languages)
    failed = run.failed(WORDS.id)
    drafts = [w for w in drafts if w.where not in failed]
    return [
        x
        for w in drafts
        if old.get(w.key) == w.text and wanted <= {y.language for y in have.get(w.key, [])}
        for x in have[w.key]
        if x.language in wanted
    ]


async def write(run: BookRun, only: Collection[str] = (), questions: str = "", round: int = 1) -> None:  # fmt: skip
    """``only``: keys or record numbers to write again."""
    drafts = texts_of(run.book)
    kept = [] if only else _kept(run, drafts)
    done = {w.key for w in kept}
    wanted = [w for w in drafts if w.key not in done and (not only or w.key in only or w.where in only or w.where.partition(".")[0] in only)]  # fmt: skip

    async def part(batch: list[Word]) -> list[Word]:
        wheres = sorted({w.where for w in batch})
        try:
            got = await run.ask(WORDS, _given(run, batch, questions), order=f"texts from {batch[0].key}", about=wheres, round=round, splits=len(batch) > 1)  # fmt: skip
        except (Truncated, TooLong) as exc:
            if len(batch) == 1:
                raise
            run.note("portion", f"{type(exc).__name__}: halved", wheres)
            half = (len(batch) + 1) // 2
            return [*await part(batch[:half]), *await part(batch[half:])]
        run.made(got, wheres)
        where = {w.key: w.where for w in batch}
        return [
            Word(key=r.key, language=r.language, text=r.text, where=where[r.key])
            for r in got.output.words
            if r.key in where and r.language in run.book.meta.languages and r.text.strip()
        ]

    size = max(1, run.limits.portions.words // max(1, len(run.book.meta.languages)))
    new = [w for got in await side_by_side(part(b) for b in chunks(wanted, size)) for w in got]
    keys = {w.key for w in drafts}
    stay = [w for w in run.book.words if only and w.key in keys and w.key not in {x.key for x in new}]  # fmt: skip
    order = {w.key: n for n, w in enumerate(drafts)}
    codes = run.book.meta.languages
    rows = {(w.key, w.language): w for w in (*stay, *kept, *new)}
    run.book.words = sorted(rows.values(), key=lambda w: (order[w.key], codes.index(w.language)))
    for m in run.book.messages:
        m.text_key = message_key(m.id)
