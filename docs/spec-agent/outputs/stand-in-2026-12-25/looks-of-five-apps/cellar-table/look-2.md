# Look 2: Eleven letters

**Free.** Use it, change it or do better, as long as the fixed half (`works/`) holds. Choose once and then keep it everywhere.

- **Idea:** The eleven tables are the letters ა to ლ, pressed thick into the dark clay floor exactly where each table stands in the room; a free letter is light on wine red, a taken one is only its empty dent, and the family meets at its letter.
- **Against what the person chose:** inside
- **Tokens:** `look-2.tokens.json`

## Colours by role

| Role | Light | Dark | Used for | Named by the person |
| --- | --- | --- | --- | --- |
| ground | #21150F | #21150F | The clay floor, on every screen, day and night, also for the host. Dull, never with a gradient that shines. |  |
| card | #120A07 | #120A07 | The dents, darker than the floor: the place of a taken letter, a place to write, a button that waits. Never a raised sheet. |  |
| text | #F6EDE1 | #F6EDE1 | All letters and numbers, the free letters first of all. The only light tone for writing. |  |
| quiet_text | #B9AD9C | #B9AD9C | what is read second; never something one must not miss |  |
| main | #8E2436 | #B63449 | only as a filled area with text_on_main on it and a thin line in text around it, never as letters or signs on ground or card: in light it has 2.1 to 1 there and 3 are needed; letters that would be in it are written in text. Saperavi, only as a filled area with the lightest letters on it: the squares of the free letters, and the one button. On every screen but the cellar exactly one area. Never red words, never a red line. | S: exact in light |
| text_on_main | #FFFFFF | #FFFFFF | letters and signs on the main colour |  |
| second | #B8734C | #B8734C | Burnt clay, duller and redder than gold: only the round glow of the one candle behind the letter or the thing that is chosen. Never letters, numbers, lines or edges. |  |
| text_on_second | #2D170A | #2D170A | letters and signs on the second colour |  |
| line | #3B2E27 | #3B2E27 | thin lines between rows |  |
| success | #20361B | #20361B | the ground of a message that something worked, always with words |  |
| text_on_success | #ABE09F | #ABE09F | the words on it; can also be read on ground and card |  |
| warning | #412A11 | #412A11 | the ground of a message that something is missing or late, always with words |  |
| text_on_warning | #EFC7A0 | #EFC7A0 | the words on it; can also be read on ground and card |  |
| error | #4E1D20 | #4E1D20 | the ground of a message that something failed, and of a button that takes something away for good |  |
| text_on_error | #F2C1C1 | #F2C1C1 | the words on it; can also be read on ground and card |  |
| disabled | #332F2D | #332F2D | the ground of a button that cannot be used now; it can still be touched and says why |  |
| text_on_disabled | #A39685 | #A39685 | the words on it |  |

The cellar with six free tables: floor 66, wine red 17, dents 8, letters 6, glow 3. Your evening: floor 74, letter and words 16, wine red 6, glow 4. The host's Tonight: floor 80, writing 14, one red area 4, glow 2.

## The tested other colours: Cold stone

| Role | Light | Dark | Used for | Named by the person |
| --- | --- | --- | --- | --- |
| ground | #171A1C | #171A1C | The cellar as cold stone instead of clay: the floor on every screen. |  |
| card | #0A0C0D | #0A0C0D | The dents in the stone: taken letters, places to write, the waiting button. |  |
| text | #F2EFE9 | #F2EFE9 | All letters and numbers. |  |
| quiet_text | #B7AF9D | #B7AF9D | what is read second; never something one must not miss |  |
| main | #8E2436 | #B8344A | only as a filled area with text_on_main on it and a thin line in text around it, never as letters or signs on ground or card: in light it has 2.0 to 1 there and 3 are needed; letters that would be in it are written in text. Only filled areas with the lightest letters: free squares and the one button. Never words or lines. | S: exact in light |
| text_on_main | #FFFFFF | #FFFFFF | letters and signs on the main colour |  |
| second | #C08F7C | #C08F7C | Candle wax with a reddish light: only the one glow. Never letters or lines. |  |
| text_on_second | #2A1912 | #2A1912 | letters and signs on the second colour |  |
| line | #303334 | #303334 | thin lines between rows |  |
| success | #20361B | #20361B | the ground of a message that something worked, always with words |  |
| text_on_success | #ABE09F | #ABE09F | the words on it; can also be read on ground and card |  |
| warning | #412A11 | #412A11 | the ground of a message that something is missing or late, always with words |  |
| text_on_warning | #EFC7A0 | #EFC7A0 | the words on it; can also be read on ground and card |  |
| error | #4E1D20 | #4E1D20 | the ground of a message that something failed, and of a button that takes something away for good |  |
| text_on_error | #F2C1C1 | #F2C1C1 | the words on it; can also be read on ground and card |  |
| disabled | #2E3234 | #2E3234 | the ground of a button that cannot be used now; it can still be touched and says why |  |
| text_on_disabled | #A19885 | #A19885 | the words on it |  |

