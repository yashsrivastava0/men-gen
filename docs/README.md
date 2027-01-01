# Docs index

Everything about the Context Engine lives here. Every behavior change updates `docs/` (hard rule 11). Every page below exists; `uv run python scripts/docs_check.py` (`just docs-check`) fails when an indexed link breaks or markdown appears outside the allowed places. Generated files are produced by `just gen-docs` / `just export-schemas`, never edited by hand.

Start with [../CLAUDE.md](../CLAUDE.md) (commands, hard rules) and [../README.md](../README.md) (quickstart).

## Product

- [Context Engine spec, revision 3](product/context-engine-spec.md): normative for *what* the product does
- [Glossary](product/glossary.md)

### Mobigen website design references (2026-12-22)

The owner shared two sets of references for future website work. **Set A shows how people start building an app. Set B shows the visual styles the owner likes.** No layout, artwork, palette, typeface or feature set has been chosen. The [tracked frontend design assets](frontend/design-assets/README.md) include the pictures under the IDs below, in upload order (the original PNGs are in git history, last in `a10cbafb`), and ChatGPT's meadow demo, kept as one version (Living Meadow, D-240).

**A · Five screenshots of four AI app builders.** The shared idea is that visitors can describe an app right on the landing page. A short headline and supporting line lead to a large multiline prompt box. Secondary controls sit around its edges. Examples help people who arrive without a fully formed idea.

| ID | Reference | What stands out |
| --- | --- | --- |
| A1 | Rork | Spacious dark page, aspirational headline, platform choices below the prompt, example ideas and two ways to brainstorm. |
| A2 | Base44 | Oversized two-line type, pale textured background, white prompt box with an orange action and a strip of app previews. |
| A3 | Vibecode, first screen | Platform tabs join the prompt box. Model and voice controls sit inside it. Short example prompts lead into templates. |
| A4 | Vibecode, same page after scrolling | Rows of large phone previews with short captions let visitors see possible results and choose a starting point. |
| A5 | OnSpace | A simple idea-to-store message, a phone framed by warm concentric rings and a floating white prompt box with cloud and visibility controls. |

Ignore the browser chrome and Windows capture notifications. The screenshots show entry points. Mobigen's current flow starts with Compass gathering the idea and clarifying it into a Brief.

**B · Six visual references.** The images range from quiet to intense. A common thread is a clear focal point, deliberate color contrast and tactile detail. Typography can carry as much personality as the artwork.

| ID | Reference | What stands out |
| --- | --- | --- |
| B1 | Armored warrior | A monumental silhouette, a diagonal spear and finely etched metal against a vermilion sky. |
| B2 | Ink landscape | Layers of blue-gray ridges and mist, a lone pine, one red sun and generous open space on warm paper. |
| B3 | Starry mountain | A centered snowy peak, expansive midnight blues and tiny warm town lights that give the scene scale. |
| B4 | Horse and fire | A small still silhouette beneath enormous swirls of red flame and black smoke. Scale creates the drama. |
| B5 | Type specimens | Oversized geometric lettering, expressive serifs and scripts, shifts in weight, strong color blocks and type layered over imagery. |
| B6 | Creator at a vintage computer | A monochrome photographic cutout, grainy cream paper, soft purple and orange forms, sharp lime squares and typewriter lettering. |

The design opportunity is to keep the first action as easy to find as in A while giving the page a distinct mood through the composition, texture or lettering in B. The subjects themselves are optional.

**Since then (2026-12-23)** the owner chose the summer meadow homepage as the direction. Start with [frontend/CLAUDE-FRONTEND-HANDOFF.md](frontend/CLAUDE-FRONTEND-HANDOFF.md): the task (version 4), the folders, the owner's taste, what to fix and what is undecided. The stack is in ADR 0019.

**Version 4 is being built in `apps/web/app/`** (branch `feat/web-app`, D-235): [frontend/WEBSITE-V4.md](frontend/WEBSITE-V4.md) is the design and build brief (ten screens, layout rules, design system, ownership, how to check).

