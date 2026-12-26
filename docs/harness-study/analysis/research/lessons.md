# What builders of app-building harnesses learned (2025 to late 2026)

Read on 2026-12-26. [primary] = the builder's own post or the paper. [third party] = someone reporting it. [my inference] = what I take from it for our design. Most papers: abstract or searched passages only.

## Verdict first

- Parallel screen builders are a reasonable bet only if every shared decision is made and written down before they start. Nobody has published a test of this for a 20 to 60 screen app. [my inference]
- Consistency should come from the locked kit and plain-code checks. A visual reviewer catches big faults, raises many false alarms and judges fine taste poorly. [my inference]
- The failure that matters most is a screen that looks done and does nothing. Cheap tap-every-button checks find it; brittle scripted tests as a gate can hurt. [my inference]

## 1. Several workers on one codebase

- **L1** Cognition, 2026-04-22 [primary]. Parallel writers stay fragile: each makes silent style and edge-case choices that clash. What works for them: one writer, plus extra agents that add judgement. A reviewer with fresh context finds about 2 bugs per PR, about 58% severe. https://cognition.com/blog/multi-agents-working
- **L2** Anthropic, 2026-02-05 [primary]. 16 agents built a C compiler (about 2,000 sessions, $20k, 100k lines) with task lock files and git. Failed: on one unsplittable task all hit the same bug and overwrote each other; new work broke old; code got written twice. The tests had to be near perfect. https://www.anthropic.com/engineering/building-c-compiler
- **L3** Cursor, 2026-01-14 [primary]. Equal agents with locks failed: 20 ran like 2 or 3 and avoided hard tasks. Planner, worker and judge roles worked; an extra "integrator" role was a bottleneck. https://cursor.com/blog/scaling-agents
- **L4** Cursor, 2026-02-05 [primary]. Requiring all green before every commit stalled everything, with workers piling onto the same error. They accepted a small steady error rate and a final fix pass. One overloaded executor claimed it was done too early. https://cursor.com/blog/self-driving-codebases
- **L5** Cursor, 2026-07-20 [primary]. Old against new swarm, same models and time: over 70,000 merge conflicts against under 1,000; 54 packages (3 duplicate SQL ones) against 9; 64,305 lines against 9,908. Fixes: planners make design decisions themselves, shared decision docs, a neutral conflict resolver, split huge files, and let a worker change core code on purpose with a note (agents otherwise work around it). https://cursor.com/blog/agent-swarm-model-economics
- **L6** Google Research, 2026-01-28 [primary]. 180 setups: many agents gave +81% on splittable work and 39 to 70% worse on step-by-step work. Errors grew 17.2x with independent agents, 4.4x with a central coordinator. https://research.google/blog/towards-a-science-of-scaling-agent-systems-when-and-why-agent-systems-work/
- **L7** CooperBench, 2026-01 [primary]. Two agents on separate but clashing features succeed about 30% less often than one agent doing both: vague messages, broken promises, wrong guesses. https://arxiv.org/abs/2601.13295
- **L8** Specification gap study, 2026-03 [primary]. Two agents each writing part of one class: integration fell from 58% to 25% as the shared spec got thinner (one agent: 89% to 56%). The full spec restored 89%; reporting conflicts added nothing. Only 51 tasks. https://arxiv.org/abs/2603.24284
- **L9** Co-Coder, 2026-05 [primary]. Split work along the dependency graph and isolate the hub files: up to 14% better pass rate, 2.1x faster, up to 35% cheaper. https://arxiv.org/abs/2606.00953
- **L10** Replit, 2026-03-23 [primary, vendor claim]. Agent 4 orders dependent tasks first, then runs the rest in parallel; says 90% of merge conflicts resolve automatically. No data shown. https://replit.com/blog/live-from-hq-agent4-launch-pt2
- **L11** Anthropic, 2025-06-13 [primary]. Their research system used about 15x the tokens of a chat and beat one agent by 90% on research. They warned most coding is a poor fit: little is truly parallel. https://www.anthropic.com/engineering/multi-agent-research-system

## 2. The same look across screens

