"""What the four calls share. Each call has its folder: ``schema.py``, ``mock.py``, ``spec.py`` and two templates."""

from __future__ import annotations

from collections.abc import Callable
from pathlib import Path
from typing import Any

from pydantic import BaseModel, ConfigDict

from mde_contracts.gateway import CallSpec
from mde_spec_core.verify_port import PortCallSpec, VerifyCallInput

FOLDER = Path(__file__).parent
# an answer cut off while the model is still thinking is paid twice: the room is far above what an answer needs
OUTPUT_TOKENS = 32_000
EFFORT = "high"
TIMEOUT_S = 900.0


class Out(BaseModel):
    """Every answer and every row of it: closed."""

    model_config = ConfigDict(extra="forbid")


def make(
    here: str,
    *,
    version: int,
    given: type[VerifyCallInput],
    answer: type[Out],
    untrusted: tuple[str, ...],
    fallback: Callable[[Any], Any],
) -> PortCallSpec:
    """``here`` is the folder's name; the call's id is ``ver.book.<here>``. The route is a name, never a model."""
    return PortCallSpec(
        spec=CallSpec(
            id=f"ver.book.{here}",
            version=version,
            input_model=given,
            output_model=answer,
            system_template=f"{here}/system.jinja",
            user_template=f"{here}/user.jinja",
            template_root=FOLDER,
            route="standard",
            reasoning_effort=EFFORT,  # type: ignore[arg-type]
            max_output_tokens=OUTPUT_TOKENS,
            mock_handler=f"mde_verify_agent.book.calls.{here}.mock:handle",
            untrusted_inputs=untrusted,
            cacheable=False,
            repair=True,
            fallback=f"verify.book.{here}",
        ),
        kind=f"VERIFY-{here.upper()}",
        timeout_s=TIMEOUT_S,
        fallback=fallback,
    )
