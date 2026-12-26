# The model layers of Pi, Cline and OpenHands

Read: the code that talks to model vendors in Pi (commit 9980760), Cline (9989d14) and the OpenHands SDK (a0ff958).

Path prefixes used below:

| Prefix | Means |
| --- | --- |
| `PI/` | `pi/packages/ai/src/` |
| `PIC/` | `pi/packages/coding-agent/src/core/` |
| `CL/` | `cline/sdk/packages/` |
| `OH/` | `openhands-sdk/openhands-sdk/openhands/sdk/` |

## 1. In short

- A model layer turns one neutral request into a vendor's wire format and turns the stream back into neutral events.
- Pi writes its own adapters on the vendor SDKs. It is the only one of the three with one clear step for moving a conversation to another model.
- Cline sits on the Vercel AI SDK and adds many patches: empty-answer retry, JSON repair, per-model reasoning rules.
- OpenHands sits on LiteLLM (a Python library that calls 100+ vendors). It has the only built-in backup-model list.
- None of the three has a shared rate limiter for parallel workers, or a "pause and keep everything" state.
- Verdict: **use `@earendil-works/pi-ai`, pinned exactly (1.12.0), behind one small file of our own.** We add backup model, pause, rate queue and spend log. The owner decides.

## 2. What it is for

| | Pi (`pi-ai`) | Cline (`@cline/llms`) | OpenHands (`sdk/llm`) |
| --- | --- | --- | --- |
| Idea | A small own library: one transcript format, one adapter per wire format | A gateway: provider list as data, the AI SDK does the calls | One `LLM` object with settings; LiteLLM does the calls |
| Why built so | Full control of wire details (caching, thinking, tool IDs) | Very many providers for little code | Python, and vendor support is outsourced |
| Unit a caller holds | a `Model` record plus `streamSimple()` | `AgentModel` from `createGateway()` | an `LLM` instance (model string, key, URL, retry settings) |
| Cost of the design | Pi must follow every vendor change itself | Quirks leak through, so Cline patches around the SDK | Quirks leak through LiteLLM; `llm.py` alone is 4,024 lines |
| Size | 30,861 lines of `.ts` without generated model lists (includes images, classifiers, logins) | 17,682 lines without tests, catalog and generated files | 17,189 lines of `.py` in `sdk/llm` |

## 3. How one request goes through each

```mermaid
flowchart LR
  A[neutral messages] --> B[fit to target model] --> C[add cache marks and reasoning] --> D[vendor SDK call] --> E[neutral events] --> F[usage and cost]
```

**Pi**
1. The caller passes `Context` (system prompt, messages, tools) to `Models.streamSimple` (`PI/models.ts:1097`). Auth is added, the provider picks the adapter by `model.api`.
2. `buildBaseOptions` clamps output tokens to what is left of the window (`PI/api/simple-options.ts:26`).
3. The adapter runs `transformMessages` to make old messages valid for this model (`PI/api/transform-messages.ts:91`).
4. It builds the payload and places cache marks (`PI/api/anthropic-messages.ts:1352`). `onPayload` lets the caller see or replace it (`PI/types.ts:188`).
5. The call runs inside `retryProviderRequest` with the SDK's own retry off (`PI/api/anthropic-messages.ts:785`, `PI/utils/provider-retry.ts:115`).
6. The adapter emits `start`, `text_*`, `thinking_*`, `toolcall_*`, then `done` or `error` (`PI/types.ts:860`). Errors after the stream exists come as events, not throws.
7. `calculateCost` fills the money fields (`PI/models.ts:1337`).

**Cline**
1. Core builds a gateway per agent model from the config (`CL/core/src/services/llms/handler-factory.ts:208`, `:241`).
2. The gateway resolves the model, settles reasoning, and picks max output tokens (`CL/llms/src/providers/gateway.ts:193`, `:334`).
3. `createAiSdkProvider` converts messages, adds cache marks and provider options (`CL/llms/src/providers/ai-sdk.ts:2089`, `:388`).
4. It calls AI SDK `streamText` with retries, a JSON repair hook and the empty-answer wrapper (`CL/llms/src/providers/ai-sdk.ts:2312`).
5. Stream parts become agent events; usage is normalised (`ai-sdk.ts:1122`).