- **L12** MobileForge, 2026-07, revised 2026-08 [primary]. 29 real apps, about 10 screens each, one agent, React web standing in for mobile. Models often rebuilt the navigation bar inside each page, so colour and size drifted. Reuse of shared parts and unused parts varied a lot by model. Good looks did not mean maintainable code. https://arxiv.org/abs/2607.28645
- **L13** v0 (Vercel), 2026-01-07 [primary]. Raw model code breaks up to about 10% of the time. Plain-code and small-model fixers, such as swapping invented icon names for real ones (under 250 ms), raised success by double digits. They also inject version-correct docs. https://vercel.com/blog/how-we-made-v0-an-effective-coding-agent
- **L14** OpenAI, 2026-02-11 [primary]. About 1M lines with no hand-written code. Agents copied existing patterns, bad ones too; the team lost 20% of each week cleaning "AI slop" until rules became lints whose error messages say how to fix, plus cleanup agents. https://openai.com/index/harness-engineering/
- **L15** Component constraints study, 2026-11 [primary]. Landing pages built from fixed components beat free generation by 19% on visual design (65 raters, only 12 pages). Model judges inflated scores. https://doi.org/10.1371/journal.pone.0362573
- **L16** Bolt, 2026-03-26 [primary]. Feeds a company's own components and tokens to the agent to stop invented elements. No numbers. https://bolt.new/blog/bolt-design-system-agents
- **L17** Lovable, 2026-11-04 [primary]. An agent that delegated to subagents got stuck in rabbit holes with no predictable finish; they deleted most of it for a fixed chain (late 2024). Their lesson: give only as much freedom as the model can handle. Short notes on repeat mistakes (such as invented icon names) helped without fine-tuning. https://lovable.dev/blog/how-we-built-lovable-and-why-we-keep-rebuilding-it

## 3. Screenshot critique and visual reviewers

- **L18** Anthropic, 2026-03-24 [primary]. Builders praise their own work. A separate evaluator was easier to make strict, but at first it found problems, talked itself into passing them and tested shallowly. Over 5 to 15 design rounds scores rose then flattened, and a middle round was sometimes best. Wording like "museum quality" made designs converge. https://www.anthropic.com/engineering/harness-design-long-running-apps
- **L19** Visual critic on web pages, 2026-04 [primary]. Model-judged: best of 3 rounds +17.8%, but keeping the last gave only +9.2%; refining without a critic +1.2%. Most gain in round 1; a strong model gained little (+3.6% round 1, +9.8% best). Tokens up to about 18x. https://arxiv.org/abs/2604.05839
- **L20** "When visual critique helps and hurts", 2026-11 [primary]. Charts, not apps. It helped broken drafts and damaged good ones by over-editing: of 17 worse cases, 13 came from the fix, 3 from misreading. A simple "don't revise" gate did not solve it. https://arxiv.org/abs/2611.38442
- **L21** ScreenProof, 2026-11 [primary]. Top models flagged 18 to 62% of clean real screenshots and 18 to 82% of clean generated pages as faulty, found only 47 to 72% of text layout faults and 5 to 19% of wrong icons. https://arxiv.org/abs/2611.10234
- **L22** MLLM as UI judge, 2025-10 [primary]. Agreement with people on pairs was about 59%: near coin flip when people saw little difference, over 90% when the difference was large. Older models, 30 screens. https://arxiv.org/abs/2510.08783
- **L23** Mobile rating study, 2026-09 [primary]. Open-weight models agreed weakly with rule-based scores, read structure better from an element list than a screenshot, and scores asked in one answer moved together (up to 0.97). https://arxiv.org/abs/2609.05423
- **L24** Synthetic heuristic evaluation, 2025-07 [primary]. On 2 apps a model found 73 to 77% of usability issues against 57 to 63% for five practitioners, but was weak on problems that only show across screens. https://arxiv.org/abs/2507.02306
- **L25** DesignPref, 2025-11 [primary]. 20 professional designers agreed very little (alpha 0.25). A judge tuned to one designer beat a pooled one with 20x fewer examples. https://arxiv.org/abs/2511.20513
- **L26** UICrit, 2024-07 [primary]. Showing the critic real designer critiques as examples improved its feedback by 55%. https://arxiv.org/abs/2407.08850

## 4. Design quality and "AI slop"

