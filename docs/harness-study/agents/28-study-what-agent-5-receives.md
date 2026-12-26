# Study what agent 5 receives

Subagent `a2c618c87f216421d`, general-purpose, model sonnet, started 2026-12-26T14:10Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

We are about to design the pipeline of "agent 5", our coding harness. Its input is the build book written by agent 3 in this repository: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779 (read only; do not run anything that calls a model; never read .env).

Start with docs/frontend-engine/OWNER-REQUIREMENTS.md. Then study, thoroughly and from the CODE and sample outputs, not only from design pages:
- agents/spec (the build book writer): what files a book has, the exact schema of records.json and every record type, IDs and how records link, what is written by code vs by a model, the validators, book-limits.yaml.
- real sample books in the repository (find them; say which are STAND-IN). Measure them: screens, journeys, size of each part in characters and estimated tokens (chars/4).
- agents/verify (what it checks and reports).
- docs/frontend-engine: AGENT-5-HARNESS.md, AGENT-HANDOFFS.md, AGENT-3-DESIGN.md, CONTEXT-MAP.md, and docs/status/context-audit-2026-12-22/build-test-2026-12-24.md (what broke when screens were built from a book).

Answer for the pipeline design: (1) exactly what agent 5 receives, field by field; (2) which fields go into the global context, the journey context and the screen context, with measured token sizes on the largest sample; (3) what plain code can generate from the records without a model (shapes, routes, API client, demo data, theme, rules) and what is too loose for that; (4) what is missing, ambiguous or contradictory, with examples; (5) how to split screens into journeys for workers from the data as it is; (6) which checks plain code can derive from the records (every part and button exists, every link lands, etc.).

Write only: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/research/our-input.md
At most 200 lines, short plain English, every claim with file:line or a record example. Your final message: at most 10 lines.

## Report

Written (159 lines, uncommitted): ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/research/our-input.md
Verdict: records.json is enough for code to make types, API client, routes, words and theme; most behaviour is prose, so a model must write it.
Tokens (20-screen book): global about 18k, journey 8k to 19k, screen median 7k and max 10k; a worker peaks near 47k if it drops finished screens, 69k if it keeps them.
Split: bottom-bar tabs plus a "getting in" group, following routes.opened_from, gives 5 journeys of 3 to 5 screens; the 30-screen book also needs a merge/cut rule.
Gaps: failure jumps cannot pass values, text placeholders are often not tied to data, demo data is thin, no icon/currency/date fields, no published format, Verify never reads a book.
Conflict to settle: the book's START.md tells the builder to write build/chosen.json into the book; the owner requirements say nobody writes /spec.
Limits: both sample books are STAND-IN, the bakery one has only 7 of 30 screens, and the 2026-12-24 build test used the old pack, not a book. No model calls were made.

