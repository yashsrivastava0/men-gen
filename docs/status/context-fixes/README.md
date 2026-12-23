# Context fixes: one status page per agent

From 2026-12-23 three sessions fix the findings of the [context audit](../context-audit-2026-12-22/README.md) at the same time, each on its own branch. The rule and the folders each may edit were in `CLAUDE.md`, section "Parallel agent sessions"; the section was removed on 2026-12-23 when every branch was combined into `feat/combined-work` (D-256).

| Agent | Branch | Prompt | Status page |
| --- | --- | --- | --- |
| Compass | `feat/compass-context` | [prompt 13](../../build-prompts/13-compass-context-fixes-prompt.md) | [compass.md](compass.md) |
| Research | `feat/research-context` | not written yet | [research.md](research.md) |
| Spec, with Verify | `feat/spec-context` | not written yet | [spec.md](spec.md) |

All three start from the tag `pre/context-fixes-20261223-0150`.

Each session writes only its own page. When the owner approves a merge, whoever merges copies the results into the shared pages: `findings.md` (mark the row `fixed <commit>`), `DECISIONS.md` (give the local numbers their final ones), `PROGRESS.md` and `CURRENT_STATE.md`.