**Version 5, the rebuilt workspace** (branch `feat/combined-work`): [frontend/WEBSITE-V5.md](frontend/WEBSITE-V5.md) is the design and build brief (the journey, one event log, paper and motion, each step in detail, limits, checklist). Everything looked up and measured before it, in full, is in [frontend/research-2026-12-23/README.md](frontend/research-2026-12-23/README.md): how the four agents really behave, other builders, motion and code-view options, speed on the owner's laptop.

**Going on with version 5 on another computer:** [frontend/handoff-2026-12-23/HANDOFF.md](frontend/handoff-2026-12-23/HANDOFF.md) (state, set-up on a Mac, next steps), with [the prompt to start with](frontend/handoff-2026-12-23/NEXT-SESSION-PROMPT.md), [the approved plan](frontend/handoff-2026-12-23/APPROVED-PLAN.md), [the task sheets of phase 3](frontend/handoff-2026-12-23/TASKS-PHASE-3.md) and [the rules for helpers](frontend/handoff-2026-12-23/HELPER-RULES.md).

## Agent 5, the coding harness (all of it in one folder)

- [START-HERE](harness-study/implementation/START-HERE.md): **the next work, phase by phase** (D-453): the proof of each phase, cloud machines, the message that starts a session
- [harness-study/README.md](harness-study/README.md): **start here for anything about agent 5** (gathered 2026-12-27, D-447): where things stand, reading order, the folder
- [the plan of the code](harness-study/implementation/PLAN.md) (module map, fixed folder tree, gaps settled) and [the rules its builders followed](harness-study/implementation/BUILDER-RULES.md); the code is in `harness/` (its `README.md` says how to run it), its state is in `harness-study/implementation/STATUS.md`
- [what happened in the chat](harness-study/chat/what-happened.md), [requirements](harness-study/requirements/OWNER-REQUIREMENTS.md), [design, fourth version](harness-study/design/README.md), [study of Pi, Cline and the OpenHands SDK](harness-study/analysis/README.md), [outside reviews](harness-study/reviews/reviews.md), [subagent reports](harness-study/agents/README.md), [sources](harness-study/sources/README.md)

## Front-end engine: the input of agent 5 (2026-12-23)

What the engine that writes the Expo / React Native app will receive, shown on three complete example apps. Nothing of that engine is built here; its design is in the folder above.