## Typefaces

### Pair 1: Finger in wet clay (recommended)

The heaviest weight of a round, open Georgian with even strokes looks like a letter pressed into clay with a finger, and it is full enough to be the picture of a table.

| Role | Family | Points | Weight | Line height | Note |
| --- | --- | --- | --- | --- | --- |
| display | Noto Sans Georgian | 96 | 900 | 1.3 | The one letter of the table on Your evening. Some letters reach below the row, so centre it by its drawn outline, not by its row. |
| title | Noto Sans Georgian | 48 | 900 | 1.2 | The letters in the room and in front of each dish. Centred by their outline. |
| heading | Noto Sans Georgian | 28 | 800 | 1.3 | Names of dishes, the host's sentence. English beside Georgian: Google Sans, weight 700, one fifth smaller; so in every role of this pair. |
| body | Noto Sans Georgian | 18 | 500 | 1.55 | Georgian words are long: at least two rows of room for every sentence. |
| label | Noto Sans Georgian | 20 | 800 | 1.25 | May break into two rows, the button grows. |
| small | Noto Sans Georgian | 15 | 700 | 1.3 | The words under a letter. Always in text, never in quiet text, because the room is read in daylight. |
| number | Noto Sans Georgian | 34 | 800 | 1.1 | Hours and how many people. Numbers of one width in the host's list. |

### Pair 2: One voice

One round letter writes Georgian and English alike, so the traveller's 'gani' looks as if the same hand had written it beside გ; that is the reason for a face that is seen in many apps.

| Role | Family | Points | Weight | Line height | Note |
| --- | --- | --- | --- | --- | --- |
| display | Google Sans | 96 | 700 | 1.3 | Centred by its outline. |
| title | Google Sans | 50 | 700 | 1.2 | Two points larger than in the first pair, because its heaviest weight is lighter. |
| heading | Google Sans | 28 | 700 | 1.3 | English one fifth smaller than the Georgian beside it. |
| body | system | 18 | 500 | 1.55 |  |
| label | Google Sans | 20 | 700 | 1.25 |  |
| small | Google Sans | 15 | 700 | 1.3 |  |
| number | Google Sans | 34 | 700 | 1.1 | Numbers of one width in the host's list. |

With the largest letters set on the phone, body, label and small grow to twice their size; display, title, heading and number by about a third, or a long word no longer fits into a line, but never below the grown body: what is largest stays largest.

Every number, price, code and clock time is set with `fontVariant: ['lining-nums', 'tabular-nums']`: many typefaces otherwise draw digits that stand higher and lower, or that change their width while they count.

## Shapes, depth, touch

