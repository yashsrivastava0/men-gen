"""The run folder: everything a stopped run needs to go on without asking or paying twice.

Layout::

    <run>/run.json                 what was asked for (label, day, hash of the package): a restart must match it
    <run>/steps/<nn>-<name>.json   the result of a finished step
    <run>/unfinished/<same name>   what a step had when the model was gone: only for the trail, the step is done again
    <run>/calls/<call>-<key>.json  the answer of a finished model call
    <run>/searches/<key>.json      the answer of a search service
    <run>/pages/<key>.json         a page that was read (text, links, addresses of pictures)
    <run>/pictures/<id>.<ext>      a picture, for reading only: never in the book, never in git
    <run>/trace.jsonl              one line per step, search, page, picture and model call
    <run>/research_book.json|.md   the book
    <run>/previous-*.json          only when an older book is brought up to date: that book and its work list

Writes are atomic (a temporary file, then a rename), so a run that is killed leaves whole files only. The folder holds text of
other people's pages: it lives under the git-ignored data folder.
"""

from __future__ import annotations

import hashlib
import json
import os
import re
from pathlib import Path
from typing import Any, TypeVar

from pydantic import BaseModel, TypeAdapter

OLD_BOOK, OLD_ORDERS = "previous-book.json", "previous-orders.json"
UNFINISHED = "unfinished"

T = TypeVar("T")
_NAME = re.compile(r"[^A-Za-z0-9._-]+")


def key_of(*parts: object) -> str:
    """A short, stable key of what was asked."""
    raw = json.dumps(parts, sort_keys=True, ensure_ascii=False, default=str)
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:20]


class RunFolder:
    def __init__(self, root: Path | str) -> None:
        self.root = Path(root)
        self.root.mkdir(parents=True, exist_ok=True)

    def path(self, *parts: str) -> Path:
        """A path inside the folder; a part can never lead out of it."""
        p = self.root.joinpath(*(_NAME.sub("_", part).lstrip(".") or "_" for part in parts))
        p.parent.mkdir(parents=True, exist_ok=True)
        return p

    def write_bytes(self, data: bytes, *parts: str) -> Path:
        p = self.path(*parts)
        tmp = p.with_name(p.name + ".tmp")
        tmp.write_bytes(data)
        os.replace(tmp, p)
        return p

    def write_text(self, text: str, *parts: str) -> Path:
        return self.write_bytes(text.encode("utf-8"), *parts)

    def write_json(self, value: Any, *parts: str) -> Path:
        plain = TypeAdapter(type(value)).dump_python(value, mode="json", by_alias=True)
        return self.write_text(json.dumps(plain, ensure_ascii=False, indent=1) + "\n", *parts)

    def read_json(self, *parts: str) -> Any | None:
        """The saved value, or ``None`` when there is none (or only a broken one)."""
        p = self.path(*parts)
        if not p.is_file():
            return None
        try:
            return json.loads(p.read_text(encoding="utf-8"))
        except ValueError:
            return None

    # --- steps: a finished step is never done again -----------------------------------------------------------
    def step(self, number: int, name: str, shape: Any) -> Any | None:
        """The saved result of a step in its shape (a model, or ``list[Model]``), or ``None``."""
        raw = self.read_json("steps", f"{number:02d}-{name}.json")
        if raw is None:
            return None
        try:
            return TypeAdapter(shape).validate_python(raw)
        except ValueError:
            return None  # an older shape: the step is done again

    def save_step(self, number: int, name: str, value: Any, shape: Any) -> None:
        plain = TypeAdapter(shape).dump_python(value, mode="json", by_alias=True)
        self.write_text(
            json.dumps(plain, ensure_ascii=False, indent=1) + "\n",
            "steps",
            f"{number:02d}-{name}.json",
        )
        self.path(UNFINISHED, f"{number:02d}-{name}.json").unlink(missing_ok=True)

    def save_unfinished(self, number: int, name: str, value: Any, shape: Any) -> None:
        """What a step had when its model was gone: for the trail of the partial book only, never read as a step."""
        plain = TypeAdapter(shape).dump_python(value, mode="json", by_alias=True)
        self.write_json(plain, UNFINISHED, f"{number:02d}-{name}.json")

    def claim(self, about: BaseModel) -> bool:
        """Write ``run.json`` once. ``False`` when the folder belongs to a run with other input."""
        old = self.read_json("run.json")
        new = about.model_dump(mode="json")
        if old is None:
            self.write_json(about, "run.json")
            return True
        return bool(old == new)