**OpenHands**
1. The agent calls `llm.completion(messages, tools)` (`OH/llm/llm.py:2035`).
2. Messages are copied, cache marks set, then turned into chat dictionaries (`OH/llm/llm.py:3427`, `:3541`). OpenAI's Responses API has a second path.
3. `select_chat_options` adds reasoning, cache and session fields (`OH/llm/options/chat_options.py:22`).
4. One attempt calls LiteLLM; the whole attempt is wrapped in a tenacity retry (`OH/llm/llm.py:2035` onwards).
5. Streamed chunks are glued back with `litellm.stream_chunk_builder` (`OH/llm/llm.py:2938`).
6. On final failure: fallback list, else a mapped error (`OH/llm/llm.py:1147`).

## 4. Side by side: the eight questions

### 4.1 Vendors, adding one, moving a conversation

| | Pi | Cline | OpenHands |
| --- | --- | --- | --- |
| Wire formats | 11 named: OpenAI completions, responses, Azure, Codex; Anthropic; Bedrock; Google (3); Mistral; its own (`PI/types.ts:67`) | Whatever AI SDK packages cover, plus a few own ones (`CL/llms/package.json` dependencies) | OpenAI chat and responses as neutral forms; LiteLLM translates |
| Vendors | 44 known provider IDs (`PI/types.ts:95`) | built-in list (`CL/llms/src/providers/ids.ts:10`, `builtins.ts`) | any model string LiteLLM knows |
| Add a compatible endpoint | `createProvider({...})` (`PI/models.ts:1148`) plus `compat` flags | a data entry or `registerProvider` / `registerHandler` (`CL/llms/src/providers/factory-registry.ts:65`) | model string + `base_url` + key |
| Add a new wire format | a new adapter file (existing ones are 400 to 1,900 lines) | an AI SDK provider package plus a vendor file | wait for LiteLLM or add to it |
| Old thinking blocks | dropped if provider, API or model differ (`PI/api/transform-messages.ts:122`, `:132`) | **no same-model check found** on a model switch (search 1); only imported foreign sessions are stripped of signatures (`CL/core/src/services/session-import/sanitize.ts`); signature travels with the block (`CL/llms/src/providers/ai-sdk.ts:675`) | dropped when the stored "route" (provider, model, URL) differs (`OH/llm/llm.py:3556-3565`, `OH/llm/chat_replay.py:29`) |
| Tool call IDs | rewritten per target: Anthropic `[a-zA-Z0-9_-]`, 64 max (`PI/api/anthropic-messages.ts:1534`); chat completions 40 max (`PI/api/openai-completions.ts:1120`) | **no rewrite found** (search 2); AI SDK behaviour not checked | only on the OpenAI Responses path: an `fc_` prefix is added when no original item ID is stored (`OH/llm/message.py:113-116`); none found for chat completions (search 3); `litellm.modify_params = True` (`OH/llm/llm.py:206`), what it fixes not checked |
| Images to a text-only model | replaced by a placeholder line (`PI/api/transform-messages.ts:62`) | placeholder (`CL/shared/src/llms/ai-sdk-format.ts:574`) | if a vision profile exists, the agent gives image references plus a vision tool (`OH/agent/agent.py:993-1001`); otherwise error if the newest user message has images, older ones dropped (`OH/llm/llm.py:3071`) |
| Half-finished turns | errored or aborted answers are skipped; tool calls without result get "No result provided" (`PI/api/transform-messages.ts:196`, `:222`) | not checked | not checked |
| Switch call | pass another model on the next request | `updateConnection` (`CL/core/src/runtime/orchestration/session-runtime-orchestrator.ts:571`) | `switch_llm`, `switch_profile` (`OH/conversation/impl/local_conversation.py:2394`, `:2488`) |

- Search 1: `isSameModel|sameModel|sourceModel|previousModel|modelInfo.(id|provider)` in `CL/{llms,shared,agents,core}/src`.
- Search 2: `toolCallId...(replace|slice|substring|match)|sanitizeToolCallId|normalizeToolCallId` in the same folders.
- Search 3: `tool_call_id.*(replace|[:)|sanitize.*tool_call|normalize.*tool_call_id` in `OH/`.

