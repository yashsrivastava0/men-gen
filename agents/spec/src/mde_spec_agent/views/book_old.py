"""The addresses the website and the Bench call today, answered for a book run from its records. Same shapes as for an
old run (``docs/api/spec-agent.md``); what a book does not have is left empty, never invented."""

from __future__ import annotations

from typing import Any

from mde_spec_core.book import Book, limits
from mde_spec_core.book.screens import ScreenBrief, ScreenWorks
from mde_spec_core.render import TokenCounter

from .book_looks import looks_view, names_of_screens, plain_text


def _words(text: str) -> str:
    return text.replace("_", " ")


def _app(book: Book) -> str:
    return book.meta.name or "The app"


def _brief(book: Book, screen: str) -> ScreenBrief | None:
    return next((b for b in book.briefs if b.id == screen), None)


def _works(book: Book, screen: str) -> ScreenWorks | None:
    return next((w for w in book.works if w.id == screen), None)


def _roles(book: Book, ids: list[str]) -> list[str]:
    names = {p.id: p.name for p in book.people}
    return [names.get(i, i) for i in ids]


def _area(brief: ScreenBrief) -> str:
    return _words(brief.family or brief.kind or "screens").capitalize()


def exits(book: Book, screen: str) -> list[dict[str, str]]:
    """Where one can go from a screen: by its buttons and failures, else what the routes say."""
    out: dict[str, str] = {}
    w = _works(book, screen)
    for a in w.actions if w else []:
        for to in (a.leads_to, *(f.leads_to for f in a.failures)):
            if to and to != screen:
                out.setdefault(to, a.label)
    for r in book.routes:
        if any(x.partition(".")[0] == screen for x in r.opened_from) and r.id != screen:
            out.setdefault(r.id, "")
    return [{"to": to, "label": label} for to, label in out.items()]


def graph(book: Book, role: str | None = None) -> dict[str, Any]:
    person = next(
        (p for p in book.people if role and role.lower() in (p.id.lower(), p.name.lower())), None
    )
    nodes = [
        {"id": b.id, "title": b.name, "app": _app(book), "in": True}
        for b in book.briefs
        if person is None or person.id in b.people
    ]
    known = {n["id"] for n in nodes}
    edges = [
        {"from": b, "to": x["to"], "label": x["label"]}
        for b in sorted(known)
        for x in exits(book, b)
        if x["to"] in known
    ]
    entries = {p.first_screen for p in book.people if p.first_screen in known}
    entries |= {b.id for b in book.briefs if b.main_place and b.id in known}
    seen, stack = set(), list(entries)
    while stack:
        current = stack.pop()
        if current in seen:
            continue
        seen.add(current)
        stack += [e["to"] for e in edges if e["from"] == current]
    return {
        "roles": [p.name for p in book.people],
        "role": person.name if person else "",
        "entries": sorted(entries),
        "nodes": nodes,
        "edges": edges,
        "unreachable": sorted(known - seen),
        "dead_ends": sorted(known - {e["from"] for e in edges}),
    }


def _entities(book: Book) -> list[dict[str, Any]]:
    states = {t.name: {s.name: s.label or _words(s.name) for s in t.states} for t in book.things}
    return [
        {
            "name": t.label or t.name,
            "plain": t.means,
            "lifecycle": [states[t.name][s.name] for s in t.states],
            "transitions": [
                f"{states[t.name].get(m.frm, 'new')} to {states[t.name].get(m.to, _words(m.to))}"
                + (f" (by {m.who})" if m.who else "")
                for m in t.moves
            ],
            "fields": [
                f"{_words(f.name)} ({_words(f.type)}{', required' if f.required else ''})"
                for f in t.fields
                if f.type != "id"
            ],
            "later": False,
        }
        for t in book.things
    ]


def data(book: Book) -> dict[str, Any]:
    return {
        "entities": _entities(book),
        "operations": [
            {
                "name": o.name,
                "does": o.does,
                "method": o.method,
                "path": o.path,
                "who": ", ".join(_roles(book, o.who)) or "everyone allowed",
                "can_fail_with": ", ".join(sorted(_words(e.code) for e in o.errors)),
                "safe_to_repeat": o.method == "GET" or bool(o.second_call),
            }
            for o in book.operations
        ],
        "fixtures": [
            {
                "record": r.thing,
                "state": str(r.values.get("state") or ""),
                "shows": ", ".join(
                    f"{_words(k)}: {v}" for k, v in r.values.items() if k != "state"
                ),
                "example_id": str(r.values.get("id", "")),
            }
            for r in book.pretend
            if r.set == "typical"
        ][:150],
        "mock_behaviours": [],
        "integrations": [],
        "behaviours": [
            {"category": _words(x.topic).capitalize(), "text": x.text} for x in book.everywhere
        ],
    }


def g15(book: Book) -> dict[str, Any]:
    """A book run has no structure gate; the page still reads this shape for the list of screens."""
    areas: dict[str, list[ScreenBrief]] = {}
    for b in book.briefs:
        areas.setdefault(_area(b), []).append(b)
    names = names_of_screens(book)
    return {
        "app_map": [{"name": _app(book), "screens": len(book.briefs), "modules": list(areas)}],
        "roles": [
            {
                "name": p.name,
                "goal": next((x.text for x in p.lines if x.topic == "wants"), ""),
                "access": [b.name for b in book.briefs if p.id in b.people],
                "home": names.get(p.first_screen, ""),
            }
            for p in book.people
        ],
        "entities": [{"name": e["name"], "plain": e["plain"], "fields": e["fields"]} for e in _entities(book)],  # fmt: skip
        "inventory": [
            {"id": b.id, "title": b.name, "module": _area(b), "phase": "Phase 1", "movable": False}
            for b in book.briefs
        ],
        "phases": [
            {"name": "Phase 1", "count": len(book.briefs), "items": [b.name for b in book.briefs],
             "why": "Everything you approved is built.", "pulled_in": []}
        ],
        "pull_in_rule": "",
        "banners": [],
        "waiting": [],
        "journeys_cut": [],
    }  # fmt: skip


