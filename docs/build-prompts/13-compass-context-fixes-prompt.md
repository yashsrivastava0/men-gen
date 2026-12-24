# Prompt 13: Compass, six fixes so the right context reaches the code generator

You are the lead of one session in the `men-gen` repo (Mobigen, an AI mobile-app builder). Your agent is **Compass** and nothing else. Compass interviews the user and writes the approved Brief. After it, Research looks things up, Spec writes the build documents, and later a code generator builds the app from them.

**Why this task exists.** We checked whether the code generator gets enough correct context for apps of 20, 60 and 120 screens. Compass asks good questions and collects the right facts. The problem comes after that: some facts are lost, overwritten or replaced by filler on the way into the Brief. Fix those six places. This is repair, not a redesign, and it must not make anything that works today worse.

## 1. Set up (do this first)

Two other sessions work on Research and Spec at the same time, on another computer. The section "Parallel agent sessions" in `CLAUDE.md` keeps the three apart. For you it means:

| | |
| --- | --- |
| Your branch | `feat/compass-context` |
| Your folder | `wt-compass-context`, next to the main `men-gen` folder |
| Your starting point | tag `pre/context-fixes-20261223-0150` |

1. Check that you are in the right place: `git branch --show-current` must print `feat/compass-context`, and `git status` must be clean.
2. If the folder does not exist on this computer, run this in the main folder, then work in the new one:
   `git fetch origin --tags`, `git worktree add ../wt-compass-context feat/compass-context`, and inside it `uv sync --all-packages`.
3. Never commit to, merge into or push `main`. Never switch the branch of the main folder: another session is working there.

**You may edit only:**
- `agents/compass/`
- `apps/web/console/agents/compass/`
- `docs/packages/compass.md` and `docs/runbooks/compass.md`
- `docs/status/context-fixes/compass.md` (your status page)

**Everything else is read-only**, also when it looks like a small fix: other agents, every `packages/*`, `CLAUDE.md`, `docs/README.md`, `CURRENT_STATE.md`, `PROGRESS.md`, `DECISIONS.md`, `findings.md`, `pyproject.toml`, `uv.lock`, `justfile`. If you need a change there, write it under "Requests" on your status page and work without it.

**Read before you start:** `CLAUDE.md`, the CMP rows of `docs/status/context-audit-2026-12-22/findings.md`, and `docs/packages/compass.md`. Do not research the problem again. The causes below were checked in the code and in the saved real runs on 2026-12-23. Line numbers are from that day.

## 2. Limits

- **There are no API credits.** Work in mock mode only. Never set `LLM_MODE=live`.
- **Plain code only.** No new agent, model call, record type, Brief field or interview question. Do not edit prompt templates (`.jinja`) or model output schemas: they cannot be tested without credits.
- **Old data stays valid.** Never edit the saved exports in `docs/compass/`. An old Brief must load and give the same hash as before.
- **Existing tests describe wanted behaviour.** If a fix breaks one, first assume the fix is too wide. Change a test only when it pins one of the six faults, and name it in your report.
- **Nothing may depend on one company, app type or language.** Freight, marketplace and yoga below are only examples from the three saved runs.
- If a fix turns out much bigger than described, leave it out, write down why, and go on with the next.

## 3. The six fixes

Paths are under `agents/compass/src/mde_compass/`. For each fix: write the failing test first, then the fix, then run the tests near it, then commit. One commit per fix. Do them in this order.

### Fix 1. Filler must never replace or join the real plan (the most important one)

When a model call for the app structure fails, `calls/structure_floor.py` returns generic filler: four template screens per feature, and entities with only `name` and `details`. In the freight run 68 of 132 screens are such filler. There are two separate causes.

**1a. A failed repair damages a good draft.** After the first draft, `compute_structure` asks for one repair per module that still has a problem (`engine/structure_draft.py:598-609`). It merges whatever comes back, without looking at `used_fallback`.
- In freight the model drafted 78 screens. Failed repairs then added 54 more and overwrote 4 good ones. They also left the entities of those modules with only `name` and `details`.
- It also happens in mock mode: 26 good screens and one failed repair give 32 screens, 6 of them filler, and 2 of 8 entities lose their fields.
- **Change:** when a repair result has `used_fallback`, count it and add a note as today, but do not merge its screens, entities, flow steps or journey details. The module stays exactly as it was, and its open problems stay on the list of open issues.

