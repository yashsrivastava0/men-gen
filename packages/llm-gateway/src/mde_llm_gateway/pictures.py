"""Pictures in a model call: the only input of a call that is not text.

An input model of a call may hold :class:`Picture` values (a field, or a list of them). The renderer takes them out of the
input, so they never reach a template; the gateway checks them (format, size, side length, hash) before anything is reserved or
sent and hands them to the provider on ``ProviderRequest.pictures``. Each vendor's provider writes its own request shape.

A picture never shows its bytes: ``repr``, logs, errors, cassettes and the JSON form of an input carry at most its hash. The
JSON form is the hash alone, so that a key made from an input's JSON differs for two pictures; it cannot be read back, and the
HTTP form of the gateway refuses pictures. A picture is data from outside and is never an instruction.

The token cost of a picture depends on the vendor; the numbers for the worst case stand in ``pricing.yaml``.
"""

from __future__ import annotations

import hashlib
import re
import struct
from collections.abc import Callable, Iterable
from pathlib import Path
from typing import Any, cast

from pydantic import BaseModel, GetCoreSchemaHandler, GetJsonSchemaHandler
from pydantic_core import core_schema

from mde_core.errors import GatewayError

# The formats both vendors take. Read 2026-12-24:
#   https://platform.claude.com/docs/en/build-with-claude/vision (JPEG, PNG, GIF, WebP; 10 MB of base64 a picture; 8000 px a
#   side; a stricter side limit above 20 pictures in one request)
#   https://developers.openai.com/api/docs/guides/images-vision (PNG, JPEG, WEBP, non-animated GIF; 512 MB a request)
MEDIA_TYPES: tuple[str, ...] = ("image/png", "image/jpeg", "image/webp", "image/gif")
MAX_BYTES = 5_000_000  # as sent (base64) this stays under the smaller vendor limit
MAX_SIDE = 8000
MAX_PICTURES = 20  # in one request

_DATA_RUN = re.compile(r"[A-Za-z0-9+/]{200,}={0,2}")


class PictureError(GatewayError):
    """A picture that must not or cannot be sent. Raised before anything is reserved, so an engine uses its fallback."""

    code = "picture_invalid"


class Picture:
    """One picture, frozen. ``data`` or ``loader`` gives the bytes; ``sha256`` is the hash of exactly those bytes.

    Not a dataclass on purpose: pydantic would turn a dataclass into a mapping of its fields, bytes included.
    """

    __slots__ = ("data", "height", "loader", "media_type", "sha256", "width")
    media_type: str
    sha256: str
    width: int
    height: int
    data: bytes
    loader: Callable[[], bytes] | None

    def __init__(
        self,
        media_type: str,
        sha256: str,
        width: int = 0,
        height: int = 0,
        *,
        data: bytes = b"",
        loader: Callable[[], bytes] | None = None,
    ) -> None:
        for name, value in (
            ("media_type", media_type),
            ("sha256", sha256),
            ("width", width),
            ("height", height),
            ("data", data),
            ("loader", loader),
        ):
            object.__setattr__(self, name, value)

    def __setattr__(self, name: str, value: object) -> None:
        raise AttributeError("a picture is frozen")

    def __eq__(self, other: object) -> bool:
        if not isinstance(other, Picture):
            return NotImplemented
        return (self.media_type, self.sha256) == (other.media_type, other.sha256)

    def __hash__(self) -> int:
        return hash((self.media_type, self.sha256))

    def __repr__(self) -> str:
        return f"Picture({self.media_type}, {self.sha256[:12]}, {self.width}x{self.height})"

    @classmethod
    def from_bytes(cls, data: bytes, *, media_type: str = "") -> Picture:
        kind = media_type or sniff(data)
        width, height = size_of(data)
        return cls(kind, hashlib.sha256(data).hexdigest(), width, height, data=data)

    @classmethod
    def from_file(
        cls, path: Path, *, media_type: str, sha256: str, width: int = 0, height: int = 0
    ) -> Picture:
        """A picture that is read from ``path`` only when a request needs it."""
        return cls(media_type, sha256, width, height, loader=Path(path).read_bytes)

    def load(self) -> bytes:
        if self.data:
            return self.data
        if self.loader is None:
            raise PictureError("a picture without bytes and without a way to load them")
        try:
            return self.loader()
        except OSError as exc:
            raise PictureError(f"a picture could not be loaded ({type(exc).__name__})") from None

    @classmethod
    def __get_pydantic_core_schema__(
        cls, source: type[Any], handler: GetCoreSchemaHandler
    ) -> core_schema.CoreSchema:
        def dump(value: Picture, info: core_schema.SerializationInfo) -> object:
            return value.sha256 if info.mode == "json" else value

        return core_schema.is_instance_schema(
            cls,
            serialization=core_schema.plain_serializer_function_ser_schema(dump, info_arg=True),
        )

    @classmethod
    def __get_pydantic_json_schema__(
        cls, schema: core_schema.CoreSchema, handler: GetJsonSchemaHandler
    ) -> dict[str, Any]:
        return {"type": "string", "description": "the sha256 of a picture"}


