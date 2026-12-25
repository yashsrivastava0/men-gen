# Look 1: Shadows on the wall

**Free.** Use it, change it or do better, as long as the fixed half (`works/`) holds. Choose once and then keep it everywhere.

- **Idea:** One candle low on a dull red wall throws the cellar onto it as large black shadows: heads close together mean the table is taken, empty chairs mean it is free, and whoever books sees their own family sit down there.
- **Against what the person chose:** inside
- **Recommended:** yes
- **Tokens:** `look-1.tokens.json`

## Colours by role

| Role | Light | Dark | Used for | Named by the person |
| --- | --- | --- | --- | --- |
| ground | #1C1412 | #1C1412 | Everything that is shadow: tables, heads, chairs, the floor, the bars of the host, the corners of the wall. All important words stand on it. The same by day and by night; there is no light version. |  |
| card | #2A1E1A | #2A1E1A | One step lighter black, only for something that lies on the black floor, such as a choice or a place to write. Never on the red wall. |  |
| text | #F3E9DC | #F3E9DC | All words and numbers, the lightest thing on every screen. Always full, never dimmed for something important. |  |
| quiet_text | #C4B3A2 | #C4B3A2 | what is read second; never something one must not miss |  |
| main | #8E2436 | #C1394F | only as a filled area with text_on_main on it and a thin line in text around it, never as letters or signs on ground or card: in light it has 1.9 to 1 there and 3 are needed; letters that would be in it are written in text. The wall, one large dull area on which the free tables can be touched, and which runs on under the floor as the button. Where a photo stands in place of the wall, only the button is red. Never red letters, lines or edges: they drown in the dark. | S: exact in light |
| text_on_main | #FFFFFF | #FFFFFF | letters and signs on the main colour |  |
| second | #C98B5A | #C98B5A | The candle, once per screen: a soft glow low on the wall, or, when the floor covers it, the dull flat area under what is chosen, with near-black letters. Never letters, numbers, lines or edges, or it turns into gold. |  |
| text_on_second | #24140C | #2B190A | letters and signs on the second colour |  |
| line | #372E2B | #372E2B | thin lines between rows |  |
| success | #20361B | #20361B | the ground of a message that something worked, always with words |  |
| text_on_success | #ABE09F | #ABE09F | the words on it; can also be read on ground and card |  |
| warning | #412A11 | #412A11 | the ground of a message that something is missing or late, always with words |  |
| text_on_warning | #EFC7A0 | #EFC7A0 | the words on it; can also be read on ground and card |  |
| error | #4E1D20 | #4E1D20 | the ground of a message that something failed, and of a button that takes something away for good |  |
| text_on_error | #F2C1C1 | #F2C1C1 | the words on it; can also be read on ground and card |  |
| disabled | #312D2C | #312D2C | the ground of a button that cannot be used now; it can still be touched and says why |  |
| text_on_disabled | #A09382 | #A09382 | the words on it |  |

The cellar: red wall 48, black shapes, corners and floor 40, light letters 9, clay glow 3. A dish: dark photo 55, black 28, red button 10, letters 7. The host's list: black bars 65, red wall 20, letters 13, glow 2.

## The tested other colours: Soot and brick

| Role | Light | Dark | Used for | Named by the person |
| --- | --- | --- | --- | --- |
| ground | #111315 | #111315 | Cold soot instead of brown-black: tables, heads, floor, bars. Dark by day and by night. |  |
| card | #212427 | #212427 | One step lighter soot for what lies on the floor. |  |
| text | #EFEBE3 | #EFEBE3 | All words and numbers, always full. |  |
| quiet_text | #C2BAAA | #C2BAAA | what is read second; never something one must not miss |  |
| main | #8E2436 | #C33A50 | only as a filled area with text_on_main on it and a thin line in text around it, never as letters or signs on ground or card: in light it has 1.8 to 1 there and 3 are needed; letters that would be in it are written in text. The wall and the button that belongs to it; against cold soot the same red looks redder. Never letters or lines. | S: exact in light |
| text_on_main | #FFFFFF | #FFFFFF | letters and signs on the main colour |  |
| second | #BF6B50 | #BF6B50 | The candle as light on fired brick, redder and further from gold: one glow or one flat area per screen, never letters or lines. |  |
| text_on_second | #000000 | #000000 | letters and signs on the second colour |  |
| line | #2C2E2F | #2C2E2F | thin lines between rows |  |
| success | #20361B | #20361B | the ground of a message that something worked, always with words |  |
| text_on_success | #ABE09F | #ABE09F | the words on it; can also be read on ground and card |  |
| warning | #412A11 | #412A11 | the ground of a message that something is missing or late, always with words |  |
| text_on_warning | #EFC7A0 | #EFC7A0 | the words on it; can also be read on ground and card |  |
| error | #4E1D20 | #4E1D20 | the ground of a message that something failed, and of a button that takes something away for good |  |
| text_on_error | #F2C1C1 | #F2C1C1 | the words on it; can also be read on ground and card |  |
| disabled | #282B2E | #282B2E | the ground of a button that cannot be used now; it can still be touched and says why |  |
| text_on_disabled | #99907E | #99907E | the words on it |  |

