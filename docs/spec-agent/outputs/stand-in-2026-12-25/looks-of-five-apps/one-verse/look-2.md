# Look 2: House of two rooms

**Free.** Use it, change it or do better, as long as the fixed half (`works/`) holds. Choose once and then keep it everywhere.

- **Idea:** A verse is a house with two dark rooms one above the other, a warm one and a night-blue one, each holds one half of the verse, and one light touch puts out the half in a room while the room itself stays.
- **Against what the person chose:** read differently
- **Tokens:** `look-2.tokens.json`

## Colours by role

| Role | Light | Dark | Used for |
| --- | --- | --- | --- |
| ground | #241A13 | #241A13 | The upper room, by day and by night the same: ink warmed by a lamp that one does not see. Edge to edge. In its upper right corner it is a little lighter (#2E2118), fading evenly to the plain value in the middle of the room. |
| card | #131C34 | #131C34 | The lower room: night blue, edge to edge down to the end of the glass, just as dark as the upper room. Never a box inside the warm room. |
| text | #EFE6D6 | #EFE6D6 | All letters with all their marks, the same warm paper white in both rooms. Never pure white. |
| quiet_text | #BCB3A2 | #BCB3A2 | what is read second; never something one must not miss |
| main | #B3764A | #B3764A | Lamplight turned low: the one broad area at the foot of a screen that leads on, with paper-white words on it. Never letters, lines or edges, never beside a verse on the page of tonight. |
| text_on_main | #2C180A | #2C180A | letters and signs on the main colour |
| second | #8C9CC4 | #8C9CC4 | The few numbers, such as an hour, and nothing else. It never stands on a screen with only the verse. What is chosen is shown by the warm room, not by this blue. |
| text_on_second | #171D2E | #171D2E | letters and signs on the second colour |
| line | #3C322A | #3C322A | thin lines between rows |
| success | #20361B | #20361B | the ground of a message that something worked, always with words |
| text_on_success | #ABE09F | #ABE09F | the words on it; can also be read on ground and card |
| warning | #412A11 | #412A11 | the ground of a message that something is missing or late, always with words |
| text_on_warning | #EFC7A0 | #EFC7A0 | the words on it; can also be read on ground and card |
| error | #4B2117 | #4B2117 | the ground of a message that something failed, and of a button that takes something away for good |
| text_on_error | #F1C3B7 | #F1C3B7 | the words on it; can also be read on ground and card |
| disabled | #373330 | #373330 | the ground of a button that cannot be used now; it can still be touched and says why |
| text_on_disabled | #A59A88 | #A59A88 | the words on it |

On the page of tonight: warm dark 45, night blue 38, the strip in which one turns into the other 10, letters 7. On other screens the lamp-brown area at the foot takes 10 of the blue. If a half needs three rows, its room takes up to 55 and the other gives way.

## The tested other colours: Brick and sea

| Role | Light | Dark | Used for |
| --- | --- | --- | --- |
| ground | #2B1613 | #2B1613 | The upper room: the dark red of a brick wall in lamplight, in the upper right corner a little lighter (#361E19). The same by day and by night. |
| card | #121F29 | #121F29 | The lower room: the grey-blue of the sea at night, as dark as the brick. |
| text | #E9E5DF | #E9E5DF | All letters and marks, a cooler paper white. |
| quiet_text | #BCB2A4 | #BCB2A4 | what is read second; never something one must not miss |
| main | #C76C55 | #C76C55 | The one broad area at the foot that leads on, with light words on it; never letters or lines. |
| text_on_main | #32140C | #32140C | letters and signs on the main colour |
| second | #93AEBD | #93AEBD | The few numbers, never beside a verse. |
| text_on_second | #161F24 | #161F24 | letters and signs on the second colour |
| line | #432F2B | #432F2B | thin lines between rows |
| success | #20361B | #20361B | the ground of a message that something worked, always with words |
| text_on_success | #ABE09F | #ABE09F | the words on it; can also be read on ground and card |
| warning | #412A11 | #412A11 | the ground of a message that something is missing or late, always with words |
| text_on_warning | #EFC7A0 | #EFC7A0 | the words on it; can also be read on ground and card |
| error | #4B2117 | #4B2117 | the ground of a message that something failed, and of a button that takes something away for good |
| text_on_error | #F1C3B7 | #F1C3B7 | the words on it; can also be read on ground and card |
| disabled | #383332 | #383332 | the ground of a button that cannot be used now; it can still be touched and says why |
| text_on_disabled | #A69B8B | #A69B8B | the words on it |

## Typefaces

### Pair 1: Name beside the house door (recommended)

Broad, firm letters with strokes of one thickness stand in the room like a name on a wall, and the marks are as strong as the letters, so one tells fatha, kasra and shadda apart without glasses.

