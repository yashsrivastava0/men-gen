# How the owner works

The standing notes Claude keeps about working with the owner, as of 2026-12-27.

## agent-5-requirements-page

The owner closed the requirements for agent 5 on 2026-12-26. They are in `docs/frontend-engine/OWNER-REQUIREMENTS.md` on `feat/combined-work` (merged and pushed on the owner's word that day; not in `main`).

**Why:** the owner ended that chat and expects a new session to go on from the page, without telling it all again.

**How to apply:** `git fetch`, then read it with `git show origin/feat/combined-work:docs/frontend-engine/OWNER-REQUIREMENTS.md`; local copies may be old. Items marked (P) are proposals, not decisions. `HANDOFF-2026-12-26.md` still names "agree the list of needs" as the next step: this page is that list. Next is the look test and the architecture, only on the owner's word. See `blunt-and-consult-before-deciding` and `agent-design-sessions-are-research-only`.

Later on 2026-12-26 a harness sweep and a proposed architecture and pipeline were written (`docs/frontend-engine/harness-study/`, commits 401d1d2d and 0a9803a8). They are on branch `claude/agent-5-harness-requirements-924779`, not pushed or merged at the time of writing; check `git branch -a --contains 0a9803a8`. The five choices in that README are the owner's and still open.

Later on 2026-12-26 the owner asked to find the flaws in that design and update it: second version written (22 flaws in `docs/frontend-engine/harness-study/flaws.md`, commit 229879cf, same branch, still not pushed or merged). Seven choices open; the proposed next step is a hand test of three screens before any harness code.

2026-12-27: the owner pasted two outside AI reviews, gave me the judgement (accept only what is correct), and the design was updated to a third version (commit 83494d8a, same branch, not pushed; verdicts in `harness-study/reviews.md`, D-444). Only necessary tests are run now, and the recommendation is to install Pi's loop, not copy it.

2026-12-27 (later): the full design, fourth version, is in `docs/frontend-engine/harness-design/` (start at its `README.md`; commit ec7b2255, same branch, not pushed, D-445). It replaces the third version's `architecture.md` and `pipeline.md`. The owner chose Pi as the base on 2026-12-27 (D-446). Still the owner's to choose: our own demo store or PGlite from the start, the departures from the (P) proposals. No harness code until the owner asks.

## agent-design-sessions-are-research-only

While an agent's role is being worked out with the owner, the job is research and definition of that role, not building the agent. Said on 2026-12-25 about agent 2 (market research), after the plan was approved and I began launching fact-finder subagents for the worked example: "We are currently in a research phase. Our job is not to build the market research agent now."

**Why:** the owner settles each agent's role first; building happens later and in other sessions (as with Compass).

**How to apply:** an approved plan for a role is approval of the role, not a start signal for a chain of production steps. Do not write a build prompt or touch agent code until the owner asks. Say in one line what a step is for before starting several subagents. Related: `keep-big-tasks-time-boxed`, `no-automatic-branches`.

## blunt-and-consult-before-deciding

Be honest and blunt, and do not take any decision without consulting the owner first, nor override one of theirs (their order of 2026-12-26).

**Why:** they said they can be wrong and do not want to misguide the work, so they want to be told plainly; and they do not want to find that something was decided for them.

**How to apply:** say when an idea is weak and why; bring options with your own pick, then wait. This goes before the repo rule that agents never ask the owner questions. Related: `owner-solo-vibe-coder-short-answers`.

## keep-big-tasks-time-boxed

On big tasks, plan for the smallest complete result first, name a finish time early, and cut polish and extra review rounds to keep it. What is cut goes on an open list, not into a longer run.

**Why:** On 2026-12-23, during the website work (many helpers, several polish rounds, three planned reviews), the owner asked why it was taking so long and said to reduce the task and complete it within 30 minutes. The cut worked: the reviews found the few real defects, and the dropped polish stopped nobody from using the site.

**How to apply:** Propose the lean scope and its time at the start; give helpers hard stops; run one early full test instead of many partial ones; say plainly what was dropped. See also `no-automatic-branches`.

## no-automatic-branches

Work and commit on the branch that is checked out (since 2026-12-23 the repo has only `main` and `feat/combined-work`). Never create a branch or a per-subagent worktree branch on your own. A new branch only for a major, drastic task (complete overhaul), and only after the owner says yes. Never push to `main` without the owner's yes.

**Why:** the owner was buried under ~40 branches created one per task/agent and had them all combined into one (D-256, D-257).

**How to apply:** medium/major tasks still get a checkpoint commit and `pre/` tag on the current branch, but no new branch; subagents work in the same checkout and branch.

## owner-solo-vibe-coder-short-answers

The owner will build the frontend engine (agent 5, the app-writing harness) as a solo developer, by vibe coding with Codex or Claude Code, and says they have time (2026-12-26). They ask for answers in short, simple language, and want an honest judgment that weighs the factors they say they cannot think through themselves.

**How to apply:** give the verdict first in plain words, name the few factors that change it, and weigh every design choice by whether one person with an AI coding agent can understand, fix and keep it. Related: `keep-big-tasks-time-boxed`, `agent-design-sessions-are-research-only`.

## no-long-test-runs-unasked

Said on 2026-12-31, while the harness was being measured: "Do not run the test. It will take time."

**How to apply:** a question about status gets quick checks only; say what was not run. In an implementation session, run the proof of the phase you are on, not everything.
