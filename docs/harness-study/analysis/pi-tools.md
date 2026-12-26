# Pi: tools, hooks, skills, MCP, extensions and codemode

Read at commit 9980760 (version 1.12.0): `packages/coding-agent/src/core/tools`, `core/extensions` (parts), `core/skills.ts`, the extension examples, `packages/mcp`, `codemode`, `schema`. Nothing was run; every "it does X" comes from reading code.

Paths below are from the `harness-references` folder. `CA` = `pi/packages/coding-agent`, `tools/` = `pi/packages/coding-agent/src/core/tools/`.

## 1. In short

- Pi ships 8 tools: read, write, edit, bash, powershell, grep, find, ls. Only read, bash, edit and write are on by default.
- The edit, read and truncation code is the best part. It is small, careful about files and worth copying.
- Each file tool takes an "operations" object (its file system), so we can guard or sandbox writes without forking the tool.
- A `tool_call` hook can block or change any call. That is enough for a folder guard on the file tools. It cannot see what a `bash` command writes.
- Skills are good and cheap. MCP, codemode and the extension loader are large and built for a terminal user.
- None of our special tools (check, look, tap, request, find_image, logs) exists. All fit the one tool interface.
- Verdict: **copy** edit, truncation and the file queue; **rewrite** skills and hooks in our own smaller form; **leave** codemode, packages and project trust.

## 2. What it is for

A tool is one function the model may call. Pi's idea is a small core plus extensions.

- Few built-in tools. The model does the rest through bash.
- Every built-in is a factory, `createXTool(cwd, options)`, with a swappable `operations` object. So the same tool can run on a local disk, over SSH or inside a VM (`CA/examples/extensions/ssh.ts:135`, `CA/examples/extensions/gondolin/index.ts:82-114`).
- Anything else (permission prompts, plan mode, subagents, git checkpoints) is an example extension, not core.
- Output is cut hard, and the cut message tells the model the next step.
- Errors are thrown as plain sentences. The loop turns them into an error result the model reads.

## 3. How one tool call goes through it

1. The model answers with tool calls. If the answer stopped because of the output token limit, no call runs. Each gets "not executed ... re-issue with complete arguments" (`pi/packages/agent/src/agent-loop.ts:273-279`, `:503`).
2. Calls of one answer run in parallel, unless one tool is marked `executionMode: "sequential"` or the config says so (`agent-loop.ts:529`). No built-in tool is marked sequential (grep `executionMode` in `CA/src/core/tools`: only the wrapper passes it through).
3. The tool may repair raw arguments (`prepareArguments`), then they are checked against the schema (`agent-loop.ts:736`). A failure lists each field error and echoes all received arguments (`pi/packages/ai/src/utils/validation.ts:54-70`).
4. The `beforeToolCall` hook runs. In the coding agent it fires the `tool_call` extension event (`CA/src/core/agent-session.ts:774`). `block: true` returns `reason` to the model as an error (`agent-loop.ts:754`).
5. The tool executes. Edit and write wait in the per-file queue.
6. The `tool_result` hook may replace the content. Images are resized here (`CA/src/utils/tool-result-images.ts:13-26`).

```mermaid
flowchart LR
  M[model call] --> P[prepareArguments] --> V[schema check] --> H1[tool_call hook] -->|block| E[error result]
  H1 --> X[execute: operations + queue] --> H2[tool_result hook] --> R[result to model]
```

## 4. Against our needs

