# ADR 0020: The website draws one event log; streams over SSE; code in CodeMirror; paper for reading

- **Status:** accepted (the owner approved the version 5 plan on 2026-12-23 and left the design decisions to the lead: "You will be the sole decider")
- **Date:** 2026-12-23
- **Deciders:** lead, on the owner's delegation (D-250 to D-255)

## Context

ADR 0019 chose the stack. Version 5 of the website adds the whole journey after the homepage: questions, Brief, research, plan and the code being written. What that needed to decide:

- Four agents exist (Compass, Research, Spec, Verify) and are not joined by any service; the coding engines do not exist. The site must play saved runs today and real agents later, on the same screens.
- The owner expects streaming in every agent ("through WebSocket, I think") and a code stage "like Monaco".
- The development laptop has integrated graphics and 8 GB of memory. Everything below was measured on it, in Edge.
- White text on glass over the moving meadow was hard to read and dropped scrolling to 44 to 54 frames a second.

The evidence is in `docs/frontend/research-2026-12-23/` (motion-3d-code-streaming.md, integration.md).

## Decision

1. **One event log per project.** Every screen is drawn from one state, folded from a list of events by a pure function (`session/reducer.ts`). A `Transport` delivers the events: a recording, a live agent, or a finished example. A screen never knows which. An example project saves only the person's commands and their times; everything else is worked out again.
2. **Server-sent events, not WebSocket.** Progress flows one way, all three agents with a stream already send SSE, and a lost connection resumes with `Last-Event-ID` or `?after=`. What a person does is a normal request with an idempotency key. The stream is read with `fetch` and `eventsource-parser`, because the browser's own `EventSource` cannot follow each agent's way of resuming. WebSocket can replace it behind the same interface without touching a screen.
3. **Text is written evenly.** Pieces arrive in lumps; `session/smooth.ts` works off what is waiting in about 300 ms. It never delays more than that, and a hidden tab or reduced motion shows everything at once.
4. **CodeMirror 6 for code,** styled like the editors people know, with an overview of the file. Only the lines in view are drawn.
5. **Solid paper for everything people read or answer; the meadow around it at rest and softly blurred** from a picture blurred once. Glass is only for small controls straight on the meadow.
6. **Moves between pages use React's `<ViewTransition>`; moves inside a project use Motion,** because they must be interruptible and the phone must be able to turn in 3D.
7. **3D by CSS, one small shader, no physics engine.** The phone is real HTML and turns with CSS 3D; the first sketch clears into the real screen with one WebGL 2 shader of our own; springs do the rest.

## Alternatives considered

- **WebSocket:** needed only when the browser streams too (voice, two people editing). It would add reconnecting, resuming and authentication that SSE has for free, and a second kind of connection to every agent.
- **One store per agent on the page:** simpler at first; then each screen needs to know who is speaking, and a recording needs a second set of screens.
- **Monaco:** about 1 MB of script and no support for phones, for a view nobody types in. It can come later behind an "Edit" button.
- **A plain highlighted page of code:** 46 frames a second with half-second freezes on a long file, against 60 for CodeMirror.
- **Three.js for the phone:** 196 KB, and text on a texture is less sharp than HTML. **React Three Fiber:** already declined in ADR 0019.
- **Blurring the moving meadow live:** 55 frames a second with a visible jump; the still picture has neither.
- **140 real phones on the plan's map:** 5 frames a second; light drawings give 58.

## Consequences

- Easier: a new agent or engine needs an adapter that turns its messages into these events, not new screens. The build's events are written down for the engines in `docs/api/build-events.md`.
- Easier: any state can be opened directly for tests and pictures (`/dev/states`), because a state is just a log.
- Harder: every new fact on a screen needs an event and a line in the reducer.
- The site needs a small server of its own before customers can use it: it signs people in, keeps their projects, forwards the streams and checks both approvals. It does not exist yet.
- Not proven yet: the live connection against real model runs, and Safari's handling of the page moves on a real iPhone.
