# IDEAS (optional): dating apps

> Hand-written example of the optional ideas sheet for one category (2026-12-24). It shows what the Research agent could bring, from five web searches made at the same time, seven web pages and one store search. What it is for: [CONTEXT-MAP.md](../../CONTEXT-MAP.md), section 5.

---

Read this once, before the look is chosen. **Nothing here is a rule.** Take one direction, mix two, or make your own; the best result is one nobody on this page has. Never copy a logo, a picture, a text or a whole screen: borrow the thought, not the thing. After the look is chosen it stays the same on every screen.

## 1. What people already know

| App | Look | How it works | Read on |
| --- | --- | --- | --- |
| Tinder | New look since July 2026, the first in almost ten years: name in capitals, a sharper flame, a bold serif for headlines; red, orange and pink, now with blue and green against them ([It's Nice That](https://www.itsnicethat.com/features/porto-rocha-tinder-rebrand-graphic-design-spotlight-140726)). Colours listed by a third party, without a source: #FD2B7B, #FF7158, #424242 ([Mobbin](https://mobbin.com/colors/brand/tinder.md)) | One person at a time on a stack of cards. The swipe came from watching people with real cards: "their natural urge was to throw" the top one aside ([Built In](https://builtin.com/articles/tinder-swipe-design), 2022) | 2026-12-24 |
| Hinge | Black and white carry it: Hinge White #FFFEFD, Hinge Black #1A1A1A, one purple accent #994EA8; a graphic says 80 per cent core colours, 20 per cent others. An editorial serif (Tiempos) with a friendly sans (Modern Era) ([its own brand page](https://hinge.co/brand-resources)) | A profile is a page of photos and answers; a person reacts to one part of it, not to the whole person (search result, page not opened) | 2026-12-24 |
| Bumble | Yellow #FFC629 with white ([Mobbin](https://mobbin.com/colors/brand/bumble.md)); bolder type since 2024 (search result) | Cards too, with a time limit on a new match (search result) | 2026-12-24 |

A store search in the same category also returns Plenty of Fish and Hily, with rating and store link, in about one second.

**What people expect in this category** (our reading): the photo is the hero; one decision at a time; an undo; a clear "it is mutual" moment; block and report always near; proof that a person is real.

**What nobody published:** how the match moment moves, the timings, the touch feedback. Searching did not find it. It comes from our own motion list (section 3), not from a competitor.

## 2. Four complete directions

Colours are checked: text and actions reach a contrast of at least 4.5 to 1 on their background.

| | Letters | Night city | Playground | Gallery |
| --- | --- | --- | --- | --- |
| Feeling | slow, warm, sincere | evening, energy, a little danger | light-hearted, a game | quiet, premium, photo first |
| Background, text | #FBF7F0, #23201D | #0E0B1A, #F4F1FF | #FFF4D6, #1F1B16 | #FFFFFF, #111111 |
| Action, second | #B4432F, #4E6E5D | #FF5C7A (may run into orange), #6EE7D8 | #2F5BFF, #B93A12 | #5B3DF5, #5C5C58 |
| Type | literary serif, quiet sans | wide grotesk, big numbers | round and heavy | thin sans, tiny captions |
| Shape | flat, fine lines, wide margins | glass cards, deep shadow | thick outlines, stickers | sharp corners, no boxes |
| Pictures | one large photo, slight grain | dark, close, city light | cut-outs on colour | full-bleed, no frame |
| Motion | unfolds slowly, soft fades | throws with weight and tilt | squash and stretch | a photo grows into the profile |
| The one moment | a like is a short note, folded and posted | two photos pull together and their light meets | shake the phone for a new question | the profile is one long wall, walked sideways |

## 3. Motion to pick from

| Moment | Idea | Works in Expo with |
| --- | --- | --- |
| Deciding on a person | the card follows the finger, tilts with the distance, and springs back or flies on with the speed of the hand | Gesture Handler `Gesture.Pan()` and Reanimated `withSpring`, which takes the `velocity` of the gesture ([docs](https://docs.swmansion.com/react-native-reanimated/docs/animations/withSpring)) |
| Passing the point of decision | one light tick, so the thumb knows without looking | `expo-haptics` `selectionAsync()`; a match: `notificationAsync(Success)`. On Android the notification kind is simulated with the vibrator ([docs](https://docs.expo.dev/versions/latest/sdk/haptics/)) |
| From card to profile | the photo stays and grows | shared element transition in Reanimated |
| Reading a profile | parts arrive one after the other, once, not at every scroll | Reanimated entering animations |

For people who switched motion off in the phone: Reanimated's spring follows that setting by default (`ReduceMotion.System`); give the same information with a fade or a word. Every gesture also needs a button: a swipe alone cannot be used with a screen reader.

## 4. What to stay away from

The flame, the bee, the wordmarks, their slogans. A pink to orange gradient on everything: it says "copy of Tinder". Smiling stock couples. Pressure by countdown.