### 4.2 Streaming, tool calls, broken JSON

| | Pi | Cline | OpenHands |
| --- | --- | --- | --- |
| Stream shape | typed events with a live `partial` message (`PI/types.ts:860`) | AI SDK parts turned into agent events | raw LiteLLM chunks go to `on_token`; the answer is rebuilt at the end |
| Arguments while streaming | tolerant incremental parser, linear time (`PI/utils/streaming-json.ts:109`) | done by AI SDK (not checked) | not parsed during the stream (not checked in the UI layer) |
| Final repair | escapes raw control characters and bad backslashes only (`PI/utils/json-parse.ts:33`) | `jsonrepair` library and more (`CL/shared/src/parse/json.ts:70`), hooked in as `repairMalformedToolCall` (`ai-sdk.ts:840`) | control characters only (`OH/agent/utils.py:60`) |
| Unfixable | `arguments = {}` plus `argumentsError` with the raw text (`json-parse.ts:106`), returned to the model (`PI/utils/validation.ts:55`) | the AI SDK error stands | arguments replaced by a marker, an error result goes to the model (`OH/agent/agent.py:1568-1576`) |
| Cut-off string | never accepted as a finished value | refused on purpose (`json.ts:83`) | fails to parse |
| Wrong types | coerced by schema (`"42"` to 42) (`validation.ts:15`) | lenient tool schemas (not checked) | JSON-in-a-string and chunked strings fixed (`OH/agent/utils.py:125`) |
| Model without tool calling | none found | tools switched off (`ai-sdk.ts`, `toolCallingDisabled`) | tools described in the prompt and parsed from text (`OH/llm/mixins/fn_call_converter.py`, `native_tool_calling` at `llm.py:605`) |

### 4.3 Reasoning level

| | Pi | Cline | OpenHands |
| --- | --- | --- | --- |
| One setting? | yes: `reasoning` = minimal, low, medium, high, xhigh, max; off when absent (`PI/types.ts:406`) | `{enabled, effort, budgetTokens}` | `reasoning_effort`, default `high` (`OH/llm/llm.py:636`) plus `extended_thinking_budget`, default 200,000 (`:670`) |
| Per-model fit | `thinkingLevelMap` in the model record; unsupported level moves up first, then down (`PI/models.ts:1377`) | snaps to the model's listed efforts (`CL/llms/src/providers/routing/reasoning-options.ts:64`) | feature table by name pattern (`OH/llm/utils/model_features.py:348`); manual budget only for models marked "manual" (`chat_options.py:76`) |
| Token budgets | 1024 / 2048 / 8192 / 16384; xhigh and max count as high (`PI/api/simple-options.ts:85`); at least 1024 kept for the answer | from catalog limits and ratios | budget = min(200,000, max output - 1) |
| Anthropic mapping | adaptive models get an effort word, older get a budget (`PI/api/anthropic-messages.ts:1160`) | same idea, decided by catalog then model ID | LiteLLM translates the word |

### 4.4 Prompt caching

A "cache mark" (breakpoint) tells Anthropic: store everything up to here. A later request with the same bytes pays much less.

