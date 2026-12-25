# Look 3: The candle stays put

**Free.** Use it, change it or do better, as long as the fixed half (`works/`) holds. Choose once and then keep it everywhere.

- **Idea:** One candle stands still at the same spot of every screen, and the cellar, seen from above and larger than the phone, is pushed underneath it until the right table lies in the light: a full slab is free, a hollow one is taken, and the light squares at the slab are your own chairs.
- **Against what the person chose:** inside
- **Tokens:** `look-3.tokens.json`

## Colours by role

| Role | Light | Dark | Used for | Named by the person |
| --- | --- | --- | --- | --- |
| ground | #10181B | #10181B | Wet stone: the cellar floor on every screen, by day and by night, for guest and host. Cool and nearly black, so that the warm clay of the tables stands off from it in the street too. |  |
| card | #7C5D45 | #7C5D45 | Dry clay: the full slab of a free table, the closed frame of a taken one, chairs that nobody has claimed. Three times as light as the floor, dull, without an edge. Not for the plates one presses, except where a list of tables is shown. |  |
| text | #FFFFFF | #FFFFFF | Every important word, on the floor, on clay and on the red plate, and the squares that are the chairs of one's own group. No word gets darker because its table lies outside the light. |  |
| quiet_text | #FFFFFF | #FFFFFF | what is read second; never something one must not miss |  |
| main | #8E2436 | #F7A0A5 | only as a filled area with text_on_main on it and a thin line in text around it, never as letters or signs on ground or card: in light it has 1.4 to 1 there and 3 are needed; letters that would be in it are written in text. The red of the saperavi, exactly as they named it: one filled plate low at the thumb per screen, with light letters. As letters or thin lines it cannot be read on the dark floor, so never for words, lines, edges or as a sign for taken. | S: exact in light |
| text_on_main | #FFFFFF | #390911 | letters and signs on the main colour |  |
| second | #F3DBD3 | #F3DBD3 | Reddish burnt clay, only as the one soft round of candlelight that shows what is chosen: 22 percent strong on the floor, 10 percent on a slab. Never for letters, figures, lines or edges, there it turns into gold. |  |
| text_on_second | #2E170F | #2E170F | letters and signs on the second colour |  |
| line | #293134 | #293134 | thin lines between rows |  |
| success | #20361B | #20361B | the ground of a message that something worked, always with words |  |
| text_on_success | #C1EBB7 | #C1EBB7 | the words on it; can also be read on ground and card |  |
| warning | #412A11 | #412A11 | the ground of a message that something is missing or late, always with words |  |
| text_on_warning | #F6DCC4 | #F6DCC4 | the words on it; can also be read on ground and card |  |
| error | #4E1D20 | #4E1D20 | the ground of a message that something failed, and of a button that takes something away for good |  |
| text_on_error | #F7D9D9 | #F7D9D9 | the words on it; can also be read on ground and card |  |
| disabled | #2B2F31 | #2B2F31 | the ground of a button that cannot be used now; it can still be touched and says why |  |
| text_on_disabled | #959595 | #959595 | the words on it |  |

Screen of the cellar with half of the tables free: floor 53, clay of tables and chairs 24, dark plates 9, red plate 7, light letters and own chairs 5, candlelight 2 counted by strength (its round reaches over about a third of the screen, but faintly). Host's screen: floor 72, slab 14, light letters 6, red 7, candlelight 1.

## The tested other colours: Saperavi in the glass

