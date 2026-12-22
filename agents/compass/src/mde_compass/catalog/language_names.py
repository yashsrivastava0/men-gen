"""Language names to locale codes, from ``language_names.yaml`` (data, not logic; hard rule 8).

The ``locales`` slot holds codes ("en", "mr", "pt-BR"), but a person writes names: "Marathi", "मराठी", "Español". This
module is the one reader of that file:

* ``locale_code(text)``: the code a language name (or a code in any case, "EN") stands for, else ``None``.

A name is matched whole, after Unicode NFC, case folding and collapsing spaces: nothing is guessed from part of a word.
The file is validated when it is first loaded (cached): a code that is not a locale code, an empty name or a name given
to two codes raises ``CatalogError``, so a typo never reaches a running session.
"""

from __future__ import annotations

import re
import unicodedata
from functools import lru_cache
from pathlib import Path

import yaml

from mde_compass.catalog.loader import CatalogError

LANGUAGE_NAMES_PATH = Path(__file__).with_name("language_names.yaml")
LOCALE_CODE = re.compile(r"^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})?$")  # the shape the slot check accepts
NAME_MAX_CHARS = (
    60  # a longer text is a sentence, never a language name (bounded work on any input)
)


def _key(text: str) -> str:
    return " ".join(unicodedata.normalize("NFC", text).casefold().split())


def _load(path: Path) -> dict[str, str]:
    try:
        raw = yaml.safe_load(path.read_text(encoding="utf-8"))
    except (OSError, yaml.YAMLError) as exc:
        raise CatalogError(f"{path.name}: cannot be read ({exc})") from exc
    languages = raw.get("languages") if isinstance(raw, dict) else None
    if not isinstance(languages, dict) or not languages:
        raise CatalogError(f"{path.name}: 'languages' must be a non-empty mapping")
    table: dict[str, str] = {}

    def put(name: str, code: str) -> None:
        key = _key(name)
        if table.get(key, code) != code:
            raise CatalogError(f"{path.name}: {name!r} is given to both {table[key]} and {code}")
        table[key] = code

    for code, names in languages.items():
        if not isinstance(code, str) or not LOCALE_CODE.match(code):
            raise CatalogError(f"{path.name}: {code!r} is not a locale code")
        if not isinstance(names, list) or not names:
            raise CatalogError(f"{path.name} {code}: names must be a non-empty list")
        put(code, code)
        for name in names:
            if not isinstance(name, str) or not name.strip():
                raise CatalogError(f"{path.name} {code}: names must be non-empty strings")
            put(name, code)
    return table


@lru_cache(maxsize=1)
def language_table() -> dict[str, str]:
    """Every known name (normalised) and code, mapped to its locale code."""
    return _load(LANGUAGE_NAMES_PATH)


def locale_code(text: str) -> str | None:
    """The locale code ``text`` names ("Marathi", "मराठी", "EN"), or ``None`` when it is not a known language name."""
    if not text or len(text) > NAME_MAX_CHARS:
        return None
    return language_table().get(_key(text))
