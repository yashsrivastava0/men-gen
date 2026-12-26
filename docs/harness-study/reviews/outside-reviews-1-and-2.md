# Outside reviews 1 and 2, as pasted

The user's message of 2026-12-26 18:30 UTC, word for word. It was written by other AI models. What was accepted and why: [reviews.md](reviews.md).

<pasted_content id="3920">
I don't see a reply from the other AI in your message, so I'm writing this as a follow-up to my review, going deeper on context. I'll check the facts first.
Your message didn't include a reply from the other AI, so this is a follow-up to my review that goes deeper on context. If you meant to paste their reply, send it and I'll answer it point by point. Copy from the line below.
Follow-up to my review: context and caching
Same limits as before. I have seen only the requirements, architecture.md and the summary page, not pipeline.md, research/ or any code. You have more context than I do, so treat these as options and push back where one is wrong.
What's already right: a frozen shared block with no paths or dates, a fresh conversation per screen, changes sent as messages, rare clearing, and warming the cache before fanning out.
The gap: history editing is treated mainly as a cost matter. On newer Claude models it can also affect whether a request works. If you take only three, take C1, C2 and C3.
C1. Treat history as append-only
[Checked] On models with preserved thinking, changing, inserting, moving or deleting an earlier message fails a check on later thinking blocks, as does changing the system prompt or tools. Depending on model, account and settings, you get an error or the reasoning is dropped. On Opus 5.6 the default is a 400 error. Pi's coding agent was recorded asking for blocks to be dropped instead, so you might lose reasoning silently.
This touches "clear old tool output" and "drop the oldest pictures".

* A (my lean): never edit. When a session gets long, end it and start a new one from a handover written by code. This works with any vendor.
* B: Claude's server-side context editing or compaction, which don't count as edits. Clearing still costs a cache rewrite.
* C: drop mode only as a safety net, with every drop logged as a fault.

C2. Screenshots disturb the cache
[Checked] Anthropic says adding or removing images anywhere in the prompt invalidates the cached messages. The system prompt and tools survive. So a builder's first `look` will likely rewrite the journey block and its history.

* A (my lean, test first): `look` sends the picture to a separate short call, which returns findings as text. The builder stays text-only, but may miss spatial detail. This changes the tool proposed in requirement 17.
* B: the builder sees pictures, you cap the number of looks and never remove one.

C3. Keep the worker's folder out of the system prompt
[Checked] Pi's coding agent puts the working folder in its system prompt. In a recorded test, a session in another folder reused only the tool definitions. Each of your workers has its own folder.
Your "no paths" rule covers this on paper. Test it, including any skill file paths: start two workers in two folders, and the second must report a cache read about the size of tools plus shared block.
C4. Other vendors need their own handling
[Checked] On OpenAI, pi used the session ID as the cache key, and a new session read nothing. With a fresh conversation per screen, that could mean no reuse between screens.

* Try one key per journey. OpenAI advises about 15 requests per minute per key, which one key for all workers could exceed.
* On GPT-5.6 and later, consider an explicit mark at the end of the shared block.
* OpenAI pages I saw disagree on how much the key matters on newer models, so measure.

C5. Warming and waiting
[Checked] Claude can warm a cache with `max_tokens: 0`, which writes the entry and returns without output. It needs an explicit mark on the shared block, the same thinking and effort settings, and no streaming. It could replace "one worker starts first".
Caching also helps parallel speed, because on the Claude API cache hits don't count against the rate limit.
For long waits (build queue, shared fixer), you can use 1-hour entries, or replay the last request shortly before expiry as pi's coding agent does. I would not assume copying the loop brings that along.
C6. Don't change gear mid-conversation
[Checked] Changing the effort level can invalidate cached messages, with an exception for per-message effort on supported models. Models also read only some other models' thinking. Simplest rule: a stronger setting or a backup model starts a new conversation with a handover, where possible.
C7. A later Postgres trap
Section 18 moves state to Postgres. `jsonb` does not keep object key order, so replayed tool calls can differ from what was sent. That can miss the cache and may fail the history check. Store raw messages, thinking blocks included, as `json` or `text`, and don't re-sort them in code.
C8. You may not need agent 3 to cut the context
[Judgement] Section 17 waits for agent 3 to split big apps by area. Your app model already lists screens, journeys, routes and calls. Code can work out what each journey touches, keep a short index in the shared block, and put full signatures in the journey block. The cost is less sharing and an occasional extra file read. Do it only when measurements call for it.
C9. Generate what workers read
[Judgement]