| Role | Light | Dark | Used for | Named by the person |
| --- | --- | --- | --- | --- |
| ground | #190F15 | #190F15 | Saperavi in the glass, almost black: the floor on every screen, by day and by night. |  |
| card | #6A5F63 | #6A5F63 | Slabs of grey stone: free tables, the frame of taken ones, unclaimed chairs. The first set turned round: here the floor is wine and the table is stone. |  |
| text | #FFFFFF | #FFFFFF | Every important word and the chairs of one's own group. |  |
| quiet_text | #FFFFFF | #FFFFFF | what is read second; never something one must not miss |  |
| main | #8E2436 | #F79EA3 | only as a filled area with text_on_main on it and a thin line in text around it, never as letters or signs on ground or card: in light it has 1.4 to 1 there and 3 are needed; letters that would be in it are written in text. The same red, exactly as named: the one filled plate low at the thumb with light letters; never words or lines, they cannot be read there. | S: exact in light |
| text_on_main | #FFFFFF | #3A0911 | letters and signs on the main colour |  |
| second | #F0D8D2 | #F0D8D2 | Light that falls through a glass of wine: only the one round of light, as strong as in the first set. Never letters or lines. |  |
| text_on_second | #2D1712 | #2D1712 | letters and signs on the second colour |  |
| line | #342A30 | #342A30 | thin lines between rows |  |
| success | #20361B | #20361B | the ground of a message that something worked, always with words |  |
| text_on_success | #BCE9B2 | #BCE9B2 | the words on it; can also be read on ground and card |  |
| warning | #412A11 | #412A11 | the ground of a message that something is missing or late, always with words |  |
| text_on_warning | #F5D9BE | #F5D9BE | the words on it; can also be read on ground and card |  |
| error | #4E1D20 | #4E1D20 | the ground of a message that something failed, and of a button that takes something away for good |  |
| text_on_error | #F7D7D7 | #F7D7D7 | the words on it; can also be read on ground and card |  |
| disabled | #2D2A2C | #2D2A2C | the ground of a button that cannot be used now; it can still be touched and says why |  |
| text_on_disabled | #919191 | #919191 | the words on it |  |

## Typefaces

### Pair 1: Broad blade (recommended)

Noto Sans Georgian has strokes of one thickness with straight ends, as if pressed into clay with a broad blade, so nothing thin gets lost in daylight; the phone's own letters do the few longer sentences.

| Role | Family | Points | Weight | Line height | Note |
| --- | --- | --- | --- | --- | --- |
| display | Noto Sans Georgian | 32 | 700 | 1.2 | Only what lies in the light. At 32 the longest single word, the Georgian one for 'free' with its ten letters, still fits on the slab; the rest goes on in a second row. For the dish on the host's screen 44. Never set in capitals: an automatic change would bring in other Georgian letter forms. |
| title | Noto Sans Georgian | 22 | 600 | 1.3 | The one sentence of the host at the top, at most two rows. |
| heading | Noto Sans Georgian | 18 | 600 | 1.3 | The words on the other tables, 'beside the big jar', names in rows. |
| body | system | 18 | 500 | 1.5 |  |
| label | Noto Sans Georgian | 19 | 700 | 1.2 | Long Georgian words may take two rows on a plate; the plate then grows, the letters do not shrink. |
| small | system | 16 | 500 | 1.4 | The smallest size; never for free, taken, hour or table. |
| number | Noto Sans Georgian | 30 | 700 | 1.1 | Digits of one width, so that the hours on the host's screen stand exactly under each other. |

### Pair 2: Cut with a knife

Noto Serif Georgian swells and grows thin in its bows like a cut in dry clay, which is closer to the hand but weaker in the sun; so it is set one step heavier and is the second choice.

| Role | Family | Points | Weight | Line height | Note |
| --- | --- | --- | --- | --- | --- |
| display | Noto Serif Georgian | 32 | 800 | 1.2 | For the dish on the host's screen 44. Never in capitals. |
| title | Noto Serif Georgian | 22 | 700 | 1.3 |  |
| heading | Noto Serif Georgian | 18 | 700 | 1.3 |  |
| body | Noto Serif Georgian | 18 | 500 | 1.5 |  |
| label | Noto Serif Georgian | 19 | 800 | 1.2 |  |
| small | Noto Serif Georgian | 16 | 600 | 1.4 |  |
| number | Noto Serif Georgian | 30 | 800 | 1.1 | Digits of one width. |

With the largest letters set on the phone, body, label and small grow to twice their size; display, title, heading and number by about a third, or a long word no longer fits into a line, but never below the grown body: what is largest stays largest.