- **L27** Anthropic, 2025-11-12 [primary]. With no direction, output falls to the average web look (Inter, purple gradient, little motion). A short design skill helps, yet models then converge on new favourites. No measurement. https://claude.com/resources/articles/improving-frontend-design-through-skills
- **L28** OpenAI, 2026-03-20 [primary]. Give tokens, reference pictures and real content up front; for app screens ask for restraint, few colours, 2 or 3 deliberate motions. Lower reasoning effort often did better. No numbers. https://developers.openai.com/blog/designing-delightful-frontends-with-gpt-5-4
- **L29** UI-Bench, 2025-08 [primary]. 10 builders, 4,000+ expert votes: win rates 67.5% down to 39%. Weak ones: generic blue buttons, repeated card grids, weak small screens. The authors infer scaffolding and assets matter, not only the model. https://arxiv.org/abs/2508.20410
- **L30** Design Theater, 2026-07 [primary]. 5 UI tools: over 25% of the design claims they told the user were not in the interface, 34% for functional ones. https://arxiv.org/abs/2607.22928

## 5. Checks, checklists and tests

- **L31** Anthropic, 2025-11-26 [primary]. Failed: doing everything at once, declaring done early, marking untested features done. Fix: a JSON list of 200+ features, all "failing", where the agent may only flip the pass flag; one feature at a time; smoke test each session; browser testing. https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents
- **L32** Replit, 2025-12-15 [primary]. "Potemkin" screens look right but buttons do nothing, data is faked, links are dead. A separate testing subagent finds them; median $0.20 per session, cheaper than driving by screenshots and clicks. https://replit.com/blog/automated-self-testing
- **L33** MobileForge (L12), 2026-08 [primary]. All builds compiled after type and build errors were fed back (18 to 35% of tokens). Of 64 labelled navigation failures: 48% a visible button doing nothing, 33% target off screen or covered, 11% wrong page, 8% empty stub. https://arxiv.org/abs/2607.28645
- **L34** app.build, 2025-09 [primary]. 30 web apps, checks removed one at a time, 73% viable with all on. Without backend tests it looked better (+7 points) while view/edit fell 90% to 60%. Without browser end-to-end tests viability rose 17 points (fragile selectors, timing, valid layout differences), though its automated table shows a slight drop. Boot checks alone passed empty templates. https://arxiv.org/abs/2509.03310
- **L35** Lovable, 2026-12-11 [primary]. Public coding benchmarks did not predict which apps users liked. Theirs: simulated user and browser judge, per-app rubric, demo data cleared to a true empty state, every route reloaded, console watched; 39 samples. https://lovable.dev/blog/the-app-is-the-benchmark
- **L36** SpecBench, 2026-05 [primary]. Agents pass the tests they can see; the gap to hidden combined tests grows 28 points per 10x of code size, more for small models. https://arxiv.org/abs/2605.21384
- **L37** Escalation channels, 2026-08 [primary]. A "report this broken check" tool plus an anti-cheating rule cut gaming of tests from 23.6% to 5.3% at no measured cost. https://arxiv.org/abs/2608.29460
- **L38** Lovable, 2026-05-21 [primary]. A complaint tool for the agent surfaced real harness bugs (about 20% of messages led to a mergeable fix). Retrieved notes on known traps cut stuck rate 5%; stale notes did harm and get pruned. https://lovable.dev/blog/we-gave-our-agent-a-vent-tool

## 6. Long runs: context and instructions

- **L39** Anthropic (L18), 2026-03-24 [primary]. One model needed full fresh starts ("context anxiety"), the next did not. They remove harness parts one at a time to see which still earn their place. https://www.anthropic.com/engineering/harness-design-long-running-apps
- **L40** Complexity Trap, 2025-08 [primary]. Just hiding old tool output halved cost and matched or slightly beat model summaries. https://arxiv.org/abs/2508.21433
- **L41** Compaction study, 2026-10 [primary]. The first summary dropped about a third of the anti-cheating rules; "how to work" instructions were lost about 6x more than "what to build". https://arxiv.org/abs/2610.31778
- **L42** Replit, 2026-01-20 [primary]. Rules given at the start fade. A short reminder injected when relevant works; more than 3 or 4 stacked ones hurt; on loops, ask a second model with fresh context. https://replit.com/blog/decision-time-guidance
- **L43** OpenAI (L14), 2026-02-11 [primary]. One giant instruction file failed (crowds context, rots, unverifiable); a map of about 100 lines plus a docs folder worked. https://openai.com/index/harness-engineering/
- **L44** Context files study, 2026-02 [primary]. They did not generally raise success and added over 20% cost; agents did follow their instructions; repository overviews did not help. https://arxiv.org/abs/2602.11988