## Typefaces

### Pair 1: Broad brush, plain host (recommended)

In the heavy weight the round Georgian bows swell from thin to thick as if a soft brush had drawn them, like the round heads on the wall, and the host's sentences stand beside them in an even letter that daylight does not eat.

| Role | Family | Points | Weight | Line height | Note |
| --- | --- | --- | --- | --- | --- |
| display | Noto Serif Georgian | 96 | 800 | 1.1 | The number of one's own table on Your evening, and nothing else on that screen in this size. |
| title | Noto Serif Georgian | 34 | 700 | 1.2 | Name of a dish. Long Georgian words go on in a second line, they are not made smaller. No capitals-only setting, in English neither. |
| heading | Noto Serif Georgian | 24 | 700 | 1.3 | The one line on the floor: day, hour, how many. |
| body | Noto Sans Georgian | 18 | 500 | 1.5 | The sentences of the host. Not lighter than 500 on black. |
| label | Noto Sans Georgian | 21 | 700 | 1.2 |  |
| small | Noto Sans Georgian | 15 | 600 | 1.3 | How many a table seats, and the word for taken; both on black, in full text colour. |
| number | Noto Serif Georgian | 44 | 800 | 1.1 | Number of a free table, hour in the host's list. Digits of one width. |

### Pair 2: One voice for both scripts

Although it is seen often, it draws Georgian and English with the same round hand, so a table front looks the same to the family and to the traveller; calmer than the brush.

| Role | Family | Points | Weight | Line height | Note |
| --- | --- | --- | --- | --- | --- |
| display | Google Sans | 96 | 700 | 1.1 | The number of one's own table. |
| title | Google Sans | 34 | 700 | 1.2 |  |
| heading | Google Sans | 24 | 600 | 1.3 |  |
| body | system | 18 | 500 | 1.5 |  |
| label | Google Sans | 21 | 700 | 1.2 |  |
| small | system | 15 | 600 | 1.3 |  |
| number | Google Sans | 44 | 700 | 1.1 | Digits of one width. |

With the largest letters set on the phone, body, label and small grow to twice their size; display, title, heading and number by about a third, or a long word no longer fits into a line, but never below the grown body: what is largest stays largest.

Every number, price, code and clock time is set with `fontVariant: ['lining-nums', 'tabular-nums']`: many typefaces otherwise draw digits that stand higher and lower, or that change their width while they count.

## Shapes, depth, touch