Every number, price, code and clock time is set with `fontVariant: ['lining-nums', 'tabular-nums']`: many typefaces otherwise draw digits that stand higher and lower, or that change their width while they count.

## Shapes, depth, touch

- **Shapes:** Everything is square like a step; only the sharpness is taken off by 4 points, as on a clay edge that hands have rubbed for years. Nothing is round except the light. All eleven tables are slabs of 248 x 136 points seen from above. Free: the slab is full, and 20-point chairs stand 16 points away from its two long sides, as many as it has seats. Yours, in the light: as many chairs as are coming have turned into the lightest tone and touch the slab, with gaps between them; the others stay clay and stay away. Taken: the slab is hollow, one closed frame 14 points thick, inside it the dark floor, no single chair anywhere, because people sit there shoulder to shoulder. One's own chairs are single light squares and can never make that frame. The room keeps the order and the neighbours of the real one, with even distances: rows of three and two tables by turns, the middles 272 apart in a row and 216 from row to row, every second row shifted by 136, the stairs at one end and the big jar at the other. So around the table in the light one always sees two above and two below with 168 points of their width.
- **Corner radius:** 4 points
- **Spacing:** 6 between lines that belong together, 24 between groups, 48 between sections. The screen of the cellar at 360 x 800, from the top: 24 the phone's own signs, 8, the sentence in two rows 58, 8, the plate with day and number 48, 8, the room 466, 8, dark plate 56, 12, red plate 64, 16, 24 the phone's own strip; together 800. On a taller phone only the room grows. (usual edge 20 points)
- **Depth:** Seen from straight above, so nothing throws a shadow. Lighter lies higher, in steps that daylight does not wipe out: floor #10181B, plates one presses #2A363B, clay #7C5D45, one's own chairs in the lightest tone. The light is a round whose middle always lies at half the width and 42 percent of the height (180 and 336 on 360 x 800); it has died away 220 points from there, has no rim and does not flicker. Words and plates at top and bottom stand on plain floor, the room passes underneath and is cut off straight there. A sheet is a step that comes from below, in #2A363B, never higher than 360 points, so that the light stays in view above it.
- **Icons:** None. Every way is a word: 'back', 'next free table', 'Friday, eight of us'. The stairs and the big jar lie in the room as plain slabs of #2A363B, each with its word in heading. No candle, glass, grape or pot as a sign, no tick for free and no cross for taken: full or hollow and the word say it.
- **Pictures:** The restaurant's own dark photos, one per screen, always from above and always at the place of the light: the pot with its lid, hands breaking bread. 240 points wide and high; towards its rim the photo runs out into the floor over 32 points. It brings its own candlelight, so the drawn round goes out as long as a photo lies there. Without a photo a bare slab of 248 x 136 lies there with the name of the dish in display and the drawn light on it. No photos on the host's screen.
- **Touch feedback:** What is touched gives way like clay: within 80 milliseconds it gets 10 percent darker and sinks by 2 points, and comes back in 160. One dull, short tap is felt when a table comes to rest in the light, never while the room is moving. Every table can also simply be touched; then the room pushes itself until this table lies in the light.
- **Sound:** None. The guest has the group chat open and sits among others, and in the kitchen at four o'clock a tone would be lost; what is new stands large in the light.
- **Patterns it recommends:** PAT.bar.1, PAT.list_row.1, PAT.detail_page.1, PAT.form.1, PAT.sheet.1, PAT.empty_state.1, PAT.feedback.1, PAT.motion.1

## Motion

