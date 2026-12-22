# What context does a mobile code-generation agent need? External evidence

Research date: 2026-12-22. Web research only; no repository file was read or changed.

**How to read the labels**

- READ = I fetched the page and read it through the fetch tool's extraction (long papers: main sections, not every appendix).
- PARTIAL = I read selected passages of the full text, or the page was cut off before the end.
- ABSTRACT = I read only the paper's abstract.
- SNIPPET = I saw only a search-result summary or a secondary source. Treat as a lead, not a fact.
- "Inference" marks my own conclusion, not something a source states.

Most papers cited are arXiv preprints. I did not check which are peer reviewed. Nearly all measure web, Python or Swift work; **I found no published benchmark of React Native generation at 60 to 120 screens**, so everything said about that scale is extrapolation.

---

## 0. The short answer

1. Saying WHAT and not HOW is the right rule for layout, structure and code. It is the wrong rule for visual intent, security, states and platform behaviour. In one controlled study, a detailed functional spec with no design prompt scored exactly 3.0/5 visually in all 45 runs; one paragraph of design intent took it to 4.7.
2. Length is not the main risk. Implicit requirements, missing constraints, and too many simultaneous binding rules are.
3. A missing constraint fails silently: the agent completes the task, breaks the rule, and rarely asks.
4. Stale facts are worse than no facts. Expo has put out four SDKs since May 2026 (56, 57, 58 and the 59 beta), and the 56 and 58 notes I read both break common app code. Version facts must be bound late, not written into a spec.
5. Consistency across 60 to 120 screens comes from a shared contract, plus real approved code that later tasks are explicitly told to follow. It does not come from a longer spec.

---

## 1. Context quantity versus quality

### Findings

**1.1 Overviews and restated knowledge add cost, not success.** "Evaluating AGENTS.md", arXiv 2602.11988 v3, 29 Sep 2026, READ. https://arxiv.org/html/2602.11988v3
- LLM-generated context files changed task resolution by -0.5% and -2% on the two benchmarks (not significant) and raised cost by 20% and 23% (significant).
- Developer-written files: +2.4%, not significant against no file, but significantly better than LLM-generated ones (p=0.038).
- Repository overviews did not help agents find files. Agents did follow specific instructions (a named tool was used 1.6 times per instance versus under 0.01).
- Important exception: when all other documentation was removed, LLM-generated files helped (+2.7%). A new app has no other documentation, so this finding argues against *redundant* context, not against a spec.
- Contested: a separate efficiency study reports lower runtime with such files (SNIPPET only).

**1.2 The number of simultaneous rules matters.** IFScale, arXiv 2507.11538, Jul 2025, READ. https://arxiv.org/html/2507.11538v1
- Top models followed 94.8 to 98.8% of 100 instructions; range 72.9 to 97.8% at 250; the best model managed 68.9% at 500. Errors are mostly omissions, and earlier instructions are favoured.
- Weakness: the task is "include this keyword", on 2025 models. Direction is credible; do not treat the numbers as thresholds for code.

**1.3 Missing constraints fail silently.** AM-Bench, arXiv 2610.18090, Oct 2026, READ. https://arxiv.org/html/2610.18090
- Missing goal information cut completion by 57.2 points. Missing constraints cut completion by only 2.1 points but compliance by 73.0 points (77.5% completed, 4.7% compliant). Agents rarely asked.

**1.4 Long context degrades some models, and related material can distract more than unrelated.**
- Boolean AI, 15 Sep 2026, READ. https://www.boolean.ai/blog/context-rot-quantified : one model fell from 0.31 to 0.24 (250k tokens) to 0.22 (500k); another was flat with unrelated filler but fell from 0.50 to 0.425 to 0.398 with *related* filler. Only 20 tasks and no confidence intervals: weak.
- Chroma, 14 Jul 2025, READ. https://www.trychroma.com/research/context-rot : 18 models; one plausible distractor lowers accuracy and four lower it more; focused prompts (about 300 tokens) beat full ones (about 113k tokens) across all models. Retrieval tasks on older models, not coding.
- Inference: a task card of about 28k tokens is far below the lengths where these effects were measured. What is *in* it matters more than the size.

