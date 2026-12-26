# Expo, Metro, checks and preview: facts for our harness (2026-12-26)

Verdict: a half-written file must never reach the previewed folder. Workers write elsewhere; plain code checks each file, then moves it in.
Tags: [primary] = official docs or source, [third party], [my inference]. Nothing was installed or run.

## 0. Versions
- Expo SDK 58 (2026-10-15): RN 0.88, Node 22.13+/24.3+/26+. [primary] https://expo.dev/changelog/sdk-58
- Default template pins react-native 0.88.2, react 19.3.0, typescript ~6.0.3, `lint: expo lint`. [primary] https://raw.githubusercontent.com/expo/expo/sdk-58/templates/expo-template-default/package.json

## 1. What one broken file does
- Router loads every file under `app/` through `require.context`, so every route is in the graph. [primary] https://github.com/expo/expo/blob/1adde4b04221b1df88f4e61a007cd6c5f938d4d0/packages/expo-router/_ctx/_ctx.web.js
- Metro: any syntax or resolve error in the first graph build fails the whole build (a missing module is a resolve error). [primary] https://raw.githubusercontent.com/facebook/metro/main/packages/metro/src/DeltaBundler/Graph.js
- Metro: on a rebuild such an error rolls the graph back and throws; the changed files are kept and retried with later changes. [primary] https://raw.githubusercontent.com/facebook/metro/main/packages/metro/src/DeltaBundler/DeltaCalculator.js
- The error goes to every client of that graph; the revision does not advance. [primary] https://raw.githubusercontent.com/facebook/metro/main/packages/metro/src/HmrServer.js
- So while ONE file in a graph is broken, good edits by all other workers are held back too. [my inference] https://raw.githubusercontent.com/facebook/metro/main/packages/metro/src/HmrServer.js
- In lazy mode, `import()` targets are not traversed until asked for. [primary] https://raw.githubusercontent.com/facebook/metro/main/packages/metro/src/DeltaBundler/Graph.js
- Async routes: default on web (dev and prod) in SDK 58; native is experimental, opt-in, dev only. Load errors go to the parent route's `ErrorBoundary`. [primary] https://docs.expo.dev/router/web/async-routes/
- So a broken screen can stay local on web; a broken layout, theme or shared part still breaks all. [my inference] https://docs.expo.dev/router/web/async-routes/
- SDK 58 Router projects default to `web.output: "server"` (renders each request). [primary] https://expo.dev/changelog/sdk-58
- Server bundles are never split, so one broken route may break every web page under `server` output. [my inference] https://github.com/expo/expo/pull/50867
- `ErrorBoundary` per route; `unstable_settings.screenErrorBoundary` keeps tabs and headers up. These are for render errors, not a failed bundle. [primary; last clause my inference] https://docs.expo.dev/router/error-handling/
- `CI=1` turns file watching and reloads off. Never set it on the preview server. [primary] https://raw.githubusercontent.com/expo/expo/sdk-58/packages/@expo/cli/src/start/server/metro/instantiateMetro.ts
- Expo CLI uses Metro's Node watcher unless Watchman is turned on. [primary] https://raw.githubusercontent.com/expo/expo/sdk-58/packages/@expo/cli/src/start/server/metro/instantiateMetro.ts
- `--port 0` picks a free port, so several bundlers can run. [primary] https://docs.expo.dev/more/expo-cli/
- `command:ps --json` and `command:events` give machine-readable processes and Metro events (experimental). [primary] https://docs.expo.dev/more/expo-cli/
- Metro allows a custom resolver (`resolveRequest`, could stub a missing screen import), shared `cacheStores`, `maxWorkers` (default about 75% of cores). [primary; stub idea my inference] https://metrobundler.dev/docs/configuration/

| Isolation option | Judgement [my inference] |
|---|---|
| Staging folder or copy per worker, checked, then atomic move | Do this. It is the only one that stops bad files |
| Placeholder route for every screen, made first by plain code | Do this |
| Syntax and import check before the move | Do this, plus type check |
| Lazy bundling / async routes | Helps on web; not a safety net |
| One Metro per worker | Only if workers must see their own screen live; costs RAM |

