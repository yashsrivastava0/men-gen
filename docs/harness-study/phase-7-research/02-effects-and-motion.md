# 02 Effects and motion: what the template can do cheaply

As of 2027-01-02, for `harness/template` (Expo 58.1.5, React Native 0.88.2, Reanimated 4.7.1, react-native-web 0.21.4).

**How sure:** `[code]` read in the installed packages · `[test]` tried in a small script or page · `[docs]` official page · `[3rd]` someone else · `[mine]` my judgement. **No phone was available: nothing here was seen on an iPhone or an Android phone.** File names are inside `template/node_modules` unless they start with `frontend/` or `runtime/`.

## Decision table

"All" = iPhone, Android and browser. Cost is `[mine]` unless marked.

| Id | Technique: what it gives | How, with what is installed | Works on | Cost and how it fails | Verdict |
| --- | --- | --- | --- | --- | --- |
| E1 | **Layered shadow with a light edge**: a real object, not a box | `boxShadow: '0px 1px 2px …, 0px 12px 28px …, inset 0px 1px 0px rgba(255,255,255,.5)'` | All. Android 9+ outer, 10+ inset | Cheap while still. Animating size or blur draws it again; move the view instead. A parent with `overflow: hidden` cuts it off | **Now**, as new levels in `frontend/theme/depth.ts` |
| E2 | **Tone steps** (ground, sunken, raised, floating) | `backgroundColor` and a hairline | All | Free. The best depth in dark mode and the plain form of everything else | **Now** |
| E3 | **Linear and radial light** | `backgroundImage: 'radial-gradient(circle at 20% 10%, …)'`, several with commas. No `experimental_` any more | All | Cheap. Conic, repeating and `url()` give nothing on phones, without an error | **Now** |
| E4 | Mesh of colour | iOS 18: `expo-mesh-gradient`. Elsewhere 3 or 4 radial gradients (E3) | All, with that fallback | The present fallback is SVG, which Android draws by the processor into a picture | **Now**: change the fallback to E3 |
| E5 | Grain, paper | 128-point noise PNG, `<Image resizeMode="repeat">` at 3 to 6% | All by code; look on each | About 10 to 25 KB once. Too strong looks dirty; never over small text | **Now**, for families that want it |
| E6 | Blur and glass | `GlassView` on iOS 26, `BlurView`; Android: `blurMethod="dimezisBlurViewSdk31Plus"` with `BlurTargetView` | iPhone, browser; Android 12+ if wired | The dearest effect. Plain card below Android 12 | **Now** as it is; Android blur **later** |
| E7 | **Fade at an edge** | A gradient laid over the edge, from the ground colour to the **same** colour at 0 | All | Free. Only over a flat ground | **Now** |
| E8 | Real mask | `Mask` of react-native-svg for a still drawing; masked-view is not installed | All (SVG) | Costs an extra picture in memory on Android | Still drawings only; masked-view **later** |
| E9 | Shaped pieces: ticket, arch | `overflow: 'hidden'` with corners; other shapes as an SVG `Path` behind the content | All | React Native has no `clipPath`: it works in the browser and **silently not** on phones | **Now** by Path |
| E10 | `filter` (blur, saturate, drop shadow) | `filter: 'brightness(.9)'` | Only `brightness` and `opacity` on all | Blur, grey, contrast, drop shadow do nothing on iPhone; blur needs Android 12 | **Never**, except those two |
| E11 | `mixBlendMode` | `'multiply'` with `isolation: 'isolate'` | All, Android 10+ | An extra layer. Colour depends on what lies under it, so contrast cannot be promised | **Later**, for picture tint |
| E12 | Shadow under a drawing | A soft ellipse: `RadialGradient` in the SVG, or E3 behind it | All | Free. SVG filters run on old RenderScript and pixel loops on Android | **Now** by ellipse; SVG filter **never** |
| E13 | Tilt with the phone | `useAnimatedSensor(SensorType.ROTATION)`, max 6 points | Phones; no movement in the desktop preview | Battery; the owner will not see it in the preview | **Later**, one block at most |
| E14 | Press gives | `usePressMotion`, `Press give` | All | Already there | **Keep** |
| E15 | **Figures roll** | One column of 0 to 9 per digit, `translateY`, `fontVariant: ['tabular-nums']`; whole figure as label | All | 1 node per digit. Without the label a reader says ten digits | **Now** |
| E16 | **Rings and bars grow** from the old value | Ring: `strokeDashoffset` (done). Bar: `scaleX` with `transformOrigin: 'left'` | All | An SVG redraws whole on Android for each frame: keep it under about 200 points | **Now** |
| E17 | Row comes, goes, gap closes | `layout={LinearTransition}`, `entering`, `exiting` on short lists | All | Not in FlashList (known blink). Long lists keep `RowMotion` | **Now**, short lists only |
| E18 | Bones to content | The block's own shape, cross-fade of opacity | All | Free if both have the same height | **Now** |
| E19 | **Object stage with a sheet over it** | One scroll view: stage below, a card with large top corners and E1 above; stage scales and fades by scroll | All | 2 or 3 animated nodes. Do not build it with the modal `Sheet` | **Now** |
| E20 | Swipe to confirm | `usePanGesture` as in `Slider.tsx`, `translateX` | All | Needs a plain button for readers and keyboard | **Now** |
| E21 | **Hero that shrinks, pictures slower than the page** | `useAnimatedRef`, `useScrollOffset`, `interpolate` to `transform` and `opacity` | All | `Screen` scrolls with React state today: it must hand out its scroll value | **Now**, after that change |
| E22 | Sticky parts | `stickyHeaderIndices` | All | No fading glass under it on Android | **Now** |
| E23 | Drag along a chart | Pan, one shared value, a line and a bubble as views over a still SVG | All | Do not redraw the SVG while dragging | **Now** |
| E24 | **State changes by style** | `transitionProperty`, `transitionDuration` on `Animated.View` | All | Simplest form; smooth in the browser. **Ignores "less motion"**: the block must set 0 | **Now** |
| E25 | **Travelling picture, one way for all** | Measure the touched picture, open with `animation: 'fade'`, let the new hero start from that place by `transform` | All (not tried yet) | One node. Forward only; back is a fade | **Now**, prove it first |
| E26 | Travelling picture in the browser | `document.startViewTransition` and `viewTransitionName` | Browser | No library. Name must be unique on the page | **Now**, small |
| E27 | Shared elements of Reanimated | 4.8.1, `sharedTransitionTag`, `SharedTransitionBoundary` | iPhone, Android | See the section on screens | **Later**: needs a phone |
| E28 | Zoom of Expo Router | `Link.AppleZoom` | iOS 18+ only, alpha | Only from a `Link`; we go by `router.push` | **Not now** |
| E29 | System tab bar | `expo-router/native-tabs` | Phones; a plain stand-in in the browser | The app loses its own bar | **Never** for styled apps |
| E30 | Own stack animations | JS stack, `react-native-screen-transitions` | Mixed | New native parts; loses the system's back | **Never** |
| E31 | **One clock for a screen** | One context: `order`, step 40 ms, 8 steps at most | All | Free | **Now** |
| E32 | Skia | `@shopify/react-native-skia` 2.14.0 | All | Browser +2.9 MB zipped; app about +4 to 6 MB | **Never** in this phase |
| E33 | Rive | 0.39 MB zipped engine in the browser, native module | All | Clean files need a paid plan | **Never** in this phase |
| E34 | Lottie made by code | Plain JSON, drawn by `lottie-react-native` | All; engine is in the template | Simple shapes only; good character work needs an artist | **Now**, for one or two success scenes |

