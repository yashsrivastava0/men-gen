"""What the five asking calls share (cast, features, questions, read_page, check_finds): the base model of their shapes, text
cut into untrusted blocks, and one function that builds their specs.

Each input keeps its facts in small records, for the mock and the fallback, and one field ``text`` made from them, which is
all the model reads. ``text`` is a list, because the gateway cuts one untrusted block at 20,000 characters.
"""

from __future__ import annotations

from collections.abc import Callable, Iterable, Sequence
from pathlib import Path
from typing import Any, Literal, TypeVar

from pydantic import BaseModel, ConfigDict

from mde_contracts.gateway import CallSpec
from mde_research_agent.calls.base import ResearchCallSpec, Validator

TEMPLATES = Path(__file__).resolve().parent.parent / "templates"
BLOCK_CHARS = 19_000

I = TypeVar("I", bound=BaseModel)  # noqa: E741
O = TypeVar("O", bound=BaseModel)  # noqa: E741


class W(BaseModel):
    model_config = ConfigDict(extra="forbid")


def block(title: str, lines: Iterable[str]) -> list[str]:
    """``[TITLE]`` and its lines in as many blocks as the size asks for; nothing without lines."""
    out: list[str] = []
    now: list[str] = []
    size = 0
    for line in (x[: BLOCK_CHARS - 200] for x in lines if x.strip()):
        if now and size + len(line) > BLOCK_CHARS - 200:
            out.append("\n".join(now))
            now, size = [], 0
        now.append(line)
        size += len(line) + 1
    if now:
        out.append("\n".join(now))
    many = len(out) > 1
    return [f"[{title}{f', part {i}' if many else ''}]\n{b}" for i, b in enumerate(out, 1)]


def make_spec(
    call_id: str,
    *,
    version: int,
    template: str,
    takes: type[I],
    gives: type[O],
    route: Literal["fast", "standard"],
    effort: Literal["none", "low", "medium", "high"],
    tokens: int,
    timeout_s: float,
    handler: str,
    fallback: Callable[[I], O],
    validators: Sequence[Validator] = (),
) -> ResearchCallSpec[Any, Any]:
    return ResearchCallSpec(
        spec=CallSpec(
            id=call_id,
            version=version,
            input_model=takes,
            output_model=gives,
            system_template=f"book_{template}.system.jinja",
            user_template=f"book_{template}.user.jinja",
            template_root=TEMPLATES,
            route=route,
            reasoning_effort=effort,
            max_output_tokens=tokens,
            mock_handler=f"mde_research_agent.calls.book.{handler}",
            untrusted_inputs=("text",),
            cacheable=True,
            repair=True,
            fallback=f"research.book.{template}",
        ),
        timeout_s=timeout_s,
        fallback=fallback,
        validators=tuple(validators),
    )