| Need | | Proof | How good |
| --- | --- | --- | --- |
| N2 error repair | partly | `tools/edit-diff.ts:296-327`, `agent-loop.ts:277` | Clear errors and cut-off handling; no counter of tries in this part. |
| N3 tools | partly | `tools/index.ts:95-105`; `CA/src/core/sdk.ts:72-95` | Good file tools and per-session tool sets; no check, look, tap, request, find_image, logs. |
| N4 file editing | has | `tools/edit-diff.ts:343-407` | Strong exact-text edit; no patch format (grep `apply_patch|applyPatch` in `pi/packages/*/src`: nothing), no indentation tolerance. |
| N5 context (tool side) | partly | `tools/truncate.ts:11-13`; `CA/src/core/skills.ts:364` | Good caps and lazy skills; old tool results are not my part. |
| N6 parallel workers | partly | `tools/file-mutation-queue.ts:47`; `extensions/types.ts:1744` | In-process file lock and a blocking hook; no ownership rule, no shared-change request. |
| N9 seeing what happened | partly | `CA/src/core/nested-tool-calls.ts:30-35` | Nested calls are recorded with limits; build log not in this part. |
| N10 skills, MCP, plugins | has | `CA/src/core/skills.ts:420`; `CA/src/extensions/index.ts:11-14` | All three; per-worker choice is done per session, not by a field on the skill. |
| N11 running the app | partly | `tools/bash.ts:81`; `ssh.ts:135` | Commands can be redirected; no long-running program tool (bash has no background mode, `tools/bash.ts:41-44`). |
| N12 looking | partly | `tools/read.ts:242`; `CA/src/utils/image-resize-core.ts:35-38` | Images reach the model from any tool; no tool that takes a screenshot. |
| N17 one person can keep it | partly | `CA/package.json` dependencies | Tool files are small; the extension types file alone is 2,378 lines. |

Not in this part: N1, N7, N8, N13, N14, N15, N16.

## 5. What to take

| What | Files | Lines | Verdict | Drags in | Why |
| --- | --- | --- | --- | --- | --- |
| Edit matching and splice | `tools/edit-diff.ts`, `tools/edit.ts` | 750 + 232 | copy, then change (see 7) | `diff`, `typebox`; TUI renderers to delete | Handles CRLF, BOM, several edits |
| Truncation | `tools/truncate.ts` | 311 | copy | nothing | Head, tail, line cut, UTF-8 safe |
| Streaming output buffer | `tools/output-accumulator.ts` | 265 | copy | a temp-file helper | Bounded memory for huge logs |
| Per-file write queue | `tools/file-mutation-queue.ts` | 89 | copy | one path-key helper | Small and correct in one process |
| Read and write tools | `tools/read.ts`, `write.ts` | 373 + 96 | copy | image processing (`photon-node`) | Good continuation messages |
| Bash tool | `tools/bash.ts` | 512 | rewrite | shell helpers | Need a default timeout and a clean env |
| Grep, find | `tools/grep.ts`, `find.ts` | 375 + 382 | idea or rewrite | downloads `rg` and `fd` from GitHub if missing (`CA/src/utils/tools-manager.ts:267`) | We can call ripgrep ourselves |
| `path-utils` spellings | `tools/path-utils.ts` | 246 | leave | | Solves macOS screenshot names, not our case |
| Hook design | `extensions/types.ts:1512-1550`, `runner.ts:1262-1280` | about 60 | rewrite | | Block before, rewrite after |
| Skills loader and prompt list | `core/skills.ts` | 511 | rewrite (about 100) | `yaml`, `ignore` | Standard `SKILL.md` format |
| MCP client | `pi/packages/mcp` | 1,805 in `src/*.ts` (5,886 with sub-folders) | copy the package or use the official SDK | `pi-schema`, `cross-spawn` | Self-contained, no official SDK |
| MCP output middle cut and naming | `mcp/src/output-limit.ts`, `naming.ts` | 77 + 45 | copy | nothing | Cheap and useful |
| `pi-schema` | `pi/packages/schema` | 3,170 in `src/*.ts` (4,852 with `src/formats`) | leave (use Zod) | | Our stack already uses Zod |
| Codemode | `pi/packages/codemode`, `CA/src/extensions/codemode` | 4,267 + 1,536 | leave for now | `quickjs-wasi` | See 6.6 |
| Subagent example | `examples/extensions/subagent` | 1,415 | idea | a `pi` process per child | We start workers in code |
| Extension loader, packages, trust | `extensions/loader.ts`, `package-manager.ts`, `project-trust.ts` | 936 + 3,031 + 98 | leave | `jiti`, npm, git | For third parties and a human at a terminal |

