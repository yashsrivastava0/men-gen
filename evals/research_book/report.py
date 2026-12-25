"""``python -m evals.research_book.report <run folder> [--export <export.json>]``: a table and ``metrics.json``."""

from __future__ import annotations

import argparse
import json
import sys
from collections.abc import Sequence
from pathlib import Path
from typing import Any

from evals.research_book.metrics import measure

OUT_FILE = "metrics.json"


def rows(data: dict[str, Any]) -> list[tuple[str, str]]:
    o, m, q = data["orders"], data["main_screens"], data["quotes"]
    s, w, bq = data["searches"], data["wording"], data["builder_questions"]
    marks = data["layouts"]
    loose = data["loose"]
    out = [
        ("status", f"{data['status']} {data['label']}".strip()),
        ("orders with a sheet or not found", f"{o['with_sheet'] + o['not_found']} of {o['orders']}"),
        ("main screens with two apps to look at", f"{m['with_two_apps']} of {m['main_screens']} ({m['say_why_not']} say why not)"),
        ("layouts seen / described / basic", " / ".join(f"{marks[k]['share']:.0%}" for k in ("seen", "described", "basic"))),
        ("finds kept / dropped", f"{data['finds']['kept']} / {data['finds']['dropped']} {data['finds']['reasons']}"),
        ("quotes not on their page", f"{len(q['not_on_page'])} of {q['checked']} ({len(q['page_not_stored'])} pages not stored)"),
        ("useful pages per search", f"{s['useful_pages_per_search']} over {s['searches']} searches"),
        *((f"  family {k}", f"{v['useful_pages_per_search']} over {v['searches']}") for k, v in s["per_family"].items()),
        ("hits / pages from agencies", f"{s['agency_hits']} of {s['hits']} / {s['agency_pages']}"),
        ("repeated sentences", f"{w['repeated_share']:.1%} of {w['sentences']}"),
        ("  without the app's messages", f"{w['own_repeated_share']:.1%} of {w['own_sentences']}"),
        ("sentences fitting any app", f"{w['generic_share']:.1%}"),
        ("loose figures / names", " / ".join("not checked" if loose[k] is None else str(len(loose[k])) for k in ("figures", "names"))),
        ("answerable builder questions", f"{bq['answerable_before']} before, {bq['answerable_after']} after"),
        ("pages of 3,000 characters", str(data["book_pages"])),
    ]  # fmt: skip
    return out


def table(data: dict[str, Any]) -> str:
    items = rows(data)
    width = max(len(name) for name, _ in items)
    return "\n".join(f"{name:<{width}}  {value}" for name, value in items)


def main(argv: Sequence[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=(__doc__ or "").split("\n")[0])
    p.add_argument("folder", type=Path)
    p.add_argument(
        "--export", type=Path, help="the package export: its figures and names are known"
    )
    p.add_argument("--json", type=Path, help=f"where to write (default: <folder>/{OUT_FILE})")
    args = p.parse_args(argv)
    package = args.export.read_text(encoding="utf-8") if args.export else ""
    data = measure(args.folder, package)
    target = args.json or args.folder / OUT_FILE
    target.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    sys.stdout.write(f"{table(data)}\n{target}\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