**1.5 For fast-moving libraries, a version number alone does not help; matching docs do.**
- LibEvoBench, arXiv 2606.25402, 2026, READ. https://arxiv.org/html/2606.25402 : docs for the target API gave +10 to 20 points; stating the target version alone gave no measurable gain.
- Vercel, 27 Jan 2026, READ. https://vercel.com/blog/agents-md-outperforms-skills-in-our-agent-evals : on framework APIs absent from training, no docs 53%, a skill left to the agent's discretion 53% (never invoked in 56% of cases), skill with explicit instruction 79%, a docs index always in context 100%. Compressing the index from 40KB to 8KB lost nothing. The vendor's own evaluation.
- Stale context, arXiv 2605.14478, ABSTRACT: stale-only retrieval produced stale references in 15 of 17 and 13 of 17 samples (tiny). Stale instruction files, arXiv 2611.09802, ABSTRACT: agents followed stale guidance and none repaired the file.

**Vendor guidance consistent with the above.** Anthropic, 29 Sep 2025, READ: "smallest possible set of high-signal tokens", the "right altitude" between brittle rules and vagueness, and a mix of preloading and just-in-time retrieval through file paths. https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents . Anthropic's prompting guide (READ in part): for inputs over 20k tokens, put documents first and the instruction last; "up to 30 percent" better in its own tests. https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices

### Implications for the spec folder

- Give each task card one short list of binding rules that apply to *that* task. Count them. As a working ceiling I would stay well under 100 binding statements per task (inference from 1.2; not a measured threshold for code).
- State each fact once, by ID, and reference it. Repeated near-copies behave like distractors.
- Remove narrative overviews from task cards. Keep one short app overview (goal, users, core loop, priorities).
- Use "must", "default" and "open" as three distinct labels so the agent can tell a rule from a suggestion.
- Order the card: reference data first, then the task, the rules and the acceptance checks last.
- Put a compact index of files and docs in every card, with a direct instruction to open the specific one needed.

---

## 2. Spec-driven development

### Findings

**2.1 Specs help large feature work, not small changes.** Uvik benchmark, run 15 Oct 2026, updated 13 Dec 2026, READ. https://uvik.net/?p=7598
- Merge rate 80 to 84% with a spec versus 72% without; features 80 to 90% versus 60%; tasks touching 6 or more files 80% versus 50%; no gain on small tickets.
- Specs covering 6 or more of 8 checklist items merged 89.3% versus 60.0%. Median spec was only 93 to 188 lines.
- Weakness: a vendor, Python only, 50 tickets per arm, about 10 points of noise.

**2.2 Implicit requirements hurt; length barely does.** PACE, arXiv 2610.26394, 19 Oct 2026, READ. https://arxiv.org/html/2610.26394
- 43 enterprise requirement documents. Best complete delivery 14.0%. Document length and task size barely correlated with score (at most .083).
- Score was 75.0 where under 25% of requirements were implicit and 56.8 where over 50% were.
- Incomplete implementation plus integration/registration gaps made up 72.0% of lost credit.

**2.3 Piling on structural constraints costs correctness.** Constraint Decay, arXiv 2605.06445, 2026, READ. https://arxiv.org/html/2605.06445
- Average loss of about 27 points in assertion pass rate from unconstrained to fully constrained backend tasks. Even the strongest configuration fell from 97.5 to 80.0. Data-layer defects were about 48% of logic errors.

**2.4 Prescribing HOW in detail can make security worse.** Controlled replay in arXiv 2606.23130, READ. https://arxiv.org/html/2606.23130
- Baseline prompts reintroduced known vulnerabilities 25.7% of the time; a detailed "professional" technical-instruction prompt 45.7%; "ready for production" 11.0%; a security-hardening skill 11.9%.
- The authors' explanation (the model follows the instructions literally and leaves less room for its own judgement) is an interpretation, not isolated.

**2.5 More prose is not better on mobile.** SWE-Bench Mobile, arXiv 2602.09540, READ. https://arxiv.org/html/2602.09540
- Best agent completed 12% of tasks; 18% for 1 to 2 file tasks versus 2% for 7 or more files. A short "defensive programming" prompt raised test pass rate from 19.3% to 26.7%; "comprehensive", "context rich" and "structured checklist" prompts dropped task success to 4%.
- One iOS Swift codebase, so transfer to React Native is uncertain.