## 6. How the best pieces work

### 6.1 Edit: the exact matching rules

Input: `{ path, edits: [{ oldText, newText }, ...] }`.

**Argument repair first** (`tools/edit.ts:102-134`): `edits` sent as a JSON string is parsed; a single object is wrapped in a list; old-style top-level `oldText`/`newText` is moved into the list. The comment names Opus 4.6 and GLM-5.1 as senders of these.

**Order of steps** (`tools/edit.ts:157-224`, `edit-diff.ts:343-407`):

1. Enter the per-file queue. Check the file can be read and written.
2. Read it. Remove the BOM (invisible mark at the start of a file). Turn CRLF and CR into LF. Do the same to every `oldText` and `newText`.
3. Refuse an empty `oldText`.
4. For each edit try exact `indexOf`. If any one fails, try a "fuzzy" copy of both file and `oldText`. Then **the whole call** works on the fuzzy copy (`edit-diff.ts:360-361`).
5. Count matches, always on the fuzzy form (`edit-diff.ts:290-294`). More than one is an error.
6. All edits are matched against the original file, not one after another. Sort by position. Overlap is an error.
7. Apply from the end backwards, so positions stay valid.
8. If fuzzy was used, widen each change to whole lines. Only those lines are rewritten from the fuzzy copy; all other lines keep their original bytes (`edit-diff.ts:176-227`).
9. No change at all is an error.
10. Splice into the original text, so untouched lines keep CRLF or LF. New lines take the ending of the line where the change starts (`edit-diff.ts:21-59`). Add the BOM back and write.

**The full list of tolerance** (`edit-diff.ts:77-100`):

| Tolerated | Not tolerated |
| --- | --- |
| Unicode NFKC form (for example `…` = `...`, full-width letters) | different leading spaces or tabs |
| trailing spaces on a line | double space against single space inside a line |
| curly single and double quotes = straight ones | `'` against `"` |
| 7 kinds of dash and minus = `-` | different letter case |
| non-breaking and other Unicode spaces = space | missing or extra blank lines |
| CRLF, CR, LF | `...` used as "rest of code" |

**Errors the model sees** (`edit-diff.ts:296-341`, `:389`, `edit.ts:187`):

- "Could not find edits[1] in X. The oldText must match exactly including all whitespace and newlines."
- "Found 3 occurrences of ... Each oldText must be unique. Please provide more context to make it unique."
- "edits[0] and edits[2] overlap in X. Merge them into one edit or target disjoint regions."
- "No changes made to X. The replacements produced identical content."
- "Could not edit file: X. Error code: ENOENT."

The errors give no line numbers and no "closest match". The model must read the file again. One failed edit fails the whole call, so nothing is half-applied.

Success text is only "Successfully replaced N block(s) in X." The diff goes to the screen and the log, not to the model (`edit.ts:214-224`).

### 6.2 Two writers on one file

`withFileMutationQueues(paths, fn)` (`tools/file-mutation-queue.ts:47-88`):

- Key = the real path (symlinks followed), lower-cased on Windows. A file that does not exist yet is keyed by its resolved path.
- Each key holds a promise chain. A new write waits for all earlier writes on the same key. Other files run in parallel.
- Registration itself is serialised, so order equals request order.
- On abort the lock is not released until the running disk operation ends.

What it gives: two edits of one file in the same answer, or from two workers **in the same Node process**, do not lose each other's change, because edit reads inside the lock.

What it does not give:

- No lock between processes. The map is a module variable (`file-mutation-queue.ts:5`).
- No "file changed since you read it" check (grep `mtime|read before|stale|lockfile` in `tools/`: nothing). `write` overwrites whatever is there.
- bash and formatters do not use the queue.
- The write is a plain `writeFile`, not temp file plus rename (`edit.ts:91-95`, `write.ts`). A crash in the middle can leave half a file.

### 6.3 How long output is cut

Shared limits: **2,000 lines or 50 KB, whichever comes first**; 500 characters per grep line (`tools/truncate.ts:11-13`).

| Tool | Keeps | Limits | What the model is told |
| --- | --- | --- | --- |
| read | the start | 2,000 lines / 50 KB, whole lines only | "[Showing lines 1-2000 of 5000. Use offset=2001 to continue.]" (`read.ts:339`) |
| read, one line over 50 KB | nothing | | use `sed -n` with `head -c` in bash (`read.ts:331`) |
| read, image | resized | 2000 x 2000 px, 4.5 MB base64, JPEG quality 80 | name of file and resize note (`image-resize-core.ts:35-38`) |
| bash | the end | 2,000 lines / 50 KB; may cut inside one huge line | "[Showing lines x-y of N. Full output: /tmp/pi-bash-....log]" (`bash.ts:387`) |
| bash, value given to codemode | start and end | 1 MiB (`bash.ts:25`) | marker "[... N bytes omitted ...]" |
| grep | first matches | 100 matches, 500 chars a line, 50 KB | "Use limit=200 for more, or refine pattern" (`grep.ts:45`) |
| find | first results | 1,000 results, 50 KB | same style (`find.ts:42`) |
| ls | first entries | 500 entries, 50 KB | same style (`ls.ts:22`) |
| MCP result | start and end | 20 KB, middle removed, full text saved | "Warning: truncated output (original token count: N)" (`mcp/src/output-limit.ts:9-45`) |
| codemode output | start and end | 10,000 tokens (`CA/src/extensions/codemode/execute.ts:348`) | path of the full file |
| write, edit | one sentence | | |

Tricks worth keeping:

- Head cut for files, tail cut for logs (errors are at the end), middle cut for tool servers.
- Every notice says what to do next.
- read streams the file and keeps only what it can show, so a 1 GB file does not fill memory (`read.ts:137-220`).
- The bash buffer keeps only a rolling tail (100 to 200 KB) and opens a temp file (mode 0600) only when a limit is passed (`output-accumulator.ts:59`, `:247`; `CA/src/utils/output-files.ts:15`).

### 6.4 Swapping the file system or sandbox

| Tool | Interface you implement | Note |
| --- | --- | --- |
| read | `readFile`, `access`, optional `detectImageMimeType`, `createReadStream` (`read.ts:53-69`) | |
| write | `writeFile`, `mkdir` (`write.ts:26-31`) | |
| edit | `readFile`, `writeFile`, `access` (`edit.ts:79-89`) | |
| bash | `exec(command, cwd, {onData, signal, timeout, env}) -> {exitCode}` (`bash.ts:81-101`) | the clean sandbox seam |
| ls | `exists`, `stat`, `readdir` (`ls.ts:33-40`) | |
| find | `exists`, `glob` (`find.ts:53-58`) | |
| grep | only `isDirectory`; the search **always runs local ripgrep** (`grep.ts:53-67`) | to search a remote box, replace `execute` |

`access` must throw `code: "ENOENT"` for a missing file; other errors are shown to the model as they are.

For us: pass one guarded operations object to write and edit. It receives the final absolute path, so it is the right place for "this worker may write only `frontend/app/journey-3/`". `spawnHook` can also change command, directory and environment before bash runs (`bash.ts`, `BashToolOptions`).

### 6.5 Hooks: blocking and changing calls

The interface (`extensions/types.ts:1251-1262`, `:1512-1523`, `:1744`):

