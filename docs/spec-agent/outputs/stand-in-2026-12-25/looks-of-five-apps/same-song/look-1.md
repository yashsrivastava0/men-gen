# Look 1: The torn corner

**Free.** Use it, change it or do better, as long as the fixed half (`works/`) holds. Choose once and then keep it everywhere.

- **Idea:** One line of a song is a poster pasted over the whole phone with its lower right corner torn off, and only in that hole, on the older light poster underneath, stands in dark words who else has it on repeat; the hole is as wide as the name needs, and it tears further for a small photo when both have said yes.
- **Against what the person chose:** inside
- **Recommended:** yes
- **Tokens:** `look-1.tokens.json`

## Colours by role

| Role | Light | Dark | Used for | Named by the person |
| --- | --- | --- | --- | --- |
| ground | #FFFFFF | #16130D | The paper of the poster and of every plain sheet, exactly the white they named; the yellow words stand on nothing else. | S: exact in light |
| card | #FFFFFF | #252018 | The older poster in the hole and the sheets with messages in The talk: light everywhere, never a dark layer, because all small words are dark. As it is white like the top sheet, the jagged dark line of the tear separates the two. |  |
| text | #141414 | #EFEFEF | Every word that is not the song line, the edge around the yellow letters, the jagged line of the tear. |  |
| quiet_text | #5F5F5F | #B7B7B7 | what is read second; never something one must not miss |  |
| main | #FFC800 | #FFC800 | only as a filled area with text_on_main on it and a thin line in text around it, never as letters or signs on ground or card: in light it has 1.6 to 1 there and 3 are needed; letters that would be in it are written in text. Exactly the danfo yellow they named. It can hardly be read on white, so only as the filling of the huge words of a song line, always with the dark edge; never for small words, buttons, areas or signs. | S: exact in light |
| text_on_main | #141414 | #261C03 | letters and signs on the main colour |  |
| second | #0B5FFF | #769EEB | The one pasted strip with the answer, with white letters, and the filled box of what is chosen in a list; never a second strip on the same screen, never for words on white. |  |
| text_on_second | #FFFFFF | #0A1B3E | letters and signs on the second colour |  |
| line | #DCDCDC | #312E29 | thin lines between rows |  |
| success | #CAF5C0 | #20361B | the ground of a message that something worked, always with words |  |
| text_on_success | #32582A | #ABE09F | the words on it; can also be read on ground and card |  |
| warning | #F9E4BF | #3B2D11 | the ground of a message that something is missing or late, always with words |  |
| text_on_warning | #614918 | #EACA92 | the words on it; can also be read on ground and card |  |
| error | #FBE0D9 | #4B2117 | the ground of a message that something failed, and of a button that takes something away for good |  |
| text_on_error | #7C3321 | #F1C3B7 | the words on it; can also be read on ground and card |  |
| disabled | #E5E1E2 | #2D2B28 | the ground of a button that cannot be used now; it can still be touched and says why |  |
| text_on_disabled | #646464 | #929292 | the words on it |  |

On the song screen: white 60, yellow 22, the dark edge, the tear and all small words 13, blue 5. On the age question and in Report: white 88, dark words 8, blue 4, no yellow.

## The tested other colours: Violet ink

