# Outside review 3, as pasted

The user's message of 2026-12-26 18:57 UTC, word for word. It was written by other AI models. What was accepted and why: [reviews.md](reviews.md).

<pasted_content id="3920">
Agent 5 — V3: Further Technical Review
I have reviewed the revised architecture. Many previous concerns have been addressed appropriately, and I agree with most of the architectural direction.
I do not have your complete repository, internal research, Build Book structure, experiments or historical decisions. Therefore, investigate the following points against your actual context. Reject recommendations that are unnecessary, already addressed or inconsistent with the owner's requirements.
The following are targeted technical concerns and optional improvements, not a request for another complete redesign.
1. Context caching must be model-specific, not merely provider-specific
Reference: Section 11
The architecture proposes one OpenAI cache key for the entire build. This is not universally optimal across model generations.
OpenAI's current documentation distinguishes older models from GPT-5.6 and later:

* Earlier models benefit from stable cache keys for routing.
* Newer models support explicit cache breakpoints and automatic routing.
* On GPT-6.2 and later Responses API models, reusable instructions should be placed in the initial developer message rather than top-level `instructions` to benefit from caching.

Investigate the exact API payload produced by the pinned Pi integration.
Additionally, Anthropic's cache breakpoint placement and lookback behaviour need consideration when conversations contain many tool results.
Optional improvement: Maintain a small model-capability configuration covering cache strategy, supported breakpoints, reasoning behaviour, context limits and token accounting.
Do not create unnecessary provider abstractions if Pi already handles these correctly.
2. Append-only history needs a context budget
Reference: Sections 10–11
I agree with preserving conversation history. Anthropic's preserved-thinking documentation confirms that modifying earlier messages can invalidate associated thinking blocks on supported models.
However, append-only conversations can still exhaust their context windows.
The proposed image-count limit alone is insufficient because screenshots, tool results, code inspection and reasoning blocks all consume context.
Consider calculating available context before each model invocation:
Available context = model context window − current conversation − reserved output and reasoning capacity.
When the remaining capacity becomes insufficient, start a new conversation using the existing structured handover mechanism.
Avoid relying entirely on provider context-overflow errors to trigger recovery.
3. Shared changes and in-flight tool calls
Reference: Sections 11–12
Numbered shared changes are a substantial improvement. However, investigate this race condition:

1. Worker A starts a model invocation against shared revision 12.
2. The shared fixer publishes revision 13.
3. Worker A returns an edit or tool call based on revision 12.
4. The harness has not yet delivered revision 13 to the worker.

Your next-turn context update does not necessarily prevent this situation.
A related issue is that the old contract remains in the frozen system prompt while its replacement appears later in the conversation.
Consider explicit supersession semantics, revision identifiers and targeted stale-work validation.
Your existing publish gate may provide sufficient protection. If so, demonstrate it through a concurrency experiment rather than implementing a more elaborate synchronization system.
4. Parallel tool execution and terminal tools
Reference: Sections 9 and 12
Investigate how Pi executes multiple tool calls returned in one model response.
For example, a model could return `edit`, `check` and `done` together. If these execute concurrently, verification could run before editing finishes.
Similarly, `request` may change the workspace while another tool is reading or modifying it.
Anthropic's tool-use protocol permits the application to choose sequential or parallel execution.
A reasonable policy would be:

* Independent read operations may execute concurrently.
* Mutating operations execute in a controlled order.
* Verification waits for previous mutations.
* `done` acts as a terminal barrier.

Also ensure that injected shared-change messages do not interrupt the required provider-specific tool-call/result message sequence.
Verify Pi's existing behaviour before implementing this yourself.
5. Agent handover should preserve intent, not only artifacts
Reference: Section 11
The structured handover now includes files, exports, components, test IDs, placeholders and the worker's completion note. This is good.
However, these artifacts primarily describe what was produced, not why particular implementation decisions were made.
Consider preserving only genuinely important additional information:

* Decisions that affect subsequent screens.
* Unresolved assumptions or dependencies.
* Approved exceptions to design conventions.
* Relevant state-transition behaviour.