- **Shapes:** Square everywhere, but not cut with a machine: the edge of every square, dent and button wavers by up to 2 points, drawn once as a fixed outline for each of the eleven tables, so that ა always has the same edge. The room is a plan without any drawing: each letter sits at the place its table really has, taken from a sketch of the cellar, on a square of 80 by 80 points in a place 104 wide and 128 high. 'კიბე' (stairs) stands at the top edge where the stairs come down, 'ქვევრი' (big jar) at the bottom where the jar stands, both in small with a dent beside them in their outline from above, six steps or a round. If the real room does not fit, the floor goes on below the screen; the squares never get smaller and never move together into a neat grid.
- **Corner radius:** 0 points
- **Spacing:** 6 points between a letter's square and its words; 20 points between groups and at least 12 between two tables; 48 points between sections, as one step down. (usual edge 16 points)
- **Depth:** Everything lies in one floor. What is taken or empty is pressed in: darker than the floor, with an even darker strip of 4 points along its upper inner edge, as if the light came from above. What is free lies flush with the floor in dull red. Nothing stands out, nothing has a shadow on the outside, nothing is glossy.
- **Icons:** None drawn as signs. The eleven letters do that work, and beside every one there is a word. The way back is the word 'ზემოთ' (up) at the top left, because going on means going down.
- **Pictures:** None in the cellar. The restaurant's own dark photos come with the dishes that take long: one dish at a time, the photo from edge to edge, 4 to 5, square, with one light in it, hands and clay. On such a screen the photo's light is the candle and there is no other glow. The dish's name stands under the photo, never on it. Without a photo: a dent in the same width, 160 points high, with the dish's name in heading in it, no plate or cutlery as a drawing.
- **Touch feedback:** The touched area is pressed into the clay: it gets the dark strip along its upper inner edge at once, and its letter goes down 2 points. The phone gives one dull, short tap of 20 milliseconds when a letter has been chosen and when the table is booked.
- **Sound:** None. The guest has the chat open beside it and the host has a loud kitchen; what matters is large on the screen.
- **Patterns it recommends:** PAT.bar.2, PAT.list_row.2, PAT.detail_page.2, PAT.form.2, PAT.sheet.2, PAT.empty_state.2, PAT.feedback.2, PAT.motion.2

## Motion

| What moves | Why | How fast | With motion switched off |
| --- | --- | --- | --- |
| The glow of the candle goes over the floor from where it was to the letter that was touched. When the app opens it lies at the foot of the stairs. | There is only one candle, so it has to be carried, not lit a second time; it shows where one is. | 600 milliseconds, soft at both ends. The letter is chosen from the first moment. | The glow is at the new letter at once and gone from the old place. |
| Going on, the next screen comes from below by one step and the old one goes up; going back it is the other way round. | Going further means going down into the cellar. | 420 milliseconds, slow at the end, without bouncing. | The new screen replaces the old one within 150 milliseconds by fading, never through a light picture. |
| When the table is booked, the chosen letter grows from its square until it fills the screen of Your evening, and the other letters stay behind in the dark. | The letter becomes the message: we sit there. | 700 milliseconds, slow at both ends; the words below are readable after 400. | Your evening stands there at once with the large letter. |

## The main components in this look

