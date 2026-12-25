# Look 3: Hold it up

**Free.** Use it, change it or do better, as long as the fixed half (`works/`) holds. Choose once and then keep it everywhere.

- **Idea:** The whole phone is one piece of steel that the answer paints: bare means not yet and says who or what is missing, orange means may be used, dark with a cross means out, and when nobody is missing one holds the orange phone up and the lead reads it across the railing.
- **Against what the person chose:** bolder
- **Tokens:** `look-3.tokens.json`

## Colours by role

| Role | Light | Dark | Used for | Named by the person |
| --- | --- | --- | --- | --- |
| ground | #DEE3E2 | #3F4D55 | Bare light steel. It means: not yet. It lies under everything unanswered and always carries a word that says who or what is missing. Never an empty area, never behind 'KLAR'. |  |
| card | #DEE3E2 | #4B5B64 | The same bare steel. There are no cards and no fourth tone in this look. |  |
| text | #15222A | #FFFFFF | Numbers, names and words on bare steel: the same wet-steel tone as the dark paint. |  |
| quiet_text | #405C6D | #FFFFFF | what is read second; never something one must not miss |  |
| main | #C2410C | #FCE9E3 | The orange paint, exactly as they named it: the field 'KAN BRUKES', the one next step on bare steel, and the whole phone when a piece or a person is through. As letters on steel it is too weak in low sun, so always a filled area with white letters. Never on the screen of a piece that is out, never a warning. | S: exact in light |
| text_on_main | #FFFFFF | #341207 | letters and signs on the main colour |  |
| second | #15222A | #E7EFF5 | The dark paint: the field 'KASSERT' and the screen of a piece that is out, with white letters and the cross. Not for headings or bars, because dark over a large area means out. |  |
| text_on_second | #FFFFFF | #131F28 | letters and signs on the second colour |  |
| line | #BEC5C6 | #546068 | thin lines between rows |  |
| success | #CAF5C0 | #20361B | the ground of a message that something worked, always with words |  |
| text_on_success | #32582A | #ABE09F | the words on it; can also be read on ground and card |  |
| warning | #FBE2CB | #412A11 | the ground of a message that something is missing or late, always with words |  |
| text_on_warning | #6A4318 | #EFC8A2 | the words on it; can also be read on ground and card |  |
| error | #FBE0D9 | #4B2117 | the ground of a message that something failed, and of a button that takes something away for good |  |
| text_on_error | #7C3321 | #F1C5B9 | the words on it; can also be read on ground and card |  |
| disabled | #C1C8C6 | #5E6468 | the ground of a button that cannot be used now; it can still be touched and says why |  |
| text_on_disabled | #3C5666 | #E0E0E0 | the words on it |  |

While checking: bare steel 54, orange 30, dark 16. Piece may be used, or nobody missing: orange 80, white letters 20. After a no: dark 45, bare steel of the four reasons 50, white 5; with the reason given: dark 60, bare steel 38. Ready to go: orange 0 when nobody is through, 12 with seven or more missing, 34 with five, 56 with three, 78 with one, the whole glass with none; the rest is bare steel with names.

## The tested other colours: Concrete and spruce

| Role | Light | Dark | Used for | Named by the person |
| --- | --- | --- | --- | --- |
| ground | #E8E3D6 | #4B4B42 | Bare dry concrete instead of steel: not yet. |  |
| card | #E8E3D6 | #58584E | The same concrete, no cards. |  |
| text | #12302A | #FFFFFF | Numbers, names and words on concrete, in the tone of dark spruce. |  |
| quiet_text | #2D6257 | #FFFFFF | what is read second; never something one must not miss |  |
| main | #C2410C | #FCE7E1 | The orange paint, exactly as named, always a filled area with white letters: may be used, through, the one next step. Never as letters. | S: exact in light |
| text_on_main | #FFFFFF | #351107 | letters and signs on the main colour |  |
| second | #12302A | #CCF4EA | The dark paint of a piece that is out: spruce green so dark that it stands far from the orange in brightness too, with white letters and the cross. |  |
| text_on_second | #FFFFFF | #0B221E | letters and signs on the second colour |  |
| line | #C3C4B8 | #606058 | thin lines between rows |  |
| success | #CAF5C0 | #20361B | the ground of a message that something worked, always with words |  |
| text_on_success | #32582A | #ABE09F | the words on it; can also be read on ground and card |  |
| warning | #FBE2CB | #412A11 | the ground of a message that something is missing or late, always with words |  |
| text_on_warning | #6A4318 | #EFC7A0 | the words on it; can also be read on ground and card |  |
| error | #FBE0D9 | #4B2117 | the ground of a message that something failed, and of a button that takes something away for good |  |
| text_on_error | #7C3321 | #F1C3B7 | the words on it; can also be read on ground and card |  |
| disabled | #C9C7C2 | #63635D | the ground of a button that cannot be used now; it can still be touched and says why |  |
| text_on_disabled | #295B51 | #E0E0E0 | the words on it |  |

