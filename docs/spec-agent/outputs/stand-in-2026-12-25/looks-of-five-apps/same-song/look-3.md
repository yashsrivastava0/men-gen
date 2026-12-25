# Look 3: The print slips

**Free.** Use it, change it or do better, as long as the fixed half (`works/`) holds. Choose once and then keep it everywhere.

- **Idea:** The line of the song is printed twice like a cheap two-colour poster, one's own dark outline and the stranger's yellow filling, and the yellow lies beside its outline until both have said yes and it snaps into place.
- **Against what the person chose:** bolder
- **Tokens:** `look-3.tokens.json`

## Colours by role

| Role | Light | Dark | Used for | Named by the person |
| --- | --- | --- | --- | --- |
| ground | #FFFFFF | #141414 | The paper of every screen, bare and without grain. The yellow words stand on it and on nothing else. No grey areas beside it. | S: exact in light |
| card | #F6F6F6 | #212121 | what lies on the floor and belongs together |  |
| text | #141414 | #EFEFEF | The outline of the huge line, every small word, every edge. The outline alone must spell the word even if the yellow is not seen at all. |  |
| quiet_text | #646464 | #B7B7B7 | what is read second; never something one must not miss |  |
| main | #FFC800 | #FFC800 | only as a filled area with text_on_main on it and a thin line in text around it, never as letters or signs on ground or card: in light it has 1.4 to 1 there and 3 are needed; letters that would be in it are written in text. Only the filling of the song line, from 34 points up and always with the dark outline printed over it. It is the stranger's ink. Never a button, never small words, never an area behind text, because it vanishes on white in the sun. | S: exact in light |
| text_on_main | #261C03 | #261C03 | letters and signs on the main colour |  |
| second | #0B5FFF | #769EEB | The one answer of a screen as a filled strip with white letters, for example 'Me too' or 'Send'. Once per screen. Not for headings, links or numbers, and not at all on the age question and Report, where the answer is dark. |  |
| text_on_second | #FFFFFF | #0A1B3E | letters and signs on the second colour |  |
| line | #DCDCDC | #2F2F2F | thin lines between rows |  |
| success | #CAF5C0 | #20361B | the ground of a message that something worked, always with words |  |
| text_on_success | #32582A | #ABE09F | the words on it; can also be read on ground and card |  |
| warning | #F9E4BF | #3B2D11 | the ground of a message that something is missing or late, always with words |  |
| text_on_warning | #614918 | #EACA92 | the words on it; can also be read on ground and card |  |
| error | #FBE0D9 | #4B2117 | the ground of a message that something failed, and of a button that takes something away for good |  |
| text_on_error | #7C3321 | #F1C3B7 | the words on it; can also be read on ground and card |  |
| disabled | #E5E1E2 | #2F2B2C | the ground of a button that cannot be used now; it can still be touched and says why |  |
| text_on_disabled | #646464 | #939393 | the words on it |  |

On the screen with a line: white 50, yellow 28, dark outline and small words 13, blue 9. On the age question and Report: white 85, dark 15, no yellow and no blue.

## The tested other colours: Motor park green

| Role | Light | Dark | Used for | Named by the person |
| --- | --- | --- | --- | --- |
| ground | #FFFFFF | #07190F | The paper, as in the first set. | S: exact in light |
| card | #F6F6F6 | #0F281A | what lies on the floor and belongs together |  |
| text | #0B2A1C | #E4F4EB | Green-black ink instead of black: the outline of the line, all small words and edges. |  |
| quiet_text | #2B7151 | #ACBEB4 | what is read second; never something one must not miss |  |
| main | #FFC800 | #FFC800 | only as a filled area with text_on_main on it and a thin line in text around it, never as letters or signs on ground or card: in light it has 1.4 to 1 there and 3 are needed; letters that would be in it are written in text. Only the filling of the song line inside its green-black outline, never small words or buttons. | S: exact in light |
| text_on_main | #261C03 | #261C03 | letters and signs on the main colour |  |
| second | #00743F | #55B37A | The one answer strip with white letters, once per screen, so the whole poster is printed in yellow and green. |  |
| text_on_second | #FFFFFF | #0A2314 | letters and signs on the second colour |  |
| line | #D9DEDB | #213328 | thin lines between rows |  |
| success | #CAF5C0 | #20361B | the ground of a message that something worked, always with words |  |
| text_on_success | #32582A | #ABE09F | the words on it; can also be read on ground and card |  |
| warning | #F9E4BF | #3B2D11 | the ground of a message that something is missing or late, always with words |  |
| text_on_warning | #614918 | #EACA92 | the words on it; can also be read on ground and card |  |
| error | #FBE0D9 | #4B2117 | the ground of a message that something failed, and of a button that takes something away for good |  |
| text_on_error | #7C3321 | #F1C3B7 | the words on it; can also be read on ground and card |  |
| disabled | #E5E1E2 | #2A2E2B | the ground of a button that cannot be used now; it can still be touched and says why |  |
| text_on_disabled | #2B7151 | #85998E | the words on it |  |