- [research/context-readiness/README.md](research/context-readiness/README.md): **the context-readiness report (2026-12-30)**: can agents 1 to 4 give agent 5 enough for 20, 60 and 120 screens? Verdict, scorecard, every MUST with its owner's call, the trace, the bugs, and the morning test
- [frontend-engine/README.md](frontend-engine/README.md): start here: the three examples, how they were made and what is not real about them
- [frontend-engine/AGENT-HANDOFFS.md](frontend-engine/AGENT-HANDOFFS.md): what each agent takes, does and gives to the next; every file agent 5 gets; gaps; open decisions
- [frontend-engine/HANDOFF-2026-12-24.md](frontend-engine/HANDOFF-2026-12-24.md): **continue here on another device**: where the discussion stands, what the owner has decided, which page for what, what comes after agent 1
- [frontend-engine/DISCUSSION-SUMMARY.md](frontend-engine/DISCUSSION-SUMMARY.md): **what was discussed with the owner so far** (2026-12-24), what is proposed for each agent, and the points still to be settled. Nothing is final (D-278)
- [frontend-engine/AGENT-1-DESIGN.md](frontend-engine/AGENT-1-DESIGN.md): **agent 1 as designed; built with prompt 14** (2026-12-24, D-285): at most 8 questions, the look apart, the package and who uses which part, order of work (D-282)
- [frontend-engine/AGENT-2-DESIGN.md](frontend-engine/AGENT-2-DESIGN.md): **agent 2, Market Research, as built** (D-300, D-302): the twelve steps, the calls, limits, what was taken from others, where the build left prompt 15, what the runs showed
- [frontend-engine/AGENT-3-DESIGN.md](frontend-engine/AGENT-3-DESIGN.md): **the role of agent 3, Spec, approved by the owner; built since (D-434)** (2026-12-25, D-320 to D-322): one book with a fixed half (how the app works, from routes to API) and a free half (looks, patterns, layouts as offers), depth for every screen, the jobs inside the agent, how to test it
- [frontend-engine/examples/agent-1/PACKAGE-trekking-dating.md](frontend-engine/examples/agent-1/PACKAGE-trekking-dating.md): a complete package of agent 1 written out by hand (invented app); [how it was tested with readers](status/context-audit-2026-12-22/agent-1-package-test/README.md)
- [frontend-engine/AGENT-1-ROLE.md](frontend-engine/AGENT-1-ROLE.md): the role of agent 1 and how it asks (2026-12-24; its numbers of questions are replaced by D-282): 14 duties, four batches with one question about the look each, a complete example interview, how research enriches the result (D-281, proposed)
- [frontend-engine/AGENT-1-PACKAGE.md](frontend-engine/AGENT-1-PACKAGE.md): **everything agent 1 hands over** (2026-12-24): 14 parts, the full card of one feature, the four kinds of "no", the niche, ten checks (D-280, proposed)
- [frontend-engine/PRODUCT-TEAM-VIEW.md](frontend-engine/PRODUCT-TEAM-VIEW.md): **our agents as a product team** (2026-12-24): the phases of a real team and who does them here, each agent step by step, how to use other apps without mixing them, a test of the market search (D-279, proposed)
- [frontend-engine/AGENT-DUTIES.md](frontend-engine/AGENT-DUTIES.md): **who does what: the four agents before the front-end engine** (2026-12-24): one list of 47 things with one responsible agent each, every agent's duties in depth, how many questions, what gets lost between them, the user's pictures, later changes, features and size, order of work (D-273 to D-277, proposed)
- [frontend-engine/CONTEXT-MAP.md](frontend-engine/CONTEXT-MAP.md): **what agent 5 needs, item by item** (2026-12-24): global, shared by a few screens, one screen, optional ideas; what is there today, what is missing and from which agent; what to stop sending; sample data; who cuts and who checks; order of work (D-269 to D-272, proposed)
- The same screens written in that format, by hand: [global sheet](frontend-engine/examples/target-format/GLOBAL.md), [sign in](frontend-engine/examples/target-format/SCR-001-002.md), [home](frontend-engine/examples/target-format/SCR-003.md), [choose a slot](frontend-engine/examples/target-format/SCR-007.md), [check and book](frontend-engine/examples/target-format/SCR-009.md), and an [ideas sheet for dating apps](frontend-engine/examples/target-format/IDEAS-dating.md)
- [frontend-engine/PROJECT-STRUCTURE.md](frontend-engine/PROJECT-STRUCTURE.md): the whole project: folders, agents, data, model gateway, web pages, components, rules, known gaps
- Examples: [small-yoga](frontend-engine/examples/small-yoga.md), [medium-home-services](frontend-engine/examples/medium-home-services.md), [enterprise-freight](frontend-engine/examples/enterprise-freight.md); reading tests by a stand-in developer: [small](frontend-engine/examples/reading-tests/small-yoga.md), [medium](frontend-engine/examples/reading-tests/medium-home-services.md), [enterprise](frontend-engine/examples/reading-tests/enterprise-freight.md)

## Architecture

- [architecture/overview.md](architecture/overview.md): the one-page picture: six steps, two gates, the engines, the gateway, the data flow
- [architecture/repo-layout.md](architecture/repo-layout.md): the tree, package responsibilities, the layering contract and why
- [architecture/security.md](architecture/security.md): threat model, controls, the first security review, known accepted risks
- [architecture/flow-and-gates.md](architecture/flow-and-gates.md): the state machine, the two gates, runs, hand-off, the budget pause
- [architecture/llm-gateway.md](architecture/llm-gateway.md): pipeline, budget guard and ledger, cassettes, SDK findings, L0 live results
- [architecture/data-model.md](architecture/data-model.md): the PostgreSQL schema, tenant isolation, queue semantics

## Specs