## Typefaces

### Pair 1: Rolled on the tower (recommended)

High, condensed letters with square shoulders can be stretched to the full width like numbers on a turbine tower and stay closed inside; for the few short sentences there is a letter made for reading a cockpit at a glance.

| Role | Family | Points | Weight | Line height | Note |
| --- | --- | --- | --- | --- | --- |
| display | Big Shoulders | 96 | 900 | 1.0 | The number of the piece while checking, and 'KLAR'. Two or three figures are 28 percent of the screen high; their width is pressed or pulled between 0.7 and 1.3 times until they fill the width less 20 at each side. Four or five do not fit that way: they get lower until they do (about 195 and 155 points high at 360 wide) and stand on the same foot line. Rough rim, see shapes. |
| title | Big Shoulders | 72 | 900 | 1.0 | Names in capitals, first name only; if two people share it, the first letter of the surname follows. A name that is too long is pressed to 0.7 of its width, never made lower. |
| heading | Big Shoulders | 40 | 900 | 1.05 | Capitals. The state in one word, the question after a no, the reasons, names in two columns, day and hour. |
| body | B612 | 20 | 700 | 1.4 | Small letters allowed. At most two lines on a screen, none on the checking screen. |
| label | Big Shoulders | 72 | 900 | 1.0 | Capitals, one word to a line: 'KAN' above 'BRUKES'. Hard rim. On fields under 120 points high the size of heading. |
| small | B612 | 18 | 700 | 1.4 | Only on the screens for looking something up at home, never while checking. |
| number | Big Shoulders | 96 | 900 | 1.0 | Numbers in lists, the number after a no, the digits one types. Not stretched, digits of one width. |

### Pair 2: Wall of a dam

The heaviest of the narrow letters stands like a wall; although it is seen often, no other narrow one keeps so much paint in each digit when drops run over it.

| Role | Family | Points | Weight | Line height | Note |
| --- | --- | --- | --- | --- | --- |
| display | Anton | 96 | 400 | 1.0 | Same rule for height and width, rough rim. |
| title | Anton | 60 | 400 | 1.15 | Capitals, same rule for long names. |
| heading | Anton | 34 | 400 | 1.2 | Capitals. |
| body | system | 20 | 700 | 1.4 |  |
| label | Anton | 62 | 400 | 1.15 | Capitals, one word to a line. |
| small | system | 18 | 700 | 1.4 |  |
| number | Anton | 84 | 400 | 1.05 |  |

With the largest letters set on the phone, body, label and small grow to twice their size; display, title, heading and number by about a third, or a long word no longer fits into a line, but never below the grown body: what is largest stays largest.

Every number, price, code and clock time is set with `fontVariant: ['lining-nums', 'tabular-nums']`: many typefaces otherwise draw digits that stand higher and lower, or that change their width while they count.

## Shapes, depth, touch

- **Shapes:** Painted fields that run off the glass at the left, the right and the bottom; no rim, no corner radius, no gap at the sides. The checking screen at 360 x 800, from the top: 24 the phone's own signs, 64 the word strip, 224 the number, 8, 42 'IKKE SJEKKET', 6, 144 the dark field, 48 bare strip, 240 the orange field; together 800. On a taller phone these parts grow in the same proportion (46, 18, 6 and 30 percent). The two answers differ in shape: the orange field is a straight block; the lower edge of the dark field runs aslant, 32 points higher at the right end than at the left, like paint pulled off crookedly, so that the bare strip is 48 points at the left and 80 at the right. The cross for out is two white bars crossing at right angles, tilted by 45 degrees: 24 thick and 140 long under the large number, 16 thick and 84 long beside the smaller one. The rim of the large number and of 'KLAR' is rough: the outline waves by up to 2 points, a few specks lie up to 6 points outside; inside, the figure is filled without a single hole. Words have a hard rim.
- **Corner radius:** 0 points
- **Spacing:** 8 between two lines of the same word group; 24 between groups; 48 between the two answers, the only two things that must never be confused by touch; 12 between the four reasons, because the piece is out whichever of them is hit. Letters begin 20 from the left edge. No screen that is used on the job is longer than the glass, nobody scrolls with a wet glove. (usual edge 20 points)
- **Depth:** None. Paint lies on steel in one plane: no shadow, no raised plate, no sheet that slides over another. A new state covers the old one completely, as paint does.
- **Icons:** One sign only, the thick cross for out. Everything else is a word in capitals. No tick, no camera sign, no arrow, no helmet: from three metres they are spots.
- **Pictures:** Only the photo of a damage. It fills the upper 46 percent of the screen of a piece that is out, from edge to edge, without frame and without anything written on it; the number, the small cross and the reason stand under it in white. Without a photo number and cross stand large in that place. No picture of ropes, bridges or people anywhere.
- **Touch feedback:** The paint is the answer: at the moment the finger lifts, the touched colour covers the whole glass. Together with it a knock that is felt through a glove: one of 60 milliseconds for may be used, two of 120 with 80 between for out. A touch counts only if it begins and ends in the same field; while the paint covers the glass further touches do nothing, so that a drop or a trembling thumb does not answer the next piece.
- **Sound:** None. Wind and water cover it, and the crew has to hear each other's calls.
- **Patterns it recommends:** PAT.bar.1, PAT.list_row.1, PAT.detail_page.1, PAT.form.1, PAT.sheet.1, PAT.empty_state.1, PAT.feedback.1, PAT.motion.1

