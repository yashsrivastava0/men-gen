# Prompt 14: build agent 1 (Compass), the complete package

You are the lead engineer of this session in the `men-gen` repo (Mobigen, an AI mobile-app builder). Build agent 1, **Compass**, from start to finish as described here. I am the owner. **By sending this prompt I approve the design in `docs/frontend-engine/AGENT-1-DESIGN.md` (D-282) and rule 3.4 below (D-283).** Work on your own, do not stop to ask me questions, and finish with tested code that is pushed.

## 1. What Compass is

Compass is the only agent that talks to the user. It turns a rough idea ("create an app for ...") into a **complete package**: about 15 to 20 pages for a medium app, 6 to 10 for a small one. Everything after it depends on this:

| Agent | What it does with the package |
| --- | --- |
| 2 Research | attaches finds (features done well, layouts, looks, free pictures) to the numbers in the package; never changes its text |
| 3 Spec | completes every screen: fields, states, final words, server calls, three looks inside the chosen style |
| 4 Verify | checks that nothing is lost and nothing refused came back; writes the test list; divides the work |
| 5 Front-end engine (later, not here) | builds the Expo / React Native app; stays free in layout and motion |

This is an **extension of today's Compass, not a rebuild.** Keep what works: reading documents, the box for own words, "you decide", evidence for every fact, versions and hashes, Gate 1.

## 2. Start

1. `git fetch origin --tags`, then work on `feat/combined-work`. Create no other branch. If your cloud environment forces its own branch, start it from `origin/feat/combined-work` and tell me its name at the end. Never touch `main`, never force-push.
2. `uv sync --all-packages`. For the website: `cd apps/web/app && pnpm install`.
3. Read in this order: `CLAUDE.md`; the first banner of `docs/implementation/CURRENT_STATE.md`; `docs/frontend-engine/AGENT-1-DESIGN.md`; `docs/frontend-engine/examples/agent-1/PACKAGE-trekking-dating.md` (**the target: this is what the output looks like**); `docs/frontend-engine/AGENT-1-PACKAGE.md`; `docs/frontend-engine/AGENT-1-ROLE.md` (how to ask; its numbers of questions are replaced); `docs/frontend-engine/AGENT-DUTIES.md` sections 2, 3, 13 and 16; `docs/packages/compass.md`; `docs/implementation/AGENT_PROTOCOL.md`; findings CMP-15 to CMP-20, SPC-30, SPC-32 and VER-06 in `docs/status/context-audit-2026-12-22/findings.md`.
4. Run the baseline and write the numbers down: `uv run pytest agents/compass packages/compass-intake -m "not integration and not live" -q`, `uv run ruff check .`, `uv run pyright agents/compass`, `uv run lint-imports --cache-dir .cache/import-linter`. The last recorded Compass result was 3,523 passed, 3 skipped, 8 xfailed.
5. Tag the safe point `pre/compass-package-<yyyymmdd-hhmm>` and push the tag.

## 3. What Compass must do

### 3.1 The talk

1. **Understand first.** Read everything the user gives: one line, a page, a document, a link. Say it back in two or three lines.
2. **Find what is missing.** Compare with the shared list of things every app needs (`AGENT-DUTIES.md` section 13). It is a checklist, never a list of questions. Mark each line: said, follows from it, usual, look up, can wait, only the user knows, half sure.
3. **Ask in batches.** Batch 1 has 3 or 4 questions, the most expensive gaps first. Batch 2 has 3 or 4, chosen again after the answers of batch 1. One last question only if two answers do not fit together or something important is unclear.
4. **Never more than 8 questions, normally 6 or 7.** Follow-ups, the gap question and the closing question all count. Never fill up to reach a number: half a page of details means 3 to 5 questions, a complete document 0 to 3, "you decide everything" 0 or 1.
5. **The look is a batch of its own** with 3 or 4 questions that do not count among the 8 (section 3.3).
6. The user can always say "you decide", ask something back, change an earlier answer, or leave and come back.
7. No pictures from the user in this version. If one arrives, say so kindly and ask for one line about it.

### 3.2 The questions

- Nothing is hard-coded: no stored question for a kind of app, no list of app types. The questions come from this user's own words and gaps.
- **Ask a situation, not a topic.** Not "Do you need a cancellation policy?" but "Somebody cancels one hour before the class. Is the credit lost?"
- 3 to 5 ready answers that would each lead to a different app, at most one recommended, with the reason. Always a box for own words, and "you decide". Half a line that says why you ask. Simple words, the user's language, nothing about technology.
- **The feature card** is one question, nearly always the first: the usual features of this kind of app plus the user's own, in groups, the usual ones ticked. Each gets: first version, later, or no. The model proposes them for this idea; `families.yaml` may help but must not limit it.
- **Checks before a question is shown:** not asked before, not answered already, it changes something in the package, and the swap test (if it still fits after putting another app into it, it is generic and dropped).

### 3.3 The look