| | Pi | Cline | OpenHands |
| --- | --- | --- | --- |
| Anthropic marks | system block, last tool, last block of the last user/system message (`PI/api/anthropic-messages.ts:1425-1448`, `:1876`, `:1733`) | last text of the last `user` message (`ai-sdk.ts:423`) plus a request-level `cacheControl` (`routing/anthropic-compatible.ts:399`). No mark on system or tools found | first (static) system block, and the last part of the last user or tool message (`OH/llm/llm.py:3427`) |
| Other vendors | OpenAI: `prompt_cache_key` = `sessionId` cut to 64 (`openai-completions.ts:751`); Bedrock `cachePoint` (`bedrock-converse-stream.ts:985`, `:1195`); Google: no explicit cache found | Bedrock `cachePoint` on last user or tool message (`routing/bedrock-cache-point.ts:70`); Qwen routes; "sticky session" field | `prompt_cache_key` = conversation ID where accepted (`OH/llm/call_context.py:133`); Gemini left out on purpose |
| Lifetime | default: no `ttl` (vendor default); `cacheRetention: "long"` or `PI_CACHE_RETENTION=long` gives 1h (`anthropic-messages.ts:94`); OpenAI 24h | `ephemeral` only; no `ttl` found (search: `ttl` with cache words in `llms/src`, `shared/src`) | `ephemeral` only on Anthropic (`OH/llm/message.py:210`); OpenAI `24h` by default (`llm.py:661`) |
| Keep-warm | refresh at 90% of TTL with a 1-token request, only if expected saving >= USD 0.05 (`PI/cache-warming.ts:46`, `:83`; scheduler `PIC/cache-warmer.ts:89`) | none found | none found |
| Too small to cache | not handled (not checked) | not handled (not checked) | retries without marks (`llm.py:2142`) |
| Usage report | `input` **excludes** cached; `cacheRead`, `cacheWrite`, `cacheWrite1h` (`PI/types.ts:485`) | `inputTokens` **includes** cache read and write (`ai-sdk.ts:1077-1100`) | `cache_read_tokens`, `cache_write_tokens` (`OH/llm/utils/metrics.py:35`); hit rate guesses which convention applies (`:142`) |

**What a worker must do to share a cache** (our N5):

| Step | Why |
| --- | --- |
| Same model and same reasoning settings for all workers that share | a cache belongs to one model |
| Tool list and system prompt identical byte for byte, same order, no time or ID inside | the cache is a prefix match |
| Global context in the system prompt; journey and screen text in the first user message | Pi joins `content` and `sections` into one system string (`PI/utils/text.ts:15`), so there is only one mark after it |
| Same tool set across worker kinds, or accept one cache per kind | Vendor rule (not from these code bases, check it): Anthropic puts tools before the system prompt in the prefix |
| For OpenAI-type vendors give one shared `prompt_cache_key` | Pi ties it to `sessionId`; override it with `samplingParams` (`PI/types.ts`, merged over named fields) or `onPayload` |
| Keep `sessionId` itself unique per worker | Pi also uses it for Anthropic "message threads" state (`anthropic-messages.ts:749`), headers and sockets |
| Send one request first, start the others after it has begun answering | Vendor behaviour, not from these code bases: check in vendor docs |

OpenHands lets sub-conversations pass the parent's key (`OH/conversation/impl/local_conversation.py:417`).

### 4.5 Retries, limits, timeouts, backup