| Role | Family | Points | Weight | Line height | Note |
| --- | --- | --- | --- | --- | --- |
| display | Noto Kufi Arabic | 42 | 500 | 1.8 | The two halves of tonight's verse. Marks in the same colour and weight as the letters. If the marks of two rows come closer than 6 points, add distance between the rows, never make the letters smaller. No stretched letters to fill a row. |
| title | Noto Kufi Arabic | 32 | 500 | 1.8 | Verses in What I know, with all marks; also the name of the poet on his own page. |
| heading | Noto Kufi Arabic | 24 | 500 | 1.6 |  |
| body | Noto Sans Arabic | 20 | 400 | 1.7 | Kufi tires the eye in sentences; this one has the same even stroke. |
| label | Noto Kufi Arabic | 22 | 500 | 1.5 |  |
| small | Noto Sans Arabic | 18 | 500 | 1.6 | The smallest letters in the app; nothing goes below 18, because the glasses are on the night table. |
| number | Noto Kufi Arabic | 30 | 400 | 1.4 | Digits as ٠١٢٣٤٥٦٧٨٩, all of one width. |

### Pair 2: School exercise book

The even Naskh without show, although one meets it often, has the forms one learned to read with, which helps where the broad letters feel foreign with all their marks.

| Role | Family | Points | Weight | Line height | Note |
| --- | --- | --- | --- | --- | --- |
| display | Noto Sans Arabic | 46 | 500 | 1.8 | Narrower than the Kufi, therefore 4 points larger. Same rules for marks and rows. |
| title | Noto Sans Arabic | 34 | 500 | 1.8 | Verses in What I know, with all marks. |
| heading | Noto Sans Arabic | 25 | 500 | 1.6 |  |
| body | system | 20 | 400 | 1.7 | Never for a verse: phones place the marks differently. |
| label | Noto Sans Arabic | 23 | 600 | 1.5 |  |
| small | system | 18 | 500 | 1.6 |  |
| number | Noto Sans Arabic | 30 | 400 | 1.4 | Digits as ٠١٢٣٤٥٦٧٨٩, all of one width. |

With the largest letters set on the phone, body, label and small grow to twice their size; display, title, heading and number by about a third, or a long word no longer fits into a line, but never below the grown body: what is largest stays largest.

Every number, price, code and clock time is set with `fontVariant: ['lining-nums', 'tabular-nums']`: many typefaces otherwise draw digits that stand higher and lower, or that change their width while they count.

## Shapes, depth, touch

- **Shapes:** Two areas and nothing else: the upper room and the lower room, each from edge to edge, without corners, lines or frames. Between them lies a strip 96 points high in which the warm dark turns evenly into the blue; it is always empty, no letter and no mark reaches into it. Each room is at least 38 percent of the screen high and grows with its half of the verse; the other one then moves down. The half stands in its room at the right, 28 points from the edge, in the middle of the height, its rows uneven at the left end. The only shape with corners is the lamp-brown area at the foot, 24 points round at its two upper corners.
- **Corner radius:** 24 points
- **Spacing:** 12 between two sentences or a word and its explanation; 36 between groups inside one room; 96 between the two rooms, the largest distance on every screen, because it is the breath in the verse. At least 48 stay empty between the verse and any other word. (usual edge 28 points)
- **Depth:** Nothing lies above anything. No shadow, no floating sheet, no dimmed background. If something has to be asked, the lower room changes its words and the upper room stays as it was. Where one is, is told by warmth alone: the warm area is the one that counts now.
- **Icons:** None. Every place to touch is one or two Arabic words, for example 'رجوع'. No house, door, lamp or moon is drawn, no arrow, no eye for hiding.
- **Pictures:** None, on no screen. Where another app would show the poet, his name stands in title alone in the upper room, and what is told about him stands in body in the lower one. Empty space is left empty.
- **Touch feedback:** Under the finger a round of warmth appears, 160 points wide, soft towards its rim, at most 14 percent of the lamp-brown over the ground, and dies away in 600 milliseconds. It is so weak that the marks stay clear. No knock in the hand, because the phone may lie on somebody who is nearly asleep.
- **Sound:** None. The verse is said under the breath, and somebody may be asleep in the same bed.
- **Patterns it recommends:** PAT.bar.2, PAT.list_row.2, PAT.detail_page.2, PAT.form.2, PAT.sheet.2, PAT.empty_state.2, PAT.feedback.2, PAT.motion.2

## Motion

| What moves | Why | How fast | With motion switched off |
| --- | --- | --- | --- |
| One light touch with one finger anywhere in a room puts out the half that stands in it, all words and marks together; the room stays, empty. A second touch brings it back. Only one room can be empty: a touch in the other room first brings the missing half back. | It is the hand laid over half of the verse, and either half can ask for the other. | going out 900 milliseconds, coming back 1200, evenly like a lamp turned by hand; a new touch in between turns it round from where it is | The half is gone or there at once; the ground does not change, so nothing flashes. |
| The first time only, one line in small stands at the lower edge of the blue room: 'لمسةٌ تُطفئ الشطر، ولمسةٌ تعيده.' (one touch puts the half out, one touch brings it back). It fades after the second touch and does not return. | Nobody can guess that a room can be darkened, and nobody needs to be told twice. | fades in 1200 milliseconds, evenly | The line is simply no longer there at the next opening. |
| Going on to another screen: the whole page with both rooms moves to the right and the next one follows from the left; going back is the other way round. | A page turned over to the right, as in an Arabic book. | 700 milliseconds, begins and ends slowly; both pages are equally dark the whole way | The new page stands there at once, without a lighter moment between. |