## Typefaces

### Pair 1: One fat letter (recommended)

Its curves have no corners where outline and filling could tangle, its openings stay open under a 5 point outline, and the small words are the same letter, only thinner.

| Role | Family | Points | Weight | Line height | Note |
| --- | --- | --- | --- | --- | --- |
| display | Baloo Chettan 2 | 72 | 800 | 1.0 | Only the song line. Take the largest of 88, 80, 72, 64, 56 at which it fits into six rows and 60 percent of the height; words are never divided. Switch off the font's extra room above. If a row has signs below or above the letters, as in Yoruba and Igbo, use 1.2. If a letter is missing in the font, set the whole line in system 900. |
| title | Baloo Chettan 2 | 36 | 800 | 1.1 | The song line in rows and at the top of The talk, with outline and yellow; also the question on the age page and Report, there plain dark without outline. |
| heading | Baloo Chettan 2 | 24 | 700 | 1.2 | First name and age. No outline. |
| body | Baloo Chettan 2 | 18 | 500 | 1.4 | Ship only the Latin part of the font, to keep the app small. |
| label | Baloo Chettan 2 | 24 | 700 | 1.1 |  |
| small | Baloo Chettan 2 | 16 | 600 | 1.3 | Smallest size in the app, always in the full text colour, because of the sun. |
| number | Baloo Chettan 2 | 36 | 800 | 1.0 | Plain dark, no outline, no yellow. |

### Pair 2: Signboard and phone

Flat, very thick strokes from old signboards make the slip look harder and more like a street poster, while the phone's own letter does the small words and needs no loading.

| Role | Family | Points | Weight | Line height | Note |
| --- | --- | --- | --- | --- | --- |
| display | Dela Gothic One | 60 | 400 | 1.1 | Wider than the first pair: take the largest of 72, 64, 60, 52, 46 that fits into six rows. Ship only the Latin part, the full file is large. |
| title | Dela Gothic One | 34 | 400 | 1.15 | The song line in rows and in The talk. |
| heading | system | 22 | 800 | 1.25 |  |
| body | system | 17 | 500 | 1.45 |  |
| label | Dela Gothic One | 20 | 400 | 1.15 |  |
| small | system | 16 | 600 | 1.35 |  |
| number | Dela Gothic One | 32 | 400 | 1.0 |  |

With the largest letters set on the phone, body, label and small grow to twice their size; display, title, heading and number by about a third, or a long word no longer fits into a line, but never below the grown body: what is largest stays largest.

Every number, price, code and clock time is set with `fontVariant: ['lining-nums', 'tabular-nums']`: many typefaces otherwise draw digits that stand higher and lower, or that change their width while they count.

## Shapes, depth, touch

