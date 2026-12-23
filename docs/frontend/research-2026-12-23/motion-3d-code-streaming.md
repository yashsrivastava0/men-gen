# Motion, 3D, code views and streaming

What each option costs and what was chosen, with versions and sizes read on 2026-12-23. Written on 2026-12-23 by a research agent for the website rebuild (`feat/web-studio`); kept as it was delivered, so that nobody has to look it up again. The short version and the decisions are in [README.md](README.md).

---

Versions are from the npm registry on 2026-12-23. Sizes are gzip from bundlejs unless noted. "Proposal" marks my own judgement. I created, edited and installed nothing.

## Check these two first

1. **React Router 8.5.0 (19 Oct 2026) deprecated its `viewTransition` prop and `useViewTransitionState`, and v9 removes them.** Wrap `<Outlet>` in React's `<ViewTransition>` and never run both ([docs](https://reactrouter.com/how-to/view-transitions), [changelog](https://raw.githubusercontent.com/remix-run/react-router/main/CHANGELOG.md)).
2. **A permanent `view-transition-name` flattens an element's 3D and cuts its glass off from the page behind** ([spec](https://www.w3.org/TR/css-view-transitions-1/)). Name a flat wrapper, tilt the phone inside it, and let React apply the name only during transitions.

## 1. 3D or not

**Keep the HTML/CSS phone with CSS 3D transforms.** It keeps native text, focus, screen-reader access and real interaction in every browser. Cost: 0 kB.