## The main components in this look

| Component | Looks | States |
| --- | --- | --- |
| MainButton | A lamp-brown area across the whole width, standing on the lower end of the glass like a lit step: 88 points high plus the phone's own margin below, the two upper corners 24 round, no edge line. One or two words in label, paper white, in the middle. At most one per screen, and none on the page of tonight: there the rooms themselves are touched. | touched: the area gets a step lighter for 300 milliseconds; cannot be used now: the area is not there and the words stand in quiet text on the blue; waiting: the words stay, a second line in small says 'لحظة' |
| SecondButton | Only words in label, paper white, on the bare blue room, no area and no edge, in the middle, directly above the lamp-brown area. The place to touch is the full width and 72 points high. | touched: the round of warmth under the words; cannot be used now: left out; waiting: as before |
| ItemRow | In What I know a row is a whole room with one whole verse: half the screen high, at least 300 points, edge to edge, the two halves in title below each other with 28 points between them, at the right. Two such rooms fill a screen, the upper one warm, the lower one blue, 64 points of transition between them. One moves on by a whole house, always two verses at a time. No poet, date or number beside them. | touched: the round of warmth, then this verse opens alone in the two rooms; only one verse left over: the lower room is empty and dark; being removed: the verse goes out in 900 milliseconds and the room stays until the page is left |
| GroupCard | The same as a room: an area from edge to edge without corner, edge or shadow, warm above or blue below, inner distance 28 at the sides and 36 above and below. There are never more than two on a screen and never one inside another. | where one is reading: warm; the other: blue; touched half: letters gone, area stays; growing: it takes height from the other in 600 milliseconds |
| ItemPicture | Does not exist in this look. No picture, pattern or drawing stands anywhere. What would need a picture is said in one sentence in body in the lower room. | none |
| TextField | The whole lower room is the place to write: no box and no line. What is asked stands in the upper room in heading; what one writes appears in the lower room in heading at the right, beginning 36 points under the transition, with a steady cursor 4 points wide in paper white that does not blink. One field per screen. | empty: only the cursor and an example in quiet text; being written: the example is gone; not possible: a sentence in small under the words says what is missing, without a colour of its own |
| ChoiceRow | Broad places above each other, at most four on a screen, each the full width, at least 88 points high, without edge or circle; the word at the right, 28 from the edge. | chosen: the place lies in the warm ground, its word in heading with weight 700, and it stands at the top; not chosen: blue ground, word in body; touched: the round of warmth; the change from blue to warm takes 600 milliseconds |
| PlacesBar | Two words at the very bottom of the blue room, 72 points high, no ground, no line above: at the right 'ما أحفظه' (what I know), at the left 'لمن هذا البيت؟' (whose verse is this), both in small in the quiet text colour, at least 48 points under the verse. On other screens only 'رجوع' stands there, at the right. The screens have no bar at the top. | touched: paper white and the round of warmth; where one is: this word is left out, the other one stays in its place; while a room is empty: both words go out too, so that nothing helps |
| MessageLine | One sentence in body at the right in the lower part of the blue room, 48 points above the foot, in paper white, without area, edge, sign or warning colour. It says what is, and in the same sentence what one can do. | appears in 600 milliseconds, stays until something is touched; something is being deleted: the sentence is a question and the two answers stand below it as choice |
| EmptyState | The two rooms stand there as always, empty and dark. In the upper one, where a verse would begin, one sentence in heading: 'هنا تسكن الأبيات التي حفظتها.' (here live the verses you know by heart). The lower room stays empty. No drawing, no request to do something. | with the first verse: the sentence goes out, the verse comes in 1200 milliseconds; no verse loaded tonight: the sentence says when to look again |
| BigNumber | Only where it cannot be avoided, such as the hour of a reminder: digits in number, in the light blue of the second colour, in the middle of the blue room, alone, with its word in small below it. Never in the same room as a verse, never as a count of nights or verses. | being changed: paper white; fixed: light blue; unknown: left out |

## Three things that would spoil it

| Would spoil it | Better |
| --- | --- |
| Making the two rooms visible with a line, a frame, a round-cornered box, a door or a hard edge between brown and blue. Then it is two cards on a screen and the breath is gone. | Only the two dark tones, each to the edge of the glass, and between them 96 empty points in which one turns into the other. |
| Taking a friendlier, lighter blue below or a brighter lamp above, so that the rooms are easier to tell apart. The lighter room then pulls the eye, wakes the reader, and the lamp tone turns to gold. | Keep both rooms equally dark, as #241A13 and #131C34 are; warm against cold is enough to tell them apart. |
| Filling the darkened room with a hint: dots, a line for the missing words, an eye sign, a button 'show', or 'right' and 'wrong' afterwards. | The room stays quite empty at the same height. The other half asks the question, and one touch anywhere in the room gives the answer back. |
