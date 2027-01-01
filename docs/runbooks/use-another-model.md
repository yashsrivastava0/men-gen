# Runbook: use another model

Each of the four agents (Compass, Research, Spec, Verify) can use a model of any maker. It is a setting, never a code change.
The harness (part 5) chooses its models its own way: [harness/README.md](../../harness/README.md#choosing-the-model).

## Three steps

1. Put the key of the maker in `.env` (names in the table below). One is enough.
2. Name the model, in `.env` or in front of the command:

   ```bash
   LLM_MODE=live MODEL_ROUTES=claude-haiku-5-5 just flow              # every agent
   LLM_MODE=live COMPASS_MODEL_ROUTES=claude-haiku-5-5 just flow compass   # Compass alone
   ```

3. Look before you pay. This makes no call, and shows a key only as there or missing:

   ```bash
   just doctor
   ```

Without `LLM_MODE=live` everything stays practice: free, no key, no real model.

## The makers

| Maker | Key | A model to name |
| --- | --- | --- |
| Anthropic (Claude) | `ANTHROPIC_API_KEY` | `claude-haiku-5-5`, `claude-sonnet-5-5`, `claude-opus-5-5` |
| OpenAI (GPT) | `OPENAI_API_KEY` | `gpt-6-luna` |
| Google (Gemini) | `GEMINI_API_KEY` | `gemini-3.5-flash-lite`, `gemini-3.8-flash` |
| Meta (Muse) | `META_API_KEY` | `muse-ember-1.1`, `muse-spark-1.3`, `muse-wonder-1.0` |
| any maker, through OpenRouter | `OPENROUTER_API_KEY` | `meta-llama/llama-4-maverick`, `qwen/qwen4-max`, `deepseek/deepseek-v4-pro`, `mistralai/mistral-large-4-0` |

A name with a `/` is an OpenRouter model. Llama is there; Meta's own service has only the Muse models. All models with their
prices: `packages/llm-gateway/src/mde_llm_gateway/pricing.yaml`.

## One agent alone

| Agent | Setting | Command |
| --- | --- | --- |
| Compass | `COMPASS_MODEL_ROUTES` | `just flow compass` |
| Research | `RESEARCH_MODEL_ROUTES` | `just flow research` |
| Spec | `SPEC_MODEL_ROUTES` | `just flow spec` |
| Verify | `VERIFY_MODEL_ROUTES` | `just flow verify <book>` |

`MODEL_ROUTES` counts for every agent that has no setting of its own. Without that one too, the model is `OPENAI_MODEL`.

```bash
LLM_MODE=live RESEARCH_MODEL_ROUTES=gemini-3.5-flash-lite just flow research
LLM_MODE=live VERIFY_MODEL_ROUTES=meta-llama/llama-4-maverick just flow verify <book>
```

**Spec runs Verify's checks inside itself**, with Verify's models. So with Spec on Claude and nothing set for Verify, the checks
still ask for the model of `MODEL_ROUTES`, and its key. Set both:

```bash
LLM_MODE=live SPEC_MODEL_ROUTES=claude-sonnet-5-5 VERIFY_MODEL_ROUTES=claude-haiku-5-5 just flow spec
```

A Verify of another maker than Spec gives a real second opinion.

## A cheap and a good model together

Every call is of one of three kinds: `fast` (small), `standard` (most of the work) and `deep` (few and hard). Each can have its
own model, also of different makers:

```bash
SPEC_MODEL_ROUTES=fast=claude-haiku-5-5,standard=claude-sonnet-5-5,deep=gemini-3.8-flash
```

A kind that is left out follows `MODEL_ROUTES`.

## A model that is not in the list

It is refused before the first call, because the spending limit needs its price. The message shows the lines to add.

- **OpenRouter:** no file to change. Take the price from the model's page on openrouter.ai, USD per million tokens in and out:

  ```bash
  OPENROUTER_PRICES=maker/model=1.25/3.75
  SPEC_MODEL_ROUTES=maker/model
  ```

  The price is also the most we agree to pay: OpenRouter refuses a call that only dearer hosts could answer. Many hosts sell one
  model at different prices, so a slightly higher number gives you more of them.
- **The other makers:** five lines in `pricing.yaml`, as the message shows them.

Choose a model that can write long answers (Spec asks for up to 32,000 tokens, the others for up to 12,000) and follow a JSON
form. Small models fail more often; the
agent then repairs the answer once or uses its plain fallback, and `just trace` shows it.

**Free models** (names ending in `:free`) are not in the list on purpose: their hosts may keep what they are sent, and they
allow few calls a day. For a test with made-up content: `OPENROUTER_PRICES=maker/model:free=0/0`.

## When it says no

| Message | Do |
| --- | --- |
| `..._API_KEY is not set; live mode needs it (route fast uses ...)` | add that key, or name a model of a maker whose key you have |
| `for Verify: ..._API_KEY ...` | set `VERIFY_MODEL_ROUTES` too |
| no price for a model | add the lines from the message |
| 404 from OpenRouter | the name is wrong, or the settings of your OpenRouter account allow no host of that model |
| 503 from OpenRouter | no host at our price (raise it in `OPENROUTER_PRICES`), or all are busy (wait) |
| 402 | the account at the maker is empty |

`LLM_MODE=live uv run python scripts/doctor.py --live` asks each maker (not Google) whether your key may use the model. It costs
nothing.

How it works inside: [llm-gateway](../architecture/llm-gateway.md). What a live run may cost: [live-llm-budget](live-llm-budget.md).