* Take kit signatures from TypeScript's declaration output, so they cannot drift.
* Build handover notes in code (files, exports, components used, test IDs, placeholders). Model-written notes can pass one screen's mistake to the next.
* Keep file lists and tool definitions in a fixed order.

C10. Examples will pull layouts toward themselves
[Judgement] With one or two full screens in every builder's context, expect similar layouts. That works against per-screen layouts. Say what to copy (conventions) and what not to (layout). Or move the closest example into the journey block, at some cost to sharing. Compare screenshots both ways.
C11. Keep blind roles blind
[Judgement] In my fix #9, give the test writer the book lines and the failure output, not the screen code. Give the journey reviewer the task, not the code.
Two notes on my first review

* In #1 I wrote "reviewer-passed examples". That works only if you adopt per-screen review (#6). Otherwise the reviewer first appears at phase 5, so call them "check-passed".
* #25 (notes inside the cached journey block) is supported by Anthropic's description: entries are written only at cache marks.

What to measure in the hand proof

1. Cache read, cache write and uncached tokens for every request.
2. The two-folder test.
3. Cost of the first `look`, both ways.
4. A wait longer than 5 minutes.
5. A resume after a kill, with thinking blocks intact.
6. Block sizes counted by each model's own token counter.

If numbers look wrong, Claude's cache diagnostics reports where two requests stopped matching.
Sources:

