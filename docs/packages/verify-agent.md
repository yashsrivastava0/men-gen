# verify-agent

Package `mde_verify_agent` (`agents/verify/`). Checks deep Spec packs: a structure critic at the Freeze, a canary per task card (the weakest configured consumer reads exactly the card's reads), a final critic; returns structured patches `{node, field, change, reason, class}` that Spec applies. It only checks and never writes into the graph or the pack. Imports `mde_spec_core`, `mde_core`, `mde_contracts` and the gateway's call types only; never the Spec agent. Spec loads it through `mde_spec_core.verify_port.load_verify_port` (entry point group `mde.spec.verify`) and gives it a `ModelCall` built around Spec's own runner, so the money cap holds (D-182). At most 2 LLM rounds; `critic_vendor` is stated honestly; a bigger route is not assumed to be a better critic.

Test: `uv run pytest agents/verify`.

## The complete package (D-285, VER-06)

By code, with no model call: a refused thing that is back (in the graph or in a screen file of the pack), a lost feature and a lost rule are reported as defects (`checks.py`, with `mde_spec_core.refused` and `handover`).

## The build book (D-490 to D-493)

`mde_verify_agent.book` reads Spec's finished book before the builder does. It never writes a sheet: it returns a `BookReview`, Spec's screen writers answer its notes and `apply_review` puts the rest in. Found through the entry point group `mde.spec.verify.book`. **Built and tested offline with scripted answers; not wired into a book run yet, and no real model has been asked.**

| Step | What it does |
| --- | --- |
| code, first | the person's choices are put back (`choices.py`); questions Spec left open are asked again with "decide it as a normal app would" |
| `ver.book.same` | one thing done two ways: bars, search, buttons, cards, empty and failed states, from every screen |
| `ver.book.clash` | contradictions with a rule, a server call, a journey or the person's word |
| `ver.book.thin` | every screen's whole sheet: what would a builder have to make up |
| `ver.book.enrich` | only plain main screens: a richer first screen, motion, a highlight, an effect, a picture |

`facts.py` numbers every line and packs the calls under 22,000 tokens each. A mock finds nothing, so a book goes through unchanged. Planted faults for a live test: `uv run python -m evals.spec_book.planted_verify <book folder> --out <folder>`.

Weak so far: the style check compares words, so a choice said in other words may be added a second time when the person made it a rule; `enrich` only looks at screens marked main and at the first person's first screen.

