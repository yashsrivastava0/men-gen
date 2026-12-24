"""Takes the pictures of a call out of its input, so that a template never sees their bytes.

A picture field becomes the short stand-in ``[picture 1]`` in the data the templates get; the pictures themselves travel on
``ProviderRequest.pictures``, numbered in the order in which they stand in the input. Nothing here knows any vendor: each
provider puts the pictures into its own request form. The limits below are the narrowest that are safe to send anywhere we
send today, so that a refusal happens here, with a clear message and before any money is reserved.
"""

from __future__ import annotations

from typing import cast

from pydantic import BaseModel

from mde_core.errors import ValidationFailed
from mde_llm_gateway.pictures import Picture

MAX_PICTURES = 20
"""Above this number some services accept only smaller pictures."""
MAX_SIDE_PIXELS = 8_000
MAX_ALL_BYTES = 15_000_000
"""All pictures of one call together: a request has a size limit too."""


def stand_in(number: int) -> str:
    return f"[picture {number}]"


def take_pictures(input: BaseModel) -> tuple[dict[str, object], tuple[Picture, ...]]:
    """The input as plain JSON types with every picture replaced by its stand-in, and the pictures in that order."""
    found: list[Picture] = []
    data = _walk(input, input.model_dump(mode="json"), found)
    return cast("dict[str, object]", data), tuple(found)


def _walk(value: object, dumped: object, found: list[Picture]) -> object:
    if isinstance(value, Picture):
        found.append(value)
        return stand_in(len(found))
    if isinstance(value, BaseModel):
        if not isinstance(dumped, dict):
            return dumped
        table = cast("dict[str, object]", dumped)
        for name in type(value).model_fields:
            if name in table:
                table[name] = _walk(getattr(value, name), table[name], found)
        return table
    if isinstance(value, dict) and isinstance(dumped, dict):
        table = cast("dict[str, object]", dumped)
        for item, key in zip(
            cast("dict[object, object]", value).values(), list(table), strict=True
        ):
            table[key] = _walk(item, table[key], found)
        return table
    if isinstance(value, list | tuple) and isinstance(dumped, list):
        rows = cast("list[object]", value)
        plain = cast("list[object]", dumped)
        return [_walk(item, row, found) for item, row in zip(rows, plain, strict=True)]
    return dumped


def check_pictures(spec_id: str, pictures: tuple[Picture, ...]) -> None:
    """Refuse what no service would take. The message carries sizes only, never a byte of a picture."""
    problems: list[str] = []
    if len(pictures) > MAX_PICTURES:
        problems.append(f"{len(pictures)} pictures, at most {MAX_PICTURES} per call")
    total = sum(len(p.raw) for p in pictures)
    if total > MAX_ALL_BYTES:
        problems.append(f"{total} bytes of pictures, at most {MAX_ALL_BYTES} per call")
    for number, p in enumerate(pictures, 1):
        if max(p.width, p.height) > MAX_SIDE_PIXELS:
            problems.append(
                f"picture {number} is {p.width} x {p.height} pixels, at most {MAX_SIDE_PIXELS} a side"
            )
    if problems:
        raise ValidationFailed(
            f"{spec_id}: the pictures are too large: {'; '.join(problems)}",
            details={"errors": problems},
        )


def facts(pictures: tuple[Picture, ...]) -> list[dict[str, object]]:
    """What a log line says about pictures: hash and size, never the content."""
    return [{"sha256": p.sha256, "bytes": len(p.raw)} for p in pictures]