```ts
pi.on("tool_call", async (event, ctx) => {
  // event: { toolName, toolCallId, parentToolCallId?, input }   input is mutable
  return { block: true, reason: "You may write only under frontend/app/cart/.", terminate: false };
});
pi.on("tool_result", async (event, ctx) => {
  // event adds content, isError, details, usage
  return { content, isError, details };      // omitted fields stay
});
```

Facts that matter:

- The first `block` wins and stops the other handlers (`runner.ts:1262-1280`).
- If a `tool_call` handler throws, the call is blocked (fails closed, `agent-session.ts:774-797`). If a `tool_result` handler throws, the error is only reported and the original result passes (`runner.ts:1236-1244`, fails open).
- Changed `input` is **not** checked against the schema again (`types.ts:1312`). A later handler can change a path after our guard saw it.
- Calls made by codemode scripts pass the same hooks (`agent-session.ts:846-879`).
- Without the coding agent, the loop package has the same pair as `beforeToolCall` and `afterToolCall` config (`agent-loop.ts:683-684`).

The shipped example is **not** a safe guard: it tests `path.includes(".env")` on the raw string, for write and edit only (`CA/examples/extensions/protected-paths.ts:11-27`). Our guard must resolve the path as the tool does (`~`, `file://`, relative: `CA/src/utils/paths.ts:114-139`), follow symlinks, then test "inside folder". bash bypasses any path guard, so screen builders get no bash (as the requirements say).

Pi has no built-in sandbox (`CA/docs/security.md:99`). It does document four ways to isolate it: plain Docker, Docker Sandboxes, OpenShell and a Gondolin micro-VM for the tools only (`CA/docs/containerization.md:9-14`, `CA/examples/extensions/gondolin/index.ts`).

A second use: a `tool_result` hook on edit and write that runs the type check and appends errors to the result.

### 6.6 Skills, MCP, extensions: what the model sees first

**Skill** = a folder with `SKILL.md`, front matter `name` (up to 64, lower case and hyphens) and `description` (up to 1,024) (`skills.ts:11-14`, `:92-108`). Found in `~/.pi/agent/skills`, `.pi/skills`, given paths (`skills.ts:420-470`) and also `.agents/skills` in the home and project folders (`CA/src/core/package-manager.ts:545`, `:2700`). The prompt gets only name, description and **absolute file path** as XML, plus one line "use read to load it" (`skills.ts:364-389`). The body is loaded by the normal read tool. `disable-model-invocation: true` hides it; `/skill:name` pastes the whole body into the user message (`agent-session.ts:2419-2436`). The list is added only if read or bash is selected (`system-prompt.ts:193-199`).

**Per worker:** there is no "for which worker" field. Give each session its own paths with `noSkills` plus `additionalSkillPaths`, or `skillsOverride` (`resource-loader.ts:322-339`).

**MCP** (a standard way to plug in outside tool servers):

- Each tool has an exposure: `codemode` (**the default**), `deferred`, `direct` or `hidden` (`CA/src/core/mcp-servers.ts:62`; default at `:131`).
- With the default, the model sees only one short line per server (at most 250 characters each, 4,096 for the section, `CA/src/extensions/mcp/index.ts:176-181`). It calls the tools from codemode scripts, which look up signatures with `api()`.
- `deferred`: a `tool_search` tool ranks names with BM25 (a word-match score) and switches matches on for the next call (`CA/src/extensions/tool-search/tool.ts:59-79`).
- `direct`: declared like any tool.
- Names are `mcp__server__tool`, at most 64 characters with a hash suffix (`mcp/src/naming.ts:10-24`).

**Extension** = a TypeScript module that receives `pi` and calls `pi.registerTool`, `pi.on`, `pi.registerProvider`, `pi.registerMcpServer`, `pi.setActiveTools` (`types.ts:1754-2004`). A tool with the same name as a built-in replaces it (`agent-session.ts:3783-3809`). In code, pass `customTools`, a `tools` allow list and `excludeTools` to `createAgentSession` (`sdk.ts:72-95`).