**What practitioners recommend**
- EPIC, arXiv 2610.07534, READ in part (first 100k of 130k characters). https://arxiv.org/html/2610.07534 : 40 practices in 10 dimensions, including normative terms (must, must not), one requirement per statement, explicit exclusions, unresolved decisions flagged, measurable completion conditions, stable IDs, and product behaviour kept apart from design and stack. It did **not** measure agent output; its associations with bug-fix rate and complexity are exploratory. It offers no evidence on over-specification.
- 266-repository study, arXiv 2608.25202, abstract READ. https://arxiv.org/abs/2608.25202 : capture intent; implementation detail may help agents but decays.
- Critique, 15 Oct 2025, READ. https://www.martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html : tools produced "a LOT of markdown files", repetitive, and the agent still ignored some instructions and over-applied others. One author's experience.
- Format matters mostly for weaker models: arXiv 2608.21747, READ, three trials per cell, exploratory. https://arxiv.org/html/2608.21747 . TypeScript contracts raised one small model's route coverage from 33% to 100%.
- Executable acceptance checks help capable models: TDDev, arXiv 2605.17242, READ. https://arxiv.org/html/2605.17242 . +15.5 to 23.7 points on 20 web apps. With a weak tester the gain vanished or reversed, so an unreliable check is worse than none.

### Implications for the spec folder

- The WHAT/HOW split is supported. Do not add file structure, patterns or library calls as binding rules.
- Run an "implicitness" check on every card: any behaviour a reviewer would expect that is not written down is the main predictor of loss. Typical gaps are effect of each action, wiring and registration of the screen, failure paths.
- Express acceptance as observable checks tied to stable IDs, and prefer few reliable ones.
- Separate "not decided" from "decided" explicitly. Do not let a guess look like a fact.

---

## 3. AI app builders, especially mobile

### Findings

**3.1 Builders ask about the feeling, then choose the layout themselves.** Rork prompting docs, undated, READ. https://docs.rork.com/introduction/introduction/prompting-strategy
- When the experience is described, the tool "makes better decisions around layout, spacing, flow, and interaction"; without a request for polish it prioritises functionality; the stated priority wins when goals conflict. Vendor advice, no data.

**3.2 Direction is chosen before building.** Lovable prompting library, undated, READ. https://docs.lovable.dev/prompting/prompting-library : "Naming a style direction is the fastest way to escape the default-UI look"; ask for three directions before building; persist the decision in project instructions. Replit mobile design, undated, READ. https://docs.replit.com/build/mobile-design : generate several versions side by side, pick one, then build it as a real screen.

**3.3 A working starter app plus verified components beats written rules.** v0 design systems, READ. https://v0.app/docs/design-systems-2.md
- The design system is saved as a skill with sources, deprecations and a starter app that is built, previewed and approved. The docs ask for a *real app that consumes the system* and warn against "exhaustive but stale references". Only components, props and tokens verified against source should be used.
- Earlier post, 22 Aug 2025, READ: https://vercel.com/blog/ai-powered-prototyping-with-design-systems

**3.4 Reliability is added around the model, not by a bigger prompt.** v0 engineering, 7 Jan 2026, READ. https://vercel.com/blog/how-we-made-v0-an-effective-coding-agent
- Version-matched docs injected only when relevant, curated examples in a searchable read-only folder, deterministic fixes for imports and icon names. States generated code has errors "as often as 10% of the time". Gain described only as double-digit percentage points.

**3.5 Compiling proves little.** MobileForge, arXiv 2607.28645, READ. https://arxiv.org/html/2607.28645
- 29 apps, 309 screens, 6 models: 100% built, but navigation pass rate ranged from 58% to 92% and 7.8 to 21.4% of components were dead. In sampled navigation failures, "clickable but unresponsive" was 48.4% and "target unreachable" 32.8%. Cross-page consistency was the main gap. Output was mobile web, not React Native, with at most 21 screens per app.