**1b. A failed first draft passes as the plan.** In freight the whole Finance area (16 screens) is filler, and "Approve all" accepted it.
- Give records that come from a fallback result their own provenance ref, `structure:floor`, instead of `DRAFT_REF` (`engine/structure_merge.py:42` and `draft_meta`). This needs no new field.
- A later successful draft must remove the mark. Today `existing.model_copy(update=fields)` keeps the old provenance, in `merge_outline` and in `merge_modules`.
- Do not store the digest of a module or outline whose first draft fell back, so that the next run drafts it again. `calls/compile_text/adapter.py:118` already works this way. Make sure this cannot loop inside one turn.
- `accept_all_ops` (`engine/structure_actions.py:85`) skips a module that holds marked records, together with its screens, entities and flows. An accepted module is pinned and would never be drafted again. The person can still accept it by hand. Leave the gate rules as they are.
- After "Approve all", tell the person how many areas were not drafted. Look at the existing text `notice.structure_floor` first. A new text needs both `en.json` and `hi.json`.

**Done when:** a test like `test_a_valid_finding_makes_the_repair_pass_run_for_its_module...` with a failing repair ends with the same screens and entity fields as before the repair. With one module whose first draft fails, its records carry the mark, "Approve all" leaves them `proposed`, and a second run with a working model replaces them and removes the mark. A normal mock run has no mark.

### Fix 2. Parts of one answer must not overwrite each other

In the marketplace run one answer became two facts: farmers and drivers sign in with a phone code (FCT-036), and the manager uses email and password (FCT-037). The second erased the first, because `_apply_effect` (`engine/fact_projector.py:453`) joins only lists of records.
- For the other list kinds, join when the new fact and the fact behind the current value come from the same answer: same `qa_card_id` and same non-empty `source_ref`.
- A later answer still replaces the earlier one. `tests/engine/test_fact_contributors.py:60-73` pins that.
- "No sign-in" is never joined with a sign-in method.
- `reproject` must give the same result as the first projection.

A second fault in the same place: in freight the user typed "Marathi" next to English and Hindi. That field accepts only language codes, so the value was refused and nobody was told.
- Turn language names into codes before the check (`calls/understand_turn/values.py`, kind `locales`). Use a general list of languages, not only the ones in the examples. An unknown name stays refused.
- When a value the user stated is still refused as `value_not_valid_for_slot`, add one non-blocking open question with the user's own words. Today `engine/interview.py:1125` ignores `projected.rejected`.

**Done when:** replaying the saved facts gives `phone_otp` and `email_password` for the marketplace, and `en, hi, mr` for freight.

### Fix 3. "Ready on day one" and "can follow later" must reach the features

Compass already understands these statements. The fact in the ledger carries `scope.priority:must_have` or `scope.priority:can_wait` in `aspects`, and the Brief's `domain_facts` entry with the same id carries the feature ids in `refs`. Nothing puts the two together, so freight has 30 features and none marked later, although the user said three times what can wait.
- After `_compile_brief` and before the structure is drafted (`engine/service.py:1089-1104`), apply them in code: `must_have` sets `priority: must`. `can_wait` sets `priority: later` and leaves `scope_status` as `in`, so the screens are still planned.
- `scope.priority:*` does not say which one it is. Ignore it.
- When two facts disagree about a feature, the later statement wins.
- The closing question marks every feature the person did not pick as `nice`. That is not a statement about the feature, so a fact may change it. A pick (`must`) stays unless a later fact says otherwise.
- A priority the person set by hand always wins. Every feature already has `history`, so that proves nothing. Look for a `scope.<feature id>.priority` operation in the change sets.
- `_rebuild` and `_seed` build the features again from the slot `scope.features`, and the review compiles the Brief a second time. Write the priority where it survives this, as `_apply_closing_answer` does (`engine/interview.py:787`), and keep the evidence of the slot as it was.

**Done when:** on the freight export FTR-002 and FTR-015 become `must`, and FTR-004, FTR-006 and FTR-026 become `later`. `phase_of` then gives 52 core, 70 extended and 10 later screens (today 34, 98 and 0), and Dispatch Board and Assign Truck Driver are core. In the yoga export FTR-004 and FTR-006 become `later`. In the marketplace nothing changes.

### Fix 4. A document must not create twins

`engine/document_flow.py:117` compares names letter by letter. So "dispatchers" from the chat and "dispatcher" from the document both stay, and the screens are split between them.
- Use the comparison the chat already uses: `_same_element` and `_update` in `engine/fact_projector.py`, strict for `PEOPLE_LISTS`. Keep the user's own name.

**Done when:** freight has one dispatcher role, one driver role, and one feature for "load booking and tracking" and "Load booking". No other pair in the saved exports is joined. "Dispatch assignment" and "Dispatch management" stay apart, because code cannot judge that pair. Do not force it.

