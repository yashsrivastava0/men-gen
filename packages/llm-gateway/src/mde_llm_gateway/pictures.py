"""A picture a call may look at.

A call that reads a picture has a field of type :class:`Picture` in its input model. The renderer takes the picture out of the
input before the prompt is made (the template never sees its bytes) and puts it on ``ProviderRequest.pictures``; each provider
sends it in its vendor's own form. Its ``sha256`` identifies it in cache and cassette keys and in logs; the bytes are never
logged and never written into a cassette.
"""

from __future__ import annotations

import base64
import binascii
import hashlib
from functools import cached_property
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

PictureType = Literal["image/png", "image/jpeg", "image/webp", "image/gif"]
MAX_PICTURE_BYTES = 5_000_000
"""What every vendor in use takes for one picture. A larger one is refused before anything is sent."""


class Picture(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    mime_type: PictureType
    data: str = Field(repr=False)  # base64
    width: int = 0  # in pixels, 0 = not known (the budget estimate then takes the worst case)
    height: int = 0

    @field_validator("data")
    @classmethod
    def _is_base64(cls, value: str) -> str:
        try:
            size = len(base64.b64decode(value, validate=True))
        except (binascii.Error, ValueError) as exc:
            raise ValueError("the picture is not valid base64") from exc
        if not 0 < size <= MAX_PICTURE_BYTES:
            raise ValueError(
                f"a picture must have 1 to {MAX_PICTURE_BYTES} bytes, this one has {size}"
            )
        return value

    @cached_property
    def raw(self) -> bytes:
        return base64.b64decode(self.data)

    @cached_property
    def sha256(self) -> str:
        return hashlib.sha256(self.raw).hexdigest()

    @classmethod
    def of(cls, raw: bytes, mime_type: PictureType, *, width: int = 0, height: int = 0) -> Picture:
        return cls(
            mime_type=mime_type,
            data=base64.b64encode(raw).decode("ascii"),
            width=width,
            height=height,
        )
