"""``tests.md``: "given, when, then" for every screen, path and rule example, printed from the records."""

from __future__ import annotations

from .book import Book


def tests_md(book: Book) -> str:
    """Numbered over the whole file; the number of the record it proves stands behind each."""
    out = ["# Tests", ""]
    n = 0

    def test(about: str, given: str, when: str, then: str) -> None:
        nonlocal n
        n += 1
        out.extend(
            [f"**T-{n:03d}** ({about})", f"- Given {given}", f"- When {when}", f"- Then {then}", ""]
        )

    def title(text: str) -> None:
        out.extend([f"## {text}", ""])

    names = {b.id: b.name for b in book.briefs}
    for w in sorted(book.works, key=lambda x: x.id):
        title(f"{w.id} {names.get(w.id, '')}".rstrip())
        for t in w.tests:
            test(", ".join([t.id, *t.rules]), t.given, t.when, t.then)
        if w.tests:
            continue
        # a sheet without its own tests still says what its buttons do
        for a in w.actions:
            result = a.changes or (f"{a.leads_to} opens" if a.leads_to else a.says)
            if result:
                test(a.id, f"{w.id} is open", f"“{a.label}” is pressed", result)

    for p in sorted(book.paths, key=lambda x: x.id):
        if not p.steps:
            continue
        title(f"{p.id} {p.name}")
        who = ", ".join(p.who)
        given = p.starts or f"somebody of {who} starts it on {p.steps[0].screen}"
        walk = "; ".join(f"{s.screen} {s.action or s.does}".rstrip() for s in p.steps)
        for line in p.done_when:
            test(line.id, given, f"the path is walked: {walk}", line.text)
        for b in p.branches:
            test(b.id, f"the path {p.id} is being walked", b.case, b.way_out)

    with_example = [r for r in book.rules if r.example.text or r.example.formula]
    if with_example:
        title("Rules")
    for r in sorted(with_example, key=lambda x: x.id):
        e = r.example
        then = f"the result is {e.expected}" if e.expected else e.text
        when = e.text or f"{e.formula} is worked out ({', '.join(e.inputs)})"
        test(r.id, f"the rule: {r.text}", when, then)
    return "\n".join(out).rstrip() + "\n"
