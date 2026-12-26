# Sources behind the harness study and design

The guide to what was read, what was taken from it and how far to trust it. Nothing was opened again to write this page, and no code or live model call was run for any of it.

## How to use this page

| "How sure" | Means |
| --- | --- |
| read 26 / read 27 | opened and read on 2026-12-26 / 2026-12-27 (often only the parts needed) |
| passages 26 / abstract 26 | a paper: only passages / only the abstract record read |
| search | seen in a search only (an excerpt or a title), page not opened |
| not checked | link passed on by someone else, or only linked from a page that was read |

**Used in:** [caching], [expo], [tap] (look and tap), [lessons], [ch0] (decisions), [ch2], [ch3], [ch5], [ch6], [ch7], [ch8] (design chapters), [arch], [flaws], [reviews], [old] (first proposal).

The [raw list](web-raw.md) does not show pages read with the Claude docs tool, the paper tool or `curl`. Their status here comes from the chat's tool logs on the owner's Mac, which are not in the repository.

## The three harnesses (code)

Read, never run. Exact versions: [code.md](code.md). Depth: of 8,056 files, 63% were judged by name and first lines only ([sweep](../analysis/sweep/README.md)).

| Code | Taken from it | Used in | How sure |
| --- | --- | --- | --- |
| [Pi](https://github.com/earendil-works/pi) `9980760` | the small loop, the model library `pi-ai`, crash-safe steps, tool and cache behaviour | [engine](../analysis/pi-engine.md), [tools](../analysis/pi-tools.md), [server](../analysis/pi-server.md), [durable](../analysis/pi-durable.md), [models](../analysis/models.md), [ch0] section 14 | read 26, again 27 |
| [Cline](https://github.com/cline/cline) `9989d14` | ideas: engine, tools, crews, model patches | [engine](../analysis/cline-engine.md), [tools](../analysis/cline-tools.md), [crews](../analysis/cline-crews.md), [comparison](../analysis/comparison.md) | read 26 |
| [OpenHands SDK](https://github.com/OpenHands/software-agent-sdk) `a0ff958` | ideas: resource locks, event log, safe cut points, goal loop | [engine](../analysis/openhands-engine.md), [tools](../analysis/openhands-tools.md), [server](../analysis/openhands-server.md), [comparison](../analysis/comparison.md) | read 26 |

## Model APIs and caching

| Source | Taken from it | Used in | How sure |
| --- | --- | --- | --- |
| Claude: [prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) | 4 marks, 20-position look-back, lifetimes, prices, usable only after the first answer starts | [caching], [ch0], [ch6] | read 26, 27 |
| Claude: [system messages mid-conversation](https://platform.claude.com/docs/en/build-with-claude/mid-conversation-system-messages) | which models; keeps the cache; user's words as user text | [caching], [ch0], [ch6] | read 26, 27 |
| Claude: [preserved thinking](https://platform.claude.com/docs/en/build-with-claude/preserved-thinking), [prefix checks](https://platform.claude.com/docs/en/build-with-claude/preserved-thinking/prefix-checks) | never edit earlier messages | [arch], [reviews] | read 26, 27 |
| Claude: [rate limits](https://platform.claude.com/docs/en/api/rate-limits), [errors](https://platform.claude.com/docs/en/api/errors) | what counts against limits; 429 and 529 handling | [caching], [old] | read 26 |
| Claude: [thinking and cache](https://platform.claude.com/docs/en/build-with-claude/thinking/reference/context-and-caching), [stop reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons), [models](https://platform.claude.com/docs/en/models/overview) | what breaks a cache; cut-off signals; maximum output | [caching] | read 26 |
| Claude docs on vision, token counting, per-message effort (no link in any page) | picture token sizes, free counting call, effort | [ch6] | read 27 |
| OpenAI: [prompt caching](https://developers.openai.com/api/docs/guides/prompt-caching) | first `developer` message, explicit breakpoints, cache key and request rate | [caching], [ch0], [ch6] | read 26, 27 |
| OpenAI: [rate limits](https://developers.openai.com/api/docs/guides/rate-limits), [reasoning](https://developers.openai.com/api/docs/guides/reasoning), [gpt-6.1-sol](https://developers.openai.com/api/docs/models/gpt-6.1-sol) | cached tokens count; a cut answer may show no text; window and output size | [caching], [ch6] | read 26, 27 |
| OpenAI: [pictures](https://developers.openai.com/api/docs/guides/images-vision) | picture token cost (no link in the chapter) | [ch6] | read 27 |
| Gemini: [caching](https://ai.google.dev/gemini-api/docs/generate-content/caching), [rate limits](https://ai.google.dev/gemini-api/docs/rate-limits), [help](https://ai.google.dev/gemini-api/docs/troubleshooting), [model](https://ai.google.dev/gemini-api/docs/models/gemini-4-carbon), [API](https://ai.google.dev/api/generate-content) | automatic cache, 4,096 minimum, retry codes, output size | [caching], [ch6] | read 26 |
| Google Cloud: [context caching](https://docs.cloud.google.com/gemini/platform/models/capabilities/context-caching) | other minimum sizes | [caching] | search |
| DeepSeek: [cache](https://api-docs.deepseek.com/guides/kv_cache/), [prices](https://api-docs.deepseek.com/quick_start/pricing/), [limits](https://api-docs.deepseek.com/quick_start/rate_limit/), [errors](https://api-docs.deepseek.com/quick_start/error_codes/), [compatible endpoint](https://api-docs.deepseek.com/guides/anthropic_api/) | disk cache; concurrency limit; ignores `cache_control` | [caching], [ch6] | read 26 |
| DeepSeek: [chat API](https://api-docs.deepseek.com/api/create-chat-completion/) | finish reasons | [caching] | search |
| Qwen: [cache](https://help.aliyun.com/en/model-studio/context-cache), [Qwen4](https://help.aliyun.com/en/model-studio/explicit-cache-qwen4), [limits](https://www.alibabacloud.com/help/en/model-studio/rate-limit), [model](https://www.alibabacloud.com/help/en/model-studio/qwen3-8-max) | marks; wait for the first request to finish | [caching], [ch6] | read 26 |
| Qwen: [error codes](https://help.aliyun.com/en/model-studio/error-code), [chat API](https://www.alibabacloud.com/help/en/model-studio/qwen-api-via-openai-chat-completions) | error names; finish reason | [caching] | search |
| Kimi: [caching](https://platform.kimi.ai/docs/guide/context-caching), [rules](https://platform.kimi.ai/docs/introduction), [tiers](https://platform.kimi.ai/docs/pricing/limits), [errors](https://platform.kimi.ai/docs/api/errors) | limits count input plus the output cap | [caching], [ch6] | read 26 |
| Kimi: [troubleshooting](https://platform.kimi.ai/docs/guide/troubleshooting) | default output cap | [caching] | search |
| GLM: [cache](https://docs.z.ai/guides/capabilities/cache), [errors](https://docs.z.ai/api-reference/api-code), [chat API](https://docs.z.ai/api-reference/llm/chat-completion) | automatic cache; error numbers | [caching], [ch6] | read 26 |
| GLM: [prices](https://docs.z.ai/guides/overview/pricing), [parameters](https://docs.z.ai/guides/overview/concept-param), [thinking](https://docs.z.ai/guides/capabilities/thinking-mode) | prices, default output, thinking blocks | [caching] | search |
| From an outside review: [Opus migration guide](https://platform.claude.com/docs/en/models/opus-5-6/migration-guide), [Pi cache write-up](https://stacktoheap.com/blog/2026/12/09/prompt-caching-part-4/), [OpenAI, chat form](https://developers.openai.com/api/docs/guides/prompt-caching?prompt-cache-api=chat-completions) | the reviewer's support | [outside reviews](../reviews/outside-reviews-1-and-2.md) | not checked |

## Expo and React Native

| Source | Taken from it | Used in | How sure |
| --- | --- | --- | --- |
| [SDK 58 changelog](https://expo.dev/changelog/sdk-58), [template](https://raw.githubusercontent.com/expo/expo/sdk-58/templates/expo-template-default/package.json), [tsconfig base](https://raw.githubusercontent.com/expo/expo/sdk-58/packages/expo/tsconfig.base.json) | versions, web output default, type settings | [expo] | read 26 |
| Metro [first build](https://raw.githubusercontent.com/facebook/metro/main/packages/metro/src/DeltaBundler/Graph.js), [rebuild](https://raw.githubusercontent.com/facebook/metro/main/packages/metro/src/DeltaBundler/DeltaCalculator.js), [clients](https://raw.githubusercontent.com/facebook/metro/main/packages/metro/src/HmrServer.js), [CI flag](https://raw.githubusercontent.com/expo/expo/sdk-58/packages/@expo/cli/src/start/server/metro/instantiateMetro.ts) | one broken file holds back every worker; `CI=1` stops watching | [expo] | read 26 |
| [Metro settings](https://metrobundler.dev/docs/configuration/) | resolver hook; linked folders need `watchFolders` | [expo], [ch0] | read 26, 27 |
| [Route loader](https://github.com/expo/expo/blob/1adde4b04221b1df88f4e61a007cd6c5f938d4d0/packages/expo-router/_ctx/_ctx.web.js) | every route is in the bundle | [expo] | copy on `main` read 26; this link search |
| [Expo CLI](https://docs.expo.dev/more/expo-cli/), [async routes](https://docs.expo.dev/router/web/async-routes/), [server rendering](https://docs.expo.dev/router/web/server-rendering/), [route errors](https://docs.expo.dev/router/error-handling/), [dev tools](https://docs.expo.dev/develop/tools/) | ports, export, keeping a bad screen local, development builds | [expo] | read 26 |
| [Server bundle change](https://github.com/expo/expo/pull/50867), [typed routes error](https://github.com/expo/expo/issues/54190), [symlinks](https://github.com/expo/expo/issues/55811) | server bundles not split; typed route limits | [expo] | search |
| [Leave guard](https://docs.expo.dev/router/advanced/prevent-screen-removal/) | `usePreventRemove` | [ch3] | search |
| [Router intro](https://docs.expo.dev/router/introduction/), [native tabs](https://docs.expo.dev/router/advanced/native-tabs/) | each screen opens by link; web tabs are basic | [tap] | read 26 |
| [Platform files](https://docs.expo.dev/router/advanced/platform-specific-modules/) | `.web.tsx` replaces phone code | [tap] | not checked |
| [Secure store](https://docs.expo.dev/versions/latest/sdk/securestore/) | no web; iOS may keep values after uninstall | [ch3] | read 27 |
| [Maps](https://docs.expo.dev/versions/latest/sdk/map-view/) | no web | [expo] | read 26 |
| SDK 58 pages: [index](https://docs.expo.dev/versions/v58.0.0/), [glass](https://docs.expo.dev/versions/v58.0.0/sdk/glass-effect/), [mesh](https://docs.expo.dev/versions/v58.0.0/sdk/mesh-gradient/), [maps](https://docs.expo.dev/versions/v58.0.0/sdk/maps/), [keyboard](https://docs.expo.dev/versions/v58.0.0/sdk/keyboard-controller/), [UI](https://docs.expo.dev/versions/v58.0.0/sdk/ui/), [Skia](https://docs.expo.dev/versions/v58.0.0/sdk/skia/), [haptics](https://docs.expo.dev/versions/v58.0.0/sdk/haptics/) | what the web preview cannot show | [tap], [ch8] | read 26 (lines picked out) |
| [Skia](https://docs.expo.dev/versions/latest/sdk/skia/), [SQLite](https://docs.expo.dev/versions/latest/sdk/sqlite/) | web setup; extra isolation headers | [expo], [ch8] | search |
| [Web compatibility](https://github.com/necolas/react-native-web/blob/6d4ca65c7c52e04e37368688018c8bc27ee8b59d/packages/react-native-web-docs/src/pages/docs/getting-started/react-native-compatibility.md) | `Alert.alert` does nothing on web | [tap] | web copy read 26 |
| [react-native-web](https://github.com/necolas/react-native-web) | `testID` becomes `data-testid` | [ch0], [ch7] | code read 26 |
| [View](https://reactnative.dev/docs/view) | `testID` stops view flattening | [ch0], [ch7] | page: search; React Native source read 27 |
| [Fast refresh](https://reactnative.dev/docs/fast-refresh), [Reanimated shared elements](https://docs.swmansion.com/react-native-reanimated/docs/shared-element-transitions/overview/) | every save refreshes screens; not on web | [tap] | read 26; search |
| [HeroUI Native](https://heroui.com/en/docs/native/getting-started/quick-start) / [release 1.1.2](https://heroui.com/en/docs/native/releases/v1-1-2) | "not recommended for web"; web fixes | [tap] | read 26 / search |
| [Uniwind](https://docs.uniwind.dev/quickstart) | where the style file must sit | [flaws] | read 26 |
| [Hermes Intl](https://github.com/facebook/hermes/blob/main/doc/IntlAPIs.md) / [plural polyfill](https://formatjs.github.io/docs/polyfills/intl-pluralrules) | phone formatting differs; no plural rules | [ch3] | read 27 / search |
| [hermesc on Linux ARM](https://github.com/meta/hermes/pull/2195) | use x86-64 build machines | [expo] | read 26 |
| [Internal builds](https://docs.expo.dev/build/internal-distribution/), [pricing](https://expo.dev/pricing), [Expo Go and the App Store](https://expo.dev/changelog/expo-go-and-app-store-may-2026) | APK by QR, 100 iPhones, free tier, Expo Go delays | [expo], [tap] | read 26 |
| [Update in dev client](https://docs.expo.dev/eas-update/expo-dev-client/), [updates](https://docs.expo.dev/eas-update/how-it-works/), [local builds](https://docs.expo.dev/build-reference/local-builds/), [iOS submit](https://docs.expo.dev/submit/ios/), [Expo Go forum](https://replit.discourse.group/t/expo-go-sdk-57-sdk-58/13816) | updates need matching native code; cloud iOS | [expo] | search |
| [App Store rules](https://developer.apple.com/app-store/review/guidelines/), [Apple crackdown](https://9to5mac.com/2026/03/30/apple-steps-up-crackdown-on-vibe-coding-apps-pulls-anything-from-the-app-store/), [iOS local network](https://developer.apple.com/documentation/bundleresources/information-property-list/nsapptransportsecurity/nsallowslocalnetworking), [Android verification](https://developer.android.com/developer-verification) | review risk; plain http on the LAN; developer checks | [expo], [ch3], [ch8] | search |
| [Expo MCP](https://docs.expo.dev/mcp/), [expo/skills](https://github.com/expo/skills) | one dev server; rule texts to copy | [expo], [tap] | read 26 |
| [agent-cli](https://github.com/expo/expo-agent-cli), [device hub](https://github.com/expo/expo-device-hub) | named as tools | [expo] | not checked |
| TypeScript [7.0](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/), [7.1](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1/), [references](https://www.typescriptlang.org/docs/handbook/project-references.html), [exclude](https://www.typescriptlang.org/tsconfig/#exclude), [Expo guide](https://docs.expo.dev/guides/typescript/), [ESLint guide](https://docs.expo.dev/guides/using-eslint/) | speed; 7.1 in the harness only; one whole-app type check | [expo], [ch7] | read 26 |
| [typescript-eslint](https://github.com/typescript-eslint/typescript-eslint/issues/13457), [ESLint threads](https://eslint.org/blog/2025/08/multithread-linting/), [Biome](https://biomejs.dev/introduction/comparison-with-other-tools/), [timing test](https://fabwaseem.com/blog/oxlint-vs-eslint), [Oxlint](https://dev.to/alanwest/eslint-vs-oxlint-vs-biome-oxlints-50-100x-drops-to-48x-with-js-plugins-3n8m) | lint speed and support | [expo] | search |

## Database and server

| Source | Taken from it | Used in | How sure |
| --- | --- | --- | --- |
| [PGlite](https://pglite.dev/docs/api) | one connection; dump, load, clone | [ch0], [ch3] | read 27 |
| [Drizzle issue](https://github.com/drizzle-team/drizzle-orm/issues/5307) | migration questions hang unattended | [ch3] | search |
| [TanStack network mode](https://tanstack.com/query/latest/docs/framework/react/guides/network-mode) | default mode sends offline writes later | [ch3] | read 27 |
| [macOS sandbox report](https://github.com/apple/containerization/issues/737) | `sandbox-exec` works on macOS 15, does not nest | [ch0], [ch5] | search |

## Checks, phone and browser drivers

| Source | Taken from it | Used in | How sure |
| --- | --- | --- | --- |
| [Playwright clock](https://playwright.dev/docs/clock) | also fakes animation frames | [ch0], [ch7] | search |
| Playwright [emulation](https://playwright.dev/docs/emulation), [browsers](https://playwright.dev/docs/browsers), [contexts](https://playwright.dev/docs/browser-contexts), [MCP](https://github.com/microsoft/playwright-mcp), [releases](https://github.com/microsoft/playwright/releases) | "iPhone" is only screen size; a context per worker | [tap] | read 26 |
| agent-device [repo](https://github.com/callstack/agent-device), [Expo page](https://docs.expo.dev/agents/agent-device/), [install](https://agent-device.dev/docs/installation), [commands](https://agent-device.dev/docs/commands), [releases](https://github.com/callstack/agent-device/releases) | the pick for phone taps | [tap] | read 26 |
| Argent [tools](https://docs.swmansion.com/argent/docs/reference/tools/), [node client](https://docs.swmansion.com/argent/docs/reference/node-client/), [platforms](https://docs.swmansion.com/argent/docs/fundamentals/supported-platforms/), [cloud](https://docs.swmansion.com/argent/docs/cloud/fundamentals/getting-started/), [devices](https://docs.swmansion.com/argent/docs/features/physical-devices/), [repo](https://github.com/software-mansion/argent), [licence](https://github.com/software-mansion/argent/blob/main/LICENSE.txt), [benchmark](https://argent.swmansion.com/blog/ai-agent-ios-app-control-benchmark/) | the rival driver; closed binaries | [tap] | read 26 |
| [mobile-mcp](https://github.com/mobile-next/mobile-mcp), [mobilecli licence](https://github.com/mobile-next/mobilecli/blob/main/LICENSE), [Maestro MCP](https://docs.maestro.dev/get-started/maestro-mcp), [Maestro iOS](https://docs.maestro.dev/get-started/supported-platform/ios), [install](https://docs.maestro.dev/maestro-cli/how-to-install-maestro-cli), [releases](https://github.com/mobile-dev-inc/Maestro/releases), [expo-mcp package](https://www.npmjs.com/package/expo-mcp) | why not these | [tap] | read 26 |
| Issues: [agent-device](https://github.com/callstack/agent-device/issues/5981), [Argent](https://github.com/software-mansion/argent/issues/547), [mobile-mcp a](https://github.com/mobile-next/mobile-mcp/issues/573), [b](https://github.com/mobile-next/mobile-mcp/issues/581), [Maestro](https://github.com/mobile-dev-inc/Maestro/issues/3757) | known faults | [tap] | search (titles) |
| [RocketSim benchmark](https://www.rocketsim.app/blog/ios-simulator-mcp/), [emulator memory, apksim](https://gist.github.com/tajchert/ccc05e87d94c3ab19b3e986afd504d0a) (both third party) | tap times; about 4 GB per emulator | [tap] | read 26 |
| Android [acceleration](https://developer.android.com/studio/run/emulator-acceleration), [command line](https://developer.android.com/studio/run/emulator-commandline), [Xcode support](https://developer.apple.com/support/xcode/) | KVM for servers; Xcode versions | [tap], [expo] | read 26 |
| [maestro-ios-device](https://github.com/devicelab-dev/maestro-ios-device), [Xcode 27 forum](https://forum.cursor.com/t/self-hosted-macos-worker-computer-use-clicks-on-xcode-27-device-hub-simulator-dont-register-as-taps-screenshots-work-android-emulator-works/176076), [AWS Mac](https://aws.amazon.com/ec2/instance-types/mac/) | no official iPhone; click tools broke; 24-hour minimum | [tap] | search |

## Lessons from other app builders

All are in [lessons] under the number shown; [ch7] also cites L20-L22 and L37.

| Source | Taken from it | How sure |
| --- | --- | --- |
| L1 [Cognition](https://cognition.com/blog/multi-agents-working) | parallel writers are fragile; a fresh reviewer helps | read 26 |
| L2, L11 Anthropic: [compiler](https://www.anthropic.com/engineering/building-c-compiler), [research system](https://www.anthropic.com/engineering/multi-agent-research-system) | parallel work fails on unsplittable tasks; token cost | read 26 |
| L18, L31, L39, L47 Anthropic: [app harness](https://www.anthropic.com/engineering/harness-design-long-running-apps), [long runs](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents) | separate evaluator; pass/fail list; costs | read 26 |
| L3-L5, L45, L48 Cursor: [scaling](https://cursor.com/blog/scaling-agents), [codebases](https://cursor.com/blog/self-driving-codebases), [swarm cost](https://cursor.com/blog/agent-swarm-model-economics) | planner and workers; shared decisions first | read 26 |
| L10, L32, L42 Replit: [Agent 4](https://replit.com/blog/live-from-hq-agent4-launch-pt2), [self-testing](https://replit.com/blog/automated-self-testing), [reminders](https://replit.com/blog/decision-time-guidance) | dependency order; dead buttons; short reminders | read 26 |
| L14, L43, L28 OpenAI: [harness](https://openai.com/index/harness-engineering/), [frontends](https://developers.openai.com/blog/designing-delightful-frontends-with-gpt-5-4) | rules as lints; a short map; restraint in design | read 26 |
| L17, L35, L38 Lovable: [rebuilds](https://lovable.dev/blog/how-we-built-lovable-and-why-we-keep-rebuilding-it), [benchmark](https://lovable.dev/blog/the-app-is-the-benchmark), [complaint tool](https://lovable.dev/blog/we-gave-our-agent-a-vent-tool) | fixed chain; judge the app; agents report harness bugs | read 26 |
| L13 [v0](https://vercel.com/blog/how-we-made-v0-an-effective-coding-agent), L16 [Bolt](https://bolt.new/blog/bolt-design-system-agents), L27 [Claude design skill](https://claude.com/resources/articles/improving-frontend-design-through-skills) | code fixers; own components; generic looks | read 26 |
| L12, L33 [MobileForge](https://arxiv.org/abs/2607.28645) | drift across screens; buttons that do nothing | read 26 |
| L19 [web critic](https://arxiv.org/abs/2604.05839), L20 [critique harms](https://arxiv.org/abs/2611.38442), L22 [UI judge](https://arxiv.org/abs/2510.08783), L25 [taste](https://arxiv.org/abs/2511.20513), L29 [UI-Bench](https://arxiv.org/abs/2508.20410), L34, L49 [app.build](https://arxiv.org/abs/2509.03310), L46 [long horizon](https://arxiv.org/abs/2612.21569) | visual review is weak beyond one round; taste differs; checks matter | passages 26 |
| L9 [Co-Coder](https://arxiv.org/abs/2606.00953), L23 [mobile rating](https://arxiv.org/abs/2609.05423), L24 [heuristics](https://arxiv.org/abs/2507.02306), L26 [UICrit](https://arxiv.org/abs/2407.08850), L36 [SpecBench](https://arxiv.org/abs/2605.21384), L37 [escalation](https://arxiv.org/abs/2608.29460), L40 [masking](https://arxiv.org/abs/2508.21433), L41 [compaction](https://arxiv.org/abs/2610.31778), L44 [context files](https://arxiv.org/abs/2602.11988), L50 [TurnCost](https://arxiv.org/abs/2610.15093) | split by dependencies; anti-cheating; hide old output; cost by turns | abstract 26 |
| L6 [Google](https://research.google/blog/towards-a-science-of-scaling-agent-systems-when-and-why-agent-systems-work/), L7 [CooperBench](https://arxiv.org/abs/2601.13295), L8 [spec gap](https://arxiv.org/abs/2603.24284), L15 [fixed components](https://doi.org/10.1371/journal.pone.0362573), L21 [ScreenProof](https://arxiv.org/abs/2611.10234), L30 [design claims](https://arxiv.org/abs/2607.22928) | coordination losses; false alarms from reviewers | **search** |

## Other

| Source | Taken from it | Used in | How sure |
| --- | --- | --- | --- |
| [OpenCode](https://github.com/sst/opencode), [Codex](https://github.com/openai/codex), [bolt.diy](https://github.com/stackblitz-labs/bolt.diy), [Dyad](https://github.com/dyad-sh/dyad), [VibeSDK](https://github.com/cloudflare/vibesdk) | other harnesses and builders compared | [old] | the old page says read 26 |
| [Code in JSON](https://aider.chat/2024/08/14/code-in-json.html), [edit formats](https://aaroncql.com/writings/harness-problem), [AI SDK loop](https://ai-sdk.dev/docs/reference/ai-sdk-core/tool-loop-agent), [Agent SDK hosting](https://code.claude.com/docs/en/agent-sdk/hosting), [Replit Agent 4](https://replit.com/blog/introducing-agent-4-built-for-creativity) | writing code; loop choices; limits | [old] | the old page says read 26 |
| [SDK 59 beta](https://expo.dev/changelog/sdk-59-beta), [Reanimated 4.8](https://swmansion.com/changelog/reanimated-4-8-0/), [Apple blocks updates](https://www.macrumors.com/2026/03/18/apple-blocks-updates-for-vibe-coding-apps/), [Supabase exposure](https://www.upguard.com/labs/research/everything-everywhere-systemic-data-exposure-in-supabase-apps) | stack and risks | [old] | the old page says read 26 |
| [Claude Code model settings](https://code.claude.com/docs/en/model-config) | model and effort for the study | [handoff](../history/HANDOFF-2026-12-26.md) | the handoff says read 26 |
| Router guides, Metro server files, Node module rules (in the [raw list](web-raw.md)) | checking "does Expo allow it" | [critic report](../agents/45-critic-does-expo-allow-it.md) | read 26 |

## Claims with no source behind them, or marked guess

| Claim | Where | What there is |
| --- | --- | --- |
| A model writes a good screen that passes tests it did not write | [design](../design/README.md) | nothing; test by hand first |
| Every time, cost and size (USD 25-50 per 20 screens, block sizes, 180k soft cap, cache hit targets, seats and slots) | all chapters | guesses |
| Newer Claude tokenizers give about 30% more tokens | [ch6] 6.9 | no source recorded |
| Claude has "cache diagnostics" | [ch6] 6.5 | no link |
| Haiku's price rises above 100,000 tokens; picture token sizes (430, 3,800, 1,568 px) | [ch6] | from Claude docs read while writing; no link |
| Hono 5.0.5 or later (security fixes) | [ch3] | a search only, no link |
| Victory Native pinned at 42.0.1 | [ch3] | no link; requirements say versions read 26 |
| Android release builds block plain http; Android share results; Google key for maps; `sharp` cannot read HEIC | [ch3] | "reportedly", "not re-checked" or guess |
| Pexels limits and attribution; Pixabay forbids mass use | [ch5] | from requirements 19; "not verified" |
| `sandbox-exec` on macOS 26; no solid memory limit per process | [ch0], [ch5] | not confirmed; guess |
| One phone build holds every library; fingerprint tool; a free Apple ID install lasts 7 days | [ch8] | guess, or no link |
| `/tasks/write` wins over `/tasks/:task_id`; stuck-detector limits | [ch2], [ch5] | guess |
| "Checked facts" on `testID` (page), Playwright clock and the sandbox | [ch0] section 13 | resting partly on search excerpts |
| Rows marked "primary" for Google Cloud, GLM prices and thinking, Qwen errors, DeepSeek API, Kimi output cap | [caching] | search excerpts |
| Parallel writers on app screens; cost of a 20 to 60 screen app | [lessons] | no study or public figure |
| All caching and Pi behaviour | [ch0], [ch6] | documents and code only; nothing run |

## Raw records

- [Every page and search](web-raw.md) (124 pages, 126 searches). `[EMAIL]` in two unpkg links is a blanked `react-native-web@0.21.2`.
- [The code that was studied](code.md) and [the checks run in the chat](checks.md).

[caching]: ../analysis/research/caching-and-limits.md
[expo]: ../analysis/research/expo-and-checks.md
[tap]: ../analysis/research/look-and-tap.md
[lessons]: ../analysis/research/lessons.md
[ch0]: ../design/00-decisions.md
[ch2]: ../design/02-book-app-model-generators.md
[ch3]: ../design/03-runtime-server-backend.md
[ch5]: ../design/05-workers-and-tools.md
[ch6]: ../design/06-context-cache-models.md
[ch7]: ../design/07-verification-and-repair.md
[ch8]: ../design/08-user-experience-and-changes.md
[arch]: ../analysis/architecture.md
[flaws]: ../analysis/flaws.md
[reviews]: ../reviews/reviews.md
[old]: ../history/AGENT-5-HARNESS.md