- **Shapes:** How the line is made, everywhere the same: first the words in flat yellow without any edge, moved to the right and down; over them the same words as an outline only, with nothing inside, so the yellow shows through. The outline sits on the rim of the letter with round joints. At 72 points the outline is 5 points thick and the yellow lies 9 points right and 9 points down; one's own yes brings it to 5 and 5; both yes means 0 and 0. For other sizes: slip an eighth of the letter size, outline a fifteenth, never thinner than 3 points. So a white sliver opens inside at the upper left and a yellow sliver shows outside at the lower right. In rows of 36 points there are only two states, slipped by 5 or exact. Rows of words begin at the left and end where the words end, uneven. All areas are straight with square corners; only the letters are round.
- **Corner radius:** 0 points
- **Spacing:** 4 between lines that belong together (name, age, 'again since Monday'); 20 between groups (song line and person, person and answer); 48 between sections (one row in Both and the next). The song line itself stays 12 from the glass edge, so that a slip of 11 is not cut off. (usual edge 12 points)
- **Depth:** There are only two layers of ink on one sheet: yellow below, dark outline above. No shadow, no blur, no raised areas. Whatever comes over a screen (Report, the choice of a photo) is a whole new white sheet that covers everything, with a 4 point dark line along its top.
- **Icons:** None. Every sign is a word: 'Back', 'Send', 'Report', 'Next'. The state of a match is told by the slip and by one word beside it. No tick, heart, badge or arrow.
- **Pictures:** One kind only: the small photo of the other person, 64 by 64 points, square, with a 3 point dark edge exactly on its rim, shown in dark grey tones on white and never in colour, so that it belongs to the print and stays under 10 kilobytes. It appears after both yes, to the right of the name under the exactly printed line, and is never taller than two rows of the song line on that screen. Before that nothing stands there: no frame, no letter in a circle, no gap. If it has not loaded, the name simply runs on; the line has already told the news.
- **Touch feedback:** Whatever is touched turns dark at once, in the same moment as the finger lands, with white letters; when the finger lifts it turns back or acts. When the second yes arrives, one short knock of 30 milliseconds in the hand. Nothing else knocks.
- **Sound:** None. The person has the song in one ear, and any sound from the app would cut into it.
- **Patterns it recommends:** PAT.bar.1, PAT.list_row.1, PAT.detail_page.1, PAT.form.1, PAT.sheet.1, PAT.empty_state.1, PAT.feedback.1, PAT.motion.1

## Motion

| What moves | Why | How fast | With motion switched off |
| --- | --- | --- | --- |
| At one's own yes the yellow moves from 9 to 5 points beside its outline, the outline stands still. | One sees that one's own half is given and the other half is missing. | 120 milliseconds, starts at full speed, stops hard | The yellow stands at 5 points at once and the word 'waiting' appears under the name. |
| At the second yes the yellow jumps into its outline; then the photo and the words 'Both said yes' appear. | This is the one moment the whole look is made for: the line stands still for the first time. | 160 milliseconds, gets faster to the end, stops hard without springing back; the photo comes 200 milliseconds later without movement | The line is drawn exactly at once, with 'Both said yes' and the photo. |
| A new line: its outline is there at once, the yellow lands a moment later, too far right and down. | Two passes of the press; it shows at every new line that the yellow is a second, foreign ink. | outline without delay, yellow after 80 milliseconds, coming from 20 points further away in 100 milliseconds, stops hard; it can be answered from the first moment | Outline and yellow appear together in the slipped place. |

## The main components in this look