def journey(book: Book, flow_id: str) -> dict[str, Any]:
    path = next((p for p in book.paths if p.id == flow_id), None)
    if path is None:
        raise KeyError(flow_id)
    names = names_of_screens(book)
    steps = [
        {
            "screen_id": s.screen,
            "title": names.get(s.screen, s.screen),
            "says": s.does,
            "entries": [],
            "exits": [{"label": x["label"], "to": x["to"]} for x in exits(book, s.screen)],
        }
        for s in path.steps
    ]
    who = _roles(book, path.who)
    return {
        "id": path.id,
        "title": path.name,
        "role": who[0] if who else "",
        "roles": who,
        "stories": [],
        "emotion_line": [],
        "moments_that_matter": [],
        "unhappy_paths": [
            {"what": plain_text(book, b.case), "recovery": plain_text(book, b.way_out)}
            for b in path.branches
        ],
        "steps": steps,
    }


def screen(book: Book, sid: str) -> dict[str, Any]:
    brief, w = _brief(book, sid), _works(book, sid)
    if brief is None:
        raise KeyError(sid)
    regions = (
        [
            {"name": p.id.rpartition(".")[2].replace("_", " "), "importance": "must" if i < 3 else "usually",
             "text": p.what, "items": []}
            for i, p in enumerate(w.parts)
        ]
        if w
        else [{"name": f.topic, "importance": "must", "text": f.text, "items": []} for f in brief.facts]
    )  # fmt: skip
    return {
        "id": sid,
        "title": brief.name,
        "purpose": w.job if w else "",
        "app": _app(book),
        "roles": _roles(book, brief.people),
        "regions": regions,
        "actions": [
            {"label": a.label, "intent": a.does, "effect": a.changes} for a in (w.actions if w else [])
        ],
        "states": [{"name": m.moment, "text": m.says or m.happens} for m in (w.moments if w else [])],
        "copy": [{"key": x.key, "text": x.text} for x in book.words
                 if x.language == book.meta.language and x.where.partition(".")[0] == sid],
        "hero_records": [],
    }  # fmt: skip


def g2(book: Book, run_id: str, content_hash: str) -> dict[str, Any]:
    """The plan page of the old shape: enough to read the whole app before the yes."""
    second = looks_view(book, run_id)
    flows = [
        {
            "id": p.id,
            "title": p.name,
            "roles": _roles(book, p.who),
            "main": i == 0,
            "steps": [f"{n}. {s.does}" for n, s in enumerate(p.steps, 1)],
        }
        for i, p in enumerate(book.paths)
    ]
    return {
        "summary": {"text": book.page.in_short or f"{_app(book)}: {len(book.briefs)} screens."},
        "content_hash": content_hash,
        "app_map": g15(book)["app_map"],
        "flows": flows,
        "content_maps": [screen(book, b.id) for b in book.briefs],
        "data": [{"entity": e["name"], "plain": e["plain"]} for e in _entities(book)],
        "differences_from_brief": second["differs"],
        "assumptions": [f"{d.question} {d.decision}" for d in book.decisions],
        "confirm_list": [
            {
                "category": "other",
                "text": p["question"] + f" Until then: {p['stand_in']}",
                "why": "",
            }
            for p in second["open_points"]
        ],
        "capability_tiers": [],
        "store_rules": [],
        "suggestions": [
            {"id": o["id"], "text": f"{o['title']}: {o['what']}", "why": o["why"]}
            for o in second["offers"]
            if not o["taken"]
        ],
        "degraded_nodes": [],
        "code_fixes": [],
        "flags": [{"kind": "hole", "node": h["where"], "text": h["text"]} for h in second["holes"]],
        "risks": [{"text": h["text"], "severity": "warning"} for h in second["holes"]],
        "banners": [],
    }


def tree(book: Book, files: dict[str, str], plan: dict[str, Any]) -> dict[str, Any]:
    counter = TokenCounter(limits().chars_per_token)
    tokens = {path: counter.count(text) for path, text in files.items()}
    budget = limits().portion_tokens_max
    return {
        "files": [{"path": p, "tokens": n} for p, n in tokens.items()],
        "tasks": [
            {"id": w["id"], "title": ", ".join(w["screens"]) or w["job"], "read_tokens": w["tokens"],
             "budget": budget}
            for w in plan.get("workers", [])
        ],
        "task_read_budget": budget,
        "total_tokens": sum(tokens.values()),
    }  # fmt: skip


def progress(book: Book, status: str, step: str) -> dict[str, Any]:
    written = {w.id for w in book.works}
    drawn = {s.id: len(s.layouts) for s in book.screen_looks}
    return {
        "status": status,
        "step": step,
        "screens": [
            {
                "id": b.id,
                "name": b.name,
                "main": b.main,
                "written": b.id in written,
                "layouts": drawn.get(b.id, 0),
            }
            for b in book.briefs
            if book.in_scope(b.id)
        ],
        "looks": len(book.looks),
    }
