"""How a call of this lane is made (ADR 0014: one folder per call with ``schema.py``, ``mock.py``, ``spec.py`` and two
templates). ``make`` fills in what is the same for all of them.

* Templates may include what all writers share: ``{% include "shared/origins.jinja" %}`` (the root is the lane's folder).
* The answer is flat: a record inside a list holds only plain values and lists of plain values (``schema_check.py``), at most
  4 levels deep, at most 16 fields that may be null, no open maps, no ``Any``. Say in ``Field(description=...)`` what a
  field must hold: the schema goes to the model.
* Every input that carries words of the package, the research, or an earlier answer is untrusted data.
"""

from __future__ import annotations

import hashlib
from collections.abc import Callable
from functools import cache
from pathlib import Path
from typing import Any, Literal, TypeVar

from pydantic import BaseModel, ConfigDict

from mde_contracts.gateway import CallSpec
from mde_spec_agent.calls.base import CallInput, SpecCallSpec, Validator
from mde_spec_core.book.limits import limits
from mde_spec_core.canon import canonical_json

LANE = Path(__file__).parent
I = TypeVar("I", bound="BookIn")  # noqa: E741
O = TypeVar("O", bound="BookOut")  # noqa: E741


class BookIn(CallInput):
    """Base of every input. ``already``: names and texts of an earlier version that must stay as they are; like ``reask`` it
    does not count for the key of the saved answer (``book.keys``)."""

    already: str = ""


class BookOut(BaseModel):
    """Base of every answer and of every record inside it: closed."""

    model_config = ConfigDict(extra="forbid")


_NOT_ON_SHEET = {"content", "zone", "closed", "decisions", "needs_names", "rejected", "drawing"}


def told(value: Any) -> int:
    """How many characters of text somebody has to read. Names, numbers and sources have no blank and do not count, nor
    does the content of a layout: it repeats the sheet, for the picture, and is printed shortened. The name of a zone
    stands in every row of a layout and is no text either. How a question was closed never comes into the book, what was
    decided and which names are wanted stand elsewhere in it."""
    if isinstance(value, BaseModel):
        value = value.model_dump()
    if isinstance(value, dict):
        return sum(told(v) for k, v in value.items() if k not in _NOT_ON_SHEET)
    if isinstance(value, list | tuple):
        return sum(map(told, value))
    return len(value) if isinstance(value, str) and " " in value.strip() else 0


def short_enough(given: Any, out: BaseModel) -> list[str]:
    """``given.most`` characters, 0 = no limit. What is longer does not fit into what one worker reads, and says things
    more than once."""
    size = told(out)
    if not given.most or size <= given.most * (1 + limits().texts.slack):
        return []
    return [
        f"the texts of the answer have {size} characters together, at most {given.most} are allowed. Say each fact once, "
        "where it is looked up, and only its key elsewhere; join rows that end the same; write notes instead of sentences. "
        "Lose no answer, no value, no name and no sentence the person reads"
    ]


def make(
    here: str,
    *,
    version: int,
    given: type[I],
    answer: type[O],
    route: Literal["fast", "standard", "deep"],
    untrusted: tuple[str, ...],
    fallback: Callable[[I], O],
    validators: tuple[Validator, ...] = (),
    asks_again: tuple[Validator, ...] = (),
    effort: str = "medium",
    max_output_tokens: int = 16000,
    timeout_s: float = 900.0,  # covers the retries too; one attempt is cut by the route's own limit
) -> SpecCallSpec[I, O]:
    """``here`` is the folder's name; the call's id is ``spec.book.<here>``."""
    return SpecCallSpec(
        spec=CallSpec(
            id=f"spec.book.{here}",
            version=version,
            input_model=given,
            output_model=answer,
            system_template=f"{here}/system.jinja",
            user_template=f"{here}/user.jinja",
            template_root=LANE,
            route=route,
            reasoning_effort=effort,  # type: ignore[arg-type]
            max_output_tokens=max_output_tokens,
            mock_handler=f"mde_spec_agent.lanes.book.{here}.mock:handle",
            untrusted_inputs=(*untrusted, "already"),
            cacheable=False,
            repair=True,
            fallback=f"spec.book.{here}",
        ),
        kind=f"BOOK-{here.upper()}",
        timeout_s=timeout_s,
        fallback=fallback,
        validators=validators,
        asks_again=asks_again,
        split_reask=True,
    )


@cache
def _folder_hash(folder: str) -> str:
    h = hashlib.sha256()
    for name in (folder, "shared"):
        for p in sorted((LANE / name).glob("*.jinja")):
            h.update(p.name.encode() + p.read_bytes())
    return h.hexdigest()[:8]


@cache
def _outside_hash(root: str, folder: str) -> str:
    """A call whose templates lie elsewhere (Verify's): its own folder and what its calls share."""
    h = hashlib.sha256()
    for p in [*sorted(Path(root, folder).glob("*.jinja")), *sorted(Path(root).glob("*.jinja"))]:
        h.update(p.name.encode() + p.read_bytes())
    return h.hexdigest()[:8]


def prompt_version(call: SpecCallSpec[Any, Any]) -> str:
    """Changes with the templates of the call and with what all calls share."""
    name, root = call.id.rsplit(".", 1)[-1], call.spec.template_root
    if root is not None and Path(root) != LANE:
        return _outside_hash(str(root), name)
    return _folder_hash(name)


@cache
def lane_version() -> str:
    """Changes with any prompt or schema of the lane."""
    h = hashlib.sha256()
    for p in sorted([*LANE.glob("*/*.jinja"), *LANE.glob("*/schema.py")]):
        h.update(p.relative_to(LANE).as_posix().encode() + p.read_bytes())
    return h.hexdigest()[:12]


@cache
def schema_version(model: type[BaseModel]) -> str:
    return hashlib.sha256(canonical_json(model.model_json_schema()).encode("utf-8")).hexdigest()[:8]