# --------------------------------------------------------------------------------------------------- reading the header
def sniff(data: bytes) -> str:
    """The media type the first bytes say, or ""."""
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith((b"GIF87a", b"GIF89a")):
        return "image/gif"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return ""


def size_of(data: bytes) -> tuple[int, int]:
    """``(width, height)`` from the header, ``(0, 0)`` when it cannot be read."""
    try:
        kind = sniff(data)
        if kind == "image/png" and data[12:16] == b"IHDR":
            return struct.unpack(">II", data[16:24])
        if kind == "image/gif":
            return struct.unpack("<HH", data[6:10])
        if kind == "image/jpeg":
            return _jpeg_size(data)
        if kind == "image/webp":
            return _webp_size(data)
    except (struct.error, IndexError):
        pass
    return 0, 0


def _jpeg_size(data: bytes) -> tuple[int, int]:
    pos = 2
    while pos + 9 < len(data) and data[pos] == 0xFF:
        marker = data[pos + 1]
        if marker == 0xFF:  # fill byte
            pos += 1
            continue
        if marker == 0x01 or 0xD0 <= marker <= 0xD9:  # no length
            pos += 2
            continue
        if 0xC0 <= marker <= 0xCF and marker not in (0xC4, 0xC8, 0xCC):  # a start of frame
            height, width = struct.unpack(">HH", data[pos + 5 : pos + 9])
            return width, height
        pos += 2 + int.from_bytes(data[pos + 2 : pos + 4], "big")
    return 0, 0


def _webp_size(data: bytes) -> tuple[int, int]:
    chunk = data[12:16]
    if chunk == b"VP8 " and data[23:26] == b"\x9d\x01\x2a":
        width, height = struct.unpack("<HH", data[26:30])
        return width & 0x3FFF, height & 0x3FFF
    if chunk == b"VP8L" and data[20] == 0x2F:
        bits = int.from_bytes(data[21:25], "little")
        return (bits & 0x3FFF) + 1, ((bits >> 14) & 0x3FFF) + 1
    if chunk == b"VP8X" and len(data) >= 30:
        return int.from_bytes(data[24:27], "little") + 1, int.from_bytes(data[27:30], "little") + 1
    return 0, 0


def _gif_frames(data: bytes) -> int:
    """How many pictures a GIF holds, counted up to 2."""
    flags = data[10]
    pos = 13 + (3 * (2 << (flags & 7)) if flags & 0x80 else 0)
    frames = 0
    while pos < len(data) and frames < 2:
        block = data[pos]
        if block == 0x2C:  # an image: descriptor, maybe a colour table, code size, then sub-blocks
            frames += 1
            local = data[pos + 9]
            pos += 10 + (3 * (2 << (local & 7)) if local & 0x80 else 0) + 1
        elif block == 0x21:  # an extension
            pos += 2
        else:
            break
        while pos < len(data) and data[pos]:
            pos += 1 + data[pos]
        pos += 1
    return frames


