# Look 2: Above the edge

**Free.** Use it, change it or do better, as long as the fixed half (`works/`) holds. Choose once and then keep it everywhere.

- **Idea:** One sprayed orange line, as thick as a thumb, is the edge of the bridge on every screen: a piece or a person stands above it until somebody has answered, only a yes drops them below it, and what was thrown out stays above it for good.
- **Against what the person chose:** read differently
- **Tokens:** `look-2.tokens.json`

## Colours by role

| Role | Light | Dark | Used for | Named by the person |
| --- | --- | --- | --- | --- |
| ground | #E9E6DF | #111920 | dry concrete, the bare wall on every screen; above the line it means not cleared, so it never gets a tint or a pattern |  |
| card | #F8F6F1 | #1C2730 | plates that lead aside or offer one of several answers, and the number keys; always with a thick dark edge, never alone on the ground |  |
| text | #0D1820 | #E9F1F6 | all words and names, the 4 point edge of plates; never paler for being less important |  |
| quiet_text | #415F75 | #AFBFC9 | what is read second; never something one must not miss |  |
| main | #C2410C | #EC8969 | the line, and the one plate 'may be used' that hangs from it, together one connected area; white letters on the plate; never for a number, a warning or 'is out' | S: exact in light |
| text_on_main | #FFFFFF | #341206 | letters and signs on the main colour |  |
| second | #142C42 | #76A8D9 | blue-black like water under the bridge: the numbers, the bar through a number, the plate 'is out' with white letters, what is chosen |  |
| text_on_second | #FFFFFF | #0D1F30 | letters and signs on the second colour |  |
| line | #C6C5C1 | #2A3239 | thin lines between rows |  |
| success | #CAF5C0 | #20361B | the ground of a message that something worked, always with words |  |
| text_on_success | #32582A | #ABE09F | the words on it; can also be read on ground and card |  |
| warning | #FBE2CB | #412A11 | the ground of a message that something is missing or late, always with words |  |
| text_on_warning | #6A4318 | #EFC7A0 | the words on it; can also be read on ground and card |  |
| error | #FBE0D9 | #4B2117 | the ground of a message that something failed, and of a button that takes something away for good |  |
| text_on_error | #7C3321 | #F1C3B7 | the words on it; can also be read on ground and card |  |
| disabled | #CCCAC5 | #2D3033 | the ground of a button that cannot be used now; it can still be touched and says why |  |
| text_on_disabled | #3C586D | #869AA6 | the words on it |  |

While checking: ground 68, orange 15 (line 3, plate 12), blue-black 15 (number 7, plate 'is out' 8), words 2. On Ready to go with people missing: ground 78, names 17, orange line 3, the rest 2.

## The tested other colours: Fog and tar

| Role | Light | Dark | Used for | Named by the person |
| --- | --- | --- | --- | --- |
| ground | #DBE6EA | #1A1412 | wet air over the fjord, cold instead of warm; orange stands out harder on it |  |
| card | #F2F7F8 | #29211E | plates that lead aside, answers to choose from, number keys, with a dark edge |  |
| text | #1C1310 | #F4EEEC | tar: all words and names, the edge of plates |  |
| quiet_text | #6D544C | #C9B6B0 | what is read second; never something one must not miss |  |
| main | #C2410C | #EA8565 | the line and the one plate that hangs from it, white letters on the plate | S: exact in light |
| text_on_main | #FFFFFF | #341207 | letters and signs on the main colour |  |
| second | #3A2520 | #C2968C | tarred rope, nearly black: numbers, the bar, the plate 'is out' with white letters; dark enough never to pass for the orange |  |
| text_on_second | #FFFFFF | #291915 | letters and signs on the second colour |  |
| line | #BDC4C7 | #342D2B | thin lines between rows |  |
| success | #CAF5C0 | #20361B | the ground of a message that something worked, always with words |  |
| text_on_success | #32582A | #ABE09F | the words on it; can also be read on ground and card |  |
| warning | #FBE2CB | #412A11 | the ground of a message that something is missing or late, always with words |  |
| text_on_warning | #6A4318 | #EFC7A0 | the words on it; can also be read on ground and card |  |
| error | #FBE0D9 | #4B2117 | the ground of a message that something failed, and of a button that takes something away for good |  |
| text_on_error | #7C3321 | #F1C3B7 | the words on it; can also be read on ground and card |  |
| disabled | #C3C9CB | #312C2B | the ground of a button that cannot be used now; it can still be touched and says why |  |
| text_on_disabled | #664E46 | #A68F87 | the words on it |  |

## Typefaces

