# Look and tap: how the harness sees and uses the app

Read on 2026-12-26. Research only: nothing was installed or run. **[primary]** = the maker's docs, repo or registry. **[third party]** = someone else. **[my inference]** = mine, no link.

## Verdict

1. **`look`:** our own small tool on Playwright against the Expo web preview, for every screen builder. Phone pictures from one shared simulator, for fewer screens. [my inference]
2. **`tap`:** agent-device, called from our TypeScript code. Playwright on the web. Try Argent against it. [my inference]
3. **Biggest risk:** HeroUI Native, the planned base library, says it is "currently not recommended for web use" [[primary]](https://heroui.com/en/docs/native/getting-started/quick-start). The browser preview (requirements 10) rests on it.
4. **This Mac cannot run a phone today:** no Xcode, no Android SDK, no Java. [primary: checked on this Mac, no link]

## How each tool looks and taps

| Tool | Picture, element tree, actions | Called as | Source |
| --- | --- | --- | --- |
| agent-device (Callstack) | screenshot, can draw refs on it; accessibility snapshot with refs and test IDs; press, fill, swipe, gestures, alerts | CLI, MCP, Node API | [[primary]](https://github.com/callstack/agent-device) [[primary]](https://docs.expo.dev/agents/agent-device/) |
| Argent (Software Mansion) | screenshot, picture diff; element tree and React component tree; tap, swipe, pinch, type | MCP, CLI, Node SDK | [[primary]](https://docs.swmansion.com/argent/docs/reference/tools/) [[primary]](https://docs.swmansion.com/argent/docs/reference/node-client/) |
| mobile-mcp | screenshot; element list with coordinates and refs; tap, swipe, drag, type | MCP | [[primary]](https://github.com/mobile-next/mobile-mcp) |
| Maestro MCP | `take_screenshot`; `inspect_screen`; no tap tool, you tap by running a YAML flow | CLI, MCP | [[primary]](https://docs.maestro.dev/get-started/maestro-mcp) |
| Expo MCP | screenshot; finds one view by test ID, no full tree listed; tap by test ID or x,y; type, scroll | Expo's remote server plus `expo-mcp` in the app | [[primary]](https://docs.expo.dev/mcp/) |
| Playwright (web only) | page screenshot; accessibility snapshot; click, type | library, CLI, MCP | [[primary]](https://github.com/microsoft/playwright-mcp) |

## Where each runs

| Tool | iOS sim / Android emu / real phone | On Linux | Needs | Source |
| --- | --- | --- | --- | --- |
| agent-device | yes / yes / both (iPhone needs signing) | Android, web; iOS only remote or cloud | Node 22.12+ (web: 24), Xcode, `adb` | [[primary]](https://agent-device.dev/docs/installation) |
| Argent | yes / yes / iPhone (not iPad), Android | Android, web; iOS only on Argent Cloud | Node 22.18+, Xcode, `adb` | [[primary]](https://docs.swmansion.com/argent/docs/fundamentals/supported-platforms/) |
| mobile-mcp | yes / yes / both | Android | Node 20+, Xcode tools, `adb` | [[primary]](https://github.com/mobile-next/mobile-mcp) |
| Maestro | yes / yes / Android; no official iPhone | Android, web (beta, Chromium) | Java 17+ | [[primary]](https://docs.maestro.dev/get-started/supported-platform/ios) [[primary]](https://docs.maestro.dev/maestro-cli/how-to-install-maestro-cli) [[third party]](https://github.com/devicelab-dev/maestro-ios-device) |
| Expo MCP (local) | yes / yes / no iPhone | iOS needs macOS | SDK 54+, Expo account | [[primary]](https://docs.expo.dev/mcp/) |
| Playwright | none: browser only | yes, headless | Node | [[primary]](https://playwright.dev/docs/emulation) |

## Licence and maturity (GitHub and npm, 2026-12-26)

| Tool | Licence and catch | Stars / releases / latest | Source |
| --- | --- | --- | --- |
| agent-device | MIT; repo from Jan 2026 | 5,899 / 183 / 0.22.15 (25 Dec) | [[primary]](https://github.com/callstack/agent-device/releases) |
| Argent | Apache-2.0 code, **closed binaries** usable only with Argent; telemetry on | 3,443 / 53 / 0.40.0 (23 Dec) | [[primary]](https://github.com/software-mansion/argent/blob/main/LICENSE.txt) [[primary]](https://github.com/software-mansion/argent) |
| mobile-mcp | Apache-2.0, but built on `mobilecli` (FSL: no competing use); telemetry on | 11,605 / 74 / 1.0.24 (24 Dec) | [[primary]](https://github.com/mobile-next/mobile-mcp) [[primary]](https://github.com/mobile-next/mobilecli/blob/main/LICENSE) |
| Maestro | Apache-2.0 | 16,865 / 149 / CLI 2.14.0 (14 Dec) | [[primary]](https://github.com/mobile-dev-inc/Maestro/releases) |
| Expo MCP | package MIT, server is Expo's; screenshots pass through it; needs a flag named `UNSTABLE` | `expo-mcp` 0.2.4 (12 Feb) | [[primary]](https://docs.expo.dev/mcp/) [[primary]](https://www.npmjs.com/package/expo-mcp) |
| Playwright | Apache-2.0 | 103,486 / - / 1.66.1 (18 Dec) | [[primary]](https://github.com/microsoft/playwright/releases) |

Also seen, not studied deeply: Apple's Xcode MCP (iOS only), Appium MCP, RocketSim (Mac app). Nothing clearly stronger for us. [my inference]

## Speed

- Argent's maker's own benchmark (iOS, 60 tasks, Dec 2026): Argent 19 s a task, 97.7% done; agent-device 21 s, 93.5%, about half the cost; mobile-mcp 26 s, 96.0% [[primary]](https://argent.swmansion.com/blog/ai-agent-ios-app-control-benchmark/).
- A rival's benchmark, older versions, median tap: mobile-mcp 0.55 s, Argent 0.94, agent-device 1.31, Maestro MCP 1.70. Reading the tree: 0.08 to 0.20 s for all four [[third party]](https://www.rocketsim.app/blog/ios-simulator-mcp/).
- No screenshot timing found. We must measure it. [my inference]

## Parallel workers and the bundler

- One simulator cannot run two copies of one app. agent-device claims devices and scopes sessions by git worktree [[primary]](https://agent-device.dev/docs/commands). Our workers share one worktree, so each needs a named session or a queue. [my inference]
- One Metro bundler can serve several devices [[primary]](https://docs.swmansion.com/argent/docs/reference/tools/). One Metro per worktree on its own port also works [[primary]](https://agent-device.dev/docs/commands). Expo MCP allows one dev server only [[primary]](https://docs.expo.dev/mcp/).
- We share one project, so every save refreshes every connected screen [[primary]](https://reactnative.dev/docs/fast-refresh). A picture can show another worker's half-done code. Take pictures only after `check` passes. [my inference]
- An Android emulator takes about 4 GB of memory [[third party]](https://gist.github.com/tajchert/ccc05e87d94c3ab19b3e986afd504d0a). With 16 GB, plan one iOS simulator and one emulator, **not one per worker**. [my inference]
- Web is different: each worker gets its own isolated browser context [[primary]](https://playwright.dev/docs/browser-contexts).
- Every Expo Router screen can be opened by a link [[primary]](https://docs.expo.dev/router/introduction/), so `look` = open the link, wait, take the picture. [my inference]

## Known failures

- **agent-device:** open bug, a press can go through an overlay [[primary]](https://github.com/callstack/agent-device/issues/5981).
- **Argent:** fixed bug, tap reported success but never landed [[primary]](https://github.com/software-mansion/argent/issues/547). On Android its helper locks out other UI automation for up to 3 idle minutes [[primary]](https://docs.swmansion.com/argent/docs/reference/tools/). On a real iPhone it cannot change dark mode or text size [[primary]](https://docs.swmansion.com/argent/docs/features/physical-devices/).
- **mobile-mcp:** open, agent crashes on an iOS 27 iPhone [[primary]](https://github.com/mobile-next/mobile-mcp/issues/573); with two iPhones, commands go to the wrong one [[primary]](https://github.com/mobile-next/mobile-mcp/issues/581).
- **Maestro:** open, typing still kills its driver on the iOS 27.2 simulator [[primary]](https://github.com/mobile-dev-inc/Maestro/issues/3757).
- **Xcode 27:** the Simulator window moved into "Device Hub"; tools that click the window stopped tapping, Maestro still worked [[third party]](https://forum.cursor.com/t/self-hosted-macos-worker-computer-use-clicks-on-xcode-27-device-hub-simulator-dont-register-as-taps-screenshots-work-android-emulator-works/176076).

## What the web preview can NOT show

- **HeroUI Native:** not recommended on web [[primary]](https://heroui.com/en/docs/native/getting-started/quick-start). Release 1.1.2 lists web fixes, so it may partly work [[primary]](https://heroui.com/en/docs/native/releases/v1-1-2).
- **Liquid glass:** iOS 26+ only, a plain view elsewhere [[primary]](https://docs.expo.dev/versions/v58.0.0/sdk/glass-effect/).
- **Not on web at all:** mesh gradient [[primary]](https://docs.expo.dev/versions/v58.0.0/sdk/mesh-gradient/), maps [[primary]](https://docs.expo.dev/versions/v58.0.0/sdk/maps/), keyboard controller [[primary]](https://docs.expo.dev/versions/v58.0.0/sdk/keyboard-controller/), SwiftUI and Compose parts [[primary]](https://docs.expo.dev/versions/v58.0.0/sdk/ui/), shared element transitions [[primary]](https://docs.swmansion.com/react-native-reanimated/docs/shared-element-transitions/overview/).
- **Silently missing or fake:** `Alert.alert()` does nothing; pull to refresh, Android back, status bar and keyboard avoiding are absent or mocks [[primary]](https://github.com/necolas/react-native-web/blob/6d4ca65c7c52e04e37368688018c8bc27ee8b59d/packages/react-native-web-docs/src/pages/docs/getting-started/react-native-compatibility.md).
- **Stand-ins:** native tabs become a basic bar [[primary]](https://docs.expo.dev/router/advanced/native-tabs/); Skia needs extra loading [[primary]](https://docs.expo.dev/versions/v58.0.0/sdk/skia/); haptics become browser vibration [[primary]](https://docs.expo.dev/versions/v58.0.0/sdk/haptics/).
- **Other code can run:** `.web.tsx` files replace the phone ones [[primary]](https://docs.expo.dev/router/advanced/platform-specific-modules/).
- Playwright's "iPhone" is only screen size, user agent and touch [[primary]](https://playwright.dev/docs/emulation); its WebKit is not Safari [[primary]](https://playwright.dev/docs/browsers).
- Not real either: notch spacing, keyboard over a field, permission pop-ups, large system text, shadows and fonts, smoothness. [my inference]

So a web picture answers "is it there, does it fit, does the link work". It does not answer "is it premium". [my inference]

## This Mac now

- macOS 26.5.2, Apple silicon, 16 GB, 55 GB free, Node 24; only command line tools; no `adb`, Java or Maestro. [primary: checked on this Mac, no link]
- Expo SDK 58 needs Xcode 26.4+ [[primary]](https://docs.expo.dev/versions/v58.0.0/). Xcode 27 needs macOS 26.6+ [[primary]](https://developer.apple.com/support/xcode/). So install Xcode 26.x, or update macOS first. [my inference]

## A server later

- **iOS** needs a Mac. A rented AWS Mac bills at least 24 hours [[primary]](https://aws.amazon.com/ec2/instance-types/mac/).
- **Cloud simulators from Linux:** Expo Simulators (paid plan, 115 minutes a session) [[primary]](https://docs.expo.dev/eas/simulators/reference/usage-and-billing/), with 60 free minutes a month only "until 2027" [[primary]](https://expo.dev/pricing); Argent Cloud [[primary]](https://docs.swmansion.com/argent/docs/cloud/fundamentals/getting-started/); Callstack's DeviceRouter, paid early access [[primary]](https://github.com/callstack/agent-device).
- **Android emulator** runs with no window [[primary]](https://developer.android.com/studio/run/emulator-commandline). Fast mode needs KVM, and Google says not inside another VM [[primary]](https://developer.android.com/studio/run/emulator-acceleration). So bare metal, or test first. [my inference]
- **apksim** (Google, hidden): no emulator, 0.5 GB, starts in about 1 s, Linux x86_64, undocumented, no Play services [[third party]](https://gist.github.com/tajchert/ccc05e87d94c3ab19b3e986afd504d0a). React Native release builds do not start on it [[primary]](https://docs.swmansion.com/argent/docs/fundamentals/supported-platforms/).

## Recommendation [my inference]

| Tool | Now, on the Mac | Later, on a server |
| --- | --- | --- |
| (a) `look`, screen builder | Playwright library (not MCP) on web: picture, tree, console errors; labelled "browser picture" | the same, headless |
| phone picture | agent-device, one iOS simulator, a queue: example screens, end of each journey, dark mode, large text | Android emulator on Linux; iOS from a rented Mac or cloud before the preview |
| (b) `tap`, fixer and reviewer | agent-device through its Node API; Playwright on web | the same; Maestro flows as repeatable journey tests |

- **Why agent-device:** MIT with no closed part, a Node API, device claims, one set of commands for simulator, emulator, real phone and cloud. Its price: it completed fewer tasks than Argent in Argent's benchmark.
- **Not Expo MCP** (one dev server, data through Expo), **not mobile-mcp** (MCP-shaped, FSL part), **not Maestro for `tap`** (a flow for each tap, no iPhone).
- Keep our own names `look` and `tap`, so the driver can be swapped. Give every element a test ID that starts with the screen ID.

## What to test first

1. **Web against phone:** one example screen with HeroUI Native, motion, glass and gradient, in Playwright and on a real phone side by side (needs a development build). If web misleads, you decide about requirements 10.
2. **Drivers:** install Xcode and a simulator; run agent-device and Argent on the same 10 screens and 1 journey; count seconds, failures, tokens.
3. **Shared bundler:** two devices, one worker saving, one broken file on purpose.
4. **Server:** only then a Linux box with the Android emulator, and apksim beside it.

**Not checked:** nothing was run; cloud prices; agent-device on an iPhone with a free Apple account.
