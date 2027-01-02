"""What every app with accounts has already: the server calls of ``data/contract/standard-operations.yaml`` as records of the
book, and the error codes that mean the same in every call (``data/contract/book-errors.yaml``)."""

from __future__ import annotations

from functools import cache
from pathlib import Path
from typing import Any

import yaml

from mde_spec_core.contract_rules import standard_operations, std_fields

from .works import Operation, OpError, Value

PATH = Path(__file__).parents[1] / "data" / "contract" / "book-errors.yaml"
REFRESH, DEVICE, UPLOAD = "refreshSession", "registerDevice", "uploadFile"
TOO_MANY, WAIT = "too_many_tries", "try_again_at"
SIGN_IN = ("verifyCode", "signInPassword", "signUpPassword", "signInSocial")  # they begin a session
SIGN_IN_WAYS = {  # a word of the package, and the calls that way of signing in needs
    "code": ("requestCode", "verifyCode"),
    "password": ("signInPassword", "signUpPassword", "requestPasswordReset", "resetPassword"),
    "another account": ("signInSocial",),
}


@cache
def _data() -> dict[str, Any]:
    return yaml.safe_load(PATH.read_text(encoding="utf-8"))


@cache
def common_errors() -> dict[str, OpError]:
    """``{code: error}``; copy one before you change it."""
    return {e["code"]: OpError.model_validate(e) for e in _data()["errors"]}


def _name(key: str) -> str:
    first, *rest = key.split("_")
    return _data()["names"].get(key) or first + "".join(w.capitalize() for w in rest)


def with_wait(op: Operation) -> Operation:
    """``too_many_tries`` says how long to wait, so the answer has a value for it that a screen can show."""
    if any(e.code == TOO_MANY for e in op.errors) and not any(
        v.with_error == TOO_MANY or v.name == WAIT for v in op.outs
    ):
        op.outs.append(
            Value(name=WAIT, type="moment", required=False, means="from when one may try again", with_error=TOO_MANY)
        )  # fmt: skip
    return op


@cache
def standard_calls() -> dict[str, Operation]:
    """``{name: call}`` for all of them, without number, people or screens; copy one before you change it."""
    data, out = _data(), {}
    for o in standard_operations():

        def values(side: Any, o: Any = o) -> list[Value]:
            return [
                Value(
                    name=f.key,
                    type=data["types"].get(f.type, f.type),
                    many=f.type == "list",
                    required=f.required,
                    means=f.constraint or "",
                )
                for f in std_fields(o, side)
            ]

        codes = {**data["standard"], **(data["standard_public"] if o.public else {})}
        errors = [codes.get(e.code, e.code) for e in o.errors]
        name = _name(o.key)
        out[name] = with_wait(Operation(
            id="",
            name=name,
            method=o.method,  # type: ignore[arg-type]
            path=o.path,
            does=o.name,
            sign_in=not o.public,
            whose="" if o.public else "the caller's own",
            ins=values("request"),
            outs=values("response"),
            errors=[common_errors()[c].model_copy() for c in dict.fromkeys(errors) if c],
            second_call="the same answer; nothing happens twice",
            origin="usual",
            reason="every app with accounts needs it",
        ))  # fmt: skip
    return out
