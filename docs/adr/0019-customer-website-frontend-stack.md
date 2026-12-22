# ADR 0019: The customer website is a static React and TypeScript app with no JavaScript server

- **Status:** accepted (the owner delegated the choice on 2026-12-23: "choose it yourself"); nothing is built or installed yet
- **Date:** 2026-12-23
- **Deciders:** lead, on the owner's delegation (D-204)

## Context

The customer-facing website (homepage, sign-in, workspace) will live in `apps/web/app/`, reserved for React by `GLOBAL_RULES.md` section B. The visual reference is the meadow prototype in `data/design-references/frontend-gpt-generated/` (local, not in git): plain HTML, one fixed 1600 x 900 stage that is scaled to the window, and a 1672 x 941 canvas background. It is a design reference, not a code base to extend.

What the choice must respect:

- The product logic, both gates and the event streams are in Python. The website only shows server state and sends the person's actions.
- The same phone, input box and background continue from homepage to workspace, so both are one app.
- The development laptop has 7.7 GB of memory (0.9 GB free when measured) and integrated graphics. Node.js is not on its PATH.
- Enterprise customers will review security. The owner has no front-end experience, so there must be little to operate and patch.

## Decision

Versions are the latest on the npm registry on 2026-12-23 unless noted. Pin them in a lockfile at the first install.

| Part | Choice |
| --- | --- |
| Language and UI | TypeScript 6.0.3 in strict mode, React 19.3 |
| Build and pages | Vite 8.4 with React Router 8.5 in framework mode, `ssr: false`. Public pages are pre-rendered to HTML; the workspace uses the single-page fallback. The output is static files |
| Styling | Tailwind CSS 4.3 for layout, design tokens as CSS variables, hand-written CSS for the glass |
| Controls | Base UI 1.10 through shadcn/ui: accessible behaviour, our own look, code copied into the repository |
| Interface motion | Motion 15 (layout, springs, scroll), with the person's reduced-motion setting respected |
| Living background | Three.js 0.188 with its WebGL 2 renderer, loaded after the first paint, behind the HTML. A still image comes first and stays if WebGL or motion is unavailable |
| Server data | TanStack Query 5, the browser's own `EventSource` for live progress, a client generated from OpenAPI by `@hey-api/openapi-ts` |
| Local screen state | Zustand 5 (also readable by the background, which runs outside React) |
| Type and icons | Inter variable, self-hosted (`@fontsource-variable/inter`, OFL); Lucide |
| Quality | Biome 2.6, Vitest 5, Playwright 1.66 with axe; UI tests run against the Python services in mock mode |
| Tools | Node.js 24 LTS, pnpm 12 |

Rules that come with it:

1. The browser talks to one address. A proxy (Vite in development) forwards to the Python services, so no agent port, token or key reaches the browser.
2. Sign-in is a server-set, HttpOnly session cookie. `EventSource` cannot send an `Authorization` header, and a token in page script could be stolen.
3. Approval and completion are shown only from server events, never from a timer.
4. The phone is real HTML, so it can later hold a live app preview in a sandboxed frame.
5. Uploads go to the Python services. No image library in the web build ever opens a customer's file.

## Alternatives considered

- **Next.js 16:** the best-known choice and good for content sites. Its advantage is server rendering, which a signed-in workspace over a Python API hardly uses, and it adds a Node server to operate. That server runtime had critical remote-code-execution fixes in December 2025 and October 2026. The current 16.5.3 is newer than both fixes; the objection is the extra server, not an open hole.
- **TanStack Start:** strong typed routing, but younger, and its own documentation calls its server-component support experimental.
- **Astro plus a separate workspace app:** excellent for content, but it breaks the continuous homepage-to-workspace transition.
- **GSAP:** its licence forbids use in no-code visual animation tools that compete with Webflow. An app builder could drift into that; Motion is MIT.
- **React Three Fiber:** 9.8 requires React below 19.4, which would tie React upgrades to the background.
- **CSS and SVG glass refraction:** reliable only in Chromium. The background shader can bend its own picture under a panel in every browser with WebGL 2; plain blur remains the fallback.
- **TypeScript 7.1:** faster, but it replaced the compiler interface the type generator was written for. Move when the generator supports it.

## Consequences

- Easier: any static host or the existing FastAPI servers can serve the site; no JavaScript runtime to patch in production; light development on the current laptop.
- React Router has had security fixes of its own in 2026, mostly in server mode, which is not used here. Dependencies still need a routine update check.
- Harder: a page that must be rendered per request (for example a public share page with its own preview card) needs `ssr: true` later. That is supported by the same framework but would add the server avoided here.
- Python must gain sign-in and cookie sessions. The current dev-token modes are not for customers, and the sign-in provider is **not decided here**.
- Not proven yet: the frame rate of the new background on integrated graphics, and shader glass where the panel overlaps the HTML phone. Build and measure the background first.

## References

- Prototype handoff: `data/design-references/frontend-gpt-generated/README.md` (local only).
- [React Router pre-rendering](https://reactrouter.com/how-to/pre-rendering), [React Router 8 requirements](https://reactrouter.com/upgrading/v7), [Base UI releases](https://base-ui.com/react/overview/releases), [shadcn/ui on Base UI](https://ui.shadcn.com/docs/changelog/2026-07-base-ui-default), [Motion accessibility](https://motion.dev/docs/react-accessibility), [GSAP licence](https://gsap.com/community/standard-license/), [Next.js October 2026 fixes](https://thehackernews.com/2026/10/nextjs-ships-out-of-band-patch-for-two.html), [Next.js December 2025 fix](https://nextjs.org/blog/CVE-2025-66478), [TanStack Start and Next.js](https://tanstack.com/start/latest/docs/framework/react/start-vs-nextjs), [WebKit bug on SVG backdrop filters](https://bugs.webkit.org/show_bug.cgi?id=245510), [TypeScript 7.1](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1/).
- D-204; `docs/implementation/GLOBAL_RULES.md` section B; `apps/web/README.md`; [ADR 0009](0009-security-review-and-routing.md).