The existing `done` note may already be sufficient if it is structured appropriately.
Do not introduce another memory agent or vector database. The application model, Git, task records and compact handovers should be tested first.
6. Test IDs may require instance-level identity
Reference: Sections 3 and 7
The architecture requires every element to carry its Build Book ID as a `testID`.
Investigate repeated elements such as product cards, restaurant items, chat messages and transaction rows.
If every product card has the same specification ID, a test may identify the correct component type but select the wrong product instance.
Consider scoped selectors or deterministic identifiers combining the specification ID with the entity ID.
Additionally, React Native documents that assigning `testID` to a View disables its layout-only view-removal optimization. Applying identifiers indiscriminately to every decorative wrapper may therefore introduce unnecessary native-view overhead.
I would preserve stable IDs on meaningful interactive and verifiable elements and measure the impact before expanding the requirement further.
7. Verification results need dependency-aware validity
Reference: Sections 6–7
V3 correctly reruns relevant screen tests after shared changes.
The remaining question is how the harness determines whether an earlier passing result is still valid.
A screen's own source code may remain unchanged while its component, API handler, business rule, fixture or runtime dependency changes.
Consider attaching a lightweight revision fingerprint to verification results.
It could include relevant code, contract, test, fixture and runtime versions.
This does not necessarily require a sophisticated dependency graph. The existing application model and generated import relationships may provide sufficient information.
The goal is to prevent outdated test results from being presented as current evidence.
8. Flaky tests and false confidence
Reference: Section 7
The architecture explicitly states that unstable tests do not block.
I would reconsider making this a universal rule.
An unstable screenshot assertion and an unstable test checking duplicate payments, permissions or saved-data integrity have very different implications.
An intermittent failure may indicate a real concurrency or state-management bug rather than a defective test.
Consider classifying flaky tests by their underlying requirement and keeping critical behavioural failures unresolved until diagnosed.
I agree with selective testing and do not recommend converting all 652 written test descriptions into executable tests.
9. Repair budgets can reset through dependency changes
Reference: Sections 6 and 9
The architecture gives each screen three attempts per fault and creates new tasks when shared changes invalidate previously completed screens.
Investigate whether this can create repeated repair cycles across several tasks.
For example:
A shared component changes, three screens fail, a repair changes the shared component again, and previously repaired screens become invalid.
Each individual task may respect its retry budget while the overall application repeatedly oscillates between incompatible states.
Your existing global time, cost and phase budgets offer some protection.
An optional improvement is tracking related fault groups across task revisions, with a bounded shared-repair budget.
Only introduce this if experiments demonstrate the problem.
10. Demo and persistent storage must have behavioural equivalence
Reference: Section 4
Using the same server and application handlers from the first preview is an excellent decision.
However, replacing an in-memory store with a database does not automatically preserve behaviour.
Investigate differences involving:

* Concurrent requests.
* Transaction rollback.
* Unique constraints.
* Missing and null values.
* Ordering and pagination.
* Duplicate operations after a lost response.

For example, a single-user demo may successfully reserve the last available appointment while two simultaneous requests against the persistent implementation expose an availability race.
Run the same small contract-test suite against both storage adapters.
Using PGlite during the first preview remains an optional alternative, but I would not change the storage architecture without benchmarking startup time, fixture restoration and memory consumption.
11. Publication recovery needs more than a Git commit
Reference: Sections 6 and 8
Task IDs in Git commits are a good improvement for recovering interrupted publication.
However, the architecture also requires the preview to report the new version.
Consider a crash after the commit succeeds but before the new preview process is healthy.
On restart, finding the commit establishes that source publication occurred. It does not establish that preview activation succeeded.
The recovery mechanism should distinguish:

* Source committed.
* Runtime activated.
* Runtime verified.
* Task completion recorded.

This can remain a simple file-based state mechanism. I am not suggesting that SQLite or distributed workflow infrastructure is mandatory.
12. Application editing and dependency discovery
The architecture explains the editor's permissions but provides less detail about its intelligence.
Investigate how an editor determines whether a user request affects one screen, an entire journey, shared components, business rules, API operations or persisted data.
This is especially important when the generated application already contains dozens of screens.
Consider using existing Build Book references, generated types, import relationships and application-model IDs to construct a targeted change scope.
A lightweight deterministic impact analysis combined with the editor's reasoning may be sufficient.
Also distinguish disposable demo-data rollback from persistent user-data migration. Resetting meaningful saved data should not become the default response to a failed migration.
13. Generated-code execution boundary
I recognize that production security is outside the current scope.
Nevertheless, path-restricted editing tools are not equivalent to isolated execution. Generated code, build configurations and shell processes may access resources outside their intended workspace unless restricted independently.
Investigate minimum local execution isolation, including filesystem access, host credentials, dependency directories and resource limits.
Do not build Kubernetes or enterprise security infrastructure for this experiment. Establish only the execution boundaries justified by the current environment.
14. Architectural decisions worth preserving
I would retain the deterministic conductor, pinned Pi integration, journey-based workers, append-only history, shared runtime, independent test generation, isolated workspaces, serialized publication and one server program from the first preview.
I also support postponing hierarchical context partitioning, additional databases, sophisticated orchestration frameworks and dedicated memory infrastructure until measurements justify them.
Final recommendation
V3 is sufficiently mature for experimental implementation.
Rather than producing another extensive theoretical architecture, I would test a difficult vertical slice covering multiple interconnected screens, shared state, asynchronous calls, parallel workers, a shared contract change and one complex application edit.
Please evaluate the concerns above against your complete repository and classify them as valid, already addressed, incorrect assumptions, optional improvements or requiring experimentation.
Only change the architecture where there is a genuine technical benefit. You have substantially more project-specific context than I do, and your conclusions should reflect that evidence.Completely review this architecture again. This is another AI report based on your new architecture. Give me the full final architecture in detail. Do not miss any single detail. Spawn multiple agents and give me the full architecture and system design completely end to end. Think on all the small structures, even a tiny bit. Go for even a tiny detail, even a tiny factor. For example, any kind of architecture design, any factor you can think of. Consider every factor, like context. Go for a niche topic, like everything from the architecture-wise, from the context to the rule to everything. Go for deeper topics, for example, parallel generation, user-centric changes, and parallel generation will be generating. For example, 10 to 15 should be generating. Parallel repair loop and everything changes tools usage, so go ahead and focus on everything.
</pasted_content id="3920">
