---
paths:
  - "agents/*/src/**/calls/**"
  - "agents/spec/src/mde_spec_agent/lanes/**"
  - "agents/**/*.jinja"
  - "docs/prompts/**"
---

# Model calls and prompts

- One job for each call. Every call is a versioned `CallSpec` inside its agent ([ADR 0014](../../adr/0014-call-spec-registration-from-agent-packages.md)); how to add one: [add-llm-call](../skills/add-llm-call/SKILL.md).
- **Raise `version`** when a template, an input or output model or a schema changes.
- Every call has a **mock handler** (same input, same valid answer, no network) and a **fallback** in code.
- Prompt text lives in `.jinja` files, never in Python.
- Text from the web, an upload or an earlier message goes into `untrusted_inputs`. Such a call **has no tools**; the gateway refuses it otherwise.
- Set `max_output_tokens`. Thinking counts towards it.
- Give a call only what it needs, never a whole talk or book.
- The descriptions of the answer's fields are part of the prompt: short, concrete, with the allowed values. No open objects, no deep nesting.
- No vendor and no model name, in a prompt or in code that reads the answer (rule 14).
- Code checks the answer. What it finds goes back once with the exact fault.
- A changed prompt is measured before and after ([eval-plan](../../evals/eval-plan.md)).