- **Shapes:** The wall fills the screen from edge to edge; at its two upper corners it sinks into the black over 120 points. On it stand four rows of three places, and eleven tables fill eleven of them; the twelfth, at the lower left, is the place of the candle. A table is seen from the side: a black front as wide as its place and 72 points high, square, and 44 points above it either people or chairs. People: three heads of 26 points across on shoulders 38 wide, each shoulder 4 points over the next, so that they make one mass; more than three people sit in two rows, the back one 12 points higher, with heads of 20. If the four rows do not fit above the floor, the wall scrolls and the floor stays. Chairs: two square backs, 26 wide and 36 high, with 6 point posts and red wall visible between them. No part of a shadow is thinner than 6 points, because red and black lie close together and the sun eats thin things. The rims are straight, uneven by 1 point, without blur. Areas are square like a step.
- **Corner radius:** 0 points
- **Spacing:** 6 between two lines that belong together, such as dish and hour; 20 between groups, such as the floor line and the host's sentence; 48 between sections on screens that scroll. On the wall the places are 8 apart sideways and 16 between rows, 12 from the glass; words everywhere else begin 20 from it. (usual edge 20 points)
- **Depth:** Black lies in front of red; that is the only order. No drop shadows, no lighter rims, no shine. When something is asked, the black floor rises from below in front of the wall, with a straight upper edge, and at least the upper two rows of tables stay in sight.
- **Icons:** None. Every place to touch is said in words, Georgian first. The only drawn things are shadows: table, chairs, heads, a clay pot with its lid. No calendar, no clock, no candle with a flame.
- **Pictures:** Only the restaurant's own dark photos with one light: the clay pot just out of the oven, hands breaking bread. One per screen, edge to edge, exactly in the place and size of the wall, no frame, no words on it. The light in the photo is then the candle of this screen, so no glow is drawn. If a dish has no photo, the wall stands there with the black shadow of its clay pot, 220 points wide, above the glow.
- **Touch feedback:** On the wall the answer to a touch is that people sit down. Everywhere else the touched black area becomes the lighter black at once, the red one a step darker, as if somebody stood in front of the candle. One short soft knock in the hand when the table is taken for good, none otherwise.
- **Sound:** None. The guest books while the group chat is open, and the host's kitchen is too loud to hear anything.
- **Patterns it recommends:** PAT.bar.1, PAT.list_row.1, PAT.detail_page.1, PAT.form.1, PAT.sheet.1, PAT.empty_state.1, PAT.feedback.1, PAT.motion.1

## Motion

| What moves | Why | How fast | With motion switched off |
| --- | --- | --- | --- |
| At a touched free table the chairs vanish and as many shadows sit down as people are coming, from left to right. | One sees one's own family at this table before booking it. | each head 90 milliseconds after the one before, rising 20 points in 180 milliseconds and stopping softly; never more than 900 for all | All heads are there at once and the chairs are gone. |
| Going on to the next screen: the whole screen moves up by its height and the next one comes from below; going back is the other way. | It is going down into the cellar, one step after the other. | 480 milliseconds, begins slowly and ends slowly, both screens equally dark | The next screen stands there at once, without a lighter moment. |
| The heads and shoulders on the wall sway sideways by 2 points, all together. Tables, chairs, words and numbers stand still. | They are shadows of one flame, and one sees that somebody is there. | 2400 milliseconds there and back, soft at both ends, three times after opening, then still; never on the host's screen | The heads stand still. |

## The main components in this look