**An example of hardcoded stack advice ageing.** An open-source builder's prompt (bolt.diy, main branch, READ) still tells the model to use React Navigation for Expo apps. https://raw.githubusercontent.com/stackblitz-labs/bolt.diy/main/app/lib/common/prompts/prompts.ts . Expo's SDK 56 notes say Expo Router no longer depends on React Navigation and that those imports break in router projects.

**Gap.** I found no primary engineering write-up from Rork, a0.dev or Vibecode on system prompts, context limits or large apps. Claims about their internals are third-party only.

### Implications for the spec folder

- Add a navigation graph that can be checked by machine: every screen reachable, every action with a destination or effect, back behaviour, parameters. This targets the largest measured failure class.
- Ship or point to a runnable starter, not only token files.
- Leave import, icon and dependency correctness to tooling in the engine.

---

## 4. Design quality without restricting

### Findings

**4.1 A functional spec alone gives plain defaults, and a short paragraph fixes most of it.** arXiv 2607.02436, 2 Jul 2026, PARTIAL. https://arxiv.org/abs/2607.02436
- 90 runs on one detailed functional spec. All 45 runs without a design prompt were rated exactly 3.0/5 visually. The full design prompt reached 4.5; a **one-paragraph paraphrase reached 4.7**.
- Higher effort or a stronger model did not raise visual scores; it raised functional reliability.
- Costs: some interaction reliability (one feature failed first try 11/40 versus 5/45, p=0.09, not significant), and outputs converged on the style the directive itself suggested.
- This is the single most relevant result here. It is one app specification, on the web, so treat the size of the effect with care.

**4.2 "Avoid the AI look" does not work; a concrete choice does.** Vendor guidance, no published numbers:
- Anthropic, READ. https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-4-8 : models have a persistent house style that suits dashboards, finance and health badly; generic negatives move the model to another fixed palette. Two things work: a concrete alternative (palette, type, radius, layout), or asking for four distinct directions and implementing the chosen one. The later guide repeats it: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-5-5
- Anthropic, 12 Nov 2025, READ. https://claude.com/blog/improving-frontend-design-through-skills : about 400 tokens covering typography, colour, motion and backgrounds, at an altitude between hex codes and vagueness.
- OpenAI, 2026, READ. https://developers.openai.com/blog/designing-delightful-frontends-with-gpt-5-4 : underspecified prompts fall back on "high-frequency patterns from the training data"; define tokens and type roles, attach references, use real copy.

**4.3 Over-steering narrows results.** Anthropic, 24 Mar 2026, READ. https://www.anthropic.com/engineering/harness-design-long-running-apps
- The planner was kept to product context and high-level design because spec errors "would cascade into the downstream implementation". A phrase such as "museum quality" made outputs converge. Agents judge their own work leniently, so a separate evaluator was used.

**4.4 Models are appropriate but unoriginal, and skip states.**
- Design Creativity Bench, arXiv 2610.11539, Oct 2026, READ (authors sell AI design tools). https://arxiv.org/html/2610.11539 : appropriateness 93.4 to 99.2%, but originality 0.592 versus 0.764 for humans and range 0.581 versus 0.902. Frequent faults: a missing control for a named workflow (33%) and sample totals that do not add up (26%).
- Design Theater, arXiv 2607.22928, READ. https://arxiv.org/html/2607.22928 : about one in four stated design rationales was not implemented; four of five tools scored 0.06 or lower on functional principles such as status visibility, user control and error recovery.

**4.5 Choosing among options raises variety, but product benefit is unproven.** arXiv 2609.15078, READ. https://arxiv.org/html/2609.15078
- Picking one of three structured theme options (seed colour, light/dark, two fonts, radius) before coding cut similarity between results from 0.6765 to 0.5438. A production A/B test showed no significant change in how often users asked for corrections, with small costs in latency and activity.

**Native-specific review list.** Expo's "Native Slop", READ. https://raw.githubusercontent.com/expo/skills/main/plugins/expo/skills/expo-design-system/references/native-slop.md : 20 named patterns with a native alternative for each (web-style modal, everything in a card, floating pill tab bar, hand-rolled header, hardcoded hex that breaks dark mode, spinner blink, keyboard covering inputs). It says to use them "as review prompts", because a card or gradient "is not a defect by itself". That is the right model for "not restricting".