## 2. Fast checks
- TypeScript 7.0 (native Go) 2026-07-08: 8-12x faster full builds; `--incremental`, `--build`, `--checkers` (default 4). No API in 7.0. [primary] https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/
- TypeScript 7.1 (2026-12-17) adds the new API. [primary] https://devblogs.microsoft.com/typescript/announcing-typescript-7-1/
- typescript-eslint does not support 7.1 yet. [primary] https://github.com/typescript-eslint/typescript-eslint/issues/13457
- `expo/tsconfig.base`: `noEmit`, `moduleResolution: bundler`, `skipLibCheck`. [primary] https://raw.githubusercontent.com/expo/expo/sdk-58/packages/expo/tsconfig.base.json
- `exclude` does not stop imported files from being checked. [primary] https://www.typescriptlang.org/tsconfig/#exclude
- So give each worker the errors for its own paths by filtering `--pretty false` output in code. [my inference] https://www.typescriptlang.org/tsconfig/#pretty
- Project references need `composite` plus `declaration`, and importers then read built `.d.ts` files. [primary] https://www.typescriptlang.org/docs/handbook/project-references.html
- For one app of 25-120 screens they are not worth it. [my inference] https://www.typescriptlang.org/docs/handbook/project-references.html
- Typed routes can hit TS2590 ("union too complex") in big apps with shared groups, on TS 6.0.3 and 7.0.2. [primary] https://github.com/expo/expo/issues/54190
- Typed routes skip symlinked directories. [primary] https://github.com/expo/expo/issues/55811
- TS 7 may reject old options such as `baseUrl`, which Expo docs still show; do not generate it. [my inference] https://docs.expo.dev/guides/typescript/
- `expo lint` sets up ESLint flat config and accepts paths. [primary] https://docs.expo.dev/more/expo-cli/
- Expo says ESLint is slow and to lint fewer files. [primary] https://docs.expo.dev/guides/using-eslint/
- ESLint 9.34+ has `--concurrency`; gains from about 1.3x, one case 3x. [primary] https://eslint.org/blog/2025/08/multithread-linting/
- One test: concurrency halved time but raised peak memory from 1.0 to 3.7 GB; `--cache` gave 0.93s on an unchanged repo. [third party] https://fabwaseem.com/blog/oxlint-vs-eslint
- Biome claims about 15x ESLint speed. [primary] https://biomejs.dev/introduction/comparison-with-other-tools/
- Oxlint is faster still and has type-aware rules; JS plugins cut much of the gain. [third party] https://dev.to/alanwest/eslint-vs-oxlint-vs-biome-oxlints-50-100x-drops-to-48x-with-js-plugins-3n8m
- `expo-doctor` checks config, dependency versions and project health. [primary] https://docs.expo.dev/develop/tools/
- `expo install --check` exits non-zero in CI on wrong versions. [primary] https://docs.expo.dev/more/expo-cli/

## 3. Preview for the end user
- Web: `npx expo export --platform web` writes `dist/`; `experiments.baseUrl` allows path hosting. [primary] https://docs.expo.dev/more/expo-cli/
- `server` output needs a server runtime; static hosts cannot serve it. [primary] https://docs.expo.dev/router/web/server-rendering/
- Maps do not run on web: `react-native-maps` is listed for Android and iOS only. [primary] https://docs.expo.dev/versions/latest/sdk/map-view/
- Skia on web needs CanvasKit set up first (our charts use Skia). [primary] https://docs.expo.dev/versions/latest/sdk/skia/
- `expo-sqlite` on web needs wasm support and COEP/COOP headers; this affects an iframe preview. [primary; iframe point my inference] https://docs.expo.dev/versions/latest/sdk/sqlite/
- Store Expo Go runs only the newest SDK. [third party] https://replit.discourse.group/t/expo-go-sdk-57-sdk-58/13816
- Apple had not approved Expo Go for SDK 55/56 in May 2026. [primary] https://expo.dev/changelog/expo-go-and-app-store-may-2026
- Expo advises development builds over Expo Go. [primary] https://docs.expo.dev/develop/tools/
- A development build can load any compatible published update. [primary] https://docs.expo.dev/eas-update/expo-dev-client/
- Runtime version of build and update must match exactly (so: same native code). [primary] https://docs.expo.dev/eas-update/how-it-works/
- Android: internal distribution gives an APK with a link/QR, open to anyone with the URL by default. [primary] https://docs.expo.dev/build/internal-distribution/
- iPhone: ad hoc installs only on devices registered at build time; paid Apple account; max 100 iPhones a year; a new phone needs a rebuild or re-sign (new memberships: up to 24-72 h wait). [primary] https://docs.expo.dev/build/internal-distribution/
- Apps may not download code that changes features (guideline 2.5.2). [primary] https://developer.apple.com/app-store/review/guidelines/
- Apple acted against app builders on this in March 2026. [third party] https://9to5mac.com/2026/03/30/apple-steps-up-crackdown-on-vibe-coding-apps-pulls-anything-from-the-app-store/
- So a public iPhone "preview app" for customers is a real review risk. [my inference] https://9to5mac.com/2026/03/30/apple-steps-up-crackdown-on-vibe-coding-apps-pulls-anything-from-the-app-store/
- Android developer verification: required since 2026-09-30 in Brazil, Indonesia, Singapore, Thailand; global in 2027; `adb install` unaffected. [primary] https://developer.android.com/developer-verification
- Free EAS plan: 15 Android + 15 iOS builds a month, updates to 1K monthly users; $19 plan 3K; $199 plan 50K. Hosting is metered by requests. [primary] https://expo.dev/pricing
- New default `--tunnel` needs an Expo login. [primary] https://expo.dev/changelog/sdk-58