1. **Style:** four options, drawn as small pictures of the user's own main screen (for example modern, minimal, warm, bold; the words must fit the app).
2. **Colours:** four palettes, very different from each other, all made for this app; a button "show me others" gives new ones. Each has named roles: ground, card, text, quiet text, main, text on main, second, text on second. Code checks the contrast (at least 4.5 to 1 for text) and repairs or drops what fails.
3. **Main screen:** two or three ways to show the main thing (one large at a time, a list, a map, a calendar; whatever fits).
4. **An app they like, and what about it.** May be skipped.

Every one has a box for own words. "It must be our green" is a rule, a tap is a wish; store which. Drop a look question that the user has already answered.

### 3.4 The user decides, not the agent

Guessing is allowed, but it is not the normal way. The user is the main person.

1. What the user said always wins and is stored word for word. Nothing may change it, soften it or bring back something refused.
2. **Ask** what only the user can know and what would be expensive to get wrong.
3. **Fill in** only what is usual for this kind of app and cheap to change. Mark it as a guess, with the reason.
4. **Never invent facts about the user's business:** prices, names, partners, opening hours, legal claims. Leave them open, say "you tell us", and use a clearly marked stand-in.
5. When the 8 questions are used up and expensive points remain, do not guess silently. Put them **on top of the approval page as "Please check these"**, at most 5, each with 2 or 3 ready answers and a safe proposal. Small guesses go into the list "We assumed this" below, figures first.
6. The marks **said / usual / guess / open** travel with every line to agents 2, 3 and 4. A guess never turns into a fact on the way.

### 3.5 The package

14 parts, as in the example: the app; the niche; the people; all features; not included; main paths; rules and figures; messages; what the app remembers; outside services and offline; the look; the screens; guesses, open points and look-ups; the user's own words.

- **Every feature** of the first version: where it starts, what one sees and does, what follows, what the other side notices, rules, what if, what is not part of it, done when. For each feature ask yourself four things: what must exist before, what comes after, who is on the other side, who looks after it?
- **Every screen** gets a sheet: purpose, from, to, what it shows in order of importance, what one can do and what follows, the rules that count there, special moments.
- **Every thing that changes** (person, booking, order ...) gets a life: every state, who changes it, what the others see, which message goes out.
- **Not included** has four kinds: refused, later, offered but not picked, not possible. With the user's words.
- **Each fact stands in one place.** Others point to its number. In our test, telling things twice caused contradictions.
- Only what is needed to build. No chapters about privacy, security, market size or strategy. Sign-in, block or delete account appear only as features and screens.
- Size: from the finished feature list (small up to about 20 screens, medium up to 60), never from a choice at the start. The user can change it on the approval page.

### 3.6 Check, then show

1. **Checks by code:** the ten in `AGENT-1-PACKAGE.md` section 7, plus: no number that leads nowhere, rules and screens name each other, every screen is on a path, every sentence of the user has a place. Start from `docs/status/context-audit-2026-12-22/agent-1-package-test/package_check.py`.
2. **A second reading:** a separate model call that sees only the package, like a builder, and lists contradictions and gaps. Then one repair. What is left goes to "Please check these" or becomes the last question.
3. **The approval page**, readable in two minutes: the app in two lines, "Please check these", features in groups, what is left out, "We assumed this", the chosen look, the number of screens. One touch changes a line, and everything that depends on it follows. The long document can be opened.
4. The yes freezes the version and its hash, as today.

## 4. How it is built

**Records, not one long text.** A model call reads at most 20,000 characters of such material (`packages/llm-gateway/src/mde_llm_gateway/untrusted.py:23`); the package has about 47,000. Save numbered records, write them in slices (one feature group with its screens per call, side by side), and let code print the readable document from the records.

**Traps I already know:**

1. `interview_budget` (quick / standard / thorough) is read by `packages/compass-intake/.../formats.py` and Research's `inputs/preview.py`. Take the choice away from the user, but **keep writing the field**, derived from the size: small = quick, medium = standard, big = thorough.
2. The limits are in `agents/compass/src/mde_compass/config.py` (`InterviewPolicy`, `PRODUCT_INTERVIEW_POLICY`) and used in `engine/interview.py`, `engine/interview_policy.py` and `engine/service.py`. The website asks for the size first (`apps/web/app/app/components/questions/SizeCard.tsx`), the console too (`apps/web/console/agents/compass/compass.js`).
3. New parts of the Brief go into `OPTIONAL_SECTIONS` (`domain/brief.py`), empty ones left out of the hash. Old Briefs must keep their hash, and every export in `docs/compass/` must still load in agents 2 and 3.
4. Colours are forbidden today: `catalog/frames/10_brand_and_tone.yaml`, `catalog/no_ask.yaml` (`hex_colors`), `engine/question_validators.py`, and `look.tone_words` in `catalog/slots.yaml` has three fixed moods and is never asked. Allow colours in palette options only; other questions stay free of technical words.
5. The website can already draw the user's app in a look (`components/questions/Looks.tsx`, option field `look`), but Compass's look cards are turned into plain choices in `session/live/compass-cards.ts`.
6. Spec's screen step never sees the rules the user decided (SPC-30); Spec and Verify ignore refused features (SPC-32, VER-06). Without these three repairs the package is lost on the way.
7. `engine/service.py` (3,000 lines) and `engine/interview.py` (1,900) are touched by many things. Only one agent edits them at a time.