## Depth

**Takeaway:** four cheap things carry nearly all depth: E1, E2, E3, E12. They run everywhere and cost almost nothing.

**Found**
- `backgroundImage` is a normal style in 0.88; the types keep the `experimental_` name beside it. `[code: react-native/Libraries/StyleSheet/StyleSheetTypes.js:894]` [Docs](https://reactnative.dev/docs/view-style-props) list linear and radial only.
- React Native's own parser accepts angles, `to bottom`, two gradients in one string, `circle at 20% 10%` and `120% 80% at 50% 0%`. It returns an empty list for conic, repeating and `url()`. `[test]`
- react-native-web passes `backgroundImage`, `boxShadow` (string or list), `mixBlendMode`, `maskImage`, `clipPath` and `viewTransitionName` to the browser. It does **not** translate the object form of `filter` and `backgroundImage`, and `experimental_backgroundImage` becomes an unknown property. **Always write strings.** `[test]`
- Outer shadows need Android 9, inset Android 10. `[code: OutsetBoxShadowDrawable.kt, InsetBoxShadowDrawable.kt]` [docs](https://reactnative.dev/docs/view-style-props)
- On iPhone only `brightness` and `opacity` of `filter` work. The rest sits behind `enableSwiftUIBasedFilters`, false in the stable release. `[code: RCTViewComponentView.mm:971, 1224; ReactNativeFeatureFlagsDefaults.h:212]` [docs](https://reactnative.dev/docs/view-style-props)
- react-native-svg on Android draws the whole SVG into a bitmap with the processor. `[code: SvgView.java:130-149, 280]` Its blur uses RenderScript, and `FeTurbulence` (noise) is not built. `[code: FeGaussianBlurView.java:60, FeTurbulence.tsx]`
- `expo-mesh-gradient` has an Android version too `[code]`, but none for the browser. E3 is simpler and equal on both.
- Blur on Android is stable in SDK 58 but needs the content wrapped in `BlurTargetView`; below Android 12 it is slow. [Expo](https://docs.expo.dev/versions/v58.0.0/sdk/blur-view/) A `BlurView` must come after the list it blurs. Same page.

**Follows from it** `[mine]`
- **Trap in our own checks:** `harness/src/trial/measure.ts:100` stops measuring contrast as soon as a parent has a `backgroundImage`. Keep the flat tone on the parent and lay the gradient on an absolute child, as `GradientSurface` does now. Then the check still runs, but only against the flat tone: choose gradient ends that both pass.
- Fade to `alpha(colour, 0)`, not to `transparent`: that word means transparent black and can give a grey edge.
- A full-screen SVG pattern costs about 10 MB of memory on a 1080 x 2400 Android phone (4 bytes a point). Use it for the top band, or a repeated PNG.

## Motion inside a part

**Takeaway:** for a cheap model the simplest correct form is "change a style, name the transition" (E24). But in our design the model writes none: the block does. Inside blocks use E24 for a change of state and shared values for fingers, scrolling and springs.

| | CSS transition (E24) | Shared value |
| --- | --- | --- |
| Written by | style only, no hook | `useSharedValue`, effect, `useAnimatedStyle` |
| Browser | the browser's own animation | JavaScript on each frame |
| Interrupt | turns round from where it is | same, and keeps speed with a spring |
| Spring, finger, scroll | no | yes |
| "Less motion" | **not handled** `[code: no mention in src/css or Common/cpp/reanimated/CSS]` | by `useMotion` |

**Found**
- CSS transitions are supported on all three; do not use `all`. [docs](https://docs.swmansion.com/react-native-reanimated/docs/css-transitions/transition-property/) SVG values (`r`, `strokeDashoffset`, `d`) can be animated too. `[code: src/css/svg]`
- 4.7.1 also has `':active'`, `':focus'` and `':hover'` inside a style value. `[code: src/css/types/pseudo.ts]` `Press` already covers this.
- Animate `transform`, `opacity` and colour, not `width`, `height`, `top`, `margin`. FlashList can blink while something animates. [docs](https://docs.swmansion.com/react-native-reanimated/docs/guides/performance/)
- **A spring lasts 1.5 times its `duration`.** `[code: springConfigs.ts:60, springUtils.ts:269]` So `useMotion().started()` (`style.ms + 50`) tells the tests "at rest" too early for every spring, and a 250 ms spring really takes about 375 ms.
- `Animated.Text` with a shared value as its text comes only in [4.8](https://github.com/software-mansion/react-native-reanimated/releases/tag/4.8.0). In 4.7.1 use E15.

**Follows from it** `[mine]`
- A CSS transition needs the same bookkeeping as `useMotion`: duration 0 with less motion, and `started()` for the tests. Make one helper, `useChange(name)`, that returns the three style values.
- Drag and swipe exist already in `Slider.tsx` and `SwipeRow`; E20 and E23 are the same code in another dress.

## Motion across screens

**Takeaway:** nothing ready-made covers all three platforms. Build one part, `Travel`, with E25 under it now. Put E26 under it in the browser and, after a test on real phones, E27 on the phone.

| Way | iPhone | Android | Browser | State |
| --- | --- | --- | --- | --- |
| Reanimated 4.7.1 | behind a flag | behind a flag | no | experimental |
| Reanimated 4.8.1 | yes | yes | no | on by default |
| Expo zoom | iOS 18+ | no | no | alpha |
| View transitions | no | no | yes | tried, works |
| Measured start (E25) | yes | yes | yes | plain code, untested |

**Found**
- Shared elements: on from 4.8, flag in 4.2 to 4.7, not on web; Android needs react-native-screens 4.28 (we have 4.31). [docs](https://docs.swmansion.com/react-native-reanimated/docs/shared-element-transitions/overview)
- Both pictures must be **mounted when the active screen changes**; on iPhone the target must appear within 500 ms; one tag only once on a screen; an always-active boundary around a nested navigator blocks it; focusing a field on opening disturbs it. [docs](https://docs.swmansion.com/react-native-reanimated/docs/shared-element-transitions/limitations/)
- Expo zoom: iOS 18+, alpha, only inside `Link`, opening can take about a second, trouble with headers. [docs](https://docs.expo.dev/router/advanced/zoom-transition/)
- In the browser the stack keeps every screen and hides the old ones with `display: none`, with no animation at all. `[code: expo-router/build/react-navigation/native-stack/views/NativeStackView.js]` This helps: a hidden picture does not clash with the same name on the new screen.
- **Tried:** a page with react-native-web, the same hidden-screen shape and a target that appears 60 ms late. `document.startViewTransition` moved and resized the picture, there and back, in Chromium 159. The first try back hung, because I waited with `requestAnimationFrame`, which stands still during the change. Wait with an effect or a timer. `[test]` It was not tried with Expo Router itself, nor in Safari or Firefox.
- React 19.3 exports `<ViewTransition>` `[code]`, while [react.dev](https://react.dev/reference/react/ViewTransition) still calls it Canary (seen in a search result). Expo Router's navigation inside a React transition is [experimental](https://docs.expo.dev/router/advanced/navigation-transitions/). The plain browser call is simpler.

**Four things in our template stand in the way** `[code]`, whichever way is chosen:
1. `runtime/shell/screenRoute.tsx` draws an **empty view first** and opens the screen in a focus effect. So the target is not there when the screen changes.
2. The detail loads its data, so the picture is not known yet. The touched row must hand over picture and title.
3. `Screen` wraps its content in `Appear`; the hero would move twice. Hero screens need `arrive={false}` for the hero.
4. Main places are tabs inside the root stack. The boundary belongs around each screen (in `screenRoute`), not around the layouts.

**Is a newer Reanimated worth it?** Not for step 1. It is worth a test as a step of its own.
- 4.8.1 fits React Native 0.88 and needs worklets 0.14 (we have 0.13.3). All installed packages allow that in their stated ranges. `[code]` SDK 58 pins 4.7.1, and [SDK 59's page](https://docs.expo.dev/versions/v59.0.0/sdk/reanimated/) names 4.8.1. npm's newest Expo is still 58.1.5. `[test]`
- What breaks: Expo Go (it holds only its own version; our phone path is a local build, so this matters little), Expo's version check, and a full native rebuild. Changed in 4.8: wrong style values warn instead of throwing, some `SharedTransition` calls are refused, `null` resets a style. [release](https://github.com/software-mansion/react-native-reanimated/releases/tag/4.8.0) Take 4.8.1, not 4.8.0: it fixes Android crashes and freezes. [releases](https://github.com/software-mansion/react-native-reanimated/releases)
- **Not 4.9.0:** its notes ask for Expo 59 and gesture handler 3.5.2 (we have 3.3). Same page.

**A fallback that still feels continuous** `[mine]`: new screen fades in over the same ground colour; its hero starts at the touched place or, if unknown, at 96% size; the title is there at once; the rest follows with E31; the tab bar does not move.

## Motion for a whole screen

**Takeaway:** the parts exist (`useMotion`, `Appear order`), the conductor is missing.

**Proposal** `[mine]`
- One `Scene` context per screen gives the start time and hands out places. Order: hero, title, main figure, then the rest. Step 40 ms, 8 steps at most (as `Appear` does now), so the last part starts after 320 ms. Nothing waits for it: buttons work at once. It plays on the first opening only, never on the way back.
- Tokens by character. Springs as `duration` (feels like) and `dampingRatio`:

| Character | press | change | enter | moment | spring |
| --- | --- | --- | --- | --- | --- |
| calm | 140 | 260 | 320 | 600 | 320, 1.0 |
| precise | 90 | 160 | 200 | 350 | 200, 1.0 |
| playful | 120 | 240 | 280 | 700 | 300, 0.7 |

- A spring can be interrupted and keeps its speed: use it for what a finger holds. Use timing for what only appears.
- Less motion: end state at once, only opacity up to 120 ms. CSS transitions need this by hand (E24).

## Skia, Rive, Lottie

- **Skia:** zipped web file 2,901,522 bytes (`canvaskit.wasm` 0.41.0). `[test]` The project's own page, seen in a [search result](https://shopify.github.io/react-native-skia/docs/getting-started/bundle-size), says about 6 MB more on iPhone, 4 MB on Android with app bundles, 41 MB as one APK, 2.9 MB on the web. Our preview phone build is likely one APK, so the large number may apply `[mine]`. **None of the 30 blocks in PHASE-7 needs it** `[mine]`. What only Skia gives: shaders, real liquid merging, thousands of points.
- **Rive:** files can now be made without its editor, by a [command line tool](https://rive.app/docs/cli/overview) (search result). But free exports show a Rive splash; without it a seat costs USD 17 a month or 108 a year. [pricing](https://rive.app/docs/account-admin/pricing) The runtime package is MIT `[npm]`. It also needs Nitro modules. No.
- **Lottie:** the format is open JSON, so code can write rings, ticks, confetti and simple loops. The browser engine (718 KB zipped) is already in the template. `[test]` Most success scenes are easier as SVG with E16. `[mine]`

## Collections that may be copied

| Source | Licence | Web | Use |
| --- | --- | --- | --- |
| [Reacticx](https://github.com/rit3zh/reacticx) | MIT | not stated; clips "recorded on a device" ([site](https://www.reacticx.com/)) | **Built on Skia too.** Look at single parts; take only those without Skia |
| [react-native-reusables](https://github.com/founded-labs/react-native-reusables) | MIT | tagged react-native-web | Solid plain controls, little depth. We have these already |
| [HeroUI Native](https://github.com/heroui-inc/heroui-native) | Apache 2.0 | not stated | Ideas only, as decided (B11) |
| Reanimated's own examples | MIT, as the package `[code]` | partly | Best source for gesture and scroll code |
| [enzomanuelmangano/demos](https://github.com/enzomanuelmangano/demos) | own licence | - | Apps may use it; **passing the code on is forbidden** ([licence](https://raw.githubusercontent.com/enzomanuelmangano/demos/main/LICENSE.md)). A harness passes code on, so: never copy |

**Gap:** GitHub's data service was blocked, so dates of the last changes are unknown. I did not read the source of single parts.

## Budget for a phone of USD 100 to 150

**Official number:** at most 100 animated components at once on cheap Android, 500 on iPhone. [docs](https://docs.swmansion.com/react-native-reanimated/docs/guides/performance/) I found no official number for shadows or blurs. Blur elsewhere, on a Pixel 6: the author of [Haze](https://chrisbanes.github.io/haze/performance) reports between 3-5% and about 25% longer frames, depending on the measure (search result). `[3rd]`

Starting limits for each visible screen `[mine]`, to be corrected by measuring:

| | Full | Light (slow phone) |
| --- | --- | --- |
| Live blurs | 2 | 0 |
| Views with a soft shadow | 12, at most 3 layers each | 6, one layer |
| Large gradients | 3 | 2 |
| Nodes moving at once | 30 | 12 |
| SVG redrawn each frame | 1, under 200 points | 0 |
| Endless animations | 1 | 0 |

**Without a phone**, in the preview: count these by `getComputedStyle` and `document.getAnimations()`; fail on an animation of `width`, `height`, `top` or `margin`; slow the processor 4 to 6 times in Chromium and count long frames. This compares two versions of one screen. It says **nothing** about shadow and blur cost on Android.

**With a phone:** a release build, `PerformanceMonitor` of Reanimated (exported in 4.7.1 `[code]`), and `adb shell dumpsys gfxinfo <app>`. Measure three things: fast scroll, opening a detail, a sheet pulled up.

**Weak spot:** `frontend/theme/settings.ts` calls a phone slow below 3.5 GB of memory. A cheap phone with 4 GB or more gets full effects. In the browser memory is unknown, so the preview always shows full effects. Show the plain form beside it.

## Where PHASE-7.md is wrong or too hopeful

1. **"The travelling picture works on iPhone and Android only."** Too pessimistic: the browser can do it (E26), and E25 should work everywhere. Also too hopeful: on phones a newer library alone is not enough; the four points above block it first.
2. **"The libraries are installed already"** is true, but `Screen` gives out no scroll value, so "the hero shrinks into the bar" and "pictures move slower" need a change in `base` first.
3. **"Ordinary motion under 250 ms"**: springs run 1.5 times longer than their number.
4. **Reacticx** is listed beside "Skia only if needed", but it is built on Skia. Expect to use few of its parts.
5. **"A removed row closes its gap"**: fine in short lists, not in FlashList. Long lists keep the present dimming.
6. **Glass** is a browser and iPhone effect today; the owner will see more in the preview than on a cheap Android phone.
7. **D6, smooth on a cheap Android phone,** cannot be shown in step 1, nor in the cloud. It needs a real phone and a release build.

## Not answered

- No phone test of anything, and no frame times of our own.
- E25 is a design, not tried. E26 was tried outside Expo Router.
- Whether Expo's ready-built iPhone libraries exist for Reanimated 4.8.1 under SDK 58, or whether it must be compiled.
- Licence text of Rive's exported files, and the market's real memory sizes at USD 100 to 150.

The scripts are in `/tmp/claude-0/s/899192828447/scratchpad/effects/` (`grad.cjs`, `rnw.cjs`, `vt.jsx`, `vt.cjs`); they are not kept.