**DESIGN.md format.** READ. https://github.com/google-labs-code/design.md : tokens are normative, prose gives context; version is still "alpha". Popular (17,240 unique files in one dataset, arXiv 2611.17713, ABSTRACT), but I found no controlled evidence that it improves consistency.

**Contested: does showing the agent screenshots help?** For: arXiv 2604.05839 (up to 17.8% gain over three critic cycles) and 2509.22644, both ABSTRACT. Against: 2607.02436 found browser tooling added 42 to 68% cost with no gain, and 2608.28795 (1,116 apps, ABSTRACT) found the screenshot gain did not survive statistical correction, while a simple launch check fixed nearly all start-up failures.

### Implications for the spec folder

- The team's instinct is right: handle design as a separate step. But a mood word is too little. Produce a short **design brief**, about one paragraph to one page, containing: a named direction; type character and roles; colour roles and light/dark intent; density; shape; motion character; imagery and icon style; one signature idea; three to five specific patterns to avoid *for this product*, each with a preferred alternative.
- Generate three or four genuinely different directions as rendered sample screens, let the user pick, and record the choice and why.
- Leave layout, composition and component choice open. Token values are defaults; token *roles* are binding.
- Then build two or three pilot screens, get them approved, and freeze them as the reference (see 6.4 for the condition that makes this work).
- States, undo and error recovery belong in the functional card, not the design brief, because models skip them.
- Provide realistic, internally consistent sample data and real copy.

---

## 5. Mobile specifics

### Findings

**5.1 The platform is moving faster than a spec can.** Expo changelog index, READ 2026-12-22. https://expo.dev/changelog
- SDK 56 on 21 May, SDK 57 on 30 Jun, SDK 58 on 15 Oct, **SDK 59 beta on 16 Dec 2026**. SDK 59 carries React Native 0.89, stable is planned for early January, and four releases are planned for 2027. https://expo.dev/changelog/sdk-59-beta (READ, first two thirds)
- SDK 58 = React Native 0.88, React 19.3.0, iOS 16.4+, Android 7+, Xcode 26.4+. https://docs.expo.dev/versions/latest/ (READ)
- SDK 58 removed `InteractionManager`, made `react-native/Libraries/*` imports type errors, and removed many router compatibility APIs. https://expo.dev/changelog/sdk-58 and https://docs.expo.dev/router/migrate/sdk-57-to-58.md (READ)
- SDK 59 makes Swift Package Manager the default for new projects, so some CocoaPods-only settings are ignored, and needs Android API 37.1 to compile apps that use Expo UI.

**5.2 Models reproduce outdated Expo code unless guided.** Expo native-UI skill, READ. https://raw.githubusercontent.com/expo/skills/main/plugins/expo/skills/expo-native-ui/SKILL.md
- Named mistakes: `expo-av`, `expo-permissions`, React Native's `SafeAreaView`, `Dimensions.get()`, `@react-navigation/*` imports, custom headers, iOS chrome on Android.
- Required behaviours: four states on every data screen (loading, error, empty, content), never show "empty" during first load, the primary form action never under the keyboard, every enabled control works.
- Official agent support: an expo/skills plugin, an MCP server, and a CLI that downloads docs matching the installed SDK. https://docs.expo.dev/agents/ (READ)
- Evidence on skills is mixed. Expo's evaluation, 8 Oct 2026, READ: only 9 to 10% of sessions loaded any Expo skill without an entry-point skill, 55% with one. https://expo.dev/blog/your-skills-need-an-evaluation-mechanism . A counter-study, 17 Nov 2026, READ: about 91% success with or without skills on CLI tasks. https://georgianailab.substack.com/p/do-coding-agents-need-skills

**5.3 Store rules apply directly to generated apps.** Apple review guidelines, READ. https://developer.apple.com/app-store/review/guidelines/
- 4.2.6: apps from a "commercialized template or app generation service" are rejected unless submitted directly by the content's provider. 4.3(b): indistinguishable apps are rejected. So sameness of design is also a store risk.
- Behaviours a spec must carry: in-app account deletion and no forced login without account features (5.1.1(v)); disclosure and permission before sharing personal data with third-party AI (5.1.2(i)); filter, report, block and contact for user content (1.2); an equivalent privacy-preserving login (4.8); in-app purchase for digital unlocks (3.1.1); demo account and no placeholder content (2.1).
- From April 2027 uploads must be built with the iOS 27 SDK. https://developer.apple.com/news/?id=k1mtkt1k (READ)
- Google Play: new apps and updates must target API 36 since 31 Aug 2026. https://developer.android.com/google/play/requirements/target-sdk (READ)

