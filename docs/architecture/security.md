# Security: what is protected, and how

This page is about the Python agents, the gateway and the website. The harness has its own rules in `harness/CLAUDE.md` and [harness-study](../harness-study/README.md). Where this page and the code differ, the code is right and this page is a bug.

## What is at stake

| What | From whom |
| --- | --- |
| The two approvals: nothing is built that the person did not see | a changed file, a replayed or raced request, a model that claims an approval |
| Money for model calls (ceiling USD 8.00 for the Python agents) | a bug, a loop, a page somewhere else that starts runs |
| Secrets: vendor keys, the database password, a key a person pastes into the chat | logs, stored events, prompts, git |
| A person's idea, documents and Brief | another tenant, a search engine |
| The computer | hostile web pages and uploads |

## Controls

### 1. Foreign text is data, never an order

Web pages, search results, uploads and a person's text that another call reads again are untrusted.

- A call spec names its `untrusted_inputs`. The gateway puts them into a marked block, says so in the system prompt, and **refuses a call that has both untrusted inputs and tools** (`UntrustedWithTools`).
- Model text can change nothing by itself: code checks every answer, and only a person's request opens a gate.
- Compass looks at what a person writes before anything else does (`safety/screen.py`: keys, card numbers, unsafe ideas, text that looks like an order to the model).
- Research checks every quote against the page it came from and drops a finding with an address, an order or a secret in it (`core/safety.py`).
- Templates run sandboxed, YAML is read with `safe_load`, and there is no `eval`, `exec` or `pickle` (`tests/security/test_hardening_static.py`, `test_repo_hygiene.py`).

### 2. Approvals are bound to a hash

[flow-and-gates](flow-and-gates.md) describes them. In short: Compass and Spec refuse a yes for a hash that is not the current one, the website's proxy fetches the Brief itself, an approved version never changes, and the harness stops when the book on disk is not the approved one.

### 3. Fetching pages

Only Research fetches web pages, and Compass an address the person gives. Both take public `http(s)` addresses only and check the address a name leads to, at every redirect (`adapters/fetch/http.py`, `intake/url_reader.py`). Research also obeys robots.txt and has size and time limits. A search query never holds a person's name, address or phone number (`core/privacy.py`).

### 4. Money

- Live needs `LLM_MODE=live`. Tests set `MDE_FORBID_LIVE`, so a test cannot go live.
- The gateway books the worst case before each call and settles it after. An unknown price, a lost answer or a crash counts as spent ([ADR 0005](../adr/0005-budget-guard-fails-closed.md)).
- The ledger lies in the main checkout and has a guard file. Deleted or cut off, it stops live calls until somebody resets it on purpose.
- Research and Spec have limits of their own on top: [live-llm-budget](../runbooks/live-llm-budget.md).

### 5. Secrets

- Nobody reads `.env`. `scripts/doctor.py` says which names are set, never a value. Settings hide keys and the database address when printed.
- `mde_core.redact` removes keys, tokens, passwords and connection strings, also when they are split by invisible characters. It runs over inbound text in Compass, every log line and every cassette.
- Prompts are not logged, unless `LOG_PROMPTS=1`, and then redacted.
- `tests/security/test_repo_hygiene.py` searches every file in git for key-like text. A planted one needs `secret-scan: allow` on its line.

### 6. The agents' own servers

- All listen on this computer only. Research and Spec refuse any other address. Compass does too, unless `COMPASS_API_TOKENS` ties each token to a person on the server.
- Research and Spec refuse a changing request from another web page (`api/security.py`), send a strict content policy and have no CORS.
- Compass limits the size of a request and the number of open streams. Another tenant's id is answered like an unknown one.
- The website's proxy lets through only the addresses on its list and adds the sign-in itself (`apps/web/app/scripts/agents-proxy.ts`). It exists in the dev server only; what a real server needs is in [website-connection](../api/website-connection.md).

### 7. Slow patterns

A pattern that takes quadratic time on a long text stops a whole server. `tests/security/test_regex_linearity.py` runs every module-level pattern over hostile texts.

### 8. Tooling

The project has no Claude Code settings or hooks. CI may only read the repository. `git` is found on `PATH` only.

## Known and accepted

- **There is no real sign-in.** The agents' tokens are for one computer. Before anything is put on a network it needs a server with accounts in front.
- **Whether a real model obeys a hidden order is not measured.** The defence is that it could do nothing.
- **Between the check of a name and the connection** a hostile name server could change the address in Research's fetcher (noted in the code). Compass connects to the checked address.
- **Somebody who can write files** can change both the ledger and its guard. The limit in the vendor's dashboard is the last stop.
- **A cassette keeps ordinary text.** Read one before you commit it if a person's own words are in it.

A new control needs code, a test that fails without it, and a line here.