### Pair 1: Road and dam (recommended)

Barlow Condensed is seen in many apps, but its letters come from number plates and road signs, which is exactly what is sprayed here: in 900 the digits stand tall and closed on the line, and a long Norwegian word still fits into one row.

| Role | Family | Points | Weight | Line height | Note |
| --- | --- | --- | --- | --- | --- |
| display | Barlow Condensed | 96 | 900 | 1.0 | Only the number of the piece on the line, or 'ALLE 14'. As large as the width between the edges allows: two digits 280, five digits about 145, never below 96. The feet of the digits touch the upper rim of the line, no gap. The ten digits, the dash and the capitals exist as ready outlines with a rim that is uneven by at most 1.5 points; inside they are full, without spots or holes. |
| title | Barlow Condensed | 44 | 800 | 1.1 | The names of those who are missing, in normal case. A name that is too long goes on in a second row, it does not get smaller. |
| heading | Barlow Condensed | 30 | 800 | 1.15 | The state in one word, in capitals; the names below the line, in normal case. |
| body | Barlow Condensed | 20 | 600 | 1.35 | Never lighter than 600 outside. |
| label | Barlow Condensed | 36 | 800 | 1.0 | Capitals on the two answers; normal case and 28 points on all other plates. |
| small | Barlow Condensed | 18 | 600 | 1.3 | The smallest size there is, always in the full text tone. |
| number | Barlow Condensed | 44 | 900 | 1.0 | Digits of one width, so that numbers stand exactly under each other. Clean rim, the sprayed one only from 96 points on. |

### Pair 2: Square shoulders

Big Shoulders is higher and more angular, like numbers rolled onto steel, and Atkinson Hyperlegible Next beside it keeps names and reasons apart when drops lie on the glass; it is second because its 6, 8 and 0 look more alike from far away.

| Role | Family | Points | Weight | Line height | Note |
| --- | --- | --- | --- | --- | --- |
| display | Big Shoulders | 96 | 900 | 1.0 | As in the first pair: standing on the line, never below 96, uneven rim of at most 1.5 points, full inside. |
| title | Big Shoulders | 46 | 800 | 1.1 | Names in normal case. |
| heading | Atkinson Hyperlegible Next | 24 | 800 | 1.2 |  |
| body | Atkinson Hyperlegible Next | 18 | 600 | 1.4 |  |
| label | Big Shoulders | 38 | 800 | 1.0 | Capitals on the two answers; 30 points in normal case on other plates. |
| small | Atkinson Hyperlegible Next | 17 | 600 | 1.35 |  |
| number | Big Shoulders | 46 | 900 | 1.0 | If the digits are not of one width, each one gets a field of the same width. |

With the largest letters set on the phone, body, label and small grow to twice their size; display, title, heading and number by about a third, or a long word no longer fits into a line, but never below the grown body: what is largest stays largest.

Every number, price, code and clock time is set with `fontVariant: ['lining-nums', 'tabular-nums']`: many typefaces otherwise draw digits that stand higher and lower, or that change their width while they count.

## Shapes, depth, touch

- **Shapes:** The line: 24 points thick, main, from one side of the glass to the other, exactly level, upper and lower rim uneven by at most 1.5 points like paint from a can, full inside. Its upper rim lies at 44 percent of the height of the screen. It leaves this height only where more has to stand above it: on Ready to go, in a list, and at a thrown-out piece with a photo; there it sinks as low as needed but never further than 96 points above the lower edge of the glass. Plates are rectangles with sharp corners. Only the plate 'is out' is different: its right end is cut slantwise, at the top 28 points shorter than at the bottom. The bar through a thrown-out number is level, one eighth as thick as the number is high, and stands out 12 points on both sides. No line anywhere is thinner than 4 points.
- **Corner radius:** 0 points
- **Spacing:** 8 between lines that belong together, 28 between groups, at least 96 between the two answers. Between line and plate 'may be used' there is no distance: it hangs from it. (usual edge 16 points)
- **Depth:** The line lies above everything: whatever falls passes behind it and comes out below. Apart from that everything lies in one plane, without shadows, without a darkened background, without windows on top. What is hard to the touch, a plate, is told by its 4 point edge or its full colour.
- **Icons:** None. Words stand everywhere, also for back ('tilbake'). The only sign is the bar through a number, and it always has its word 'kassert' (is out) beside it. No tick, no traffic light, no warning triangle: place and word say it.
- **Pictures:** Only the photo of a damage: 4 to 3, from 16 to 16 points, square corners, a 4 point edge in text, not coloured or darkened. It stands above the line, over the number with its bar; the line sinks by its height. If there is no photo, the reason stands there in heading and the line stays at its usual height; no empty frame, no camera sign. People have no portraits, only names.
- **Touch feedback:** For a wet glove: a plate answers the moment it is touched, it moves down by 4 points and its edge gets 8 points thick; the answer counts on letting go, wherever on the plate the glove has slid to. Drops do not count: touches shorter than 50 milliseconds are ignored. After a change of number the plates take the next answer only after 300 milliseconds, so that a double knock does not clear a sling nobody has looked at. A yes buzzes once strongly for 60 milliseconds, 'is out' twice for 60 with a pause of 80. No long press, no pulling, no second finger.
- **Sound:** Two short, dry sounds: a yes clicks like a steel hook shutting (80 milliseconds), 'is out' knocks twice low on steel. They only confirm what one sees, because wind can swallow them, and they are silent when the phone is muted.
- **Patterns it recommends:** PAT.bar.2, PAT.list_row.2, PAT.detail_page.2, PAT.form.2, PAT.sheet.2, PAT.empty_state.2, PAT.feedback.2, PAT.motion.2