| | Pi | Cline | OpenHands |
| --- | --- | --- | --- |
| Request layer | **0 retries by default** in the OpenAI, Azure, Anthropic, Google and Codex adapters (`PI/utils/provider-retry.ts:119`, `PI/api/openai-codex-responses.ts:47`); the Mistral adapter has no retry; Bedrock sets no `maxAttempts`, so the AWS SDK default applies (not checked); the classifier helper defaults to 2 (`PI/api/json-request.ts:88`). If set: 408, 409, 429, 5xx; wait 0.5 x 2^n s, max 8 s, up to 25% less by chance (`:75`) | AI SDK `maxRetries` 3, stream retries 3 (`ai-sdk.ts:1017-1018`), and the empty-answer wrapper retries too | 5 attempts, waits from 8 s to 64 s, multiplier 8 (`OH/llm/llm.py:425-428`) |
| Server says "wait" | honoured; above 60 s fails at once (`provider-retry.ts:4`) | honoured by AI SDK (per its comment, `ai-sdk.ts:1009`) | honoured; above 64 s stops retrying (`OH/llm/utils/retry_mixin.py:60`, `:255`) |
| Turn layer | coding agent: 3 retries, 2 s doubling, cap 60 s (`PIC/settings-defaults.ts:18-24`, `PI/utils/retry.ts:209`) | 3 more, 1, 2, 4 s, cap 15 s (`CL/agents/src/agent-runtime.ts:87-91`); skipped if the SDK already used its retries (`error-classification.ts:450`) | the request retry wraps the whole call |
| How "retryable" is decided | long text pattern list; quota and billing errors are not retried (`PI/utils/retry.ts:7`, `:44`, `:333`) | typed errors, then status codes incl. 529 (`error-classification.ts:319`) | LiteLLM exception types; quota exhaustion not retried (`retry_mixin.py`) |
| Empty answer | counted as retryable only by text pattern | 3 attempts, 250 ms apart; network drop before first output waits 2 s, 4 s (`middleware/retry-empty-response.ts:97-101`) | raises `LLMNoResponseError`, retried; temperature 0 is raised to 1 |
| Timeout | SDK default 10 min (`PI/types.ts:209-213`); coding agent HTTP idle 300 s (`PIC/http-dispatcher.ts:4`) | `timeoutMs` passed through; default not checked | 300 s per attempt, 300 s between stream chunks (async only) (`llm.py:438`, `:447`); total on timeouts 2 x 300 s (`retry_mixin.py:34`) |
| Cut-off answer (token limit) | `isRecoverableLength` (`PI/utils/overflow.ts:189`) | nudge "be shorter", up to 3 in a row (`agent-runtime.ts:72`, `:1176`) | accepted as an answer (`llm.py:1946`) |
| Window overflow | ~30 patterns plus silent-overflow checks (`PI/utils/overflow.ts:40`, `:147`); never retried, only compacted | error class plus compaction | mapped error (compaction is elsewhere) |
| Backup model | no backup of its own on errors. It does have Anthropic's server-side refusal fallback, on by default for some models (`PI/api/anthropic-messages.ts:1525-1527`, `pi/packages/ai/catalog/providers/anthropic.ts:11-15`), so another model may answer; an OpenRouter `allow_fallbacks` setting (`PI/providers/compat-schema.ts:68`); and virtual models, where an extension may switch model on a retry (`pi/packages/coding-agent/docs/virtual-models.md:81-84`) | none of our kind found; asks Anthropic's server-side refusal fallback and OpenRouter provider failover (`routing/provider-option-rules.ts:138`, `:169`) | `FallbackStrategy`: ordered list of saved model profiles, per call, primary first again next time (`OH/llm/fallback_strategy.py:35-75`) |
| Shared rate limiter | none found | none found | none found |

### 4.6 Tokens and cost

| | Pi | Cline | OpenHands |
| --- | --- | --- | --- |
| Count before sending | last real usage + 3.5 chars per token for what came after; image = 4,800 chars (`PI/utils/estimate.ts:15`, `:97`) | 3 chars per token (`CL/shared/src/llms/tokens.ts:8`) | chat template or LiteLLM tokenizer; returns 0 on error (`llm.py:3681`) |
| Output cap | window - input - max(4096, 15%) (`simple-options.ts:15-26`) | 32,000 or 30% of model max (`gateway.ts:29`, `:40`) | model max, clamped for Bedrock-type joint windows (`llm.py:3127`) |
| Price | catalog rates, price tiers, 1h cache write = 2 x input price (`PI/models.ts:1337-1362`); floating point | vendor's reported cost first, else catalog; missing write price = 1.25 x input (`ai-sdk.ts:1095`) | vendor header, then reported usage, then LiteLLM price table (`OH/llm/utils/telemetry.py:569-670`) |

### 4.7 Testing without paid calls

| | Pi | Cline | OpenHands |
| --- | --- | --- | --- |
| Fake model | `fauxProvider`: scripted messages or functions, streams in chunks, speed setting, **simulates cache reads and writes** (`PI/providers/faux.ts:248`, `:713`) | not found in `llms` (tests mock the AI SDK) | `TestLLM`: scripted messages and errors (`OH/testing/test_llm.py:62`) |
| Recorded HTTP | none found (search: `cassette`, `vcr`, `nock`, `msw` in `pi/packages/ai`) | VCR: record and replay HTTP, secrets cleaned (`CL/shared/src/vcr.ts:13`, `:321`), 4 files in `CL/llms/src/tests/provider-vcr/` | none found (search: `cassette`, `vcrpy` in `tests/`, `pyproject.toml`) |

## 5. Against our needs

