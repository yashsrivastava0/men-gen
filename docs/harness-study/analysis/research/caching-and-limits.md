# Prompt caching, rate limits and output limits, by vendor

Read on 2026-12-26 from each vendor's own documentation. Marks: **[primary]** the vendor's page, **[third party]** another source (none used), **[my inference]** my own reading, not stated by the vendor. "not found" means I did not find it, not that it does not exist. Numbers change often; keep them in settings, never in code.

## The one thing that changes the design

"Start one worker slightly earlier" is enough only on Anthropic, where the entry is usable once the first response has begun. Qwen says to wait until the first request has completed. DeepSeek stores a shared start only after it has seen it shared. OpenAI, Gemini, Kimi and GLM do not say. So the warm-up must be a per-vendor setting, checked against the cached-token count. [my inference, from table 1b]

## 1a. Caching: how, size, lifetime, price

| Vendor | How it is switched on, marks | Minimum | Lifetime | Write / read price (x normal input) | Source |
| --- | --- | --- | --- | --- | --- |
| Anthropic | Opt-in `cache_control`; up to 4 marks; a read looks back at most 20 blocks | 512 to 4,096 tokens by model (Opus 5.6, Sonnet 5.6, Haiku 5.5: 512; Haiku 4.5: 4,096); below it, silently not cached | 5 min, renewed on use, counted from request start; or 1 h | Write 1.25 (5 min), 2 (1 h). Read 0.1; 0.05 on Opus 5.5/5.6, Sonnet 5.5/5.6 | [primary] [caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) |
| OpenAI | Automatic; GPT-5.6+ also explicit marks (`prompt_cache_breakpoint`), up to 4 writes per request | 1,024 (GPT-5.6+) | GPT-5.6+: at least `30m` or `12h`. Older: 5 to 10 min idle (up to 1 h) or `24h` | GPT-5.6+: write 1.25 (30m), 2.5 (12h); read 0.1, or 0.05 on several GPT-6.x. Older: no write fee | [primary] [caching](https://developers.openai.com/api/docs/guides/prompt-caching) |
| Gemini | Implicit, on by default (2.5+), no marks. Explicit cache objects on 2.5 and 3 only, not Gemini 4 | 4,096 (Gemini 4 and 3.x listed); 2.5 not confirmed | Implicit: best effort, up to 24 h, no guarantee | Read 0.05 (Gemini 4), 0.1 (3.x). No write fee today; from 2027-01-12 Gemini 4 writes cost 1.25 with a 5 min minimum | [primary] [caching](https://ai.google.dev/gemini-api/docs/generate-content/caching); Google Cloud lists other minimums [primary] [cloud](https://docs.cloud.google.com/gemini/platform/models/capabilities/context-caching) |
| DeepSeek | Automatic disk cache, no marks | not found | "a few hours to a few days", best effort | No write fee listed; hit 0.02 (flash), 0.033 (pro) | [primary] [cache](https://api-docs.deepseek.com/guides/kv_cache/), [prices](https://api-docs.deepseek.com/quick_start/pricing/) |
| Qwen (Model Studio) | Explicit `cache_control`, up to 4 marks, 20 blocks look-back; else implicit (cannot be turned off). One or the other per request | 1,024 | Explicit 5 min, renewed on hit (Qwen4: 5m or 1h). Implicit: unfixed | Explicit: write about 1.25, read about 0.1. Implicit: read about 0.2. Several models differ | [primary] [cache](https://help.aliyun.com/en/model-studio/context-cache), [Qwen4](https://help.aliyun.com/en/model-studio/explicit-cache-qwen4) |
| Kimi | Automatic; OpenAI format `prompt_cache_options` (mode `implicit` only), Anthropic format top-level `cache_control` | not found (stored in blocks; a part block is not cached) | `5m` (default) or `1h`, fixed at first write; the two do not share entries | K3.1 Pro: write 1.0 (5m), 2.0 (1h); read 0.1 | [primary] [caching](https://platform.kimi.ai/docs/guide/context-caching) |
| GLM (Z.ai) | Automatic, no marks | not found | not found ("reasonable time limits") | No write fee listed, storage free for a limited time; read about 0.2 | [primary] [cache](https://docs.z.ai/guides/capabilities/cache), [prices](https://docs.z.ai/guides/overview/pricing) |

## 1b. What counts as the same start, and when a parallel request can use it

| Vendor | Order and match | Usable by a second request | Source |
| --- | --- | --- | --- |
| Anthropic | tools, then system, then messages; 100% identical | "only after the first response starts". `max_tokens: 0` pre-warms (not with streaming, forced tool choice or thinking `enabled`) | [primary] [caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) |
| OpenAI | Developer messages, tool definitions, history. Implicit mode alone does not isolate a shorter shared start; put an explicit mark at its end. GPT-6.2+ moves top-level `instructions` after `input`, uncached | not found. `prompt_cache_options.prewarm: true` writes with no output; send real requests once it completes | [primary] [caching](https://developers.openai.com/api/docs/guides/prompt-caching) |
| Gemini 4 | Model settings (thinking first, output format, server tools), tools, system, contents. Last 2,050 or more tokens of each request are never cached | not found; "close together in time" | [primary] [caching](https://ai.google.dev/gemini-api/docs/generate-content/caching) |
| DeepSeek | Must fully match a stored unit. Units are stored at end of input, end of output, at detected shared starts and at intervals. Two requests sharing only a start miss; a third can hit | "takes seconds" | [primary] [cache](https://api-docs.deepseek.com/guides/kv_cache/) |
| Qwen | Tools are counted as part of the system message; tool order and field order must match | Explicit: created after the response is generated; "wait for the creation request to complete" | [primary] [cache](https://help.aliyun.com/en/model-studio/context-cache) |
| Kimi | Start of request; stable system, tools and reference material first | not found | [primary] [caching](https://platform.kimi.ai/docs/guide/context-caching) |
| GLM | Order not found; "identical or highly similar" content | not found | [primary] [cache](https://docs.z.ai/guides/capabilities/cache) |

**Anthropic-style (compatible) endpoints differ.** DeepSeek ignores `cache_control` everywhere [primary] [compat](https://api-docs.deepseek.com/guides/anthropic_api/). Kimi obeys only the top-level one and ignores block marks [primary] [caching](https://platform.kimi.ai/docs/guide/context-caching). Qwen accepts block marks [primary] [Qwen4](https://help.aliyun.com/en/model-studio/explicit-cache-qwen4). GLM: not checked.

## 2. Cache keys and routing across parallel requests

| Vendor | Key and routing | Source |
| --- | --- | --- |
| OpenAI | Cache lives on single machines; above 15 requests per minute may overflow to another. Before GPT-5.6: stable `prompt_cache_key`, about 15 per minute per key. GPT-5.6+: routing is automatic; different keys stop reuse, so use one key or none | [primary] [caching](https://developers.openai.com/api/docs/guides/prompt-caching) |
| Anthropic | No routing key found; isolated per organization and workspace | [primary] [caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) |
| Gemini | No key found; isolated per project | [primary] [caching](https://ai.google.dev/gemini-api/docs/generate-content/caching) |
| DeepSeek | `user_id` isolates the cache, so all workers send the same value or none | [primary] [limits](https://api-docs.deepseek.com/quick_start/rate_limit/) |
| Qwen | Isolated per account and per model; no key found | [primary] [cache](https://help.aliyun.com/en/model-studio/context-cache) |
| Kimi / GLM | Kimi: isolated per organization. Routing key: not found for either | [primary] [caching](https://platform.kimi.ai/docs/guide/context-caching) |

## 3a. Rate limits: what is counted and what is reported

| Vendor | Limited | Do cached tokens count | Headers, retry-after | Source |
| --- | --- | --- | --- | --- |
| Anthropic | Requests, input and output tokens per minute, per model class. Sharp ramps can 429 under the limit. Output cap does not count | Cache reads no; cache writes yes | `anthropic-ratelimit-*-{limit,remaining,reset}`, `retry-after` | [primary] [limits](https://platform.claude.com/docs/en/api/rate-limits) |
| OpenAI | Requests and tokens per minute and day, per org and project. A too-high output cap can cause limit errors | Yes | `x-ratelimit-*`, `Retry-After`, `retry-after-ms`, `x-should-retry` | [primary] [limits](https://developers.openai.com/api/docs/guides/rate-limits) |
| Gemini | Requests, input tokens per minute, requests per day, spend per 10 min; per project | Yes, 1:1 (spend limit: at the discount) | not found | [primary] [limits](https://ai.google.dev/gemini-api/docs/rate-limits) |
| DeepSeek | Concurrency only, per account (flash 2,500; pro 500) | does not apply | not found | [primary] [limits](https://api-docs.deepseek.com/quick_start/rate_limit/) |
| Qwen | Requests and tokens per minute, per account and model; some models also enforce per second. Some limits are soft | not found | not found | [primary] [limits](https://www.alibabacloud.com/help/en/model-studio/rate-limit) |
| Kimi | Concurrency, RPM, TPM, TPD; per user, shared across models. TPM is charged as input plus `max_completion_tokens`, not real output. $10 tier: 15 concurrent, 100 RPM | not stated (likely yes [my inference]) | `Retry-After` on overload | [primary] [rules](https://platform.kimi.ai/docs/introduction), [tiers](https://platform.kimi.ai/docs/pricing/limits), [errors](https://platform.kimi.ai/docs/api/errors) |
| GLM | Dimensions for pay-as-you-go: not found | not found | not found | [primary] [errors](https://docs.z.ai/api-reference/api-code) |

## 3b. Errors and what the vendor says to do

| Vendor | Signals | Action | Source |
| --- | --- | --- | --- |
| Anthropic | 429 `rate_limit_error`, `ramp_limit_exceeded`, spend-cap 429 (no retry-after); 529 `overloaded_error`; 500, 504; errors can arrive mid-stream after 200 | Honor `retry-after`, else back off; raise traffic gradually | [primary] [errors](https://platform.claude.com/docs/en/api/errors) |
| OpenAI | 429 `rate_limit_exceeded`, `slow_down`; 503 `server_is_overloaded`; billing problems are also 429 | Check `error.code`; honor `Retry-After`; never retry billing codes; failed requests count toward limits | [primary] [limits](https://developers.openai.com/api/docs/guides/rate-limits) |
| Gemini | 429 `RESOURCE_EXHAUSTED`, 503 `UNAVAILABLE` | Exponential backoff with jitter; retry only 429, 408, 5xx | [primary] [help](https://ai.google.dev/gemini-api/docs/troubleshooting) |
| DeepSeek | 429, 500, 503; 402 no balance; closes if not started in 10 min | Wait briefly and retry 500/503 | [primary] [codes](https://api-docs.deepseek.com/quick_start/error_codes/) |
| Qwen | `limit_requests`; `insufficient_quota` (here it means tokens per minute, not money); `limit_burst_rate`; "Too many requests" (their capacity) | Smooth the send rate; retry later | [primary] [codes](https://help.aliyun.com/en/model-studio/error-code) |
| Kimi | 429 `engine_overloaded_error`, `rate_limit_reached_error`, `exceeded_current_quota_error` (money) | By `error.type`: wait, cut concurrency, or top up | [primary] [errors](https://platform.kimi.ai/docs/api/errors) |
| GLM | 429 1302 rate, 1305 overloaded, 1113 balance, 1308/1310/1316+ quota with reset time | Retry 1302/1305; stop on balance and quota [my inference] | [primary] [errors](https://docs.z.ai/api-reference/api-code) |

## 4. What breaks a cache mid-run

| Change | Effect | Source |
| --- | --- | --- |
| Tools added, removed, edited, reordered | Anthropic: whole cache. Gemini: system and history. OpenAI and Qwen: any difference breaks it | [primary] [A](https://platform.claude.com/docs/en/build-with-claude/prompt-caching), [G](https://ai.google.dev/gemini-api/docs/generate-content/caching), [O](https://developers.openai.com/api/docs/guides/prompt-caching), [Q](https://help.aliyun.com/en/model-studio/context-cache) |
| Restricting tools without removing them | OpenAI `allowed_tools` or `tool_choice: none` keeps the cache. Anthropic `tool_choice` change breaks the messages part only | [primary] [O](https://developers.openai.com/api/docs/guides/prompt-caching), [A](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) |
| Thinking or effort | Anthropic: varies by model, plan as if all is lost. Gemini `thinking_level`: all lost. OpenAI `reasoning.effort`: breaks; GPT-6+ can append `configuration_update` instead | [primary] [A](https://platform.claude.com/docs/en/build-with-claude/thinking/reference/context-and-caching), [G](https://ai.google.dev/gemini-api/docs/generate-content/caching), [O](https://developers.openai.com/api/docs/guides/prompt-caching) |
| Model, output format, verbosity, service tier, compaction | OpenAI: each breaks it. Qwen: no sharing across models | [primary] [O](https://developers.openai.com/api/docs/guides/prompt-caching), [Q](https://help.aliyun.com/en/model-studio/context-cache) |
| Images added or removed | Anthropic: messages part only; tools and system survive | [primary] [A](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) |
| System message appended mid-run | Anthropic keeps the earlier cache (Opus 4.8/5.x, Sonnet 5.5/5.6, Haiku 5.5, Fable 5.x; not Sonnet 5). OpenAI: append developer messages | [primary] [A](https://platform.claude.com/docs/en/build-with-claude/mid-conversation-system-messages), [O](https://developers.openai.com/api/docs/guides/prompt-caching) |
| Editing earlier messages or reasoning blocks | Breaks from that point (Anthropic can also return 400). GLM: `reasoning_content` must go back unchanged | [primary] [A](https://platform.claude.com/docs/en/api/errors), [GLM](https://docs.z.ai/guides/capabilities/thinking-mode) |
| Timestamps or random IDs near the start | Every later token misses | [primary] [Kimi](https://platform.kimi.ai/docs/guide/context-caching), [G](https://ai.google.dev/gemini-api/docs/generate-content/caching) |

## 5. Long outputs and what a cut-off looks like

| Vendor (model checked) | Max output | Cut-off signal | Source |
| --- | --- | --- | --- |
| Anthropic (Opus, Sonnet, Haiku 5.x) | 128K (Haiku 4.5: 64K) | `stop_reason: max_tokens`, `model_context_window_exceeded`; a cut tool call is incomplete | [primary] [models](https://platform.claude.com/docs/en/models/overview), [stop](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons) |
| OpenAI (gpt-6.1-sol) | 128,000 | `status: incomplete`, reason `max_output_tokens`; may show no text at all (spent on reasoning) | [primary] [model](https://developers.openai.com/api/docs/models/gpt-6.1-sol), [reasoning](https://developers.openai.com/api/docs/guides/reasoning) |
| Gemini (4 Carbon) | 65,536 (more with "long decode") | `finishReason: MAX_TOKENS` | [primary] [model](https://ai.google.dev/gemini-api/docs/models/gemini-4-carbon), [API](https://ai.google.dev/api/generate-content) |
| DeepSeek | 384K; unset cap is 8K, or 64K with thinking | `finish_reason: length`; also `insufficient_system_resource`, `aborted` | [primary] [prices](https://api-docs.deepseek.com/quick_start/pricing/), [API](https://api-docs.deepseek.com/api/create-chat-completion/) |
| Qwen (3.8 Max) | 131,072 | `finish_reason: length` | [primary] [model](https://www.alibabacloud.com/help/en/model-studio/qwen3-8-max), [API](https://www.alibabacloud.com/help/en/model-studio/qwen-api-via-openai-chat-completions) |
| Kimi (K3) | cap defaults to 131,072; highest not found | `finish_reason: length` | [primary] [help](https://platform.kimi.ai/docs/guide/troubleshooting) |
| GLM (5.4) | 131,072; default 65,536 | `length`, `model_context_window_exceeded`, `sensitive`, `network_error` | [primary] [API](https://docs.z.ai/api-reference/llm/chat-completion), [params](https://docs.z.ai/guides/overview/concept-param) |

## Rules for the context builder [all my inference from the tables]

1. One shared start, byte-identical for every worker: tool list, then global context in the system prompt (OpenAI: first developer message, never `instructions`). No time, ID, worker name or per-worker path in it.
2. Freeze for the whole run: model, tools and their order, thinking/effort, output format, service tier, cache lifetime, cache key or `user_id`.
3. Never drop a tool to restrict a worker; use `allowed_tools` or `tool_choice`, or refuse in code.
4. Order: shared, then journey, then screen. Screenshots and everything that varies go after the shared part.
5. Append only. Never edit earlier messages; return reasoning blocks unchanged.
6. Where marks exist (Anthropic, OpenAI 5.6+, Qwen), mark the end of the shared part, then of the journey part; keep one moving mark for the chat.
7. Keep the shared part above 4,096 tokens, or expect no cache on some models.
8. One small adapter per vendor and endpoint owns marks, lifetime field and key. Never assume a compatible endpoint obeys a mark.

## Rules for the scheduler [all my inference from the tables]

1. Warm, then fan out: one request first. Release the others on its first token (Anthropic) or on completion (Qwen, and the default for unknown vendors). DeepSeek may need two warm requests with different endings. Stagger starts by a few seconds.
2. Read cached tokens on every reply. If the second worker reads zero, log a cache fault; do not stop the build.
3. One shared limiter per vendor and model (Kimi: per account). Count cached tokens in the budget everywhere except Anthropic; for Kimi count input plus the output cap. Use headers where they exist, else count locally and lower concurrency on each 429.
4. Set an output cap per job, not the model maximum (Kimi and OpenAI limits feel it).
5. One owner of retries (turn SDK retries off): `retry-after` first, else backoff with jitter. Money and quota codes pause the run and keep all work. Decide by vendor error code, not HTTP status alone.
6. A cut-off is not success: never run a cut tool call; retry with a higher cap or ask for the file in parts. A stream that ends early is a failed turn.
7. On Anthropic, if no worker may touch the shared part for 5 minutes, use the 1 h lifetime. After a pause or resume, warm again.
8. With 4 to 8 workers, OpenAI will pass 15 requests per minute, so some misses are normal; measure the hit rate before tuning.

Not checked: live behaviour (no API call was made), GLM's compatible endpoint, per-tier numbers beyond those shown.
