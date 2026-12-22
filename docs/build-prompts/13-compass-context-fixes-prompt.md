# Prompt 13: Compass, six fixes so the right context reaches the code generator

You are the lead for one task in the `men-gen` repo (Mobigen). Compass is the first agent: it interviews the user and writes the approved Brief. It already collects the right things, but some are lost or changed on the way into the Brief. Fix that. This is repair, not a redesign.

**Read first:** `CLAUDE.md`, `docs/implementation/CURRENT_STATE.md`, the CMP rows of `docs/status/context-audit-2026-12-22/findings.md`, `docs/packages/compass.md`. Do not research the problem again. The causes below were checked in the code and in the saved real runs on 2026-12-23.

## Limits

- There are no API credits. Work in mock mode only.
- Change plain code only. No new agent, model call, record type, Brief field or interview question. Do not edit prompt templates (`.jinja`) or model output schemas, because they cannot be tested without credits.
- Never edit the saved exports in `docs/compass/`. An old Brief must load and hash exactly as before.
- Existing tests describe wanted behaviour. If a fix breaks one, first assume the fix is too wide. Change a test only when it pins one of the six faults, and say which.
- Nothing may depend on one company, app type or language. Freight and marketplace below are only examples.
- If a fix turns out much bigger than described, leave it, write down why, and go on.

Before you start: `git status`, then tag `pre/compass-context-fixes-<yyyymmdd-hhmm>`. Make one commit per fix.

## The six fixes

Paths are under `agents/compass/src/mde_compass/`. Write the failing test first.

**1. A failed draft must not pass as the plan.** When a structure call fails, `calls/structure_floor.py` fills in template screens and entities, and they look like real ones. In the freight run 68 of 132 screens are templates, and "Approve all" accepted them.
- `compute_structure` in `engine/structure_draft.py` already knows `used_fallback`. Give records from such a result their own provenance ref, for example `structure:floor` instead of `DRAFT_REF` (`engine/structure_merge.py:42`). A later successful draft must remove the mark; today `model_copy` keeps the old provenance.
- Do not store the digest of a module or outline that fell back, so the next run drafts it again. `calls/compile_text/adapter.py:118` already works this way.
- `accept_all_ops` (`engine/structure_actions.py:85`) skips a module that holds marked records, and everything in it. An accepted module is pinned and would never be drafted again. The person can still accept it by hand. Tell them how many areas were not drafted. Leave the gate rules as they are.
- Done when: with one failing module, its records are marked, "Approve all" leaves them `proposed`, and a second run replaces them and removes the mark. A normal mock run has no marks.

**2. Parts of one answer must not overwrite each other.** In the marketplace run one answer became two facts: farmers and drivers use a phone code (FCT-036), the manager uses email and password (FCT-037). The second erased the first, because `engine/fact_projector.py:453` joins only lists of records.
- For the other list kinds, join when the new fact and the fact behind the current value come from the same answer: same `qa_card_id` and same non-empty `source_ref`. A later answer still replaces the earlier one; `tests/engine/test_fact_contributors.py:60-73` pins that. "No sign-in" is never joined with a sign-in method. `reproject` must give the same result.
- In freight the user typed "Marathi" next to English and Hindi. The field accepts only codes, so it was refused and nobody was told. Turn language names into codes before the check. When a value the user stated is still refused as not valid for the slot, add a non-blocking open question with their words.
- Done when: replaying the saved facts gives both sign-in methods for the marketplace, and `en, hi, mr` for freight.

**3. "Ready on day one" and "can follow later" must reach the features.** Compass already tags these facts (`scope.priority:must_have` or `scope.priority:can_wait` in `aspects`) and links them to features (`refs` on the Brief's `domain_facts`). Nothing uses the two together.
- After `_compile_brief` and before the structure is drafted (`engine/service.py:1089-1104`), apply them in code: `must_have` sets `priority: must`; `can_wait` sets `priority: later` and leaves `scope_status` as `in`, so its screens are still planned.
- The later statement wins. A priority the person set by hand always wins. `_seed` rebuilds the Brief from the slots, so make sure it does not undo this.
- Done when: on the freight export FTR-002 and FTR-015 become `must`, and FTR-004, FTR-006 and FTR-026 become `later`. `phase_of` then gives 52 core, 70 extended and 10 later screens (today 34, 98 and 0), with Dispatch Board and Assign Truck Driver in core.

**4. A document must not create twins.** `engine/document_flow.py:117` compares names letter by letter, so "dispatchers" from the chat and "dispatcher" from the document both stay.
- Reuse `_same_element` and `_update` from `engine/fact_projector.py` (strict for `PEOPLE_LISTS`). Keep the user's own name.
- Done when: freight has one dispatcher role, one driver role, and one feature for "load booking and tracking" and "Load booking". No other pair in the saved exports is joined. "Dispatch assignment" and "Dispatch management" stay apart: code cannot judge that, so do not force it.

**5. The planning calls must see all the facts.**
- `engine/structure_controller.py:177-186` cuts the fact list at 18,000 characters, in the middle of the text. Send each active fact once as id, kind and statement, without the quote. The 151 facts of the freight Brief then take about 12,000 characters. If a list is still too long, drop whole lines, least important kinds first, and log how many. Stay under the gateway's limit of 20,000 characters.
- `build_module_input` (`engine/structure_draft.py:263-279`) sends only the facts routed to that module. Add the facts of kind `constraint`, `compliance` and `nfr` from `routing.general`, for example "Many drivers have weak network on the road" and "Data stays in India". Keep the 120-line limit, and make sure these lines are not the ones cut.
- Done when: a test that captures the call inputs finds every freight fact in the planning input, and those two facts in every module input.

**6. "Approve all" must not accept a contradiction.** Compass finds "These two do not fit together", and `_on_approve_all` (`engine/service.py:2719`) then marks it accepted.
- Leave assumptions with basis `review` as `proposed` there. The existing gate already asks the person to decide the high-impact ones.
- Done when: a Brief with an open high-impact contradiction is not approved until the person decides it, and a Brief without one is still approved with one tap. Fix 2 removes some of these contradictions at the source.

## Not in this task

- Company single sign-on as a sign-in method. Spec would ignore the new value today, so it belongs to the Spec session.
- A record type for rules, reading images, questions about the look, merging features by meaning, any prompt change.

## Proof

- Put the replay tests in one file that reads the exports in `docs/compass/research-inputs/` and runs the real functions.
- Run the whole offline Compass suite (3,288 tests, `-m "not integration and not live"`) in parts, at most three at a time because this laptop has little memory. Also run `packages/compass-intake`, the Research intake tests and `tests/security`, because they read the Brief or guard the rules.
- Run ruff, `just layers` and `scripts/docs_check.py`. Run pyright only on the files you changed.

## Finish

- Mark each fixed row in `findings.md` with `fixed <commit>`. Update `docs/packages/compass.md` (include the exact mark from fix 1, because Spec will read it), `DECISIONS.md`, `PROGRESS.md` and `CURRENT_STATE.md`. Commit as `CLAUDE.md` says.
- Report in plain words: each fix with its before and after numbers, the tests you ran and their results, what you left out and why, and what still needs one live interview when credits are back. Do not say a live result is better until it has been run.
