# Look 2: Again and again

**Free.** Use it, change it or do better, as long as the fixed half (`works/`) holds. Choose once and then keep it everywhere.

- **Idea:** One line of a song stands whole and yellow at the top, and for every other person who plays it today the same words come once more in the same size, white with a dark edge, each row pushed under the one before, so that the crowd is a wall of words one sees before any number.
- **Against what the person chose:** read differently
- **Tokens:** `look-2.tokens.json`

## Colours by role

| Role | Light | Dark | Used for | Named by the person |
| --- | --- | --- | --- | --- |
| ground | #FFFFFF | #0C0B10 | The wall, the filling of every repeated row, and the free place each name stands on. Never tinted, never a grey panel. | S: exact in light |
| card | #F6F6F6 | #1B1921 | what lies on the floor and belongs together |  |
| text | #0C0B10 | #EFEFF3 | The 4 point edge round all huge words, every small word, all 3 point lines, the filled choice. The more rows, the blacker the lower half gets. |  |
| quiet_text | #656175 | #AFAFC0 | what is read second; never something one must not miss |  |
| main | #FFC800 | #FFC800 | only as a filled area with text_on_main on it and a thin line in text around it, never as letters or signs on ground or card: in light it has 1.4 to 1 there and 3 are needed; letters that would be in it are written in text. Only the filling of the one line that is in front, at 44 points or larger and always inside its dark edge. When both said yes, both locked lines. Hard to read as letters on white, so never for small words, buttons, bars or marks. | S: exact in light |
| text_on_main | #261C03 | #261C03 | letters and signs on the main colour |  |
| second | #1D2FD0 | #7797E9 | Only the one answer place at the very bottom, with white letters. Never for numbers, links or marks, those are dark. |  |
| text_on_second | #FFFFFF | #0D1A41 | letters and signs on the second colour |  |
| line | #DDDDDE | #2B2A30 | thin lines between rows |  |
| success | #CAF5C0 | #20361B | the ground of a message that something worked, always with words |  |
| text_on_success | #32582A | #ABE09F | the words on it; can also be read on ground and card |  |
| warning | #F9E4BF | #3B2D11 | the ground of a message that something is missing or late, always with words |  |
| text_on_warning | #614918 | #EACA92 | the words on it; can also be read on ground and card |  |
| error | #FBE0D9 | #4B2117 | the ground of a message that something failed, and of a button that takes something away for good |  |
| text_on_error | #7C3321 | #F1C3B7 | the words on it; can also be read on ground and card |  |
| disabled | #E5E1E2 | #252528 | the ground of a button that cannot be used now; it can still be touched and says why |  |
| text_on_disabled | #656175 | #8B8B9F | the words on it |  |

The wall with a crowd: white 40, yellow 30, dark edges and small words 20, blue 10. With one person: white 58, yellow 30, dark 2 to 4, blue 10. Age check and Report: white 87, dark 3, blue 10, no yellow at all.

## The tested other colours: Bottle green

| Role | Light | Dark | Used for | Named by the person |
| --- | --- | --- | --- | --- |
| ground | #FFFFFF | #071D16 | The same white wall and the same white name places. | S: exact in light |
| card | #F6F6F6 | #0E2C22 | what lies on the floor and belongs together |  |
| text | #0A2E22 | #E3F4EC | Bottle green, nearly black: edge of the huge words and all small words. The wall grows green instead of black towards the bottom. |  |
| quiet_text | #257157 | #AFC2B9 | what is read second; never something one must not miss |  |
| main | #FFC800 | #FFC800 | only as a filled area with text_on_main on it and a thin line in text around it, never as letters or signs on ground or card: in light it has 1.4 to 1 there and 3 are needed; letters that would be in it are written in text. Only the filling of the front line, large and inside the green edge. Never small words, never a button. | S: exact in light |
| text_on_main | #261C03 | #261C03 | letters and signs on the main colour |  |
| second | #C4320A | #ED8A72 | Only the answer place at the bottom, burnt orange-red like the paint on a shop sign, with white letters. A notice never borrows this colour. |  |
| text_on_second | #FFFFFF | #351008 | letters and signs on the second colour |  |
| line | #D9DFDC | #21362F | thin lines between rows |  |
| success | #CAF5C0 | #20361B | the ground of a message that something worked, always with words |  |
| text_on_success | #32582A | #ABE09F | the words on it; can also be read on ground and card |  |
| warning | #F9E4BF | #3B2D11 | the ground of a message that something is missing or late, always with words |  |
| text_on_warning | #614918 | #EACA92 | the words on it; can also be read on ground and card |  |
| error | #FBE0D9 | #4B2117 | the ground of a message that something failed, and of a button that takes something away for good |  |
| text_on_error | #7C3321 | #F1C3B7 | the words on it; can also be read on ground and card |  |
| disabled | #E5E1E2 | #2D312F | the ground of a button that cannot be used now; it can still be touched and says why |  |
| text_on_disabled | #257157 | #869C92 | the words on it |  |