## 4. Expo's agent tooling
- `expo/skills` (official, MIT): router, project structure, native UI, design system, animation, data, upgrade and more. [primary] https://github.com/expo/skills
- Useful to us as rule text for the strong planner and kit builder; copy what we need, do not load all. [my inference] https://github.com/expo/skills
- Expo MCP: remote server with OAuth; docs search needs a paid plan; cloud builds and simulators are billed. [primary] https://docs.expo.dev/mcp/
- Local part (`expo-mcp` package + dev server): screenshot, tap by testID, find view, app logs, route sitemap. One dev server at a time; iOS only on macOS simulators. [primary] https://docs.expo.dev/mcp/
- So it fits one integrator checker, not 4-6 parallel workers; our `look`/`tap` should be our own. [my inference] https://docs.expo.dev/mcp/
- `@expo/agent-cli` (experimental): `status`, `dev`, `smoke` (start, screenshot, stop). [primary] https://github.com/expo/expo-agent-cli
- `expo-device-hub` streams simulators and emulators into a browser. [primary] https://github.com/expo/expo-device-hub

## 5. Linux server per customer
- Works: Metro, web export, type check and lint (plain Node tools). [my inference] https://docs.expo.dev/more/expo-cli/
- `eas build --local` runs on macOS and Linux; local iOS builds still need Apple's tools. [primary; iOS clause my inference] https://docs.expo.dev/build-reference/local-builds/
- iOS builds and store submit can go through EAS cloud from Linux. [primary] https://docs.expo.dev/submit/ios/
- No iOS simulator, so no iOS screenshots, on Linux. [primary for MCP] https://docs.expo.dev/mcp/
- Linux ARM64 has no published `hermesc` (PR still open); a user runs x86-64 under qemu at about 4 min per platform. Use x86-64 hosts. [primary; timing third party] https://github.com/meta/hermes/pull/2195
- A fast Android emulator needs KVM, so bare metal or nested virtualisation. [my inference, page not re-read] https://developer.android.com/studio/run/emulator-acceleration

## Design consequences [all my inference]
1. Order: strong worker builds theme, kit, layouts and a placeholder for every route; check; lock. Screen workers may not edit those.
2. Each screen worker writes into its own copy of the sources (real folders, shared `node_modules`), never into the preview folder.
3. Gate in plain code: parse, resolve imports, type check, lint, then temp file outside watched folders + rename into place.
4. If the preview still reports a bundle error, code puts that file back to its last good version at once; after 3 failed repairs, the placeholder.
5. One shared preview server, watching on. `look` runs after publish. Per-worker Metro only if experiment 7 says RAM allows.
6. Preview config: `web.output: "single"`, async routes on. Do not depend on native async routes.
7. `check`: whole-app `tsc --noEmit --incremental --pretty false`, one queued run, errors filtered per worker. The harness brings TS 7.1; the app keeps 6.0 for ESLint.
8. ESLint only on changed files with `--cache`; no Biome/Oxlint until ESLint is measured as too slow.
9. Dependencies are fixed at template time; run `expo-doctor` and `install --check` there and before a build, not per screen.
10. Phone: one Android dev APK with every allowed native library, each app's JS from the dev server or EAS Update. iPhone: registered devices only, do not promise more.
11. Web preview needs stand-ins for maps (a placeholder component) and setup for Skia and SQLite, inside the locked kit.

## Experiments no document settles
1. Break one route: web (`single` vs `server`) and Android (async routes off/on). What still works, does it recover without restart?
2. Missing import in a screen, then in a kit file; does a `resolveRequest` stub help?
3. With one file broken, save a good change elsewhere: applied or held?
4. Add and rename route files under a running server on Linux: picked up, typed routes regenerated?
5. A screen that throws at module load: does `screenErrorBoundary` contain it?
6. TS 7.1 vs 6.0 on 25 and 120 screens with typed routes: same errors, time, RAM.
7. RAM and start time of 1 vs 4 Metro servers with a shared cache on the target machine.
8. Web render of native tabs, sheets, maps, Skia charts, SQLite, glass and blur.
9. One dev APK loading two different generated apps (dev server and EAS Update: project id, runtime version).
10. Headless Linux: Android emulator, screenshots and Maestro taps.