| What moves | Why | How fast | With motion switched off |
| --- | --- | --- | --- |
| The room is pushed: floor, tables and chairs follow the thumb, the light stays. When let go, the nearest table slides under it and lies still. The words on the other tables slide along their slabs so that they stay whole in the part one sees. | One moves the cellar and not the candle; that is the whole look. | Exactly with the thumb; after that 450 milliseconds, begins with the speed of the thumb and ends heavily, without swinging back. | When the thumb lets go, the table nearest to the light lies under it at once. |
| 'Next free table' pushes the room along by itself until the next free table that is large enough lies in the light. | Nobody has to search, and one still sees where in the cellar one is going. | 700 milliseconds whatever the distance, begins and ends slowly. | The next table lies in the light at once, and the sentence at the top says where it stands. |
| Chairs turn light and are pushed up to the slab in the light, as many as are coming, or go back when fewer come. | The number of people is seen at the table and not only read. | 220 milliseconds for each chair, the next one starts 40 milliseconds later, short hard stop. | The chairs stand in their new places at once. |
| Going on is going down: what lay in the light moves up out of the screen, the next thing comes from below and stops in the light. Back runs the other way. | One goes down a step; the light holds the place for the eye. | 600 milliseconds, begins and ends gently; on the host's screen 200. | The next thing lies in the light at once, the light itself does not blink. |

## The main components in this look