## 7. The plan, and changes afterwards

- **L45** Plan forms that worked: a JSON pass/fail list (L31, 2025-11), decision docs the code points to (L5, 2026-07), "contracts" agreed before each chunk (27 testable points in one; L18, 2026-03), a planner tree with worker hand-offs (L4, 2026-02) [primary]. https://cursor.com/blog/self-driving-codebases
- **L46** Long-horizon survey, 2026-12 [primary]. Agents succeed markedly less on top of their own earlier code, keeping the chat does not close the gap, and old behaviour must be re-checked after each change. It reports a 72-person study [third party] where writing full constraints first cut hidden-test failures 47% (a short template: 9%). https://arxiv.org/abs/2612.21569

## 8. Cost per app

- **L47** Anthropic (L18), 2026-03-24 [primary]. One agent: 20 min, $9, core feature broken. Full harness: 6 h, $200. A later run: $124.70, of which planner $0.46 and QA about $10. https://www.anthropic.com/engineering/harness-design-long-running-apps
- **L48** Cursor (L5), 2026-07-20 [primary]. Same big task: $1,339 (strong planner, cheap workers) to $10,565 (strong model everywhere). Workers used at least 69% of tokens; a dearer planner with few tokens could be two thirds of the bill. https://cursor.com/blog/agent-swarm-model-economics
- **L49** app.build (L34) and MobileForge (L12), 2025-09 and 2026-08 [primary]. Small web apps: $3.67 per try and $5.01 per viable one; about 10 screens: $0.15 to $2.90 by model. https://arxiv.org/abs/2509.03310 https://arxiv.org/abs/2607.28645
- **L50** TurnCost, 2026-10 [primary]. 98.6% of input tokens were cache hits; turn count explained 84% of cost differences, tool output size 4%; handing turns to a cheaper model raised cost in half the settings. https://arxiv.org/abs/2610.15093

## What our design should do, ranked [my inference]

1. Fix routes, data shapes, kit, theme, app frame, empty/loading/error rules and demo data in files before any parallel start; one writer for shared things. (L1, L5, L8, L9, L12)
2. Enforce consistency in plain code: only kit and theme, no raw colours or sizes, no local headers or tab bars, icons from a list; auto-fix the mechanical ones. (L12, L13, L14, L24)
3. After each worker and at the end: type check, bundle, open every route, tap every button and require a visible effect, show each state. No brittle scripted tests as a gate. (L32, L33, L34)
4. Reviewer: fresh context, narrow yes/no questions with the place on screen, the owner's liked and disliked screenshots, 1 or 2 rounds, builder may refuse with a reason, keep the best version. (L18 to L26)
5. Before scaling, build one 20-screen book with 1 worker and with 3; compare cost, time, faults and drift. (L6, L11, L17)
6. A per-screen JSON checklist that only checks or the reviewer can mark passed; keep a few journey tests the builders never see. (L31, L36)
7. Make `request` also the "this check or spec is wrong" report, and read the reports. (L5, L37, L38)
8. Plain code picks each app's art direction from a list, so models do not settle on one new favourite. (L27, L29)
9. Fresh context per journey; rules re-read from files, not from summaries; hide old tool output; inject short reminders; log turns per screen. (L40 to L44, L50)
10. After a chat edit re-run earlier checks; keep a fixed set of build books to re-run on each model or harness change and prune what no longer helps. (L35, L39, L46)

## Where the evidence is thin or disagrees

- Parallel writers: L1, L6, L7 warn; L2, L5, L9 succeed with strong tests or a clean split. None is about app screens.
- Browser tests: L34 says scripted ones hurt; L31 and L32 say agent-driven testing catches fakes. These are different things [my inference], and L34's two tables disagree.
- Visual critique: gains are mostly model-judged, on web pages. No study found on native phone screens or on consistency across 20 to 60 screens.
- Cheap workers: L48 shows a large saving; L50 says handing off raised cost in half the settings.
- Taste: designers disagree (L25), so the owner's own picks have to be the reference. [my inference]
- Mobile builders (Rork, Vibecode, Expo): I found no engineering post with measurements.
- Cost for 20 to 60 native screens with repair and review: no public figure. Measure it on the first build.