## Typefaces

### Pair 1: Signboard (recommended)

One very thick, flat, wide letter in its only weight closes the rows up into a wall, and the app brings along just one small font file; only what people write to each other uses the phone's own letters.

| Role | Family | Points | Weight | Line height | Note |
| --- | --- | --- | --- | --- | --- |
| display | Dela Gothic One | 64 | 400 | 1.0 | The line of the song. Take the largest size from 44 to 76 at which the longest word fits the width and the whole line stays under 52 percent of the screen height. Letter spacing minus 2 percent. The 4 point edge is drawn outside the letters, never into them. |
| title | Dela Gothic One | 32 | 400 | 1.1 | The one question of the age check and of Report: dark, no edge, no yellow. |
| heading | Dela Gothic One | 20 | 400 | 1.2 | The name of the front person, the words of a choice. |
| body | system | 17 | 500 | 1.4 | Only what people write in The talk and the one sentence of a notice. |
| label | Dela Gothic One | 24 | 400 | 1.1 |  |
| small | Dela Gothic One | 15 | 400 | 1.2 | Names and ages at the start of a row, the words of the bar. Always dark on bare white. |
| number | Dela Gothic One | 40 | 400 | 1.0 | Always dark. Only at the end of the wall and in the age check. |

### Pair 2: Loudspeaker

Extra wide blocks with rounded shoulders make each row shorter and fatter, so the same line needs more rows and the wall gets louder; the plain letters beside it speak like the conductor calling a stop.

| Role | Family | Points | Weight | Line height | Note |
| --- | --- | --- | --- | --- | --- |
| display | Unbounded | 52 | 900 | 1.0 | Takes more width: from 36 to 60 points by the longest word. Letter spacing minus 4 percent. |
| title | Unbounded | 28 | 900 | 1.15 |  |
| heading | Unbounded | 18 | 900 | 1.2 |  |
| body | Radio Canada | 17 | 500 | 1.4 |  |
| label | Unbounded | 20 | 900 | 1.1 |  |
| small | Radio Canada | 15 | 700 | 1.2 | Unbounded is too wide for a name at the start of a row, so names stand in this one. |
| number | Unbounded | 36 | 900 | 1.0 |  |

With the largest letters set on the phone, body, label and small grow to twice their size; display, title, heading and number by about a third, or a long word no longer fits into a line, but never below the grown body: what is largest stays largest.

Every number, price, code and clock time is set with `fontVariant: ['lining-nums', 'tabular-nums']`: many typefaces otherwise draw digits that stand higher and lower, or that change their width while they count.

## Shapes, depth, touch