| Component | Looks | States |
| --- | --- | --- |
| MainButton | The red plate low at the thumb: filled with main, corners 4, no edge, no shine, 20 from both sides, 64 high, 16 above the phone's own strip. The words in label in the lightest tone, centred: 'Take this table', later the one next step. One per screen, on the host's screen 'It is in the oven'. | Touched: 10 percent darker, 2 points lower. Cannot be used now, because the table in the light is taken: the plate is #2A363B, says 'taken', and the red is missing from the screen. Waiting: stays red, the words change to 'one moment', it takes no second touch. |
| SecondButton | The dark plate 12 above the red one: #2A363B, corners 4, no edge, 56 high, 20 from both sides, words in label in the lightest tone, centred: 'Next free table'. For a way aside or back only as wide as its words with 16 on both sides, 48 high. | Touched: 10 percent darker, 2 points lower. Cannot be used now, for example because only one free table is large enough: it is missing. Waiting: stays, words in quiet text while the room is moving. |
| ItemRow | Host's screen, on the bare floor without line or box, each dish 76 high: at the left the hour in number, 88 wide, beside it the dish in heading, under it table and people in body. At 360 x 800: two dishes already begun stand above the light, the one that begins now lies in it on a slab, three wait below it, then the red plate; the rest is pushed up. The list of all free tables, opened by touching the host's sentence, has full clay slabs instead: 72 high, 12 apart, 'free, up to ten' in heading, 'beside the big jar' in body. | Touched: 10 percent darker; a free table then goes into the light. Begun: the dish moves up, its row in quiet text says 'in the oven since 15:30', the next one comes into the light. Too small for the group: the slab says 'only for four' and is not pushed. Waiting for a dish not yet ordered: the row says so in words. |
| GroupCard | The one slab in the light: 248 x 136, its middle in the middle of the light, card with a coarse dull grain of 4 percent that ends 8 points before any letter, no edge. From the left, 12 inside: 'free, up to ten' in display in at most two rows, 6 below 'beside the big jar' in heading. For the host the slab is 320 x 216: hour in number, dish at 44 points in up to two rows, table and people in heading. 'Your evening': 320 wide, from 168 downwards as long as it needs, day and hour in display, table and people in heading, 24 further down the ordered dishes in body with the hour each goes into the oven. | Free: full, chairs away, as many as are coming light and at the slab. Taken: hollow frame, 'taken' in display inside it, no chairs. Chosen: is what lies in the light. Touched: 10 percent darker. Waiting: the slab is there, the word follows. |
| ItemPicture | A dark photo from above, 240 x 240, its middle in the middle of the light, running out into the floor over 32 points. 24 below it the name of the dish in display, 6 below that in heading how many hours it takes. Never words on the photo. | Loading: the slab with the name of the dish, then the photo comes up over 400 milliseconds while the drawn light goes down. Missing: the slab stays. Ordered: under the name stands 'goes into the oven for you'. Touched: nothing, the plate orders. |
| TextField | Only in the sheet, only one at a time, never on the first screen. The host's question in title, 24 below it the place: a dent in the floor colour, corners 4, 60 high, no edge, letters in heading in the lightest tone 16 from the left, writing mark 3 wide. | Being written: a foot of 3 points in the lightest tone along its lower side. Something missing: the host asks the question again more exactly, no red and no sign. Cannot be used now: letters in quiet text. Waiting: the letters stay. |
| ChoiceRow | Behind 'Friday, eight of us' lies the sheet, 360 high, one question after the other. Which day: eight plates in two columns, 156 x 56, 8 apart, floor colour, the day in heading, under it 'four free' in small; the eighth says 'a later day'. How many: chairs as squares of 48, 8 apart, in rows of five, each with its figure in heading, clay, under a slab; below them the red plate 'That is right'. | Touching the eighth chair turns the first eight light with dark figures and pushes them up to the slab. Chosen day: light with dark letters. Touched: 10 percent darker. Cannot be used now: 'full' in words, the day in quiet text. Waiting: 'asking the kitchen'. |
| PlacesBar | No row of tabs. At the top, 20 from the left and 8 under the phone's own signs, the one sentence of the host in title on the bare floor, at most two rows: 'Four tables are free tonight'; one touch on it opens the list of all free tables, and a foot of 3 points in the lightest tone under the words 'four tables' shows that it can be touched. 8 below it a dark plate, 48 high, as wide as its words: 'Friday, eight of us' in body. On later screens 'back' stands in its place. For the host: 'Tonight' and the hour, nothing else. | On opening, the day and the number of last time are set (the first time tonight and four people), and the smallest free table that is large enough already lies in the light. Touched: 10 percent darker. No free table: the foot under the words is missing. Waiting: the sentence of before stays until the new one is known. |
| MessageLine | The host's sentence itself changes, at the same place at the top, in title, without an area, a colour or a sign. When somebody else was quicker: 'This table has just been taken. The next one is for ten.' Nothing is ever laid over the room. | Comes in 250 milliseconds: the old sentence goes, the new one is there and stays until the next touch. At the same time the slab concerned becomes hollow and the red plate dark with 'taken'. Without a connection the sentence says since when the room has been unchanged. |
| EmptyState | The light falls on bare floor: no slab and no chairs in the middle. In it, centred, in heading, what is not there: 'No table for ten on Friday'. When it is about the cellar, the tables around it stay with their words, full or hollow. Low at the thumb the red plate with what one can do: 'Look at another day'. | Nothing to begin yet, for the host: 'Nothing goes into the oven before six' in display in the light. Still loading: only the light, for at most 2 seconds, then a sentence. Touched: only the plate reacts. |
| BigNumber | A figure stands in number in the lightest tone, always with its word on the same foot line in heading: '8 people', '19:30'. In the light the seats are a word ('up to ten'), on the other tables a figure to save room ('free, 8'). Never in clay, never in red, never in a circle. | Chosen: it stands on the slab in the light in display. Changed: is there at once, only the chairs move. Unknown: the words 'ask the host', no dash. Touched: like the plate it stands on. |

## Three things that would spoil it

| Would spoil it | Better |
| --- | --- |
| Letting the light wander to the table that is touched, because other apps mark things that way. Then there is a lamp for choosing and no candle any more. | The middle of the light is one fixed point, the same on all screens. The room, the pot, the list are moved; a touch on a table far away pushes the whole floor. |
| Lighting a second time: a glow under the red plate, a shining rim around free tables, the drawn light together with a photo that has its own candle, clay-coloured letters. Then it glitters like gold in a hotel. | One round without a rim, and off when a photo lies there. Free tables are known by the full slab, the plate by its place and its light letters. |
| Letting the edge of the glass cut off a word, or making the words on the other tables pale and the clay darker to look more like a cellar. In the street by day nobody then knows which table is free. | The word stands whole in the part of the slab that is in view, 12 from its edge, in the full lightest tone at 18 points, and slides along while the room is pushed. Where less than 72 points of a table are in view it has no word, and full or hollow alone says it. Clay stays #7C5D45. |