* [Claude prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)
* [Claude preserved thinking](https://platform.claude.com/docs/en/build-with-claude/preserved-thinking)
* [Claude prefix checks](https://platform.claude.com/docs/build-with-claude/preserved-thinking/prefix-checks)
* [Opus 5.6 migration guide](https://platform.claude.com/docs/en/models/opus-5-6/migration-guide)
* [Pi cache behaviour, recorded](https://stacktoheap.com/blog/2026/12/09/prompt-caching-part-4/)
* [OpenAI prompt caching](https://developers.openai.com/api/docs/guides/prompt-caching?prompt-cache-api=chat-completions)
</pasted_content id="3920">

<pasted_content id="3920">
Agent 5 — Further Technical Architecture Review
I have reviewed the requirements and your proposed architecture. Overall, I agree with the fundamental direction: a deterministic conductor, a specialized coding harness, journey-based workers, isolated workspaces, reusable application runtime and verified publication.
However, I do not have access to your complete repository, research, previous architectural decisions or experiments. Therefore, consider the following points as technical questions and potential improvements, not confirmed defects.
If something is already addressed, explain how. Do not introduce additional complexity merely to satisfy this review.
1. Context engineering and context intelligence
This is one of my biggest areas of interest.
Your architecture estimates approximately:

* Global context: 28K–33K tokens.
* Journey context: 8K–19K tokens.
* Screen context: approximately 8.5K–13K tokens.

I am not claiming this is necessarily excessive. Large, well-structured context with effective caching may outperform aggressive context reduction.
However, I would investigate:

* Whether every screen worker genuinely needs every global route, operation, rule and component signature.
* Whether application-specific dependencies can be resolved deterministically from the app model.
* Whether some context should be retrieved on demand rather than included upfront.
* Whether fresh conversations lose important decisions made during previous screens.
* Whether the relevant requirements receive sufficient attention within a large cached context.

Consider comparing three approaches:

1. Your existing full global-context approach.
2. Global context with domain-specific dependency filtering.
3. A hybrid approach with essential preloaded context and just-in-time retrieval.

Do not introduce embeddings, vector databases or additional retrieval agents unless they demonstrate measurable value. Structured IDs, dependency references and ordinary filesystem tools may be sufficient.
The objective should be maximum useful intelligence per context window, not simply fewer tokens.
2. Prompt caching and context invalidation
I agree with your stable-prefix strategy and warming the cache before parallel workers begin.
Anthropic's official documentation supports waiting for the initial response before dispatching parallel requests that reuse the same prefix. However, caching behaviour differs across providers and models.
The more interesting problem is context invalidation.
Suppose five workers start with component kit version 3. A shared fixer modifies a component signature, and the workspace is updated to version 4.
The files are now correct, but the workers may still have version 3 signatures inside their cached context.
How does the harness guarantee that workers understand the new contract?
Consider distinguishing:

* Immutable harness instructions.
* Versioned application context.
* Versioned component and API contracts.
* Dynamic task context.
* Execution history and handover notes.

A shared change should trigger an explicit context update or restart of affected workers when necessary. Avoid invalidating every worker's entire context for a small unrelated change.
Also, measure actual cache reads, writes, misses, latency and reasoning-token consumption rather than estimating savings from repeated input sizes alone.
3. Agent memory and handover quality
I understand why you selected one fresh conversation per screen while maintaining journey-level continuity.
I would investigate what the journey worker actually remembers between screens.
A simple natural-language summary may omit important implementation decisions, such as:

* Why a particular component was selected.
* How shared state is updated.
* Which navigation parameters are expected.
* Which previous errors were resolved.
* Which design exceptions were introduced.
* Which dependencies remain unfinished.

Consider a small structured handover artifact containing decisions, changed files, contracts, unresolved dependencies and relevant visual references.
This does not require a separate memory agent or external memory database.
The app model, Git history, task records and structured handovers could collectively provide sufficient persistent memory.
4. Pi integration and agent-loop ownership
I agree with using Pi as a lightweight foundation.
Before copying its worker loop, investigate whether its existing packages and extension boundaries provide the required capabilities without maintaining a substantial fork.
Specifically, examine:

* Context transformation before model calls.
* Tool execution sequencing and concurrency.
* Streaming interruptions and cancellation.
* Tool-call validation.
* Session compaction.
* Provider-specific reasoning configuration.
* Recovery after incomplete tool execution.

The important distinction is between owning the product-specific harness and unnecessarily reimplementing the underlying agent infrastructure.
If modifying Pi's loop is necessary, document the exact limitations that require those modifications.
5. Dynamic orchestration and worker coordination
Journey-based workers are a sensible decision, especially considering your previous experiment where independently generated screens did not integrate well.
However, a screen may participate in multiple journeys. How is ownership decided when this happens?
Additionally, investigate what happens when:

* Multiple workers request the same missing shared component.
* A worker requires a contract change while another worker is using that contract.
* A worker waits for the shared fixer while occupying an execution slot.
* A shared change invalidates an already completed screen.
* Two workers generate individually valid but semantically incompatible implementations.

A lightweight dependency graph, task deduplication and revision-aware validation may address these concerns.
I am not suggesting a heavyweight workflow framework or additional orchestration agents. Your deterministic conductor is the correct direction.
6. Design intelligence and controlled creative freedom
Your approach to art direction, reference screens, motion, component consistency and visual review is promising.
My concern is whether the component restrictions become too rigid for genuinely different applications.
There should be a distinction between:

* Universal UI primitives.
* Application-specific shared components.
* Domain-specific reusable components.
* Unique screen-level compositions.

If workers must request every new composition from the shared fixer, creative quality and parallel execution may suffer.
Consider allowing local compositions using approved primitives while restricting changes to shared contracts and foundational design components.
I would also investigate whether exactly four motion styles provide meaningful benefits compared with an application-specific motion vocabulary.
These are design hypotheses, not established flaws. Test them visually across different application categories.
7. Verification intelligence and the test oracle problem
Separating the test writer from the coding worker is one of your strongest architectural decisions.
However, independent test generation does not guarantee correct tests.
A test can fail against an empty placeholder and still incorrectly represent the Build Book.
Consider distinguishing:

* Deterministically generated contract checks.
* Business-invariant and state-transition tests.
* Model-generated behavioural scenarios.
* Visual and interaction assessments.

Every important acceptance test should remain traceable to its originating requirement.
When implementation and test disagree, the harness should determine whether the problem belongs to the implementation, the test, the fixture or the specification itself before spending repair attempts.
Also investigate test-state isolation carefully. Resetting state between independent tests is appropriate, but resetting between steps of a connected user journey would invalidate the behaviour being tested.
Finally, consider validating selected tests against deliberately incorrect implementations to establish whether those tests actually detect meaningful failures.
8. Self-healing and fault classification
Your three-attempt repair policy is reasonable, but the intelligence of fault classification matters more than the number of retries.
A failure could originate from:

* Generated application code.
* An incorrect test or fixture.
* An incomplete specification.
* A shared dependency.
* A native-platform incompatibility.
* The model provider.
* The harness infrastructure itself.

Investigate whether multiple failures can be clustered around a single underlying cause.
For example, one shared component mismatch might produce errors across fifteen screens. Repairing each independently would waste model calls and potentially introduce inconsistent workarounds.
Your existing shared-fault handling partially addresses this. I would verify its behaviour under more complicated dependency failures before proposing a redesign.
9. Trial builds, semantic consistency and publication
I support isolated worker copies and the serialized publishing gate.
However, investigate the distinction between:

* Code that passes inside an isolated worker copy.
* Code that passes against the latest integrated revision.
* Code that successfully runs as the activated preview.

These are different guarantees.
Git conflict detection alone cannot detect semantic incompatibility.
Also, fresh exports and clean builds may become significant bottlenecks at 40–60 screens. Measure the cost before deciding whether incremental development checks, clean verification builds or different resource queues are necessary.
I would retain strict verification before publication while avoiding unnecessary expensive checks during intermediate edits.
10. Frontend-to-backend integration
Using the same server program from the beginning is an excellent decision. It removes much of the traditional frontend-to-backend integration risk.
I would investigate whether the proposed generic storage abstraction can express sufficiently complex application behaviour without accumulating special cases.
Examples include transactions, relational queries, inventory, appointment availability, duplicate operations and concurrent actions.
PGlite supports both ephemeral and persistent database modes. Therefore, using it during the first preview might reduce the need for two fundamentally different storage implementations.
However, your current memory-store approach could still be faster and simpler. Benchmark both before changing anything.
Also verify that server-only logic and demo authentication mechanisms cannot accidentally become part of the frontend bundle or future production configuration.
11. Application editing and contract evolution
The editing engine deserves particular attention because users may modify their applications many times after generation.
How will the harness determine the full impact of a semantic change?
For example, changing who may send messages could affect permissions, UI states, routes, API handlers, database fields, fixtures and existing tests.
Investigate whether the existing app model contains enough explicit relationships to identify affected artifacts without repeatedly scanning the entire project.
The editing system should also distinguish between:

* Cosmetic changes.
* Screen-local changes.
* Shared design changes.
* Behavioural changes.
* New features.
* Schema and permission changes.

Different changes require different context, tools and verification scope.
Do not introduce an additional planning agent if the existing editor and deterministic app-model relationships can handle this effectively.
12. Durability and execution isolation
Plain files are a reasonable choice for an initial local harness, particularly if the conductor is the only authoritative writer.
I would not insist on SQLite without understanding your existing recovery implementation.
The actual requirement is crash consistency: what happens if the process stops after publishing a task but before marking it complete, or after a model tool executes but before its result is persisted?
Test these interruption boundaries.
Separately, workspace isolation and execution isolation are not equivalent. Path-restricted editing tools do not necessarily constrain executable generated code.
Even if production security is outside the present scope, basic isolation of generated processes, host credentials and resource consumption should be considered.
13. Native preview and compatibility
HeroUI Native's web limitations and Expo's native runtime compatibility are legitimate concerns.
JavaScript updates cannot introduce arbitrary native functionality missing from an installed binary.
Your component-library experiment should therefore test actual interactions across web, Android and iOS, rather than only whether the application bundles successfully.
This is particularly important for overlays, navigation, gestures, animations and native capabilities.
14. Evidence before further architecture expansion
I would avoid adding more subsystems until the existing design has been tested against a difficult vertical slice.
Measure:

* First-pass screen completion.
* Requirement and journey correctness.
* Context consumption and cache efficiency.
* Repair success rate.
* Worker coordination failures.
* Trial-build duration and memory usage.
* Visual quality and native responsiveness.
* Successful cross-feature edits.

A difficult three-screen interconnected workflow may reveal more useful architectural information than another extensive theoretical review.
Final position
I am not recommending a complete redesign.
The current architectural direction is strong. My main areas of uncertainty concern context intelligence, contract invalidation, agent memory, semantic verification, worker coordination and long-term application editing.
Please review these points against your complete project context and existing evidence. For each meaningful concern, explain whether it is already addressed, genuinely missing, unnecessary for the current scope or best resolved through experimentation.
Challenge my assumptions where appropriate. Do not implement suggestions simply because they sound technically sophisticated.
The goal is the simplest architecture capable of reliably generating sophisticated, visually exceptional, interconnected mobile applications—not the architecture with the greatest number of subsystems.
</pasted_content id="3920">

* this 

<pasted_content id="3920">
This is what both AIs said about your architecture and everything, so check that they don't completely lack the knowledge needed for that. You can consider it only if they are correct. Otherwise, do not consider it.

Remember, you are the sole authority. You have higher approval for anything. They have two independent AIs reviewing your architecture, but I think they don't have enough context needed for that. I have attached the report of the other AI.

If they are correct, you need to update the architecture. You are the sole authority based on the requirement or TMD, and remember that you have complete context of it.
</pasted_content id="3920">