- **Shapes:** Everything is a row that runs from the left to the right edge of the glass and is cut off there, never a box in the middle. All cuts are straight and all corners square. Rows do not begin at one common line: each repeated row begins where its name ends, so the left side is ragged like bills pasted by hand. The wall screen, from top to bottom: bar 56 points, the front line whole and yellow over about half of the screen, 12 points of white, name and age of the first person, 16 points of white, then the repeated rows down to the answer place. The age check and Report are the opposite: white, one question in title, one answer, no yellow, no edge on the letters, nothing repeated. For somebody who has the screen read aloud the line is spoken once, then the names; the repeated words are hidden from the reader.
- **Corner radius:** 0 points
- **Spacing:** 4 points between the rows of one line, so that the edges almost touch; 16 points between the front line with its person and the first repeat, and between any two groups; 40 points between sections, used only on the calm screens and between the shared line and the talk. Repeated rows have no distance at all, they overlap by 16 points. (usual edge 16 points)
- **Depth:** The earlier row lies on top of the later one. Every row is an opaque white strip that ends 4 points below the feet of its letters, and with this straight lower edge it hides the upper 16 points of the row beneath. Only the front line is not covered anywhere. No shadow, no blur, no see-through layer.
- **Icons:** Words instead of signs: Report, Send, Both, My song today are written out. The only drawn sign is the way back, an arrow of three straight 4 point strokes with square ends, 24 points large in a touch area of 48. No heart, no note, no tick, no flame.
- **Pictures:** Before both said yes there is no photo, no empty frame and no silhouette. After it one photo per person, 48 by 48 points, square, with a 3 point dark edge, directly after the last word of the locked lines, never larger than one row of letters is high. It is fetched as a file of at most 15 kilobytes after the words already stand. While it is missing, or if there is none, the first name stands in that place in small, without a frame.
- **Touch feedback:** The touched row moves 4 points to the right for as long as the finger lies on it, as if one had got hold of the poster, and the phone gives one short knock of 15 milliseconds when it is let go. The answer place turns from its colour to the dark text value while it is held. Nothing glows and no ring spreads.
- **Sound:** None. The person has one earphone in with this very song, and a sound of the app would step on it. A yes is felt as one knock, a yes from both as two knocks 90 milliseconds apart, like a beat.
- **Patterns it recommends:** PAT.bar.2, PAT.list_row.2, PAT.detail_page.2, PAT.form.2, PAT.sheet.2, PAT.empty_state.2, PAT.feedback.2, PAT.motion.2

## Motion

| What moves | Why | How fast | With motion switched off |
| --- | --- | --- | --- |
| A touched row comes out from under the others and moves up to the front; the line that was in front goes back into the wall and loses its yellow. | One sees that it is the same line with another person, not a new page. | 220 milliseconds, starts at full speed and stops hard. The yellow fills the letters from left to right during the last 100. | The two rows change places in one step; the yellow is simply on the new one. |
| When a line is opened the front line stands there from the first moment, and the repeated rows slap on below it one after the other. | Again, again, again: the eye counts the crowd as a beat. | 40 milliseconds from row to row, at most 10 rows, each there at once without fading; 400 in all. The answer place works from the first moment. | All rows stand there at once. |
| When both said yes, the two lines lock into each other: rows from the one person come from the left, rows from the other from the right, by turns, and all are yellow. | It is the only moment that shouts, and it shows that two people now share one line. | 90 milliseconds per row, at most 5 rows, each with a hard stop; the photo stands there 100 milliseconds after the last row. | The locked lines and the photo stand there at once; the two knocks remain. |

## The main components in this look

