# verify-agent

Package `mde_verify_agent` (`agents/verify/`). Checks deep Spec packs: a structure critic at the Freeze, a canary per task card (the weakest configured consumer reads exactly the card's reads), a final critic; returns structured patches `{node, field, change, reason, class}` that Spec applies. It only checks and never writes into the graph or the pack. Imports `mde_spec_core`, `mde_core`, `mde_contracts` and the gateway's call types only (its start file also builds a gateway); never the Spec agent. Spec loads it through `mde_spec_core.verify_port.load_verify_port` (entry point group `mde.spec.verify`) and gives it a `ModelCall` built around Spec's own runner, so the money cap holds (D-182). At most 2 LLM rounds; `critic_vendor` is stated honestly; a bigger route is not assumed to be a better critic.

Test: `uv run pytest agents/verify`.

## Alone

`just flow verify <book>`, or `uv run python -m mde_verify_agent <book> [--out review.json]`: reads one book and prints the `BookReview`; it changes nothing ([run-one-part](../runbooks/run-one-part.md)). `__main__.py` is the only file that builds a gateway; inside a run Verify has nothing but what Spec injects, so that Spec's money limit holds. Alone, the limit is the gateway's own (`LLM_BUDGET_USD`, budget scope `verify`), and its models are `VERIFY_MODEL_ROUTES`, else `MODEL_ROUTES`. A field longer than the gateway passes on is not sent and is reported as not checked.

## The complete package (D-285, VER-06)

By code, with no model call: a refused thing that is back (in the graph or in a screen file of the pack), a lost feature and a lost rule are reported as defects (`checks.py`, with `mde_spec_core.refused` and `handover`).

## The build book (D-490 to D-497)

`mde_verify_agent.book` reads Spec's finished book before the builder does. It never writes a sheet: it returns a `BookReview`, Spec's screen writers answer its notes and `apply_review` puts the rest in. Found through the entry point group `mde.spec.verify.book`; Spec runs it as the step `book_verify` (`lanes/book/step_verify.py`, D-494, D-495).

| Step | What it does |
| --- | --- |
| code, first | the person's choices are put back (`choices.py`); questions Spec left open are asked again with "decide it as a normal app would" |
| `ver.book.same` | one thing done two ways: bars, search, buttons, cards, empty and failed states, from every screen |
| `ver.book.clash` | contradictions with a rule, a server call, a journey or the person's word |
| `ver.book.thin` | every screen's whole sheet: what would a builder have to make up |
| `ver.book.enrich` | only plain main screens: a richer first screen, motion, a highlight, an effect, a picture |

`facts.py` numbers every line and packs the calls under 22,000 tokens each. A mock finds nothing; only code asks then (choices, open lines, a button that says in one or two words what it does). Planted faults for a live test: `uv run python -m evals.spec_book.planted_verify <book folder> --out <folder>`.

Code protects the sheet from the writer's answer (D-498): a line that waits for the person keeps its stand-in, and a new line never takes an ID the sheet already uses.

### What the live tests showed (2027-01-01, Claude Haiku 5.5, a six-screen book of a laundry-room app)

| Question | Answer |
| --- | --- |
| What did it cost? | USD 0.18 for one book: 0.04 to read it, the rest for the screen writers |
| What did it do? | 47 things raised, 43 sheets changed for them, 4 left open. Real fixes: two citations of decisions that do not exist, a contradiction about a lost answer, a wrong field name, a missing control, one date form on two screens |
| What did it make worse? | A placeholder name became the literal text and a waiting point lost its mark (now stopped by code); a button got the ID of its part (now stopped); one layout puts a line above the button while the sheet says below it (not stopped) |
| Six planted faults | 3 found and fixed (against a rule, two searches, a lost colour). The emptied screen: partly (its buttons are caught by code since). The removed picture came back as an icon, by Spec's layout check. A first screen cut to one part: not noticed |
| Does a good book come out unchanged? | No. Read again, the book it had fixed got 23 more notes. It does not say "all fine" |
| The builder's check | Offline: ready, and reads `verify.json`. The live book: blocked, also without Verify, because Spec's last check step did not finish (money) and it was never approved |

So: worth its cost for open points and contradictions, not a safety net for missing content. Spec's own checks, which run right after it, flag the three faults it missed; whether their repair mends them was not tried. Also weak: the style check compares words, so a choice said in other words may be added twice; `enrich` only looks at screens marked main and at the first person's first screen.