| Role | Light | Dark | Used for | Named by the person |
| --- | --- | --- | --- | --- |
| ground | #FFFFFF | #170C2E | The paper of the poster, as in the first set. | S: exact in light |
| card | #EFE6D2 | #261645 | The older poster in the hole, gone brownish like newsprint, still light under dark words; also the sheets with messages in The talk. |  |
| text | #2B1160 | #EFEEF8 | Violet printing ink instead of black: all small words, the edge around the yellow letters, the line of the tear. |  |
| quiet_text | #683AD1 | #B6B4C5 | what is read second; never something one must not miss |  |
| main | #FFC800 | #FFC800 | only as a filled area with text_on_main on it and a thin line in text around it, never as letters or signs on ground or card: in light it has 1.3 to 1 there and 3 are needed; letters that would be in it are written in text. The same yellow, only the huge words of the song line, always with the violet edge; too weak on white for anything small. | S: exact in light |
| text_on_main | #261C03 | #261C03 | letters and signs on the main colour |  |
| second | #00753A | #54AF70 | The one strip with the answer, with white letters, and the filled box of what is chosen. |  |
| text_on_second | #FFFFFF | #0B2413 | letters and signs on the second colour |  |
| line | #DDDCE9 | #312949 | thin lines between rows |  |
| success | #CAF5C0 | #20361B | the ground of a message that something worked, always with words |  |
| text_on_success | #32582A | #ABE09F | the words on it; can also be read on ground and card |  |
| warning | #F9E4BF | #3B2D11 | the ground of a message that something is missing or late, always with words |  |
| text_on_warning | #614918 | #EACA92 | the words on it; can also be read on ground and card |  |
| error | #FBE0D9 | #4B2117 | the ground of a message that something failed, and of a button that takes something away for good |  |
| text_on_error | #7C3321 | #F1C3B7 | the words on it; can also be read on ground and card |  |
| disabled | #E5E1E2 | #2D2C30 | the ground of a button that cannot be used now; it can still be touched and says why |  |
| text_on_disabled | #7143DD | #9391A6 | the words on it |  |

## Typefaces

### Pair 1: Steel and schoolbook (recommended)

Big Shoulders in its heaviest weight is high, narrow and square, so four or five rows of it fill a sheet like a bill on a wall, and Andika beside it is plain, sturdy and drawn with the dots and tones that names like Adéọlá or Ngọzi need.

| Role | Family | Points | Weight | Line height | Note |
| --- | --- | --- | --- | --- | --- |
| display | Big Shoulders | 96 | 900 | 1.0 | Only the song line, in capitals. 104 is the middle: each row is enlarged as a whole until it runs from 8 points at the left to 8 at the right, never below 56 or above 168, never stretched sideways. The line is broken so that all rows together come closest to the height there is (440 at 360 x 800) without passing it. Edge around the letters: 1/24 of the size, at least 3 points, drawn outside the letter. A row with tones above or dots below gets 1.15. Test Ẹ Ọ Ṣ Ị Ụ with their tones; if one is missing, the whole line changes to Anton or the phone's letter, never one sign alone. |
| title | Big Shoulders | 40 | 800 | 1.1 | The large question on the plain sheets, dark, without an edge, in normal upper and lower case. |
| heading | Andika | 24 | 700 | 1.3 | The name with the age in the hole, and the names in rows. Never made smaller for a long name: the hole grows. |
| body | Andika | 17 | 400 | 1.5 |  |
| label | Andika | 20 | 700 | 1.2 | Normal case, never capitals: capitals belong to the song. In the bar below 15 points. |
| small | Andika | 15 | 400 | 1.4 | On the song screen always in the full text colour, because of the sun on the glass. |
| number | Big Shoulders | 40 | 900 | 1.0 | Dark, without an edge. The age is not set in this but in heading. |

### Pair 2: One file only

Anton is seen in many apps, but here it has a reason: it is one single, very heavy and narrow weight, so the phone loads one small file for the poster and takes every small word from its own letters, which costs no data.

| Role | Family | Points | Weight | Line height | Note |
| --- | --- | --- | --- | --- | --- |
| display | Anton | 88 | 400 | 1.15 | Only the song line, in capitals, each row enlarged to the width of the sheet, 48 to 144 points, same rule for the height. 400 is its only weight, never let the phone make it bolder. Rows with tones and dots need 1.3. |
| title | Anton | 34 | 400 | 1.2 | Dark, without an edge. |
| heading | system | 24 | 700 | 1.3 |  |
| body | system | 17 | 400 | 1.45 |  |
| label | system | 20 | 700 | 1.2 | In the bar below 15 points. |
| small | system | 15 | 500 | 1.4 |  |
| number | Anton | 34 | 400 | 1.1 |  |

With the largest letters set on the phone, body, label and small grow to twice their size; display, title, heading and number by about a third, or a long word no longer fits into a line, but never below the grown body: what is largest stays largest.

Every number, price, code and clock time is set with `fontVariant: ['lining-nums', 'tabular-nums']`: many typefaces otherwise draw digits that stand higher and lower, or that change their width while they count.

