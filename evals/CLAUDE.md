# evals/ (is the result good?)

Tools that measure what the agents produce. What each one does and when to use it: [docs/evals/eval-plan.md](../docs/evals/eval-plan.md).

- `compass/`: whole talks (`live_talk`, `stand_in`), the scripts in `talks/`
- `research_book/`: `report`, `judge`, `queries`, `stand_in`
- `spec_book/`: the build book: `measure`, `planted`, `planted_verify`, `cases/`, `judge_book/`, `five_apps`, `stand_in`
- `spec/`: proof tools of the older Spec packs, and the base of every `stand_in`

**Run:** `just eval` grades the newest results. Each tool: `uv run python -m evals.<folder>.<module> --help`. Tests: `uv run pytest evals/<folder>`.

**Rules:** offline unless `LLM_MODE=live`, and live is for the lead or the owner. Code counts what code can count. A result with answers from files says STAND-IN. Raw output goes to `evals/reports/` or `.cache/eval/` (not in git), a short result to `docs/evals/reports/`.