**5.4 Phone-only, portrait-only is no longer safe.**
- For apps targeting Android 17 (API 37), orientation and resizability limits are ignored on displays wider than 600dp, with no opt-out except for games. https://developer.android.com/about/versions/17/changes/ff-restrictions-ignored (READ)
- SDK 58 targets iOS 27, where orientation lock is no longer reliable, and the foldable iPhone moves bars to a side rail. Using the platform's own stack and tab bars handles most of it (SDK 58 notes).

**5.5 Some navigation limits are product decisions.** Native tabs, READ. https://docs.expo.dev/router/advanced/native-tabs.md : at most five tabs on Android, tabs are static, native tabs cannot be nested, and bar colours are not customisable under Liquid Glass.

**Not covered:** Material 3 Expressive, push-notification setup (the overview page did not state the limits), offline-sync libraries, and the text of Google Play's repetitive-content policy.

### Implications for the spec folder

- Do not write SDK numbers, package versions or API names into product files. Keep one small stack file, stamped at hand-off time, that names the SDK, the date checked and where the matching docs are. The engine re-verifies it at project creation.
- Right now that file should say SDK 58 unless the team chooses to wait for 59 stable in early January. Either is defensible, but it must be an explicit choice.
- Add per-screen platform facts: keyboard, safe area, permission with reason and fallback when denied, deep-link target, offline behaviour, wide-screen behaviour (adapt or centre), Dynamic Type and screen-reader needs.
- Add a store-obligations file generated from the app's features: accounts imply deletion, user content implies moderation, AI implies disclosure, digital goods imply in-app purchase.
- Fix the tab set (five or fewer) in the spec. Leave native versus custom bar as an overridable default.

---

## 6. Large apps: 60 to 120 screens

### Findings

**6.1 Parallel agents fail without a full shared contract.** Specification Gap, arXiv 2603.24284, Mar 2026, READ. https://arxiv.org/html/2603.24284
- Two agents splitting work scored 58.2% with a full spec and 24.6% with bare signatures. Restoring the full spec recovered to 88.9%; reporting conflicts alone added nothing. Class-level tasks, so small scale.

**6.2 Parallelism helps long work and hurts bounded work.** arXiv 2610.10263, Oct 2026, READ. https://arxiv.org/html/2610.10263
- 2,124 runs: up to +14.3 points on long-horizon tasks, down as much as 24.0 points on bounded ones, at 1.41 to 3.31 times the tokens. Shared-state and merge failures were 33.2% of failures, against 0.6% for a missing interface contract.
- Partly in tension with 6.1. Reconciled (inference): a contract is necessary, but file ownership is what breaks in practice.

**6.3 Checked artifacts beat chat between agents.** AECP, arXiv 2610.06481, Oct 2026, READ. https://arxiv.org/html/2610.06481 : 28.2% higher score than free messaging. Contracts needed revision in 62% of tasks, so the contract must be changeable through a controlled path.

**6.4 Existing code sets the pattern, but only when it is close by or explicitly named.** "Precedent or Intent?", arXiv 2610.38244, 28 Oct 2026, READ. https://arxiv.org/html/2610.38244
- Agents followed the local pattern over their own default in 359 of 360 runs. Adoption was 0% with no local example, 21% with one file, 49% with two, 96% with three.
- **Examples in sibling features barely transferred: 13 of 360 runs, against 347 of 360 for three local files.**
- A written priority rule succeeded in 59 of 60 runs, an example alone in 38 of 60, and rule plus example in 60 of 60.
- Weakness: the controlled part is one Python API task family. Transfer to screens and visual design is my inference.

**6.5 Practice at scale.** Cursor, 5 Feb 2026, READ. https://cursor.com/blog/self-driving-codebases : vague specs produced obscure features; "Constraints are more effective than instructions"; "Avoid checkbox mentality for higher-level or deeper tasks"; naming forbidden dependencies stopped drift. A company's account of its own experiment.