| Need | Pi | Cline | OpenHands | How good, one sentence |
| --- | --- | --- | --- | --- |
| N1 streaming | has | has | has | Pi's event types are the clearest to build a loop on. |
| N2 bad tool arguments, cut-off | has | has | has | Cline repairs most, Pi reports best; take both ideas. |
| N5 caching, token counting | has | partly | has | Pi has more marks and lifetimes; OpenHands alone splits static from changing system text. |
| N6 rate limits, queue | partly | partly | partly | Each handles one request's 429; no queue across workers. |
| N8 any model, reasoning level | has | has | has | All three keep vendor names out of the agent code, Pi with the least magic. |
| N8 backup model | no | no | has | OpenHands' list is the design to copy. |
| N8 retry, backup, then pause | partly | partly | partly | Nobody pauses and saves; that is ours. |
| N9 tokens and cost per step | has | has | has | Pi and OpenHands keep cache fields apart and clean. |
| N16 fake model | has | partly | has | Pi's fake even fakes the cache. |
| N17 keep it small | partly | partly | no | Pi is one package; Cline drags the AI SDK; OpenHands drags LiteLLM and Python. |

Not in this part: N3, N4, N7, N10 to N15.

## 6. What to take

| What | Files | Lines | Verdict | Drags in | Why |
| --- | --- | --- | --- | --- | --- |
| Whole Pi model library | `pi/packages/ai` | 30,861 | **depend** (pin) | `openai`, `@anthropic-ai/sdk`, Google, AWS SDKs, `partial-json`, two Pi packages; Node >= 22.19 (`package.json`) | Saves the hardest wire code |
| Message handover | `PI/api/transform-messages.ts` | 256 | comes with it | Pi types | Makes a backup model safe |
| Fake provider | `PI/providers/faux.ts` | 736 | comes with it | Pi types | Free tests of the whole harness |
| Backup list | `OH/llm/fallback_strategy.py` | 175 | rewrite | none | About 60 lines of TypeScript (estimate) |
| Retry stop rules | `OH/llm/utils/retry_mixin.py` | 305 | idea | tenacity | Timeout budget, "wait too long" stop |
| Empty-answer and early-drop retry | `CL/llms/src/providers/middleware/retry-empty-response.ts` | 480 | rewrite | AI SDK types | A common flake that kills a worker |
| Turn-level repair nudges | `CL/agents/src/agent-runtime.ts` (parts) | ~100 | idea | none | Cut-off and unknown-finish handling |
| JSON repair | `CL/shared/src/parse/json.ts` | 246 | copy if weak models are used | `jsonrepair` | Repairs more than Pi |
| Record and replay | `CL/shared/src/vcr.ts` | 900 | idea | patches HTTP globally | Pi takes a `fetch` option (`PI/types.ts:177`), so ours can be ~80 lines (estimate) |
| Keep-warm maths | `PI/cache-warming.ts`, `PIC/cache-warmer.ts` | 123 + 356 | idea | session hooks | Parallel workers keep it warm themselves; useful during the user's review wait |
| Cline's provider layer | `CL/llms` | 17,682 | leave | AI SDK | Too much patching around a library |
| OpenHands `llm.py` | `OH/llm` | 17,189 | leave | LiteLLM, Python | Wrong language, very large |

## 7. How the best pieces work

### 7.1 Moving a transcript to another model (Pi)

Input: stored messages; each answer records `provider`, `api`, `model`. Run on every request, never change the stored copy.

1. If the target cannot read images, replace each run of images by one note line.
2. "Same model" means all three of provider, api, model are equal.
3. Thinking block: not the same model, drop it. Same model: keep if signed or redacted (even if text is empty), drop if empty and unsigned.
4. Text block: not the same model, keep only the text (strip vendor signatures).
5. Tool call: not the same model, delete the thought signature and rewrite the ID to the target's rule. Remember old ID to new ID and rewrite the matching results.
6. Skip whole answers whose stop reason is `error` or `aborted`.
7. Every tool call must have a result before the next answer or user message. Add `"No result provided"`, `isError: true`, for missing ones. Hold system messages that fall between a call and its results until after them.
8. Anthropic rejects images inside error results: send them after all results of that turn (`splitErrorToolResultImages`, `:31`).