- [specs/app-spec-format.md](specs/app-spec-format.md): the `APP_SPEC.md` file
- [specs/frontend-consumption.md](specs/frontend-consumption.md): how the frontend engine reads it (build sequence, slices, `raise_decision`)
- [specs/events-and-api.md](specs/events-and-api.md): the Context API: auth, routes, SSE, errors, event catalog
- [api/compass.md](api/compass.md): the Compass HTTP API (`/v1/compass`): auth, events, Brief, Gate 1, SSE replay, errors, curl walk-through
- [spec-agent/README.md](spec-agent/README.md): the Spec agent in one page and where everything is
- [packages/spec-core.md](packages/spec-core.md), [packages/compass-intake.md](packages/compass-intake.md), [packages/spec-agent.md](packages/spec-agent.md), [packages/verify-agent.md](packages/verify-agent.md): the Spec engine's package pages
- [adr/0022-build-book-fixed-and-free-half.md](adr/0022-build-book-fixed-and-free-half.md): the build book: what works is fixed, how it looks is free; how it is written, checked and approved
- [evals/reports/spec-book-stand-in-2026-12-25.md](evals/reports/spec-book-stand-in-2026-12-25.md): what the first build books were measured with: stand-in runs, builders, blind judges, planted faults, cost
- [build-prompts/16-spec-agent-prompt.md](build-prompts/16-spec-agent-prompt.md): the owner's order for it (prompt 16), with the example screen the runs are compared with
- [spec-agent/BUILD-PLAN.md](spec-agent/BUILD-PLAN.md): the Spec agent build plan (prompt 12 v4): phases, exit checks, resume point
- [spec-agent/improvements-2026-12-23.md](spec-agent/improvements-2026-12-23.md): the Spec agent context repairs of 2026-12-23: baseline, scope, four streams, results
- [api/research-agent.md](api/research-agent.md): the Research agent HTTP API (`/v1/research`): runs, snapshot, resumable SSE events, skip, per-topic cancel, review, reject, errors
- [api/website-connection.md](api/website-connection.md): how the website talks to Compass, Spec and Research: every address, the dev server's proxy, the rules, and what a real server has to do in its place
- [api/build-events.md](api/build-events.md): **proposed** events the coding engines will send to the website (tasks, files as they are written, tests, the look's approval); the site draws them already, no engine exists
- [specs/question-cards.md](specs/question-cards.md): cards, the `ask_if` language, the slot vocabulary
- [specs/policy-format.md](specs/policy-format.md): policies (Guided, Enterprise, regulated)
- [specs/domain-pack-format.md](specs/domain-pack-format.md): Domain Packs, recipes, themes, the Stack Profile

## Prompts

- [prompts/prompt-catalog.md](prompts/prompt-catalog.md): every call spec C1..C14 and S1 (generated by `scripts/gen_prompt_catalog.py`)
- [prompts/compass-calls.md](prompts/compass-calls.md): the twelve Compass calls (`cmp.*`): wire models, validators, fallbacks, must-not tests (hand-written)

## Packages (one short page each)

Libraries: [core](packages/core.md), [contracts](packages/contracts.md), [llm-gateway](packages/llm-gateway.md), [prompts](packages/prompts.md), [content](packages/content.md), [persistence](packages/persistence.md), [spec-loader](packages/spec-loader.md), [discovery](packages/discovery.md), [research](packages/research.md), [spec-builder](packages/spec-builder.md), [flow](packages/flow.md).

Apps: [context-api](packages/context-api.md), [llm-gateway-api](packages/llm-gateway-api.md), [cli](packages/cli.md), [compass](packages/compass.md) (the Compass agent: Brief, calls, catalog, API, test UI; also [agents/compass/README.md](../agents/compass/README.md)), [research-agent](packages/research-agent.md) (the Research agent `mde_research_agent`: plan, search, verified quotes, `research.json`; also [agents/research/README.md](../agents/research/README.md)). The older [research](packages/research.md) package is untouched.

## ADRs

- [Template](adr/TEMPLATE.md)
- [0001 Stack](adr/0001-stack.md)
- [0002 Environment adaptations](adr/0002-environment-adaptations.md)
- [0003 Pack navigation type and feature sidecar](adr/0003-pack-navigation-and-feature-parts.md)
- [0004 Transactions never span engine calls](adr/0004-transactions-never-span-engine-calls.md)
- [0005 The budget guard fails closed](adr/0005-budget-guard-fails-closed.md)
- [0006 One spec hash rule](adr/0006-one-spec-hash-rule.md)
- [0007 The fake store is validated by the contract suite](adr/0007-fake-store-validated-by-contract-suite.md)
- [0008 A private PostgreSQL cluster; Docker stays paused](adr/0008-private-postgres-and-docker-paused.md)
- [0009 An independent security review and how its findings are routed](adr/0009-security-review-and-routing.md)
- [0010 Research after Gate 1, as a bounded pipeline](adr/0010-research-after-gate-one-and-bounded-pipeline.md)
- [0011 Contracts evolve additively](adr/0011-contract-evolution-additive-only.md)
- [0012 Compass package, boundaries and layering](adr/0012-compass-package-boundaries-and-layering.md)
- [0013 Brief schema v1, hashing and versioning](adr/0013-brief-schema-v1-hashing-and-versioning.md)
- [0014 Call specs live in the agent package](adr/0014-call-spec-registration-from-agent-packages.md)
- [0015 AI-planned interview, Interview Memory and the domain_facts section](adr/0015-ai-planned-interview-and-interview-memory.md)
- [0016 Compass v2 interview mechanics: tiers with hard caps, closing question, submit-once](adr/0016-compass-v2-interview-mechanics.md)
- [0017 The Brief carries a user-approved structure (modules, screens, flows, entities); tiers map to size bands](adr/0017-brief-structure-sections-and-size-bands.md)
- [0018 The Research agent: orchestrator-worker, code-verified quotes, data-defined ceilings](adr/0018-research-agent-architecture.md)
- [0019 The customer website: a static React and TypeScript app with no JavaScript server](adr/0019-customer-website-frontend-stack.md)
- [0020 The website draws one event log; streams over SSE; code in CodeMirror; paper for reading](adr/0020-website-event-log-code-view-surfaces.md)
- [0021 The research book, and pictures as an input of the gateway](adr/0021-research-book-and-pictures.md)

## Evals

- [evals/eval-plan.md](evals/eval-plan.md): the test map, harness, metrics, live batches, the bugs the suite found
- [evals/reports/mock-baseline.md](evals/reports/mock-baseline.md) and its data, [mock-baseline.json](evals/reports/mock-baseline.json): the first offline report (summaries of live runs will land beside it)

## Runbooks

- [runbooks/make-an-app.md](runbooks/make-an-app.md): from an idea to a running app: the website (agents 1 to 3), then the harness commands
- [runbooks/local-dev.md](runbooks/local-dev.md): run it on Windows (private Postgres on 54329, `just` targets)
- [runbooks/live-llm-budget.md](runbooks/live-llm-budget.md): USD 6.00 cap, tripwires, live mode, the ledger, the lead-only batch procedure
- [runbooks/trace-and-eval.md](runbooks/trace-and-eval.md): `just trace` (every model call of the agents) and `just eval` (grade the newest results), and where to look when a page misbehaves
- [runbooks/troubleshooting.md](runbooks/troubleshooting.md): real failure modes: database, tests, event loop, ledger, worktrees
- [runbooks/research-agent.md](runbooks/research-agent.md): run, test and (owner only) run live the Research agent: offline commands, live prerequisites, the bake-off and batch runs, reading a run, troubleshooting
- [research-agent/reports/research-agent-build-report-2026-11-11.md](research-agent/reports/research-agent-build-report-2026-11-11.md): the Research agent build report: what it is, how it works, what was built against the plan, tests, limits, decisions, next steps (written before the live runs)
- [research-agent/compass-contract.md](research-agent/compass-contract.md): what Research needs from a Compass export: the fields it reads, which are optional and what degrades without them, the seal (`input_binding`), the two refusals, and how to add a new Compass version (one adapter change, one fixture, one contract test)
- [research-agent/evidence-quality-2026-11-13.md](research-agent/evidence-quality-2026-11-13.md): why 30 to 41% of facts were unusable (the checker said partial), what changed (checker v3, tighten and ask once more, the Screens slot), the planted-error test and the re-extraction experiment, with numbers and what is not proven
- [research-agent/depth-overhaul-as-built-2026-11-13.md](research-agent/depth-overhaul-as-built-2026-11-13.md): the owner's as-built note for the Research depth overhaul: what was wrong, what changed, the live runs on the new code, before and after against the targets, what is not proven and what finishing the proof costs
- [research-agent/discovery-and-planning.md](research-agent/discovery-and-planning.md): how the Research agent plans and discovers (research-depth P4): risk topics outside the topic cap, ceilings from data, official-first query variants, a provider's own-site follow-up, both search engines on vendor topics, the authority registries and `official_inferred`, numbers across languages and currencies, one topic per country
- [research-agent/spec-contract.md](research-agent/spec-contract.md): what Spec gets from Research and how to read it: the guarantees, the use rules, dossiers, platform constraints, compliance register, lane decisions, the ranked confirm list, and the reference `pack(research, need_card)` (select by Brief id plus one hop plus lane essentials, split never truncate)
- [research-agent/claude-provider-test-report-2026-11-13.md](research-agent/claude-provider-test-report-2026-11-13.md): the owner's report on running the Research agent on Claude: the plan against the outcome, the vendor-independence work (rule 14), what the live tests found (structured-output limits, the checker and the effort floor, with numbers), Small, Medium, Big and Porto against the earlier OpenAI-era runs, the consumer probe, money, opinion and what is not proven
- [research-agent/outputs/claude-2026-11-13/README.md](research-agent/outputs/claude-2026-11-13/README.md): the saved outputs of those runs (`research.json`, readable report and numbers per run) and the experiment results
- [research-agent/outputs/stand-in-2026-12-25-book/README.md](research-agent/outputs/stand-in-2026-12-25-book/README.md): the first research books of agent 2 (a whole small app, a slice of a medium app in Greek and English) with every number of the three runs; STAND-IN, no AI model
- [research-agent/other-build-2026-12-25/README.md](research-agent/other-build-2026-12-25/README.md): the books and the build report of the **other build of agent 2, which is not in use** (D-434), kept because they hold the one run of a research book with a real model
- [research-agent/provider-facts.md](research-agent/provider-facts.md): Tavily and Serper parameters, checked against the official documentation, with URLs and dates
- [research-agent/second-opinion-cost-and-yield.md](research-agent/second-opinion-cost-and-yield.md): the second opinion on the Small run's cost and yield: which findings hold, what was missed (page ceiling, page mojibake), the order of work
- [research-agent/improvements-2026-12-23.md](research-agent/improvements-2026-12-23.md): the small, safe Research improvements of 2026-12-23 (D-206): what was in scope and why, the four work streams, what changed and what is still not proven
- [research-agent/yield-and-cost-report-2026-11-11.md](research-agent/yield-and-cost-report-2026-11-11.md): the owner's note: what changed in yield and cost, live results before and after, the gate, the provider decision, what still needs Medium or Big
- [runbooks/compass.md](runbooks/compass.md): run, migrate and test Compass (port 8110, private Postgres, `MDE_PG_BIN` on the Mac), live prerequisites, troubleshooting

## API (generated)

- [api/openapi.json](api/openapi.json): `just export-schemas`
- [api/schemas/](api/schemas/): JSON Schema for every event, card, Brief, Research Note, Plan view, call input and output, and spec block

## Implementation (lead-owned)

- [status/project-status-2026-12-22.html](status/project-status-2026-12-22.html): **the owner's catch-up page (open it in a browser)**: what the project is, the three agents (Compass, Research, Spec) and how far each got, the `.env` and key status on this Mac, Git and folders, money, what to do next; checked 2026-12-22 at `bd2dbb9`
- [status/context-audit-2026-12-22/README.md](status/context-audit-2026-12-22/README.md): **is the context enough for the code generator?** Audit of Compass, Research and Spec for 20, 60 and 120 screens: what is good, wrong, missing and too much in each agent, the design recommendation and the order of work. **Do not repeat this research; use** [findings](status/context-audit-2026-12-22/findings.md) (every gap once: id, place in the code, change, proof), [context-contract](status/context-audit-2026-12-22/context-contract.md) (what each agent must hand over, by app size, with one worked card) and [recheck](status/context-audit-2026-12-22/recheck.md) (a script that measures the numbers again). Small and medium apps without design, counted per factor (stories, API, routes, screen data): [small-medium-functional](status/context-audit-2026-12-22/small-medium-functional.md). First screens really written from a pack, three kinds of input compared: [build-test](status/context-audit-2026-12-22/build-test-2026-12-24.md), repeatable with its [test kit](status/context-audit-2026-12-22/build-test-kit/README.md). Cut a pack for parallel workers and count what is not said: [recut](status/context-audit-2026-12-22/recut.md). How many questions are needed, how often an assumption is right, which of the user's facts reach the screens: [duties-test](status/context-audit-2026-12-22/duties-test-2026-12-24.md) with its [kit](status/context-audit-2026-12-22/duties-test-kit/README.md). Feature lists from knowledge against real apps: [market-look-test](status/context-audit-2026-12-22/market-look-test/README.md). Evidence: the eight detailed audits ([compass](status/context-audit-2026-12-22/compass.md), [research](status/context-audit-2026-12-22/research.md), [spec-flow](status/context-audit-2026-12-22/spec-flow.md), [consumer](status/context-audit-2026-12-22/consumer.md), [backend](status/context-audit-2026-12-22/backend.md), [design](status/context-audit-2026-12-22/design.md), [scale](status/context-audit-2026-12-22/scale.md), [external](status/context-audit-2026-12-22/external.md))
- [implementation/CURRENT_STATE.md](implementation/CURRENT_STATE.md): **start here when resuming**: where the project is right now (active branch, what we are working on: the Research agent, branch map, what is done and not, things in older docs that are no longer true, how to run and verify it, reading order)
- [implementation/BRIEF.md](implementation/BRIEF.md): normative for *how* to implement
- [status/context-fixes/README.md](status/context-fixes/README.md): **the three parallel sessions that fix the audit's findings**: branches, prompts and one status page per agent ([compass](status/context-fixes/compass.md), [research](status/context-fixes/research.md), [spec](status/context-fixes/spec.md))
- [build-prompts/16-spec-agent-prompt.md](build-prompts/16-spec-agent-prompt.md): **the build prompt for agent 3, Spec** (2026-12-25, D-323), to be run in a cloud session without a model key: the build book with its fixed and its free half, the steps and model calls, 20 checks by code, trace and evals, known traps, the division among subagents, every situation, 18 proofs, and one real screen written out in full
- [build-prompts/15-market-research-agent-prompt.md](build-prompts/15-market-research-agent-prompt.md): **the build prompt for agent 2, Market Research** (2026-12-25, D-300), to be run in a cloud session: one research book per app, a sheet for every feature, path and screen, exact layout references, how to search (tested queries, Keenable's real behaviour), limits per size, tracing and measuring, how to prove it without a model key, fourteen proofs
- [build-prompts/14-compass-complete-package-prompt.md](build-prompts/14-compass-complete-package-prompt.md): **the build prompt for agent 1 as designed in D-282 and D-283** (2026-12-24): what Compass must do, known traps, the division among subagents, ten proofs
- [build-prompts/13-compass-context-fixes-prompt.md](build-prompts/13-compass-context-fixes-prompt.md): the build prompt for six plain-code fixes in Compass (no credits needed), the first of the agent-by-agent prompts that follow from the context audit; progress is on its status page
- [implementation/AGENT_PROTOCOL.md](implementation/AGENT_PROTOCOL.md): the rules every subagent follows
- [../apps/web/README.md](../apps/web/README.md): the global front end (console shell, registry, tokens, UI smoke tests, `MDE_WEB_DIR`)
- [implementation/GLOBAL_RULES.md](implementation/GLOBAL_RULES.md): commit policy (checkpoint before medium or major work, new branch only after the owner's yes for a complete overhaul), tags, merges, repository layout (`agents/`, `apps/web/`) and the owner's recorded overrides
- [compass/research-inputs/README.md](compass/research-inputs/README.md): nine Compass exports for the research agent: three approved real runs (Quick, Standard, Thorough; three unrelated ideas) recorded in a real browser with the live model, plus six test inputs (three older real exports, three synthetic) that cover format 1, a missing approval, a Brief with no consumer views, and a three-country Brief; the three real runs are checked by `agents/compass/tests/test_research_inputs.py`
- [compass/build-prompts/02-compass-ai-interview-prompt.md](compass/build-prompts/02-compass-ai-interview-prompt.md): the owner's build prompt for the AI-planned interview (verbatim copy); evidence: [compass/evidence/before-first-questions.json](compass/evidence/before-first-questions.json)
- [implementation/HANDOFF-agents-1-4.md](implementation/HANDOFF-agents-1-4.md): **read first when building agents 1 to 4** (2026-12-31): what was decided and why, facts checked, order of work, budget, testing
- [implementation/PROMPT-agents-1-4.md](implementation/PROMPT-agents-1-4.md): the implementation prompt for agents 1 to 4 (2026-12-31): three steps, one stop for the owner, the money. Not approved yet
- [implementation/PROMPT-research-agent.md](implementation/PROMPT-research-agent.md): the prompt for building the Research agent alone (2026-12-31)
- [implementation/PROMPT-verify.md](implementation/PROMPT-verify.md): the prompt for building Verify alone (2027-01-01)
- [implementation/PROMPT-spec-agent.md](implementation/PROMPT-spec-agent.md): the prompt for improving the Spec agent alone (2026-12-31)
- [implementation/PROMPT-compass-agent.md](implementation/PROMPT-compass-agent.md): the prompt for building the Compass agent alone, on Haiku only (2026-12-31)
- [implementation/PLAN-compass-old-code-removal.md](implementation/PLAN-compass-old-code-removal.md): what still runs of Compass's older code and how to remove it (2027-01-01, proposed, not started)
- [implementation/AGENTS-CHECKLIST.md](implementation/AGENTS-CHECKLIST.md): **agents 1 to 4, the owner's decisions and the work they create** (2026-12-31): Compass, Research, Spec and Verify checklists, what is parked, how to test
- [implementation/PROGRESS.md](implementation/PROGRESS.md): checklist, ticked with commit hashes
- [implementation/DECISIONS.md](implementation/DECISIONS.md): decision log (D-001 onward)
- [implementation/HANDOFF.md](implementation/HANDOFF.md): history of the Context Engine as of 2026-11-08 (its hashes and the `contracts-v1` tag are not in this repository); still useful for environment facts and lessons, **not** for the current state, see CURRENT_STATE
- [implementation/HANDOFF-compass-ai-interview.md](implementation/HANDOFF-compass-ai-interview.md): handoff for the Compass AI-planned interview task (state, live findings, open items, how to run)
- [implementation/COMPASS-STATUS-2026-11-09.md](implementation/COMPASS-STATUS-2026-11-09.md): long record of the Compass AI-planned interview session (chronology, live results, open defects, config values)
- [implementation/COMPASS-SIZE-PLAN-2026-11-10.md](implementation/COMPASS-SIZE-PLAN-2026-11-10.md): analysis and phased plan for the size-aware Brief (structure draft, size bands, checks, research guidance, live program)
- [implementation/REPORT.md](implementation/REPORT.md): the final report (draft; live evidence and the last fix branch are pending)

## Where the agent tooling lives

- [ai/README.md](ai/README.md): the subagent roster (`ai/agents/`), procedures (`ai/skills/`), path rules (`ai/rules/`) and the shared chat history (`ai/sessions/`); plain documents since the `.claude/` folder was retired (D-258). No Claude Code settings or hooks (D-241, D-247).