**Rules of the repo that bite here:** every model call goes through the gateway with a versioned call spec, a mock handler and a fallback without a model (`docs/ai/skills/add-llm-call/SKILL.md`); name a route (`fast`, `standard`, `deep`), never a model or vendor; no agent framework, no loops; no `eval` or `exec`; `mde_contracts` stays frozen; texts and lists live in data files; no word about dating, trekking or any other app type in code, prompts or data; never read or print `.env` or a key.

## 5. Work fast with subagents

You are the lead. Use up to 5 subagents at once, in the same checkout, each owning its files. Use **Opus** where judgement counts and **Sonnet** where the task is clear. Give every one the design, the example, its files, its tests and what "done" means. They never run live. You review and integrate; do not redo their work.

**Wave 0, you alone, short:** fix the shapes first so that nobody waits: new records (feature card, screen sheet, rule, message, life of a thing, not included, niche, look with palette, mark), card fields for looks, and one complete JSON example. Commit.

**Wave 1, side by side:**

| | Model | Task | Owns |
| --- | --- | --- | --- |
| A | Opus | questions: limits, batches, choosing gaps, closing answered lines (CMP-15), situations, swap test, feature card | `config.py`, `engine/interview*.py`, `engine/question_*.py`, `engine/needs.py`, `engine/voi.py`, `calls/plan_questions`, `calls/audit_questions`, a new call for features |
| B | Opus | the package: writing calls in slices, code checks, second reading, repair, printed document | new files `engine/package_*.py`, new calls, `views/package_*.py` |
| C | Sonnet | the look: style, palettes, contrast, main screen | `catalog/` files about the look, new `engine/look_*.py`, a new call |
| D | Sonnet | website and console: batches, feature card, look cards, approval page, no size question | `apps/web/` |
| E | Sonnet | hand-over: readers of Research and Spec, SPC-30, SPC-32, VER-06 | `packages/compass-intake/`, `agents/research/.../intake/`, the named places in `agents/spec` and `agents/verify` |

**Wave 2, you:** connect everything in `engine/service.py`, run whole talks, fix.

**Wave 3, fresh eyes, side by side, read only:** one Opus reviews the code for bugs; one Opus gets **only a finished package** and plays the front-end builder with the task text in `docs/status/context-audit-2026-12-22/agent-1-package-test/README.md`; one Sonnet plays ten different users and tries to break the talk. Fix what is real, once more if needed.

Commit in logical steps on the way and push after each wave.

## 6. Done means

| # | Proof |
| --- | --- |
| 1 | Ten test ideas of different kinds, from one line to a full document, small and medium: never more than 8 questions, one-line ideas 6 or 7 as a rule, a full document at most 3, nothing asked twice |
| 2 | "Create a dating app" gives a full feature card, and no code or data file knows the word |
| 3 | Look batch of 3 or 4; four palettes per app, all readable; the choice, the user's own words and "rule or wish" are in the package |
| 4 | All checks of 3.6 pass for a small and a medium app; planted contradictions are found by the second reading |
| 5 | A planted refused feature appears nowhere in Spec's output; a planted rule arrives on its screen |
| 6 | No invented business fact without the mark open or guess; expensive open points are under "Please check these" |
| 7 | The builder test finds at most 3 serious open points on four screens (today 14; the hand-written example 1 and 2) |
| 8 | Old exports still load, old hashes are unchanged |
| 9 | The whole talk works in the browser, from the first line to the yes, and you looked at it yourself |
| 10 | All offline tests, ruff, pyright on changed paths, import layers and `uv run python scripts/docs_check.py` pass; website: `pnpm check`. No old test is deleted or weakened to get there; where the design changes a behaviour, change the test and say so |

Test in mock mode. Mock answers cannot show how good the writing is, so for proofs 1, 4 and 7 let subagents play the model from the real prompts, the way `evals/spec/stand_in.py` does for Spec, and label the results STAND-IN.

**Live proof, last:** if the environment has a key, run three talks with `LLM_MODE=live` (small, medium, full document), one after the other, together under USD 1.00. Measure questions, length, waiting time and cost. Without a key skip it, say so, and leave the exact command for me. Do not search for a key.

Integration tests need the private Postgres (`just test-int`). If it cannot run in the cloud, say so; use `--memory` for everything else.

## 7. Finish

Update `docs/packages/compass.md`, `docs/api/compass.md`, `docs/prompts/compass-calls.md`, the runbook, the findings you closed, `DECISIONS.md` (next free number), `PROGRESS.md` and `CURRENT_STATE.md`. Save one small and one medium package from your tests under `docs/compass/outputs/`. Push.

Then report to me in simple words, one page: what Compass does now; a table with the ten proofs and the real numbers; one example talk with its questions; what failed, was skipped or is weaker than the hand-written example; how I try it (exact commands); the branch and the last commit. Say plainly what is not proven. Do not call it done because the tests are green.