**Tool shape** (`types.ts:623-720`): `name`, `description`, `parameters`, optional `promptSnippet` (one line in the prompt) and `promptGuidelines` (rules added while active), `outputSchema`, `exposure`, `executionMode`, `execute(id, params, signal, onUpdate, ctx)` returning `{ content: (text|image)[], details, isError?, terminate? }`. `terminate: true` ends the run without another model turn, but only if every call of that batch says so (`agent-loop.ts:690`; example `structured-output.ts`).

### 6.7 Codemode: what it is and whether we need it

The model writes JavaScript that calls the tools (`await tools.read(...)`). It runs in QuickJS (a small JavaScript engine compiled to WebAssembly) in a worker thread, with no file system, network or timers. Only what the script prints or returns reaches the model (`pi/packages/codemode/README.md`).

Numbers: output cut at 10,000 tokens; VM memory 256 MiB; **2 script workers per process by default**, others wait up to 60 s (`execute.ts:60-84`, env `PI_CODEMODE_MAX_WORKERS`); `store()` 256 Ki characters a value, 1 Mi total.

It is off by default (`CA/src/extensions/codemode/index.ts:53`), but the MCP extension switches it on for codemode-exposed servers unless `autoEnableCodemode` is false (`mcp/index.ts:15`).

Would it help our workers? **Not now.**

- It pays off with many tools or huge tool outputs. A screen builder has about 9 tools.
- Models already send several calls in one answer, and those run in parallel.
- It adds a language, a sandbox and a second path to each tool that must be logged and understood.
- Keep the idea for one case: a fixer that must filter long logs or many search results. A good `logs` tool with filters does that more simply.

## 7. Weak spots and traps

Traps in edit (the important ones for us):

- **Silent character rewrite.** After a fuzzy match, every touched line is written from the NFKC copy. Curly quotes, `…`, long dashes and non-breaking spaces on those lines become plain ASCII, also in text the model did not mean to change (`edit-diff.ts:397`, `:221-226`). The NFKC step also changes characters such as `²` to `2`, `™` to `TM` and `½` to `1⁄2`, and trailing spaces are removed (`edit-diff.ts:80-84`). If one edit in a call is fuzzy, this applies to the lines of all edits. Our book has exact words; we must splice only the matched range, or keep fuzzy off for string literals. The success message does not say fuzzy was used.
- **Duplicate check is stricter than the match.** A text that is unique exactly can be refused because a look-alike differs only in quotes or trailing spaces (`edit-diff.ts:370-373`).
- **No indentation tolerance.** Wrong tabs or spaces fail. The error does not show the near match.

Other traps:

- **bash has no default timeout** (`tools/bash.ts:43`). A dev server started by the model hangs the worker.
- **bash inherits the whole environment** of the harness, API keys included (`CA/src/utils/shell.ts:244-256`).
- **MCP tools are hidden from the model by default** (exposure `codemode`). For look and tap servers set `direct`.
- **Project files leak into the prompt.** `AGENTS.md` / `CLAUDE.md` are read from the folder and **every parent folder**, plus the agent folder (`resource-loader.ts:262-310`). Set `noContextFiles` (`:332`) for product builds.
- **The prompt holds the folder path** (`system-prompt.ts:203`) and absolute skill paths. Workers in different folders would not share a byte-equal global context. We have one project folder, so keep paths identical.
- **Validation errors echo the whole arguments** (`validation.ts:66`). A bad `write` call puts the full file into the context again.
- **The codemode cap of 2** would queue 6 parallel workers in one process.
- **Subagent example** starts a new `pi` process per child, at most 8 tasks, 4 at once, 50 KB output each (`examples/extensions/subagent/index.ts:38-41`, `:389-396`). The parent **model** decides who works. We want plain code. File queues do not cross these processes.
- **git-checkpoint example** uses `git stash create` per turn and keeps the list in memory (`git-checkpoint.ts:11-30`). Such a stash leaves out untracked files (general git behaviour, not checked here). Not a base for our versions.
- **plan-mode example** limits tools with `setActiveTools` and filters bash by pattern (`plan-mode/index.ts:22-23`, `:167-169`). The idea (tool set per phase) is fine; pattern filtering of bash is weak.
- **Human-at-a-terminal assumptions:** tool files carry TUI renderers, project trust asks a person and answers "no" without a screen (`project-trust.ts:48`), extensions notify through `ctx.ui`.
- **Fast-moving interfaces:** 12 releases from 1.5.0 (2026-11-02) to 1.12.0 (2026-12-25) by `CA/CHANGELOG.md` headings. Copy code; do not track the package blindly.

