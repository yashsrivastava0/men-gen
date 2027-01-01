# mde_verify_agent

**Job:** the last reader before the builder. On a build book (`book/`): find what differs across screens, contradicts, is thin or lost a choice of the person, and return notes; Spec's writers change the sheets. When nothing is wrong, nothing changes. The older half (structure critic, canary, final critic) checks the packs of the old graph path. It never writes into a sheet, the graph or a pack. Imports spec_core and the gateway only.

**Rules of the book half:** never send the whole book in one call (`book/facts.py` packs by size); a model names numbered lines and code checks them; a model finding never blocks; a failed call is "not checked"; no vendor or model name.

**Test:** `uv run pytest agents/verify`; in a book run: `agents/spec/tests/book/test_book_verify_step.py`. Alone on any book, changing nothing: `uv run python -m mde_verify_agent <book folder>` or `just flow verify` (`__main__.py`, the only file that builds a gateway). With Spec's writers, on a copy of a run: `uv run python -m mde_spec_agent book verify <run>` (runbook `spec-agent.md`).