| Component | Looks | States |
| --- | --- | --- |
| MainButton | A dull red area in main, 64 points high, 16 points from both sides and 16 above the lower safe edge, square with the wavering edge. The words in label in the lightest tone, 20 points from the left, over two rows if the Georgian needs it, and the letter that is meant in title at the right: 'დავჯდეთ აქ' and გ. One per screen. | Touched: pressed in, dark strip at the top. Cannot be used now, no letter chosen yet: a dent instead of the red, with the words 'აირჩიეთ ასო' (choose a letter). Waiting: red stays, the words say what happens, a second touch does nothing. Never faded red. |
| SecondButton | Only words in label in the lightest tone, no area and no line, in a touch place 56 points high, at the left margin, 12 points above the main button. For example 'სხვა დღე' (another day). | Touched: a dent appears behind the words. Cannot be used now: the words in quiet text with the reason after them. |
| ItemRow | The host's list, in the order in which the kitchen begins: 104 points high, from edge to edge, no lines, 6 points of floor between two rows. At the left a dent of 72 by 72 points with the table's letter in title, in the middle the dish in heading over at most two rows with how many portions in body, at the right the hour to begin in number. All can be read from an arm's length away. | Next to begin: the one glow behind its letter, and below the dish the one red area with 'დავიწყეთ' (we have begun). Begun: the row goes to the end of the list, 'ღუმელშია' (in the oven) instead of the hour. Late: the first words say it, 'უკვე დროა', no signal colour. Touched: the whole row is pressed in. |
| GroupCard | There are no raised cards. What belongs together lies in one dent from margin to margin, ground in card, 20 points of room inside, square. Used for the summary before booking: letter in title at the left, beside it day, hour and how many people in heading, below the dishes in body. | Touched where something can be changed: that line alone gets the dark strip. Not complete: the missing thing stands there as a word, 'საათი ჯერ არ არის' (no hour yet). |
| ItemPicture | One dish on a screen: the photo from edge to edge of the glass, 4 to 5, square, dark, unchanged in colour, nothing written on it. Under it the name in heading, how long it needs in the oven in body, in Georgian first and in English below. | Loading: a dent of the same size with the name in it. Ordered: the portions in number under the name and the word 'შეკვეთილია'. Cannot be made any more tonight: the photo stays, the button becomes a dent with the reason. |
| TextField | Never on the first screen. One question at a time: the question in heading as the host would say it, 6 points under it a dent, 64 points high, from margin to margin, the writing in heading in the lightest tone, 16 points from the left. | Empty: a word in quiet text. Being written: the one glow lies behind the dent, the caret is 3 points wide in text. Not right: one sentence in body below, in the lightest tone, says what is missing. Never a red edge. |
| ChoiceRow | Day, hour and how many people stand as one sentence of the host under the room in heading: 'პარასკევი, რვა საათი, რვანი'. Each of the three words is a touch place 56 points high; touching one opens its choices as dents beside each other, each at least 72 wide and 64 high, 12 between them, the words in label. | Chosen: the candle's glow behind it and a bar 6 points thick in text under the word. On such a screen the glow is there and nowhere else. Not chosen: a plain dent. Cannot be used now: the word in quiet text with 'დახურულია' (closed) in small under it. |
| PlacesBar | At the top, 48 points high, no ground and no line. At the left the way back 'ზემოთ' in label, at the right 'ქართული / English' in small, each in a touch place 48 points high. No row of signs at the bottom. Once a table is booked, 'თქვენი საღამო' (Your evening) stands at the right instead, and the app opens there. | The language in use has the 6 point bar under it. Touched: a dent behind the word. The host's screen has no way back, only the date in heading at the left. |
| MessageLine | The host speaks: one or two short sentences in heading at the left margin, 20 points above the button, straight on the floor, no area and no sign. Georgian first, English one fifth smaller below it if English is chosen as well. | Good news and bad news look alike, the words make the difference. Table was taken in the meantime: its square becomes a dent before one's eyes, the sentence names the next free letters. No network: what is known stays, the sentence says from what hour it is. It stays until it is no longer true. |
| EmptyState | No table free: the room stays complete, eleven dents with their word, and the glow lies at the stairs. Under it the sentence of the host with the next evening that has room, and the button goes there. The host's evening without slow dishes: the floor with one sentence in heading, 'დღეს ღუმელი ისვენებს' (the oven rests today). | Loading: all letters stand there light on dents without a word under them, and become red or empty when it is known. Never show one as free before it is certain. |
| BigNumber | Hours and people in number, in the lightest tone, always with their word beside them, never alone. Tables have no numbers at all, they are letters: the free letter on an 80 point red square in title, under it in small on two rows 'თავისუფალი' (free) and '8-მდე' (up to 8). On Your evening the letter in display, 220 points, in the middle of the upper half, the glow behind it, its sound 'gani' beside it for travellers, below it day and hour in heading and the ordered dishes in body. | Free: light letter, red square. Chosen: the same with the glow round it, 96 points wide, and for travellers the sound at its side. Taken: dent in which the letter is only pressed in darker, under it 'დაკავებული' (taken). In the picture for the group chat: letter, day, hour and the name of the restaurant, without buttons. |

## Three things that would spoil it

| Would spoil it | Better |
| --- | --- |
| Lining the eleven letters up in a tidy grid in the order of the alphabet, so that it looks like a keyboard. | Each letter sits where its table really stands, with uneven distances, stairs at the top and jar at the bottom. The order of the alphabet may be broken, the room may not. |
| Giving the letters the clay tone, a rim or a shine so that they look warmer. | Letters are always the flat, lightest tone. Warmth comes only from the one dull glow behind the chosen letter, that ends without an edge. |
| Showing a taken table as the same red square, only paler, because that is how switched-off things usually look. | A taken table has another shape: no red, an empty dent with the dark strip along its upper edge, and the word 'დაკავებული' under it. It is told apart in full daylight too. |