| Component | Looks | States |
| --- | --- | --- |
| MainButton | A blue strip from glass edge to glass edge, 72 points high, square, without an edge line, directly above the bar. One or two words in label, white, at the left on the same line as the song (12 points in). Nothing at the right. On the age question and Report the same strip is dark instead of blue. | touched: the strip turns text colour; done: the strip is gone and 'waiting' stands in heading in its place; cannot be used now: white strip with a 3 point dashed dark edge and dark words that say what is missing; waiting for the network: strip stays blue, the words change to 'Sending' |
| SecondButton | An outline without ink: white, 3 point dark edge, square, 56 points high, as wide as its word plus 20 points left and right, at least 96. Word in label at 20 points, dark, in the middle. On the song screen it is 'Next' and stands at the right beside the name. | touched: filled dark, word white; cannot be used now: the edge is dashed; waiting: the word changes, the box stays |
| ItemRow | One match in Both: no box and no dividing line, at least 128 points high. On top the shared line in title with 3 point outline, at most two rows; what is longer runs out over the right edge of the glass and is cut there. Below, 4 points further, first name and age in heading at the left, and at the right end the one word 'talk' or 'waiting' in small. When it is a talk, the 64 point photo stands left of the name. | waiting: yellow slipped by 5 points, no photo; talk: printed exactly, photo; new: stands on top and the word is 'new talk'; touched: the yellow turns dark, so the words are solid for as long as the finger is down |
| GroupCard | The sheet of one person, which is the whole screen: white, no edge, no corner. From the top: the song line in display up to 60 percent of the height; 20 points below it name and age in heading and 'again since Monday' in body; at the bottom the strip with the answer. In The talk the sheet is the line in title across the top, exact, closed by a 4 point dark line; 'Report' stands under that line at the right in small, underlined. Below it one's own messages stand at the right in a 3 point outline, the other's at the left without outline, both in body. | nobody answered: slip 9; your yes: slip 5; both: slip 0, and the photo; the person has left: only the outline remains, without yellow, with the word 'gone' |
| ItemPicture | Square, 64 by 64 points, 3 point dark edge, grey tones, the face from the shoulders up, no rounding. Always beside the name and below the line, never above it and never larger on touch than 160 points. | before both yes: does not exist; loading or missing: does not exist, the name moves to its place; touched: opens at 160 points on a white sheet with the line above it |
| TextField | For the song of today: no box. What one types appears at once in display as a dark outline without any yellow, because it is only one's own half; under the last row runs a 4 point dark line across the full width, and above the field stands 'Which line is stuck in your head?' in body. For a message: 56 points high, 3 point dark edge, square, body letters, and to its right the blue strip 'Send', 96 wide. | empty: the 4 point line and a 4 point thick cursor; being typed: outline letters; saved: the line below disappears; too long: the letters go down one size, and at 56 points it says in words how many letters are too many |
| ChoiceRow | Words below each other, each 64 points high, in title, as an outline with white inside, at the left, no circles and no boxes. On the age question and Report: words in heading, plain dark, each in a white field with a 3 point edge, full width, 64 high, 12 apart. | not chosen: outline only; chosen: the yellow stands exactly inside the outline; on the age question and Report chosen means the field is dark with white words; touched: solid dark; cannot be used now: left out, not greyed |
| PlacesBar | At the very bottom, white, 56 points high, with a 3 point dark line on top. Three words in small, each a third of the width: 'Who plays it too', 'Both', 'My song today'. No signs. A new yes is a number after the word, 'Both 2', in the same letters. | where one is: the line above this word is 8 points thick instead of 3 and the word has weight 800; touched: this third turns dark with a white word; on the age question there is no bar |
| MessageLine | A white strip with a 3 point dark edge above and below, full width, at least 56 points high, directly above the blue strip. One sentence in body, dark, beginning with what happened: 'No network. Your yes goes out later.' No sign and no colour. | stays until it is no longer true or is touched; error: the first word is set in heading; several: only the newest is shown |
| EmptyState | One's own line of today in display as an outline alone, without yellow, in its usual place, because the second ink is missing. 20 points below it in body one sentence: 'Just you so far today.' Then the blue strip with 'Change the line'. No drawing. | as soon as somebody plays it too: the yellow lands, slipped, and the name appears; no song put in yet: the field for the song stands there instead |
| BigNumber | Digits in number, plain dark, without outline and without yellow, always followed by its word in body on the same line: '18 today'. Never larger than half of the letters of the song on that screen, never in a circle. | new: it stands with weight 800, once seen with 500; zero: a sentence stands there instead of the digit; unknown: left out |

## Three things that would spoil it

| Would spoil it | Better |
| --- | --- |
| Building the slip as a soft shadow under yellow letters, or making it only 2 or 3 points wide because it looks tidier. Then nobody sees a misprint, and on a cracked glass nobody sees anything. | Two hard, flat drawings of the same words: yellow without an edge, 9 points right and 9 down at 72 points, and over it an outline of 5 points that spells the word alone. |
| Using the slip as decoration on headings, buttons, the age question or Report. Then it no longer means 'one of the two has not said yes'. | Only the shared line of a song may slip. Everything else is printed in one colour, straight and in its place. |
| Letting the slipped line tremble or wobble all the time to show the bus. It cannot be read in a bus that shakes by itself, and the moment of standing still is lost. | The slipped line stands quite still. It moves twice: 4 points at one's own yes, and the last 5 at the second yes. |