| Component | Looks | States |
| --- | --- | --- |
| MainButton | The lowest step of the wall: the red runs on under the black floor and lies open again at the lower end of the glass, edge to edge, 72 points high plus the phone's own margin, square, no edge line. The words in label, lightest tone, 20 from the left, with the number in them: 'Take table 7'. Nothing at the right. | touched: a step darker; cannot be used now: the floor covers the step, and on the black stands in body what to do first ('Touch a free table'); as soon as it can be used the floor gives the 72 points free; waiting: the red stays, the words say 'One moment, I am asking downstairs' |
| SecondButton | Lighter black area on the floor, edge to edge less 20 on both sides, 56 points high, square, no edge line, words in label, lightest tone, 16 from its left edge. It lies above the red step, 20 points away. | touched: becomes the black of the ground, the words stay; cannot be used now: left out; waiting: words stay, touch does nothing |
| ItemRow | For the host, one dish: a black bar on the red wall, edge to edge, 96 points high, 8 points of red between two bars. At the left the hour in number, from 128 points on the dish in heading and under it name and guests in body, at the right end the table number in number. The first to begin is on top: its bar is 136 high and its dish stands in title. For the guest, one ordered dish: the same bar, 72 high, without hour. | touched: lighter black; begun: the bar moves under the others and its hour is replaced by the word 'in the oven'; too late: it moves to the top and the hour is followed by 'now'; nothing changes only by colour |
| GroupCard | One table on the wall: black front 72 high, as wide as its place. Free: two empty chairs above it, on the front the number in number and directly under it in small how many it seats, '8 კაცამდე' (up to 8), both in the middle. Taken: heads above it, on the front only the word 'დაკავებულია' (taken) in small, in the middle, no number. On Your evening one such table fills the wall's width, its front 200 high with number in display, day and hour in heading. | touched and chosen: one's own shadows sit there, the front grows by 10 points and says 'თქვენია' (yours) instead of the seats; too small for the group: chairs stay, the seats stand alone without the large number, touching it says why; just taken by somebody else: heads rise, the word appears; loading: fronts without words, no heads and no chairs |
| ItemPicture | A dark photo from edge to edge in the place of the wall, 55 percent of the screen high, straight lower edge, below it at once the black floor with the dish in title. No rim, no rounding, no red over it. | loading or missing: the red wall with the black shadow of the pot; ordered: under the photo stands 'goes into the oven for you'; touched: nothing |
| TextField | On the black floor: the host's question in heading, 20 points below it a lighter black area 64 points high, 20 from both edges, square, letters in heading size 24, 16 inside, and along its lower edge a line 3 points thick in the text colour. One per screen, never at the top of the first screen. | being written: the line is 6 points thick; filled: the line is gone; not possible: a sentence in body under it says what the host needs, the line is dashed; cannot be changed: words directly on the floor |
| ChoiceRow | The floor has risen over the lower half of the wall and covers the glow. On it lie places below each other, 64 high, 8 apart, lighter black, 20 from both edges, the words in heading, 16 inside. How many are coming is chosen the same way: the figures in number, five to a row, each place as wide as it is high. | chosen: this one place is filled with dull clay and has near-black letters, it is the candle of this screen; touched: the ground black; cannot be used now: the word stays, after it in small why, for example 'full' |
| PlacesBar | The black floor under the wall: edge to edge, at least 88 points high, straight upper edge. On it one line in heading: day, hour, how many, for example 'Friday, 19:00, eight of us'; the whole line can be touched. At the upper end of the screen lies no bar; the way back is the word 'up' in small on the black upper left corner, with a place to touch of 56 by 56. | touched: lighter black, then the floor rises with the choice; nothing chosen yet: 'When are you coming down?' stands there; for the host: the line says the day and how many dishes, and cannot be touched |
| MessageLine | A black bar over the lower part of the wall, directly above the floor and 8 points of red away from it, edge to edge, at least 72 high, 20 inside, one or two sentences of the host in body, lightest tone. No sign and no other colour. It says first what is, then what one can do: 'Table 7 has just gone. Table 4 seats ten.' | stays until it is touched or the reason is gone; about a booking that did not work: it is 136 high and its first sentence stands in heading; never two at once |
| EmptyState | No free table: the wall as always, heads at all eleven, and on the floor in heading 'Tonight we sit close together', below it the second button with the next evening that has a table. Host without orders: the bare red wall with the glow, and on the floor one sentence in body that nothing goes into the oven tonight. | a table becomes free: its heads vanish and two chairs stand there; no network: the wall without heads and chairs, and a message says that the host cannot be reached |
| BigNumber | Always in the lightest tone on black, never directly on the red and never in clay. Free table: number at 44, the largest thing on the wall. Own table: display at 96, at the left on the wide front. Hours for the host at 44 with digits of one width, so that they stand under each other. | chosen: stays as it is, the people above it show it; taken: no number; not known: a word stands there instead, never an invented figure |

## Three things that would spoil it

| Would spoil it | Better |
| --- | --- |
| Putting small signs for people and chairs on the tables, with thin lines or in grey, or telling taken from free by a paler colour. On a phone in the street red and black run into each other and all eleven tables look the same. | Whole black masses: touching heads against single chairs with red between them, nothing thinner than 6 points, and on each front a light word or a light number. |
| Making the wall look costly: a photo of plaster, a shining gradient, clay-coloured numbers or a clay line around the chosen table. That is the hotel with the gold letters. | The red is flat and dull with one soft glow at the lower left that ends without a rim, and every letter and number is in the light tone on black. |
| Adding a second light: a glow around the chosen table, a bright button or a lit photo above the glowing wall. | Count the clay areas of a screen: glow, photo with its own light, or the one chosen place. There may be only one, and what is chosen on the wall is shown by the people who sit down. |