**Regression.** ABSTRACT only: FronTalk, arXiv 2601.04203, found that models overwrite earlier features and that re-checking every past instruction cut forgetting to near zero. arXiv 2611.38898 (PARTIAL) describes a project that closed 47 issues in five days while the app could not be signed into. https://arxiv.org/html/2611.38898v1

### Implications for the spec folder

- Order: foundation (theme, navigation shell, data client, shared components), then two or three pilot screens, then fan-out by feature.
- Every task card names the reference screens to follow and carries a one-line rule saying so. Pilot screens sitting elsewhere in the repository are not enough by themselves (6.4).
- Every card lists files it owns, files it may read, and shared files it must not edit. Shared-component changes go through one owner.
- The spec should carry a component *need* list (what recurs, on which screens). The engine maintains the real component inventory and decision log from code; those cannot be written upstream.
- Scale by screen family: 120 screens should be a limited number of families with variations, so later cards state only differences.
- Add end-to-end journey checks (sign up, core loop, pay, sign out) that rerun after each batch.

| App size | What changes (inference, not measured) |
|---|---|
| 20 screens | One agent in sequence is likely enough. Design brief, one or two pilot screens, journey checks. |
| 60 screens | Screen families, file ownership, component inventory from code, journeys rerun per feature. |
| 120 screens | All of the above, plus planned contract revisions, a consistency pass per batch, and per-feature indexes so no task loads the whole folder. |

---

## 7. Frontend first, then backend

### Findings

**7.1 A contract is necessary but far from sufficient.** BackendForge, arXiv 2607.11042, Jul 2026, READ. https://arxiv.org/html/2607.11042
- With a written spec and an OpenAPI contract, the best model fully passed 28.57% of 56 tasks under the strict tests. Failures concentrated in validation, authorization, state and workflow rules, not missing endpoints.

**7.2 Agents also invent rules nobody asked for.** NL2FullStack, arXiv 2612.11756, 3 Nov 2026, READ in part. https://arxiv.org/html/2612.11756
- Best pass rate 67.6%. For four of five models the most common first failure was *rejecting valid input* (32 to 40% of their failed attempts): unstated rules, wrong date shapes, login required on open routes, invented category limits.

**7.3 Written ownership and state rules reduce security failures.** arXiv 2606.00167, PARTIAL. https://arxiv.org/abs/2606.00167
- Functional spec plus OpenAPI: 50 of 221 hidden tests failed. Adding a generic security standard: 42. Adding an app-specific model (who owns what, state transitions, admin limits): 36, with business-logic failures falling from 17 to 9. One app, three repetitions: weak but directly relevant.

