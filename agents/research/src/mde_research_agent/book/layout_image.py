"""What a picture file is and how large it is, read from its first bytes (no picture library needed)."""

from __future__ import annotations

import struct

from mde_llm_gateway.pictures import PictureType

# JPEG markers that start a frame and carry its size (all SOFn but the table ones).
_SOF = frozenset(range(0xC0, 0xD0)) - {0xC4, 0xC8, 0xCC}


def sniff(raw: bytes) -> tuple[PictureType, int, int] | None:
    """``(type, width, height)`` or ``None`` when the bytes are no picture we can send."""
    if raw.startswith(b"\x89PNG\r\n\x1a\n") and len(raw) >= 24:
        width, height = struct.unpack(">II", raw[16:24])
        found: tuple[PictureType, int, int] = ("image/png", width, height)
    elif raw[:6] in (b"GIF87a", b"GIF89a") and len(raw) >= 10:
        width, height = struct.unpack("<HH", raw[6:10])
        found = ("image/gif", width, height)
    elif raw.startswith(b"\xff\xd8"):
        size = _jpeg_size(raw)
        if size is None:
            return None
        found = ("image/jpeg", *size)
    elif raw[:4] == b"RIFF" and raw[8:12] == b"WEBP":
        size = _webp_size(raw)
        if size is None:
            return None
        found = ("image/webp", *size)
    else:
        return None
    return found if found[1] > 0 and found[2] > 0 else None


def _jpeg_size(raw: bytes) -> tuple[int, int] | None:
    at = 2
    while at + 9 <= len(raw):
        if raw[at] != 0xFF:
            return None
        marker = raw[at + 1]
        if marker == 0xFF:  # padding
            at += 1
            continue
        if marker == 0x01 or 0xD0 <= marker <= 0xD9:  # no length
            at += 2
            continue
        if marker in _SOF:
            height, width = struct.unpack(">HH", raw[at + 5 : at + 9])
            return width, height
        at += 2 + struct.unpack(">H", raw[at + 2 : at + 4])[0]
    return None


def _webp_size(raw: bytes) -> tuple[int, int] | None:
    if len(raw) < 30:
        return None
    chunk = raw[12:16]
    if chunk == b"VP8 ":
        width, height = struct.unpack("<HH", raw[26:30])
        return width & 0x3FFF, height & 0x3FFF
    if chunk == b"VP8L":
        bits = int.from_bytes(raw[21:25], "little")
        return (bits & 0x3FFF) + 1, ((bits >> 14) & 0x3FFF) + 1
    if chunk == b"VP8X":
        return int.from_bytes(raw[24:27], "little") + 1, int.from_bytes(raw[27:30], "little") + 1
    return None