### Fix 5. The planning calls must see all the facts

- `engine/structure_controller.py:177-186` cuts the fact list at 18,000 characters, in the middle of the text and without a notice. Freight has about 35,700. Build a shorter list for this call: each active fact once, as id, kind and statement, without the quote. The 151 freight facts then take about 12,000 characters.
- If a list is still too long, drop whole lines, the least important kinds first, and log how many. Stay under the gateway's limit of 20,000 characters.
- Do not change `full_ledger` itself: writing the Brief needs the quotes. `live_structure.py:166` builds the same input for replays, so keep the two the same.
- `build_module_input` (`engine/structure_draft.py:263-279`) sends a module only the facts routed to it. Add the facts of kind `constraint`, `compliance` and `nfr` from `routing.general`, for example "Many drivers have weak network on the road" and "Data stays in India". Use the `kind` of the Brief's `domain_facts`, not the `type` in the ledger: they differ for the second example. Freight gets 25 more lines this way, and today one module receives 21 at most, so the limit of 120 lines still holds. Make sure these lines are not the ones cut.

**Done when:** a test that captures the call inputs finds every freight fact in the planning input, and those two facts in every module input.

### Fix 6. "Approve all" must not accept a contradiction

Compass finds statements that do not fit together and stores them as assumptions with basis `review`. `_on_approve_all` (`engine/service.py:2719`) then accepts them all.
- Leave assumptions with basis `review` as `proposed` there. The existing gate already asks the person to decide the high-impact ones.

**Done when:** a Brief with an open high-impact contradiction is not approved until the person decides it, and a Brief without one is still approved with one tap.

## 4. Not in this task

- Company single sign-on as a sign-in method. Spec would ignore the new value today, so it belongs to the Spec session.
- A record type for rules, reading images, questions about the look of the app, joining features by meaning, any prompt change. They need credits or the owner's decision.

## 5. Prove it

- Put the replay tests in one file, `agents/compass/tests/engine/test_context_fixes_replay.py`. It reads the exports in `docs/compass/research-inputs/` and runs the real functions. The counts in "Done when" are its checks.
- After each fix, run only the test files near it. After the last fix, run everything below. The laptop has little free memory, so run at most two test commands at the same time.

```
uv run pytest agents/compass/tests/engine agents/compass/tests/views agents/compass/tests/safety agents/compass/tests/properties -m "not integration and not live" -q
uv run pytest agents/compass --ignore=agents/compass/tests/engine --ignore=agents/compass/tests/views --ignore=agents/compass/tests/safety --ignore=agents/compass/tests/properties -m "not integration and not live" -q
uv run pytest packages/compass-intake agents/research/tests/intake tests/security -m "not integration and not live" -q
uv run ruff check agents/compass
uv run ruff format --check agents/compass
uv run lint-imports
uv run python scripts/docs_check.py
```

- Before any change (2026-12-23, on this branch) the result was: first command 1,326 passed and 1 expected failure, about 5 minutes; second command 1,951 passed, 3 skipped and 7 expected failures, about 8 minutes; third command 444 passed and 1 skipped, about 7 minutes; ruff, `lint-imports` and `docs_check` clean. The integration tests need the database and were not run. This task changes nothing in the database.
- Run pyright only on the files you changed, and compare with the same files at the starting tag. Compass has old pyright errors; do not add new ones and do not clean up the old ones.

## 6. Commit, push, report

- Commit messages follow `docs/implementation/GLOBAL_RULES.md` section A: `fix(compass): ...`, a body with what, why and the tests run, and the footer `Task: prompt 13`. Never commit `uv.lock`.
- Keep `docs/status/context-fixes/compass.md` up to date with each commit: the finding fixed, the commit, the before and after numbers. Number your decisions `CMP-D1`, `CMP-D2` and so on. They get their final numbers when the branch is merged.
- Update `docs/packages/compass.md` where the behaviour changed. Write down the exact mark from fix 1 (`structure:floor`), because Spec will read it.
- When all is green, add the tag `compass/context-fixes-p1` and push your branch and tag only: `git push -u origin feat/compass-context` and `git push origin compass/context-fixes-p1`. **Do not merge into `main` and do not open a pull request.** The owner decides that.

End with a short report in plain words: each fix with its before and after numbers, the tests you ran and their results, any test you changed and why, what you left out, requests for the other agents, the branch, the tag and the last commit. Say clearly what still needs one live interview when credits are back. Do not call a live result better until it has been run.