| Option | Finding | Cost | Verdict |
|---|---|---|---|
| Three.js / React Three Fiber | drei's `<Html transform>` is itself CSS `matrix3d`, and its [docs](https://drei.docs.pmnd.rs/misc/html) warn of blur, so text gets no sharper | 196 kB before drei, plus a GPU scene | No |
| WebGL behind the HTML | Text untouched | About 8 kB for one shader | One moment only |
| HTML-in-Canvas | Stable in Chrome 157 ([26 Oct 2026](https://developer.chrome.com/blog/html-in-canvas)). WebKit [supports it](https://github.com/WebKit/standards-positions/issues/630) but has not shipped; Mozilla has no position. Loses subpixel text smoothing ([repo](https://github.com/WICG/html-in-canvas)) | Chromium only | Later, as an extra |
| Spline, Rive | Screen becomes canvas pixels | Spline 1.25 MB; Rive Wasm 2.73 MB uncompressed | No |
| Video | Cannot show the user's own app | Large file | No |

- **Versions:** three 0.188.0, @react-three/fiber 9.8.2 (v10 is beta), drei 10.7.9, @react-three/rapier 2.2.0.
- **CSS trap:** `overflow: hidden`, `opacity` below 1, `filter`, `clip-path` and `mix-blend-mode` flatten a `preserve-3d` element ([MDN](https://developer.mozilla.org/docs/Web/CSS/transform-style)). Put them on its children.
- **WebGPU:** It works in Chrome and Edge on Windows x64, macOS and many Android phones, in Firefox on Windows and Apple Silicon, and in Safari 26 ([2 Oct 2026](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status)). It is not Baseline, so use WebGL2 for any shader.

## 2. Physics, shaders and glass

**Use Motion springs and your own integrator, fake the glass, and allow one shader moment.** Cost: 0 kB, or about 8 kB with the shader.

- **Springs:** Motion's `visualDuration` respects the velocity of an interrupted move ([docs](https://motion.dev/docs/spring)). Since 15.0, layout and drag load on demand, so tests need `preloadFeatures()` ([guide](https://motion.dev/docs/react-upgrade-guide)).
- **2D physics:** Add matter-js 0.20.0 (27.8 kB) only if objects must collide. rapier2d-compat 0.21.0 is 1.28 MB.
- **Liquid glass:** `backdrop-filter: url()` refracts only in Chromium. Safari ignores it. Firefox paints nothing yet passes `@supports` ([14 Jun 2026](https://dev.to/dimonb19a/liquid-glass-needs-a-ladder-394j)).
- **Glass proposal:** Put a small pre-blurred copy of the meadow behind panels, so nothing is blurred live.
- **Shaders:** Paper Shaders 0.0.84 is Apache-2.0 and pauses off screen ([changelog](https://raw.githubusercontent.com/paper-design/shaders/main/CHANGELOG.md)). One shader is 8.4 kB; the full React package is 82 kB. OGL 1.0.11 (39 kB, Unlicense) suits custom GLSL.

| Site | Interaction | Why it works | Here (proposal) |
|---|---|---|---|
| [Family](https://benji.org/family-values) | "Continue" morphs into "Confirm", keeping shared letters | Shows the action changed | Both approval buttons |
| [Linear](https://linear.app/now/behind-the-latest-design-refresh), Mar 2026 | Dimmer sidebar, fewer dividers | The work stays brightest | Dim the chat rail while the phone changes |
| [Vercel](https://tympanus.net/codrops/2026/09/03/from-rays-to-meshes-building-vercels-prism-with-vgpu/), Sep 2026 | Prism light drops quality on weak GPUs or low battery | Protects smoothness | Same ladder for the meadow |
| [Noho](https://tympanus.net/codrops/2026/10/15/noho-redesign/), Oct 2026 | Water reveal only for the product and quiz result | Rarity gives it weight | First reveal of the user's app |
| [Shopify](https://tympanus.net/codrops/2026/06/26/engineering-the-web-experience-behind-shopifys-spring-26-edition-everywhere/), Jun 2026 | HTML for content, WebGL for atmosphere | Text stays real | Same split |
| [Rauno](https://rauno.me/craft/interaction-design), 2023 | Interruptible motion, none on frequent actions | Feels fast | No motion on typing or shortcuts |

Noho uses GSAP, so copy only the idea. Awwwards lists no 2026 Site of the Year yet.

## 3. Transitions

**Use React `<ViewTransition>` for page changes and the phone glide, Motion `layout` for anything a user can interrupt, and `<Activity>` for tabs.** Cost: no new package.

- **Status:** `<ViewTransition>` is stable since [React 19.3](https://react.dev/blog/2026/09/09/react-19-3) (9 Sep 2026).
- **Hero to workspace:** Give both phones the same `name`. Both must be in the viewport with no Suspense fallback between them ([docs](https://react.dev/reference/react/ViewTransition)), so preload the workspace first.
- **Prompt box to left rail, cards, drawers:** Use Motion layout, which moves live elements and [can be interrupted](https://motion.dev/docs/react-layout-animations). View transitions [cannot](https://motion.dev/docs/react-animate-view).
- **Tabs:** `<Activity>` keeps state and DOM but [destroys effects](https://react.dev/reference/react/Activity). Keep the streaming store outside the tab.

| Feature | Support |
|---|---|
| Same-document | Baseline since 14 Oct 2025 |
| Transition types | Baseline since 13 Jan 2026 |
| Cross-document | Baseline since 8 Dec 2026 |
| [Element-scoped](https://developer.chrome.com/blog/element-scoped-view-transitions) (rest of page stays interactive) | Chrome and Edge 147 only |

Known faults:
- Safari drops backdrop blur during a transition ([open](https://bugs.webkit.org/show_bug.cgi?id=302256), last comment Aug 2026). Use an opaque tint meanwhile.
- On iOS, a transition stops momentum scrolling ([open](https://bugs.webkit.org/show_bug.cgi?id=288795)).
- An iOS Safari crash with enter plus exit was closed as probably fixed, but a similar one was reported on 31 Mar 2026 ([issue](https://github.com/facebook/react/issues/35336)). Test on a real iPhone.
- Back and Forward may not animate, and you must handle reduced motion yourself.

## 4. Code view

**Use `@shikijs/stream` for the file being written, `@pierre/diffs` for finished files and diffs, and `@pierre/trees` for the tree.** Cost: about 85 kB, then up to 375 kB more, all loaded with the Code tab. Shiki uses VS Code's grammars and themes, so it can look like the Monaco the user pictured.

| Option | Size | Live writing | Phones |
|---|---|---|---|
| Monaco 0.58.0 (MIT) | About 1.07 MB* | Possible: append edits in [50 ms batches](https://cdn.jsdelivr.net/npm/stream-monaco@0.0.47/README.md) | [Not supported](https://github.com/microsoft/monaco-editor) |
| CodeMirror 6 (MIT) | 106 kB | Good, draws only the visible part | Yes |
| Shiki 4.8.2 + stream (MIT) | 85 kB with TSX | Re-highlights only the last line | Yes |
| @pierre/diffs 1.7.3 (Apache-2.0) | 288 kB | `FileStream` exists but is undocumented | Not stated |

*Two largest prebuilt files, which I measured in memory. Workers are extra, and a tree-shaken build will differ.

- **Monaco is right** for desktop editing with autocomplete, loaded behind an "Edit" button.
- **Monaco is wrong** for read-only streaming, phones or several views. [Sourcegraph](https://sourcegraph.com/blog/migrating-monaco-codemirror) (2022) found it was 40% of its JavaScript and left. [bolt.new](https://raw.githubusercontent.com/stackblitz/bolt.new/main/package.json) uses CodeMirror and Shiki.
- **Appending:** Feed chunks to `ShikiStreamTokenizer`, freeze finished lines, and replace only the last line once per frame. Skip the packaged React renderer, which sets state per token.
- **Following the writer:** Scroll only while the user is within two lines of the bottom. Otherwise show a "Follow" button (proposal).
- **500+ files:** `@pierre/trees` is virtualised, with batching and `scrollToPath` ([docs](https://trees.software/llms-full.txt)). It depends on a Preact beta; the fallback is TanStack Virtual 3.15.4 (13.8 kB).
- **Diffs:** `CodeView` virtualises files and diffs together ([docs](https://diffs.com/llms-full.txt)). Leave its experimental worker pool off.

## 5. Transport

**Use one server-sent events (SSE) stream per session, read with `fetch` and `eventsource-parser`, plus normal POST for user messages.** Cost: 2 kB. Progress is one-way, so WebSocket would add its own reconnect logic for little gain. Revisit it for live collaboration.

- **Who does this:** [Anthropic's Managed Agents](https://platform.claude.com/docs/en/managed-agents/events-and-streaming) and [OpenAI background mode](https://developers.openai.com/api/docs/guides/background.md) both stream over resumable SSE. OpenAI's [WebSocket mode](https://developers.openai.com/api/docs/guides/websocket-mode.md) targets runs with many tool calls.
- **Server:** FastAPI has had native SSE since 0.135.0 (1 Mar 2026), with IDs, a 15-second ping and an anti-buffering header ([docs](https://fastapi.tiangolo.com/tutorial/server-sent-events/)). You write the replay: a Postgres event log whose rising `seq` is the SSE `id`.
- **Pattern to copy:** [Lovable](https://lovable.dev/en/blog/how-lovable-agents-work-together) (24 Sep 2026) stores finished events in an append-only log and never stores half-written text. A returning client gets the log, each open partial once, then the live stream.
- **Phones:** iOS 18 could miss the disconnect error after backgrounding ([WebKit 282526](https://bugs.webkit.org/show_bug.cgi?id=282526)). Reconnect on `visibilitychange` and on missed pings.
- **HTTP/2 is needed**, because HTTP/1.1 allows only six connections per domain.
- **Smoothing (proposal):** Queue the text and release enough per frame to clear the backlog in about 300 ms. Flush when the tab is hidden or the step ends. One character per frame caps at about 60 per second and falls behind.
- **Fades:** New words only, 150 ms ([Streamdown's default](https://streamdown.ai/docs/animation)), never in code.
- **INP (proposal):** Write text through a ref, and set React state once per finished line.

## 6. CSS by late 2026

**Use the first three freely and the rest as polish with a fallback.** Cost: 0 kB. Source: [web-features explorer](https://web-platform-dx.github.io/web-features-explorer/).

| Feature | Baseline | Chrome / Safari / Firefox |
|---|---|---|
| `linear()` springs | Widely, Jun 2026 | 113 / 17.2 / 112 |
| `@starting-style` | New, Aug 2024 | 117 / 17.5 / 129 |
| Popover | New, Jan 2025 | 116 / 17 / 125 |
| Container style queries | New, May 2026 | 111 / 18 / 151 |
| `text-box-trim` | New, Aug 2026 | 133 / 18.2 / 154 |
| `sibling-index()` | New, Aug 2026 | 138 / 26.2 / 154 |
| Scroll-driven animations | New, Oct 2026 | 115 / 26 / 159 |
| Anchor positioning | New, Dec 2026 | 157 / 27 / 162 |
| `corner-shape` | Limited | 139 / 27.3 / no |
| Customizable select | Limited | 135 / 27 / no |
| `interpolate-size` | Limited | 129 / no / no |

Keep Base UI for popups and selects, and Motion for height changes.

## 7. Performance

**Set budgets and let measured frame time drive a quality ladder.** Cost: 3.3 kB for `web-vitals`.

- **Targets at the 75th percentile:** LCP 2.5 s, INP 200 ms, CLS 0.1 ([web.dev](https://web.dev/articles/vitals)).
- **JavaScript:** One 2026 budget for JS-heavy pages allows 0.62 MiB of 1.2 MiB total for a 3-second load ([Russell](https://infrequently.org/2025/11/performance-inequality-gap-2026/)). Proposal: 200 kB on public pages, 350 kB in the workspace before the Code tab.
- **`backdrop-filter`:** A since-fixed Firefox bug measured 24 ms of GPU time with it and 2 ms without, on a Pixel 6a ([bug](https://bugzilla.mozilla.org/show_bug.cgi?id=1809738)). One 5px navbar blur over a live canvas raised Intel 620 GPU use from about 49% to 66% ([2021](https://forum.babylonjs.com/t/any-tricks-for-reducing-photodome-cpu-usage/18495)). Avoid it over the moving meadow.
- **Pause:** Stop the canvas when it is hidden, off screen or [unchanged](https://webkit.org/blog/8970/how-web-content-can-affect-power-usage/). OffscreenCanvas is widely available, so the meadow can run in a worker.
- **Degrade (proposal):** Lower the pixel ratio, then go to 30 fps, then a still image. Step back up only after a long good spell. Battery and Compute Pressure APIs are Chromium only.
- **Playwright 1.66.1:** Inject `web-vitals` before navigation and use real clicks for INP. CPU throttling [does not touch the GPU](https://developer.chrome.com/blog/devtools-grounded-real-world), so measure frame rate on the Iris Xe laptop itself.

## 8. Sound, haptics and notifications

**Show progress in the tab title and favicon, offer opt-in notifications at the first long run, and fall back to email.** Push also needs a service worker and a backend sender.

- **Pattern:** [Netlify](https://www.netlify.com/changelog/2026-9-22-browser-notifications-for-agent-runners/) (22 Sep 2026) asks when the first run starts, then alerts on finished, failed or needs input.
- **Never ask on page load:** Chrome [quiets prompts](https://blog.chromium.org/2020/01/introducing-quieter-permission-ui-for.html) on sites with low acceptance.
- **Push on iPhone** works only for Home Screen web apps.
- **Live Activities:** I found no web API. [Replit](https://docs.replit.com/updates/2026/07/24/changelog.md) offers them in its mobile app.
- **Sound:** Off by default. If added, play it for "needs you" too; Cursor users [complained](https://forum.cursor.com/t/completion-sound-doesn-t-play-when-the-agent-waits-for-command-approval-run-button/176945) when it did not.
- **Haptics:** Skip. Vibration is Chromium only, and the iOS workaround reportedly [stopped in iOS 26.5](https://unpkg.com/ios-haptics@3.1.1/README.md).

## Unverified

- Frame rates on Iris Xe: I found no benchmark for any option.
- Corporate proxies buffering SSE or blocking WebSocket.
- What the ChatGPT and Claude web apps use for transport.
- How the Apple, Raycast and Dia sites are built (secondary sources only).

## Recommended stack additions

| Package | Version | Licence | gzip | For |
|---|---|---|---|---|
| @shikijs/stream | 4.8.2 | MIT | 3.2 kB | Live code |
| shiki (core, JS engine) | 4.8.2 | MIT | 65 kB + 16.5 kB for TSX | Highlighting |
| @pierre/diffs | 1.7.3 | Apache-2.0 | 288 kB, lazy | Finished files, diffs |
| @pierre/trees | 1.5.0 | Apache-2.0 | 86 kB, lazy | File tree |
| eventsource-parser | 4.1.3 | MIT | 2 kB | Reading SSE |
| web-vitals | 6.2.3 | Apache-2.0 | 3.3 kB | Measuring |
| @paper-design/shaders (optional, pin exactly) | 0.0.84 | Apache-2.0 | 8.4 kB | One reveal |

## Do not add

- **GSAP:** licence rule.
- **three, fiber, drei:** 196 kB or more, with no sharper text.
- **Spline, Rive:** heavy, and no real HTML inside the screen.
- **rapier2d, matter-js:** nothing here needs collisions yet.
- **Monaco by default:** about 1 MB and no phone support.
- **WebSocket layer:** SSE covers one-way progress.
- **@microsoft/fetch-event-source:** last published in April 2021.
- **streamdown 2.8.4:** 199 kB, unless you need full Markdown.
- **WebGPU-only effects or `backdrop-filter: url()` glass:** support is too narrow.
- **web-haptics:** see topic 8.