## Shapes, depth, touch

- **Shapes:** Everything is a rectangular sheet or strip with square corners. The song screen at 360 x 800, from the top: 24 the phone's own signs, 16, the words of the line 440, 16, the hole 144, the row with 'Me too' and 'next' 80, the bar 56, 24 the phone's own strip; together 800. On a taller phone only the words get more. Two things break the straightness, and only on screens with a song line. The tilt: the top sheet hangs turned by 1.5 degrees to the left, the answer strip by 1 degree to the right; the sheet is wider than the screen, so only at the upper left a thin wedge of the older poster shows, with a piece of an old letter in the line colour. The tear: a broken line of straight pieces, each 8 to 28 points long and no two neighbours alike, 3 points thick in text, with a bare rim of 8 points on the side of the top sheet. It begins at the right edge of the glass 144 points above the lower edge of the sheet, runs to the left sinking by 24 points over the whole width of the hole, turns there and goes down steeply, 16 points further to the left at its foot. So the hole is not a triangle but nearly a rectangle, equally wide at every height where words stand. Its width: the name with the age, measured in heading, plus 16 at each side, at least 220, at most 344. 'Ada, 22' gets 220, 'Oluwadamilola, 23' about 270. The line is made longer by more pieces, never stretched; three steep left ends are drawn once and used in turn. The rows of the song end 16 above the tear.
- **Corner radius:** 0 points
- **Spacing:** 4 between lines that belong to one thing (name and age, since when), 20 between groups, 48 between sections on plain sheets. The words of the poster ignore the edge distance and stop 8 points before the edge of the glass. (usual edge 16 points)
- **Depth:** By covering, never by shadow or blur. What lies above cuts off what lies below: the top sheet covers the older poster and ends in the 3 point jagged line, a message covers the upper edge of the sheet. The older poster is light and lies bare from the hole down to the bar; in the hole stands nothing but the person, no old letters, no button. At most three layers lie on each other: older poster, sheet, strip.
- **Icons:** Words do the work; there are only three signs, drawn with 3 point strokes and square ends in a field of 24 points, in text: the repeat sign (two arrows in a rectangle) before 'since Monday', an arrow to the left for back, a cross in a chosen box. No heart, no thumb, no camera, no person sign. A sign never stands alone, a word always stands beside it, except the arrow for back.
- **Pictures:** One single kind: the photo of the other person, only after both have said yes, 72 wide and 88 high like a stamp, square corners, a 2 point edge in text, cut so that the face fills two thirds. It lies straight in the hole, left of the name. It is loaded only after the second yes, at most 20 kilobytes; until it has arrived the hole stays as wide as before and only the name stands there. If there is no photo, the hole does not grow and nothing takes its place: no frame, no head as a sign, no first letter. No picture of paper, walls or buses anywhere; tear and tilt are drawn lines.
- **Touch feedback:** What is touched is pressed flat onto the wall: within 60 milliseconds it loses its tilt, lies straight and gets an edge of 4 points in text; when let go the tilt returns. Things that are straight anyway only get the thicker edge. One short buzz of 20 milliseconds comes only when the second yes is there.
- **Sound:** None. One earphone is in and the song of today is playing; any tone of the app would cut into it.
- **Patterns it recommends:** PAT.bar.1, PAT.list_row.1, PAT.detail_page.1, PAT.form.1, PAT.sheet.1, PAT.empty_state.1, PAT.feedback.1, PAT.motion.1

## Motion

| What moves | Why | How fast | With motion switched off |
| --- | --- | --- | --- |
| The top sheet is taken off, after a plain touch on 'next' or a pull at the sheet or its torn rim towards the upper left that begins at least 32 points away from the right edge of the glass (nearer to it a pull means back on many Android phones). It goes away to the upper left as one stiff sheet and turns by 10 degrees. The next line already lies under it, complete, with a hole for its own name. | It shows that there is always another poster under this one and that nothing has to be loaded. | 220 milliseconds; begins at once at full speed and leaves the screen without slowing down. | The next line stands there at once, with the next of the three tears, so that one sees it is another sheet. |
| After the second yes the hole tears further: its left end jumps in three steps to the left by the 84 points the photo needs, then the photo lies there. | The person comes forward only now, and one sees that the yes of both did it. | Three hard steps of 70 milliseconds each, nothing slides in between; the photo appears with the last step without fading. | The wider hole with photo and name is there at once; the message 'has said yes too' stands above as always. |
| A strip is slapped on: the answer after a change of line, and the message about a new yes, come 6 percent too large and land in their size and tilt. | A poster slapped onto the wall; it draws the eye once to the one place that wants an answer. | 120 milliseconds, fast at first, stops hard, no springing back. | The strip lies in its place from the beginning. |