**7.4 Deployed AI-built apps leak data through access control.**
- arXiv 2606.23130, READ: 91.00% of 200 deployed apps had at least one validated vulnerability; 64.00% had broken access control; "hidden security rules" were the root cause of 55.5%. https://arxiv.org/html/2606.23130
- A scanner vendor, Aug 2026, READ: 141 of 359 (39.3%) Supabase apps had a row-level-security or exposure finding. Self-submitted sample. https://vibeappscanner.com/blog/vibe-coded-app-security-report-2026
- CVE-2025-48757 (about 10.3% of one builder's 1,645 showcased apps) is SNIPPET only; the official CVE page did not load.

**7.5 Keep the contract small per task.** LAPIS, arXiv 2602.18541, ABSTRACT: a compact format used 85.5% fewer tokens than OpenAPI YAML. arXiv 2607.05936, ABSTRACT: retrieving API details helps when the call is unknown but *hurts* when the endpoint is already given, by encouraging unneeded parameters.

### Implications for the spec folder

- Per operation, state: who may call it, whose records it touches, exactly what is accepted (types, date and money formats, enum values), what is rejected and with which error, **and that nothing else is to be rejected**.
- State which routes are public.
- Per entity with a lifecycle: allowed transitions and who may trigger each.
- Invariants with money, time zone and concurrency rules, marked for enforcement in the database, not only in application code.
- Give screen tasks only the operations they use, as typed definitions. Keep the full OpenAPI file for the backend.
- Generate frontend mock data from the same contract and reuse it as backend seed data.
- Backend-only pack: access rules per table and operation, state machines, transactions, scheduled jobs, webhooks, notification triggers, rate limits, retention and deletion, negative tests ("user A must not read user B's record").

---

## 8. Checklist: minimum sufficient context for a mobile code generator

### A. Must be stated

- [ ] App goal, users, core loop, and which quality wins when goals conflict
- [ ] Full screen list and navigation graph: entry points, parameters, back behaviour, modal or push, tab set of five or fewer, deep links
- [ ] Per screen: purpose, primary action, content, effect or destination of every action, data bindings
- [ ] Per screen: loading, error, empty and content states; offline and permission-denied where they apply; undo or confirmation for destructive actions
- [ ] Shared entities, types and API operations, with errors, pagination, accepted and rejected input
- [ ] Access rules: ownership, roles, public routes, state transitions, money and time rules
- [ ] Permissions with the reason shown to the user and the fallback when refused
- [ ] Store obligations triggered by the app's features
- [ ] Accessibility floor, languages, right-to-left, text scaling, wide-screen and foldable behaviour
- [ ] The chosen design brief (one paragraph to one page) and which pilot screens to follow
- [ ] Realistic, consistent sample data and real copy
- [ ] Task order, dependencies, files owned, files not to touch, forbidden dependencies
- [ ] SDK target, stamped at hand-off with the date checked
- [ ] Out-of-scope list, open questions, and where each fact came from
- [ ] Observable acceptance checks, plus end-to-end journeys

### B. Offer as a default the generator may override (with a recorded reason)

- [ ] Token values, type scale, spacing scale (the token *roles* are binding)
- [ ] Component library; native tab bar versus custom
- [ ] State, data-fetching and form libraries; folder structure; starter template
- [ ] Order and grouping of content regions
- [ ] Icon family, dark-mode strategy, motion settings

### C. Must be left open

- [ ] Layout, composition and visual hierarchy of each screen
- [ ] Which component expresses each region (list, card, carousel, sheet)
- [ ] Illustration, micro-interactions, moments of delight
- [ ] How iOS and Android differ in expression
- [ ] Internal code structure, hooks, naming beyond shared contracts

### D. Fetch just in time

- [ ] Expo and package docs that match the installed SDK, and Expo skills (name the one needed in the card)
- [ ] Other screens' cards; the full OpenAPI file; the full data model
- [ ] Research notes, competitor analysis and long rationale
- [ ] Store guideline text, build and submission steps
- [ ] The current component inventory and pilot-screen source, read from the repository

### Signs of too much, too little, and wrong restriction

| Too little | Too much | Restricts into bad design |
|---|---|---|
| Unstated effect of an action | The same fact in several files | Layout described region by region as binding |
| No access rule | Whole folder preloaded | One reference app or screenshot to copy |
| "Modern, clean" as the only design input | Long lists of "must" | "Avoid the AI look" with no alternative |
| No error or empty state | Stale package names | Blanket bans instead of review prompts |
| Unlabelled guesses | Rationale mixed with rules | Superlatives such as "museum quality" |

---

## 9. Where the evidence is weak or disputed

- **No React Native evidence at scale.** All advice for 60 to 120 screens is extrapolated from smaller, mostly web or backend studies.
- **Pilot screens for visual consistency:** no controlled study found. The support is 6.4 (code patterns, not visuals) and vendor practice.
- **Effect of context files:** one careful study says no gain; another claims faster runs (SNIPPET).
- **Skills:** Expo and Vercel report gains from their own tools; one independent study found none on CLI tasks.
- **Screenshot feedback loops:** results conflict (section 4).
- **Theme options:** more variety is measured; fewer corrections is not.
- **Rule-count ceiling:** my working number, inferred from a toy task.
- **Vendor sources** (Uvik, Vercel, Expo, Boolean AI, Rork, Lovable, Replit, the security scanner) have a commercial interest.

**Best next step to replace inference with data (suggestion):** run one 20-screen spec through the generator in four arms: current folder; plus design brief; plus design brief and pilot screens; and a trimmed folder. Score navigation, states, access rules and blind visual preference.