# -------------------------------------------------------------------------------------------------------------- checking
def check_picture(picture: Picture) -> Picture:
    """The picture with its bytes in hand and the size measured from them, or :class:`PictureError`."""
    if picture.media_type not in MEDIA_TYPES:
        raise PictureError(f"unsupported picture format {picture.media_type!r}")
    data = picture.load()
    if not data:
        raise PictureError("an empty picture")
    if len(data) > MAX_BYTES:
        raise PictureError(f"a picture of {len(data)} bytes is above the limit of {MAX_BYTES}")
    if sniff(data) != picture.media_type:
        raise PictureError(f"the bytes of a picture are not {picture.media_type}")
    if hashlib.sha256(data).hexdigest() != picture.sha256:
        raise PictureError("the bytes of a picture do not match its hash")
    width, height = size_of(data)
    if width <= 0 or height <= 0:
        raise PictureError("the size of a picture cannot be read")
    if max(width, height) > MAX_SIDE:
        raise PictureError(f"a picture of {width}x{height} is above {MAX_SIDE} pixels a side")
    try:
        animated = picture.media_type == "image/gif" and _gif_frames(data) > 1
    except IndexError:
        raise PictureError("a broken picture") from None
    if animated:
        raise PictureError("animated pictures are not sent")
    return Picture(picture.media_type, picture.sha256, width, height, data=data)


def check_pictures(pictures: Iterable[Picture]) -> tuple[Picture, ...]:
    given = tuple(pictures)
    if len(given) > MAX_PICTURES:
        raise PictureError(f"{len(given)} pictures in one call; at most {MAX_PICTURES}")
    return tuple(check_picture(p) for p in given)


# -------------------------------------------------------------------------------------------- taking them out of an input
_GONE = object()


def split_pictures(model: BaseModel, data: object) -> tuple[object, tuple[Picture, ...]]:
    """``data`` (the JSON form of ``model``) without its pictures, and the pictures in the order of the fields."""
    found: list[Picture] = []
    out = _split(model, data, found)
    return out, tuple(found)


def _split(value: object, data: object, found: list[Picture]) -> object:
    unchanged = data
    if isinstance(value, Picture):
        found.append(value)
        return _GONE
    if isinstance(value, BaseModel) and isinstance(data, dict):
        table = cast("dict[str, object]", data)
        for name in type(value).model_fields:
            if name in table:
                _keep(table, name, _split(getattr(value, name), table[name], found))
    elif isinstance(value, dict) and isinstance(data, dict):
        table = cast("dict[str, object]", data)
        for key, item in cast("dict[object, object]", value).items():
            if isinstance(key, str) and key in table:
                _keep(table, key, _split(item, table[key], found))
    elif isinstance(value, (list, tuple)) and isinstance(data, list):
        items = cast("list[object]", value)
        rows = cast("list[object]", data)
        done = [_split(item, row, found) for item, row in zip(items, rows, strict=False)]
        return [row for row in done if row is not _GONE]
    return unchanged


def _keep(table: dict[str, object], name: str, result: object) -> None:
    if result is _GONE:
        del table[name]
    else:
        table[name] = result


def pictures_of(model: BaseModel) -> tuple[Picture, ...]:
    return split_pictures(model, model.model_dump(mode="json"))[1]


def hide_data(text: str) -> str:
    """Long runs of base64 cut out of a message, so that an echoed picture never reaches a log."""
    return _DATA_RUN.sub("[data]", text)


__all__ = [
    "MAX_BYTES",
    "MAX_PICTURES",
    "MAX_SIDE",
    "MEDIA_TYPES",
    "Picture",
    "PictureError",
    "check_picture",
    "check_pictures",
    "hide_data",
    "pictures_of",
    "size_of",
    "sniff",
    "split_pictures",
]