## The main components in this look

| Component | Looks | States |
| --- | --- | --- |
| MainButton | The pasted strip with the answer, in the row below the hole and never in it. Filled with second, square, no edge, 64 high with 8 free above and below, turned 1 degree to the right. It begins outside the left edge of the glass, so that its left end is cut off, and ends at 216 of 360 points. The word 'Me too' stands at the left, 16 from the edge of the glass, in label, white. When both have said yes it stays in the same place and says 'Write'. On the age question and in Report the same strip, but straight and from 16 to 16. Never two of them on one screen. | Touched: lies straight with a 4 point edge in text. Said yes, waiting for the other: the filling goes, white strip with a 3 point edge in second and the dark word 'waiting'. Cannot be used now: ground in the colour for switched-off things, dark word, no tilt. Working: the word stays, a 4 point line in text grows along the lower edge from left to right. |
| SecondButton | Only words, no area: label in text with a 3 point line in text directly under the word, as wide as the word; the place to touch at least 48 high and 96 wide. On the song screen it is 'next', in the same row as the strip, at the right: its place reaches from 232 to the right edge and is 64 high, the word ends 16 from the edge. In The talk it is 'Report', at the right in a row of 48 directly below the strip of the song line, always in view. | Touched: the line below grows to 6 points. Cannot be used now: word in quiet text, line gone. Waiting: the line below runs full from left to right. It is never chosen. |
| ItemRow | In Both every talk is the poster once more, small: 128 high, from edge to edge, straight, 3 point line in text below. On top the beginning of the song line in one row, display letters at 52 points, yellow with a 3 point edge, cut off by the edge of the glass when it is longer. Under it at the right the hole, 68 high, as wide as the name needs: the first name in heading, below it one word in small ('waiting', 'new', 'Monday'). Left of the hole bare paper. At 360 x 800 five rows are in view. | Both said yes: in the hole stands the photo, 48 by 60, 12 left of the name, and the hole is 60 wider. Waiting for the other: no photo, the song line only as a dark edge without yellow. New: the word 'new' in label instead of small. Touched: the line below gets 6 points thick. Not sent: 'not sent, try again' in small. |
| GroupCard | A small sheet on the wall, used for what somebody writes in The talk: ground card, square, straight, letters body in text, 12 inside all round, as high as its text, at most 78 percent wide, 8 to the next from the same person and 20 to the other one. Own sheets lie at the right with a 2 point edge in text all round; those of the other lie at the left and have only one 6 point line in text at their left side. The time in small stands below the last one of a group. | Touched: edge 4 points. Waiting to be sent: the edge is broken into dashes of 6 points. Not sent: the dashes stay, below it 'not sent, touch to try again' in small. Chosen, for example to report it: a box filled with second at its left. |
| ItemPicture | 72 wide, 88 high, square corners, 2 point edge in text, straight, in the hole at the left, 16 from the tear, 12 below its upper side. 12 right of it name and age in heading, 4 below them the repeat sign and 'since Monday' in small, the block in the middle of the photo's height. If that is wider than 344, the age moves down before 'since Monday'; if the name alone is still too wide, it goes on in a second row. In rows 48 by 60. It is always smaller than one letter row of the song line above it. | Before both yes: does not exist, and nothing hints at it. Loading or failed: the name stands alone and the hole stays as it was. Touched: it grows to 144 by 176 from its lower left corner over the sheet, not more, a second touch closes it. |
| TextField | For the song of today: a word above in label, below it an area of 56 points height in ground without a frame, with a 3 point line in text at the foot from 16 to 16; letters in heading at 20 points. The field for the line of the song is larger: 136 points, up to three rows, letters in title; under it stands how many letters are still free. While one types, the poster of it is built above, small, in yellow with its edge. | Touched, writing: the line at the foot gets 6 points thick. Something is wrong: under the line one sentence in body begins with what to do, the line stays dark and is broken into dashes. Cannot be used now: letters in quiet text, line 1 point thick. |
| ChoiceRow | One below the other, each row 56 high, straight, 1 point line in the line colour between them. At the left a square box of 28 points with a 3 point edge in text, 16 further the words in body. For the age question there are only two strips of 64 points one below the other with 12 between, each with a 3 point edge and dark words in label. | Chosen: the box is filled with second and carries a white cross, words in weight 700. Touched: box edge 5 points. Cannot be used now: box edge in the line colour, words in quiet text. Waiting: the box stays filled, the others step back to quiet text. |
| PlacesBar | At the foot, straight, 56 high plus the room the phone needs, ground, 3 point line in text on top. Three words without signs, in label at 15 points, always in the same place: 'Who plays it too' 42 percent of the width, 'Both' 21, 'My song today' 37. It is missing on the age question and in Report. In The talk stands instead at the top the poster as a strip of 88 points: the whole song line in up to two rows, yellow with its edge, the arrow for back at its left on a white field of 48 by 48. | Chosen: an 8 point thick piece of the upper line hangs over the word, as wide as the word, word in weight 700. The others: weight 400. A new yes: under 'Both' stands '1 new' in a second row. Touched: the upper line above it gets 6 points thick. |
| MessageLine | A strip pasted over the upper edge, from edge to edge, 64 high, ground, a 3 point line in text above and below, turned by 1 degree on song screens and straight elsewhere. Dark words in label at the left; at the right, when there is something to do, a second_button. A new yes is the one that shouts: 112 high, the first name in display letters at 48 points, a long one as much smaller as the width asks, yellow with edge, and below it 'has said yes too' in label. It covers only the song line, never hole, answer or 'next'. | A new yes: stays until touched or until the next sheet is taken off, comes once only. Other messages: 5 seconds. Without a connection: stays, straight, one sentence about what still works. Touched: loses its tilt. |
| EmptyState | A whole poster without a tear, because nobody stands behind it. Two to four words in display, yellow with their edge, in rows from edge to edge ('Nobody yet'); where the hole would be, one sentence in body in text, 16 from the left, and below it in its usual row the answer strip with what one can do now ('Take another song'), without 'next'. No drawing and no face. | Still looking for people: the poster shows one's own line of today, the sentence is 'looking' in label. Without a connection: the last line that was loaded stays, the sentence says since when. Touched: as main_button. |
| BigNumber | A number is a word among words: 40 points in number, dark, without yellow and without a box, at the left; right of it on the same foot line what it counts in body ('play it today'). It stands in My song today, never in the hole. The age stands directly after the name with a comma, in heading. | Changed: the new number stands there at once, it does not run up. Not known yet: no number, only the word 'looking'. Nought: the empty_state appears instead of a 0. It is not touched and not chosen. |

## Three things that would spoil it

| Would spoil it | Better |
| --- | --- |
| Drawing the hole once at a fixed size, or as a pretty triangle, and then making long names smaller, cutting them off with dots or pushing buttons in beside them. | Measure the name first, then tear: width of the words plus 32, between 220 and 344. In the hole stand only name, age, since when and later the photo; 'Me too' and 'next' have their own row below. |
| Preparing the place for the face: a grey head, a blurred photo or a frame with a lock in the hole before both have said yes. With that the hole is about the face and it is a dating app. | Before the second yes only name, age and since when stand in the hole. It tears further when the photo is really there, and the space did not exist before. |
| Laying a photo of crumpled paper or a soft shadow under the sheets, or tilting and tearing also the age question, Report and the messages in the talk because it is so cheeky. | Flat white areas, one jagged line of 3 points, 1.5 degrees of tilt, nothing of it a picture file, and only where a song line stands. The age question and Report are one white, straight, whole sheet with one dark question in title and no yellow. |