## Motion

| What moves | Why | How fast | With motion switched off |
| --- | --- | --- | --- |
| The paint of the touched field covers the whole screen; the large number stays in its place and turns white. After 'KAN BRUKES' the next number then stands on bare steel. After 'KASSERT' the large cross stands under the number, then number and cross move to the top at the smaller size and the question with its four reasons stands below. | One sees with the whole field of vision what was answered, and that the next number is another one. | Covering 90 milliseconds, starting at full speed and stopping hard; the paint stays 350 milliseconds, then one hard cut to what follows. | The full colour stands there at once for the same 350 milliseconds, then what follows. |
| On Ready to go the name of the one who is through leaves the steel, the names below move up, and the orange rises from the lower end into the height that became free. | The lead sees from the height of the paint how close the crew is before reading a name. | 200 milliseconds, even speed, hard stop like a hook that shuts. | The orange stands at the new height at once. |
| When a new round begins, the orange is pulled off downwards on every phone, 'KLAR' goes with it, and bare steel with 'IKKE SJEKKET' remains. | Nobody may hold up the orange of yesterday. | 200 milliseconds, even speed, hard stop. | Bare steel with 'IKKE SJEKKET' stands there at once. |

## The main components in this look

| Component | Looks | States |
| --- | --- | --- |
| MainButton | The orange field: from edge to edge and down to the lower end of the glass, 30 percent of the height, never under 200 points, straight upper edge, no rim. 'KAN' and 'BRUKES' in label, white, 20 from the left, one under the other, ending at least 56 above the lower end of the glass. Nothing at the right. On bare screens with one next step the same field 120 high with one word, for example 'BEGYNN'. It never stands on the dark screen of a piece that is out. | Touched: the paint covers the whole glass. Cannot be used now: the field is not painted, bare steel says in heading what is missing first. Waiting: the paint stays and a white bar 24 thick stands under the word. |
| SecondButton | As the answer no: the dark field, edge to edge, 18 percent of the height and never under 120, lower edge aslant by 32, 'KASSERT' in label, white, 20 from the left. As any other way: a place of bare steel, edge to edge, 88 high, word in heading, dark; on bare steel a dark bar 8 thick along its upper edge sets it off, on dark paint it needs none. Examples: 'TILBAKE', 'TA BILDE', 'NESTE'. | Touched: 'KASSERT' covers the glass with dark; a bare place turns dark with a white word, on dark paint it turns white. Cannot be used now: left out. Waiting: the word stays, a second touch does nothing. |
| ItemRow | No lines, no boxes. A person who is missing, on Ready to go: the name on bare steel. At 360 x 800 there are 712 points under the word strip. One to seven missing: one name to a row, title, 88 high; the orange has all the rest, 624 points with one missing, 448 with three, 96 with seven. Eight to thirteen missing: names in heading in two columns of 152, 16 apart, over the same 616 points, each at least 88 high; the orange stays 96. In the orange, white: '9 KLARE' in heading, and from 184 points height their names under it in body. A piece in the list for looking up: 112 high, number at the left, state in heading beside it, on the paint of its state from edge to edge; first all bare ones, then the dark, then the orange, so that each paint is one block. | All fourteen missing: no orange at all, the strip says '14 MANGLER' and all names stand in two columns of seven, each about 100 high. Nobody missing: no steel at all, see card. Touched: the paint of the row covers the glass and the piece stands there large. Not sent yet: 'PÅ TELEFONEN' under the state in body. |
| GroupCard | There are none. What another app puts on a card gets the whole glass: one piece or one person, number or name always beginning 88 under the upper end. The phone one holds up: orange, name in title at 88, 40 under it 'KLAR' in display across the width, 40 under that weekday and hour in heading on two lines, all white; that takes 550 of the 800 points, the rest is orange. The lead's phone when nobody is missing: the same with 'ALLE' and 'KLARE' in display, one under the other. | Not checked: bare steel, dark number, 'IKKE SJEKKET'. May be used: orange, white number. Out: dark, white number, cross, reason. Person through: as described; it goes when a new round begins and in any case at midnight, because a phone without a network does not hear of the new round. A touch on it shows the word strip with 'TILBAKE' for 4 seconds. |
| ItemPicture | The photo of the damage in the upper 46 percent, edge to edge, no rim; below it dark paint with the number in number, the small cross beside it and the reason in heading, all white. While taking it the camera fills the glass, and the lower 30 percent is one field of bare steel, 'TA BILDE' in label, dark. | Missing: large number and cross instead. Being saved: the photo stands there, 'PÅ TELEFONEN' in heading below. Touched: it fills the glass, a second touch brings it back. |
| TextField | Only for looking up a number. The typed digits stand in display in the number field, dark on bare steel. Below, without rims, the digits 1 to 9, then 'SLETT', 0 and an empty place, in number ('SLETT' in heading), three columns over the full width, four rows of 102 at 360 x 800. No keyboard of the phone, no line, no small label. | Empty: 'NUMMER?' in heading. As soon as only one piece fits: it stands there in its paint, without confirming. No piece fits: bare steel and 'FINNES IKKE'. Touched digit: white on a dark place. |
| ChoiceRow | The question after a no, all in view on dark paint. At 360 x 800, from the top: 24, word strip 64 with 'KASSERT', number at the left in number with the small cross 16 to its right 96, 8, 'HVA ER ØDELAGT?' in heading, white, 42, 14, four reasons of 88 with 12 between them 388, 24, a place 'FEILTRYKK' 88, 52 dark; together 800. The reasons are bare steel from edge to edge with one or two dark words in heading; never more than four, the last one is 'ANNET'. | Nothing chosen: the piece is already out, bare steel means here too that something is not answered yet. Chosen: the whole glass turns dark, the number large with cross and reason, and at the lower end two bare places of 88, 40 apart, 'TA BILDE' and 'NESTE'. 'FEILTRYKK' (touched by mistake): the piece is not checked again, never at once 'may be used'. Fewer reasons: the places stay 88, the dark grows. |
| PlacesBar | No bar with several signs. Under the phone's own signs lies one strip of the colour below it, 64 high, with one word in heading at the left that says where one is: 'SJEKK', 'KASSERT', '3 MANGLER'. At the right end, only while checking, how many are left: '9 IGJEN'. | Touched: the strip turns dark (on dark paint bare) and leads back. On a phone that shows 'KLAR' there is no strip until one touches the glass. |
| MessageLine | It takes over the word strip, so that nothing below it moves: 64 high, bare steel, a dark bar 8 thick along its lower edge, at most two words in heading, for example 'INGEN NETT'; the count at the right shrinks to its figure, '9'. It never covers the number, a name or an answer. | Touched: the whole glass is bare steel, the words in title and below them in body what happens to the answers, 'TILBAKE' at the lower end. Stays as long as it is true, then gone in one cut. A piece that is out turns up again: no strip but the whole glass dark with number and cross. |
| EmptyState | Bare steel over the whole glass, one or two words in title at the height of the number that say what is missing, for example 'INGEN UTSTYR', 24 under it one or two lines in body with what to do. At the lower end the orange field, 120 high, with one word if there is a step. | Round not begun: 'IKKE SJEKKET' in title, the number of pieces in number, orange 'BEGYNN'. Nobody missing: never bare steel but orange with 'ALLE KLARE'. |
| BigNumber | The number of a piece while checking: display, over the full width less 20 at each side, foot line always 312 under the upper end at 360 x 800, rough rim, full inside. After a no and in lists: number, 96 points, hard rim. Dark on bare steel, white on paint. Counts of people or pieces in heading, always with their word: '3 MANGLER'. | Not checked: dark on bare. May be used: white on orange. Out: white on dark with the cross. Not known: '?' in the same size on bare steel. |

## Three things that would spoil it

| Would spoil it | Better |
| --- | --- |
| Giving the fields a margin, round corners and a rim, so that they become three buttons on a page. The glove then hits the gap, and from the other end of the railing the phone is no longer one colour. | Paint runs off the glass at both sides and at the bottom. Between the two answers lies one bare strip, 48 at its narrowest, and nothing else. |
| Sharing the height of Ready to go by percent, so that three names are squeezed together while the orange already shines over three quarters, or letting the names scroll away under the glass. | The missing names take their height first, 88 each, two columns from eight on; the orange gets only what is left, and the whole glass only when no name is there. |
| Making the rough rim with a worn, speckled texture that also eats into the figures, or using dark paint for headings and bars because it looks good. | Only the outline is uneven, by 2 points; the inside stays full. A large dark area is reserved for one message: this piece is out. |