## Motion

| What moves | Why | How fast | With motion switched off |
| --- | --- | --- | --- |
| Yes: the number falls behind the line, comes out below as a small number and stops hard in the free strip between the two plates, with its word 'kan brukes' beside it. The next number stands on the line from the same moment. | The hand feels and the eye sees that this one is over the edge and that another number stands there now. | 200 milliseconds, gets faster until it stops dead, no bouncing back | Small number and word stand in the strip at once, the next number stands on the line; the buzz stays. |
| Is out: the bar is drawn through the number from left to right. The number stays there with its bar while the question what is broken is asked; after the answer both are pushed out at the right, above the line. | It leaves without ever getting below the line. | bar 120 milliseconds, even; pushing out 180 milliseconds, begins at full speed | The bar is there at once; after the answer the next number stands there. |
| Ready to go: when somebody is through, the name falls behind the line and stands below in short; the line rises by the height of that row and stops. | The lead sees from the corner of the eye that one fewer is missing. | 240 milliseconds, falls faster and faster, hard stop | The name stands below and the line in its new place at once. |

## The main components in this look

| Component | Looks | States |
| --- | --- | --- |
| MainButton | The plate 'KAN BRUKES' (may be used). Filled with main, hangs without a gap from the lower rim of the line, from 16 to 16 points, 104 points high, sharp corners, no edge of its own. The word in label, white, centred. On other screens the one next step takes the same place and the same form. There is only one, and none where nothing may be cleared. | touched: 4 points lower, an edge of 8 points in text on the three free sides. Cannot be used now: the plate is not there and only the line remains, with a sentence in body below saying what is missing. Waiting: the plate stays orange, its word becomes 'lagrer' (saving) and it takes no second answer. It is never shown as chosen. |
| SecondButton | Two forms. The plate 'KASSERT' (is out): filled with second, 88 points high, begins 16 points from the left and is 70 percent as wide as the screen, right end cut slantwise, word in label, white, 24 points from the left; its lower edge 24 points above the room the phone needs. And the plate that leads aside or back: card with a 4 point edge in text, 72 points high, words in label at 28 points and normal case, 20 points from the left. | touched: 4 points lower, edge 8 points. Chosen ('is out' while the question is open): the plate goes away because the bar already stands in the number. Cannot be used now: only an edge in the colour for switched-off things, word in quiet text. Waiting: word becomes 'lagrer'. |
| ItemRow | No boxes and no dividing lines. A row is 64 points high on the bare ground, 16 points from the left the number in number, or a name in title above the line and in heading below it; at the right, ending 16 points from the edge, the state in one word in heading. Everything not checked or thrown out stands above the line, everything that may be used below it. If the page is longer than the glass, the line stays in view at the lower edge and the rows pass behind it. | not checked: bare number and 'ikke sjekket', above. May be used: 'kan brukes', below. Is out: bar through the number and 'kassert', above, before all others. Touched: a 4 point edge in text around the row. Waiting for the network: the word 'ikke sendt' (not sent), above the line. |
| GroupCard | One plate for a single matter that has to be read, for example the reason why a piece was thrown out: card, 4 point edge in text, sharp corners, from 16 to 16 points, 20 points inside, reason in heading, below it who and when in body, 8 points apart. Never two of them below each other. | touched, if it leads on: 4 points lower and edge 8 points. Chosen: does not occur. Cannot be used now: without an edge. Waiting: the plate stands there with the word 'henter' (fetching) in heading. |
| ItemPicture | The photo of a damage, 4 to 3, full width between the edges, 4 point edge in text, above the line; 8 points below it the number with its bar standing on the line, above the photo the word 'kassert' in heading. In rows no small picture, there the word is enough. | touched: fills the glass in its whole width, a second touch or 'tilbake' closes it. Being taken: live picture in the same frame, below the line the orange plate 'ta bilde'. Not loaded: the reason in words stands there, no grey area. Not sent yet: 'ikke sendt' in small below it. |
| TextField | For looking up a number there is no box: the digits one types appear in display standing on the line, where every number stands. Below the line lie twelve keys of our own in three columns, each 64 points high, card with a 4 point edge in text, digits in number, 8 points apart: 1 to 9, 'slett' (delete), 0, 'finn' (find). For words, for example a name or a remark: one plate, 88 points high, card with a 4 point edge, letters in heading, what belongs there above it in body; only one on a screen. | empty: only the line, no example number. Touched, writing: key 4 points lower; a word field gets an 8 point edge. Not found: the digits stay standing and over them the word 'ukjent' (unknown), nothing orange. Cannot be used now: 'finn' in quiet text as long as no digit stands there. Waiting: 'finner' instead of 'finn'. |
| ChoiceRow | The question 'Hva er ødelagt?' (what is broken) stands in heading below the line, the number with its bar stays above it. Below the question at most four plates, each 72 points high, from 16 to 16 points, 12 points apart, card with a 4 point edge in text, words in label at 28 points, 20 points from the left. One touch is the answer, there is no plate for sending. | touched and chosen: filled with second, white word, right end cut slantwise, stays like that for 200 milliseconds and then it goes on. Cannot be used now: is not shown. Waiting: the chosen plate stays filled, the others are gone. |
| PlacesBar | No row of tabs. The line is the only bar: 24 points, main, the same on every screen. During the round there is only one way aside, 'tilbake' as a second_button at the upper left, 64 points high, 16 points from the edges, far away from the answers. On pages without the two answers the other places stand at the foot as at most two second_buttons under each other with 12 points between them. The state word stands centred over the number, 8 points above its upper rim. | the line cannot be touched, it only sinks or rises. Without the network it stays the same, the message says it. Touched ways aside: as second_button. Where one is: is said by what stands on the line, no name of the page. |
| MessageLine | A plate at the upper edge, across the whole width, at least 72 points high, second, white words in body at 20 points, 16 points from the left, one sentence that begins with what is so. It pushes the state word down and never lies over the number or an answer. If somebody else has thrown out the piece on the screen, that is no message: the bar goes through the number at once. | stays until it is no longer true, for example 'Uten nett, svarene lagres her' (no network, answers are kept here); nothing that is important goes away after a few seconds. Touched: edge 8 points in text, if it leads somewhere. Chosen: does not occur. |
| EmptyState | Nobody missing: above the line bare concrete, directly below it, hanging from it, 'ALLE 14' in display in second, and under that 'klare' in title. No pieces known yet: above the line stands 'ukjent' in display, nothing below it but one sentence in body and the orange plate for the first step. What is not known never stands below the line. | all through: stands still, no flash and no praise; if somebody falls back, the name stands above the line again at once and the word goes. Still loading: line and the word 'henter' above it. Touched: only the plate reacts. |
| BigNumber | Large on the line in display, or in rows in number, always in second, always with its state word: over it when it stands on the line, at the right of it when it stands below. Its state is seen three times, by place, by shape and by word. | not checked: bare, on the line, 'ikke sjekket'. May be used: below the line, never larger than 44 points, 'kan brukes'. Is out: above the line with the bar through it, 'kassert'. Touched, in a list: 4 point edge around the row. Unknown: digits as typed, 'ukjent', without bar and without orange. |

## Three things that would spoil it

| Would spoil it | Better |
| --- | --- |
| Using the orange line as a decoration as well: under headings, between rows, as a rim of plates, or as a second line on the same screen. Then above and below no longer mean anything. | Exactly one line per screen, always across the whole width. Rows are separated by space, plates have a dark edge. |
| Colouring what is good and bad, green for yes and red for no, or giving the thrown-out number a paler tone. In low sun and through drops one no longer sees the difference, and pale looks harmless. | The number keeps the same dark tone everywhere. Place, bar and word say what it is; a thrown-out piece is as dark and as large as one that has not been checked. |
| Keeping the line at its height on Ready to go and letting eleven names shrink or run on in small rows, or writing '3 of 14' instead of the names. | The names stay 44 points high and the line sinks. Below it there is always room for at least one row, so that one sees who is through; if there are more names, the names move and the line stays in view. |