| Component | Looks | States |
| --- | --- | --- |
| MainButton | One flat area in the second colour, from the left to the right edge of the glass and down to its lower end, 88 points high plus what the phone needs below. No margin, no edge, square. The word in label, white, begins 16 points from the left, for example 'Me too'. Nothing stands at the right. Only one per screen, and no other area has this colour. | Touched: ground becomes the dark text value, the word moves 4 points to the right. Sending: the word is repeated behind itself in white outline, one more every 300 milliseconds up to the right edge. Said yes, waiting for the other: ground white, 3 point dark line on top, dark words 'Waiting for' and the name. Cannot be used now: the same white place, the word in quiet text and the reason after it in small. |
| SecondButton | A white row without any area, 56 points high, from edge to edge, directly above the main button, with one 3 point dark line on its upper side. The word in heading, dark, 16 points from the left. On the wall it is not needed, because another row can be touched there; it stands where a screen has a second way, as in 'Not this one' or 'Cancel'. | Touched: ground dark, word white. Cannot be used now: word in quiet text, the line on top becomes 1 point. Never blue and never yellow. |
| ItemRow | One repeat of the line, in display size but in one single row, white letters with a 4 point dark edge, 48 points of it visible, its upper 16 points hidden under the row before, cut off by the right edge of the glass. At the left the name's own place: bare white over the full 48 points, as wide as the name plus 12 points on each side, at most 45 percent of the screen; the letters begin only where it ends. In it, 16 points from the left, the name in small, the age under it. The first rows down to the answer place are like that; if more people play the line than fit, the rows after the fourth show only 14 points of edge each, without a name, down to the end. Pushing the wall up opens them to 48. In Both the same row stands 88 points high and uncovered, with the photo at the right. | Touched: moves 4 points to the right. In front: whole, yellow, over several rows, the name below it. Waiting in Both: letters white, the word 'waiting' under the name. Yes from both: letters yellow, the word 'talk' under the name. Person gone: the row is taken out and the wall closes up. |
| GroupCard | There is no box in this look. What would be a card elsewhere is a block that runs from edge to edge. In The talk the locked line stays on top as such a block: two rows of 40 points, yellow with the dark edge, the photo after the last word, and at its right end the word 'Report' in small, dark, in a touch area of 48 points. What people write follows below without bubbles, in body: the other person's words from the left edge, one's own beginning at 25 percent of the width, each with a 3 point dark line on the outer side. | Pushed up: the block shrinks to one row of 40 points and stays. Being sent: one's own words stand in quiet text until they have arrived. Not sent: the words 'not sent, touch to try again' in small below them. |
| ItemPicture | 48 by 48 points, square, 3 point dark edge, set close behind the last word of the locked lines, on the feet of the letters. Never alone, never several side by side, never larger when touched. | Before the yes from both: not there, and no place is kept free for it. Loading or missing: the first name in small in the same place. |
| TextField | One per screen. In My song today the field is the poster itself: one types the line directly in display size, white letters with the dark edge, over as many rows as it needs, 16 points from the edges, with a caret 4 points wide in text; at most 60 signs. In The talk and in the age check it is a row 64 points high from edge to edge with a 3 point dark line on top, body letters (in the age check number), the word that sends it at the right in heading. | Empty: a short word in quiet text, for example 'Type one line'. Being typed: the line on top becomes 5 points. Done in My song today: the letters fill with yellow. Not accepted: the reason in one dark sentence directly under it, the typed words stay. |
| ChoiceRow | Rows from edge to edge, 64 points high, white, a 3 point dark line between them, the words in heading, 16 points from the left. At most five on one screen, no circles and no boxes to tick. | Touched: moves 4 points to the right. Chosen: the whole row dark with white words, and the word 'chosen' in small at the right. Cannot be used now: words in quiet text with the reason after them. |
| PlacesBar | At the top, below the phone's own line, 56 points high, white, a 3 point dark line under it. Three equal places with the words 'Who plays it too', 'Both', 'My song today' in small, dark, over at most two rows, each place 56 points high to the touch. On the calm screens and in The talk only the way back stands there, at the left. | Where one is: a dark bar 8 points thick under the word. A new yes: the word 'Both' stands there twice, the second time in outline half under the first, with the number of new ones after it, until it is opened. The age check has no bar at all. |
| MessageLine | A notice of the app is a white row under the bar, from edge to edge, at least 56 points high, with a 3 point dark line below, one sentence in body and, if something can be done, one word in heading at the right. Always dark on white. It pushes the wall down and never lies on top of the words. | No network: 'No network. This is the wall from' and the hour; the wall stays readable. Touched: the word at the right becomes white on dark. Gone when the reason is gone, not after a number of seconds. |
| EmptyState | The line itself, once, whole and yellow, and under it nothing but white down to the answer place, with one sentence in heading 16 points below the line: 'Only you so far.' In Both the word 'Both' stands once in display size, white with a dark edge, and under it 'Nobody yet. Go and say yes to somebody.' No drawing, no grey rows as a promise. | Loading: the front line stands there from the phone's own memory, the rows come when they are known. The first person arrives: the first repeat slaps on below, the sentence goes. |
| BigNumber | The age stands in small directly under the name, never larger than it. The size of the crowd is not written on the first sight. It stands only at the very end of the wall, on a bare white place 72 points high: the number in number, dark, 16 points from the left, and beside it 'play it today' in small. | Changes: the new number is there at once, nothing counts up. Not known: no number and no place for it, the rows alone tell it. |

## Three things that would spoil it

| Would spoil it | Better |
| --- | --- |
| Making the repeated rows paler, smaller or see-through the further down they go, so that they become a pattern in the background. | Every repeat keeps the same size, the same 4 point edge at full darkness and pure white inside. Only the row before it hides part of it. |
| Laying the name on top of the letters, or giving it a small coloured label, because it costs less room. | The letters begin only where the name ends. The name stands dark on bare white, with 12 points of white on each side, and a long name shortens the row, not the free place. |
| Using the yellow a second time, for a button, the chosen word in the bar or a small mark, because it is the colour of the app. | Yellow is only the line in front. What is chosen is dark, the answer is blue, and on the age check and Report there is no yellow at all. |