```ts
const isSameModel = msg.provider === model.provider
  && msg.api === model.api && msg.model === model.id;
if (block.type === "thinking") {
  if (!isSameModel) return [];
  if (block.redacted || block.thinkingSignature) return block;
  if (!block.thinking?.trim()) return [];
}
```

### 7.2 Backup model (OpenHands), plus what we add

```
fallback_llms: ["profile-b", "profile-c"]     // ordered names, loaded when first needed
eligible = connection, 502, 503, 429, 500, timeout, empty answer, transient HTTP
never    = an explicit budget refusal
order    = primary retries first, then each backup with its own retries
usage    = booked on the caller's usage ID, so spend stays per role
if all fail: raise the FIRST error
```

- It is per call: the next request starts on the primary again. For us that means a cache miss on each flip.
- Our change: make the switch **sticky for one worker** until its screen ends (requirement 16: switch between screens).
- Our change: after the last backup, write state and pause the build.
- Quota or billing errors: do not retry, go straight to backup.

### 7.3 Tool arguments: never guess a finished value

- While streaming: parse leniently, for progress display only.
- At the end, once: `JSON.parse`; on failure escape raw control characters and bad backslashes, parse again.
- Still bad, or not an object: `arguments = {}`, `argumentsError = reason + "Received arguments:" + raw text`. Tool validation throws it, so the model sees its own broken text.
- Then validate against the schema with type coercion, on a copy.
- If adding stronger repair (Cline): **first check for an unterminated string.** If there is one, the answer was cut off; closing the quote would write half a file (`CL/shared/src/parse/json.ts:83`).

### 7.4 Retry that does not multiply

- Pick one owner per failure. Cline: request-start failures belong to the SDK; if it gives up, the turn layer must not retry the same thing again.
- Turn-level retry only if the failed attempt produced no text, image or tool call (reasoning alone is fine). Otherwise tools could run twice.
- Sleeps must stop on cancel. SDK timers ignore the cancel signal, which is why Pi turns SDK retries off and sleeps itself.
- Stop instead of sleeping when the server asks for more than 60 s.
- With timeouts: stop after total time >= 2 x one timeout, or a slow model costs 5 x 300 s.

### 7.5 Cache marks and warming

- Three marks: end of tools, end of system, end of the last message. The third moves forward each turn.
- Keep a blank trailing block from losing the mark: move it to the block before (`OH/llm/message.py:386`).
- Warming: replay the last request with `maxTokens: 1`, no retries, not stored as conversation state. Delay = min(0.9 x TTL, TTL - 10 s). Stop after 60 min while running, 30 min idle.
- Warm only if `p x (miss cost - hit cost) - warm cost >= USD 0.05`; `p` is 1 while running, 0.15 idle.
- Do not replay requests of older Anthropic models with a thinking budget: the budget depends on `maxTokens`, so the replay misses (`PI/cache-warming.ts:69`).

### 7.6 Fake model that reports usage

- A queue of scripted answers or functions `(context, options, state, model) => answer`.
- Simulated cache: per `sessionId`, compare the new prompt with the last one; the common prefix is `cacheRead`, the rest `cacheWrite` (tokens = chars / 4).
- This lets a test assert that workers really send an identical prefix. The fake keys it by `sessionId`, so a cross-worker test must reuse one ID or compare payloads through `onPayload`.

## 8. Verdict: depend, copy, or write our own

Where the harness lives is still open (requirement 22). This assumes a separate TypeScript project. This repository forbids agent loops and lets only its gateway import vendor libraries.

