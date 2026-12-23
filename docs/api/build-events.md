# Build events: what the coding engines tell the website

**Status: proposed on 2026-12-23 (D-252). No coding engine exists yet.** The website already draws these events: the types are in `apps/web/app/app/session/types.ts`, the rules in `session/reducer.ts`, and one example build plays them (`demo/recordings/table-ordering`). Whoever builds the front-end engine (agent 5), the server engine or the tests can send this list and the page works without a change.

The page shows only what an event says. It has no timers that pretend progress, so an engine that is silent for a minute looks silent for a minute. Send something true at least every 15 seconds, or a ping.

## Transport

- `GET /v1/builds/{build_id}/stream`: server-sent events, like Compass, Research and Spec. `id:` is `seq`, `event:` is the type, `data:` is one JSON object.
- `seq` starts at 1 and grows by one without gaps; `at` is epoch milliseconds in UTC. A client that comes back sends `Last-Event-ID` (or `?after=`), and gets everything after it. Repeats are allowed; the client drops them by `seq`.
- A comment line (`: ping`) every 15 seconds keeps the connection open through proxies.
- `GET /v1/builds/{build_id}` returns the state so far (tasks, files with their text, checks, ready screens), so a page opened late does not replay thousands of small pieces.
- The browser never talks to an engine directly and never holds a token: our own server forwards the stream (ADR 0019, rule 1).

## The events, in the order they come

| Event | Data | The page then |
| --- | --- | --- |
| `build.started` | `tasks`: `[{id, engine, title, screenId?}]`, `files`: `[{path, engine, taskId, language}]` | lists the parts to build in plain words, and the file tree with everything still to come |
| `engine.changed` | `engine`: `app`, `server` or `tests` | shows the hand-over; for `server` the phone turns around |
| `task.started` | `id` | marks the part as being built |
| `file.opened` | `path` | opens the file in the code view, empty |
| `file.delta` | `path`, `text` | adds the text at the end and follows it |
| `file.saved` | `path`, `sha256` | ticks the file; its text is final |
| `preview.ready` | `screenId` | replaces the sketch on the phone with the real screen |
| `task.finished` | `id`, `ok` | ticks the part, or marks it as failed |
| `gate.opened` | `gate: "look"`, `version`, `hash` | brings the phone forward and offers "Approve how it looks" |
| `approved` | `approval` | shows the stamp; only the server sends it, after checking version and hash |
| `check.result` | `check`: `{id, name, ok, text}` | adds a line to the tests |
| `work.failed` | `work: "building"`, `code`, `text`, `retry` | says in plain words what failed and offers to try again |
| `work.stopped`, `work.resumed` | `work: "building"` | shows that it is paused and what is already kept |
| `notice` | `tone`, `text` | adds one line to the conversation |
| `build.finished` | `text` | ends the build with that sentence |

`title` and `text` are for the person: plain words, no agent, model or library names ("Book a visit", not "Generate BookingScreen.tsx").

## Rules for engines

1. **One order inside a file:** `opened`, any number of `delta`, `saved`. Several files may be written at the same time; the page follows the one that was opened last.
2. **Pieces of 5 to 400 characters.** The page evens out how they appear, so there is no need to slow down or to split at line ends. Never cut a character in half.
3. **A file that changes again** (a repair after a failed test) is `opened` again and written from its start. The page keeps the version before it for "what changed".
4. **Paths** are relative, with forward slashes, inside the project (`app/(tabs)/menu.tsx`). No `..`, no absolute path, no name of a machine or a user.
5. **Nothing secret:** no keys, tokens, environment values or addresses of internal services in a file, a title or a notice. Scan before sending; what was streamed cannot be taken back.
6. **Text only.** The page shows code as text and never runs it. The live preview is separate: a sandboxed frame on its own origin that the phone can hold (ADR 0019, rule 4).
7. **`preview.ready` only when it is true:** the screen was compiled and drew without an error. Until then the phone says "Sketch".
8. **Nothing is approved by an engine.** `gate.opened` names a version and a hash; the person's approval carries the same two; the server refuses any other.
9. **After the look is approved** the screens' files do not change without a new approval. The server engine may add files; a change to an approved screen opens the gate again.
10. **Stopping** keeps every saved file. `POST /v1/builds/{build_id}/commands` takes `{type: "stop" | "resume" | "retry"}` and `{type: "approve", gate, version, hash}`, each with an `Idempotency-Key`.

## Example

```text
id: 41
event: task.started
data: {"seq":41,"at":1798012345000,"type":"task.started","id":"menu"}

id: 42
event: file.opened
data: {"seq":42,"at":1798012345010,"type":"file.opened","path":"app/(tabs)/menu.tsx"}

id: 43
event: file.delta
data: {"seq":43,"at":1798012345090,"type":"file.delta","path":"app/(tabs)/menu.tsx","text":"import { FlatList, View } from \"react-native\";\n"}
```

## Open, for whoever builds the engines

- **A diff for repairs.** Rule 3 sends the whole file again. For large files a `file.patch` event (range and new text) would be kinder; add it when the first real repair loop exists.
- **Time and cost left.** `work.started` can carry how long a build usually takes (`usual`, in seconds). Send it only from measured runs.
- **The live preview's address** (`preview.ready` with a `url`) is left out until the preview service and its isolation are designed (`docs/architecture-v3/06-preview-and-gate-experience.md`).