**Missing tools and where they plug in.** Searches in `CA/src` (`playwright|puppeteer|screenshot|emulator|simctl|image search|web_search|web_fetch`, and the tool names as quoted strings) found only a comment about screenshot tools.

| Ours | Plug in as | Notes |
| --- | --- | --- |
| `check` | custom tool, plus a `tool_result` hook after edit/write | one at a time: `executionMode: "sequential"` or our own queue for the whole project |
| `look` | custom tool returning an image block | resizing is already done for tool images |
| `tap` | custom tool, or MCP server with `direct` exposure | agent-device, Argent or mobile-mcp: not checked |
| `request` | custom tool that records the ask; our code acts on it | `terminate: true` if the worker should stop and wait |
| `find_image` | custom tool over Pexels | return small previews as images |
| `logs` | custom tool with filters, reusing `truncateTail` | |
| `glob` | rename find, or write our own | find is off by default |

For a different tool set per worker kind: one `tools` allow list per session.

## 8. Not read, not checked

- `core/package-manager.ts` (3,031 lines): export names only.
- `extensions/loader.ts`, most of `runner.ts` and `types.ts`: only hooks, tool and context types.
- `prompt-templates.ts`: only argument substitution (`$1`, `$@`, `$ARGUMENTS`, defaults). `slash-commands.ts`: a list of built-in commands.
- `CA/src/extensions/mcp` (OAuth, reconnect, resources, per-session server processes): mostly not read. Whether 6 sessions start 6 copies of one MCP server: not checked.
- `codemode/execute.ts` beyond limits; Cloudflare sandbox; deterministic replay: only the README.
- `tools/powershell.ts`, `renderers/`, `render-utils.ts`: not read.
- `pi/packages/env` (remote tools over SSH for "Pi Durable") and `durable`: only the README top; they may matter for N11 and N13.
- Tests (`edit-*.test.ts`, `file-mutation-queue.test.ts` exist in `CA/test`): not read, not run.

## 9. Checked

A second reader tried to disprove this chapter against the code at commit 9980760.

**Verified.**

- Fuzzy edit writes touched lines from the normalized text (read `edit-diff.ts:77-406`). The success message does not say so.
- bash has no default timeout and no setting for one was found. It inherits `process.env`.
- MCP default exposure is `codemode`. Default tools are read, bash, edit, write; grep, find and ls are off.
- No patch tool, no "changed since read" check, no screenshot, web or browser tool in the places searched.
- Truncation limits, hook behaviour (first block wins, `tool_call` fails closed, `tool_result` fails open), codemode's 2 workers, the subagent example's 8 and 4, 12 releases from 1.5.0 to 1.12.0.

**Fixed.**

- The folder guard claim in section 1 now says it covers file tools, not `bash`.
- Added: what else NFKC changes; skills are also read from `.agents/skills`; Pi documents container and micro-VM isolation.
- MCP default line reference; `pi-schema` line count.

**Still unverified.**

- The fuzzy rewrite was read, not run.
- The image tool and MCP servers for tap: not checked, as in section 8.
- The line numbers inside `read.ts:137-220` and the codemode README claims were not all reopened.