| Option | For | Against |
| --- | --- | --- |
| **A. Depend on `pi-ai` 1.12.0** behind our own `ModelClient` | MIT; handover, caching, streaming, cost and fake model done; small surface to call | Changes fast: 1.5.0 (2026-11-02) to 1.12.0 (2026-12-25), with "Breaking Changes" sections in several releases (`pi/packages/ai/CHANGELOG.md`); installs vendor SDKs we may never use |
| B. Depend on the AI SDK (`ai` ^7) directly | Big ecosystem | Cline shows how much is left to write: cache routing, reasoning rules, empty-answer retry, repair. The AI SDK itself was not studied |
| C. Own layer on `openai` and `@anthropic-ai/sdk` | Full control, fewest dependencies | Pi's Anthropic and chat adapters alone are 3,600 lines; we would relearn each quirk by paying for it |
| D. `openhands-sdk` / LiteLLM | Most vendors, backup built in | Forces Python; `litellm` pinned to one minor version (`openhands-sdk/openhands-sdk/pyproject.toml:20`) |

**My pick: A.** Rules that make it safe:

1. Exact version pin. Upgrade on purpose, with the changelog read.
2. Only one file of ours imports `pi-ai`. It owns: the job settings file (model, reasoning, backup per job), retry numbers, backup and pause, a rate queue, the spend log.
3. Always set `maxRetries` (or retry ourselves). The default is zero.
4. Use API keys, not subscription logins. With an OAuth token the Anthropic adapter adds a Claude Code identity text and renames tools (`PI/api/anthropic-messages.ts:1425`, `claudeCodeToolNames`).
5. Keep our own golden tests with the fake model and a few recorded answers per vendor, run before each upgrade.
6. If upgrades hurt, copy the package at the pinned version into our tree (MIT, keep the notice).

The owner decides.

## 9. Weak spots and traps

| Where | Trap | What we do |
| --- | --- | --- |
| Pi | Type comments say SDK clients default to 2 retries (`PI/types.ts:215-218`), but the main chat adapters retry 0 times unless told (Bedrock keeps the AWS SDK default) | set it explicitly |
| Pi | Retry and overflow detection are long lists of error message texts | expect misses with new vendors; treat unknown errors as retry once, then backup |
| Pi | `sessionId` means cache key, thread state, routing header and socket pool at once | separate our worker ID from the cache key |
| Pi | Message threads are a server-side state, on by default for `api.anthropic.com` | decide per job; turn off with `compat.supportsMessageThreads` if debugging suffers |
| Pi | New or custom models need correct `compat` flags (many) and catalog prices, or behaviour silently differs | one smoke test per configured model |
| Pi | Money is floating point | convert to integer micro-dollars in our log |
| Cline | No same-model filter on reasoning was found; a backup switch may send foreign signatures | do not copy this path |
| Cline | Anthropic path has no mark on system or tools | place our own |
| Cline | Retries in four layers (SDK request, SDK stream, empty-answer wrapper, agent turn); only the turn layer is guarded; worst case not measured | one owner per failure |
| OpenHands | Capability by model-name pattern (`model_features.py:218-285`); a new model gets wrong defaults until listed | use explicit settings per model |
| OpenHands | Defaults assume one user waiting: 8 to 64 s sleeps, 24h cache, effort `high`, thinking budget 200,000 | set all per job |
| OpenHands | Fallback raises the primary's error; backup errors only go to the log (`OH/llm/fallback_strategy.py`) | log every attempt |
| All | No limit across parallel workers: 6 workers hit 429 together and sleep together | a shared queue with jitter, reading rate headers (`onResponse`, `PI/types.ts`) |
| All | A backup loses the cache and, on a new vendor, the hidden reasoning | switch at screen borders |

## 10. Not read, not checked

- Vendor behaviour (cache lifetimes, minimum sizes, warm-first timing, prefix order) was not checked against vendor docs.
- The AI SDK and LiteLLM source. What `litellm.modify_params` changes. Tenacity's exact wait formula.
- Pi: generated catalogs, image and classifier APIs, OAuth, Google, Mistral, Bedrock and Codex adapters beyond searches, `pi-messages`, telemetry, `virtual-models.ts`.
- Cline: `builtins.ts`, `compat.ts`, `model-facts.ts`, `split-tool-images.ts`, Dify and community vendors, how core stores messages across a model switch.
- OpenHands: the Responses transport, `decision.py`, subscription auth, image inlining, profile stores, `non_native_fc.py` details, the random router. Routers were only skimmed (a base class picks a sub-model per call; the multimodal one sends image turns to the primary model).
- No code was run. All numbers come from reading.
