"""Saves what the free half of a finished run offers: the character, all three looks, the layouts and their drawings.

    uv run python -m evals.spec_book.save_looks <run folder> <folder to write to>

A finished book holds only the look that was chosen. To compare apps one wants to see all three, so they are printed once
more from the records of the run, as they stood before the second yes. Nothing is asked, nothing is changed."""

from __future__ import annotations

import argparse
import sys
from collections.abc import Sequence
from pathlib import Path

from evals.spec_book.measure import load_book
from mde_spec_core.book.printer import print_book


def looks_files(run: Path) -> dict[str, str]:
    book = load_book(run)
    book.meta.chosen_look = 0
    files = print_book(book)
    return {
        name.removeprefix("looks/"): text
        for name, text in files.items()
        if name.startswith("looks/")
    }


def main(argv: Sequence[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Save all looks of a finished run")
    ap.add_argument("run", type=Path)
    ap.add_argument("out", type=Path)
    args = ap.parse_args(argv)
    files = looks_files(args.run)
    for name, text in files.items():
        path = args.out / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8", newline="\n")
    sys.stdout.write(f"{len(files)} files in {args.out}\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
