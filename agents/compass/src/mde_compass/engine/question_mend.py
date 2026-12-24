"""What code puts right on a planned question of the package talk before it is judged (prompt 14, 3.2).

A person answers at most eight questions, so a good one is not thrown away for a slip in its bookkeeping. In this order:
put it right here; leave out the one answer that is wrong, while three are left; only then is the model asked once more
(``question_pipeline``) and only then is the question dropped. Nothing is written for the model here: no wording is
changed, an answer is only left out, and a recommendation without a reason is only taken off."""

from __future__ import annotations

from mde_compass.catalog.checklist import checklist
from mde_compass.domain.cards import Card, CardOption
from mde_compass.engine.language import normalize
from mde_compass.engine.question_lines import lines_of, share_found
from mde_compass.engine.question_package import CHOICES, MAX_OPTIONS, MIN_OPTIONS
from mde_compass.engine.question_validators import ValidationContext, option_faults
from mde_compass.engine.terms import extract_terms, stem


def _distinct(options: list[CardOption]) -> list[CardOption]:
    seen: set[str] = set()
    out: list[CardOption] = []
    for option in options:
        key = normalize(option.label)
        if key and key not in seen:
            seen.add(key)
            out.append(option)
    return out


def _without_faults(
    card: Card, options: list[CardOption], ctx: ValidationContext
) -> list[CardOption]:
    kept = list(options)
    for option in options:
        if len(kept) > MIN_OPTIONS and option_faults(option, card, ctx):
            kept = [o for o in kept if o is not option]
    return kept


def _recommended(options: list[CardOption]) -> CardOption | None:
    """The one recommended answer that says why. One without a reason passes it on to the only answer that has one."""
    marked = [o for o in options if o.recommended]
    if not marked:
        return None
    honest = next((o for o in marked if o.reason.strip()), None)
    explained = [o for o in options if o.reason.strip()]
    return honest or (explained[0] if len(explained) == 1 else None)


def _in_their_words(label: str, user_text: str) -> bool:
    said = {stem(w) for w in extract_terms(user_text)}
    return share_found({stem(w) for w in extract_terms(label)}, said) == 1.0


def _cut(options: list[CardOption], best: CardOption | None) -> list[CardOption]:
    if len(options) <= MAX_OPTIONS:
        return options
    keep = options[:MAX_OPTIONS]
    if best is not None and not any(o is best for o in keep):
        keep = [*keep[:-1], best]
    return keep


def _changes(card: Card) -> list[str]:
    """What the answer changes, from the checklist lines it decides, when the model left it out."""
    said = [u for u in card.unlocks if u.strip()]
    lang = card.language if card.language in ("en", "hi") else "en"
    lines = (checklist().line(x) for x in lines_of(card.need_ids))
    return said or [line.changes[lang] for line in lines if line is not None]


def mend(card: Card, ctx: ValidationContext) -> Card:
    """The card with everything put right that code can put right without writing a word of it."""
    update: dict[str, object] = {
        "unlocks": _changes(card),
        "intent": card.intent.strip() or card.question.strip(),
    }
    if card.type in CHOICES:
        options = _without_faults(card, _distinct(card.options), ctx)
        best = _recommended(options) if card.type == "choose_one" else None
        options = _cut(options, best)
        assumed = None
        mended: list[CardOption] = []
        for i, option in enumerate(options):
            letter = chr(ord("A") + i)
            if option is best:
                assumed = letter
            own = option.basis == "your_words" and _in_their_words(option.label, ctx.user_text)
            mended.append(
                option.model_copy(
                    update={
                        "id": letter,
                        "basis": "your_words" if own else "suggestion",
                        "ticked": False,
                        "recommended": option is best,
                        "reason": option.reason if option is best else "",
                    }
                )
            )
        update["options"] = mended
        update["you_decide"] = card.you_decide.model_copy(update={"assumes": assumed})
    return card.model_copy(update=update)


__all__ = ["mend"]
