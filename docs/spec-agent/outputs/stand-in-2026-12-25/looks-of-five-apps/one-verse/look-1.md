# Look 1: Turn the lamp down

**Free.** Use it, change it or do better, as long as the fixed half (`works/`) holds. Choose once and then keep it everywhere.

- **Idea:** The verse lies in the light of a bedside lamp, and one broad switch draws this light back to the right, one whole word after the other, until somebody says the last words in the dark and the page stays dark.
- **Against what the person chose:** inside
- **Recommended:** yes
- **Tokens:** `look-1.tokens.json`

## Colours by role

| Role | Light | Dark | Used for |
| --- | --- | --- | --- |
| ground | #14161C | #14161C | the whole page on every screen, by day and by night alike; there is no bright version, because a bright page wakes the reader |
| card | #1B1E26 | #1B1E26 | the empty track behind the switch, the switch when it is turned right down, the ground of a field; never a box around a verse |
| text | #EDE6D8 | #EDE6D8 | the verse with all its marks, and a word around it while it is touched; all other words are in the quiet tone |
| quiet_text | #A9A596 | #A9A596 | what is read second; never something one must not miss |
| main | #E0A458 | #E0A458 | twice only: mixed half and half with the ground (about #7A5D3A) as the one flat switch, and at most 14 percent strong as the soft light behind the beginning of the verse; never as letters, lines, edges or signs, there it turns into gold |
| text_on_main | #1A1204 | #2A1A05 | letters and signs on the main colour |
| second | #3B4A6B | #566992 | only as a filled area with text_on_second on it and a thin line in text around it, never as letters or signs on ground or card: in light it has 1.9 to 1 there and 3 are needed; letters that would be in it are written in text. The ground of a verse at rest in What I know, 30 percent strong (about #202634), and full only behind what is chosen in a list; never as letters, it is too dark for that |
| text_on_second | #F2F2F2 | #FFFFFF | letters and signs on the second colour |
| line | #2F3034 | #2F3034 | thin lines between rows |
| success | #20361B | #20361B | the ground of a message that something worked, always with words |
| text_on_success | #ABE09F | #ABE09F | the words on it; can also be read on ground and card |
| warning | #3F2B11 | #3F2B11 | the ground of a message that something is missing or late, always with words |
| text_on_warning | #EEC89B | #EEC89B | the words on it; can also be read on ground and card |
| error | #4B2117 | #4B2117 | the ground of a message that something failed, and of a button that takes something away for good |
| text_on_error | #F1C3B7 | #F1C3B7 | the words on it; can also be read on ground and card |
| disabled | #2D2E32 | #2D2E32 | the ground of a button that cannot be used now; it can still be touched and says why |
| text_on_disabled | #9D9481 | #9D9481 | the words on it |

On the page of the verse: ground 84, of which about a third at the upper right lies in the soft light; verse 7; switch 8; the two words at the foot 1; night blue 0. In What I know: ground 55, faint night blue 30, verses 13, light on the touched one 2.

## The tested other colours: Clay lampshade

| Role | Light | Dark | Used for |
| --- | --- | --- | --- |
| ground | #1B1214 | #1B1214 | a room with wine-brown darkness instead of ink; the whole page, by day and by night |
| card | #261A1D | #261A1D | track of the switch, switch turned down, ground of a field |
| text | #F0E3DA | #F0E3DA | the verse with all its marks |
| quiet_text | #C1B0A5 | #C1B0A5 | what is read second; never something one must not miss |
| main | #CF8269 | #CF8269 | light through a lampshade of red clay: half mixed with the ground as the switch, at most 14 percent behind the beginning of the verse; far from any gold |
| text_on_main | #2F160D | #2F160D | letters and signs on the main colour |
| second | #A9768E | #A9768E | the ground of a verse at rest in What I know, 30 percent strong, and full behind what is chosen |
| text_on_second | #291720 | #291720 | letters and signs on the second colour |
| line | #362C2D | #362C2D | thin lines between rows |
| success | #20361B | #20361B | the ground of a message that something worked, always with words |
| text_on_success | #ABE09F | #ABE09F | the words on it; can also be read on ground and card |
| warning | #412A11 | #412A11 | the ground of a message that something is missing or late, always with words |
| text_on_warning | #EFC7A0 | #EFC7A0 | the words on it; can also be read on ground and card |
| error | #4B2117 | #4B2117 | the ground of a message that something failed, and of a button that takes something away for good |
| text_on_error | #F1C3B7 | #F1C3B7 | the words on it; can also be read on ground and card |
| disabled | #302B2C | #302B2C | the ground of a button that cannot be used now; it can still be touched and says why |
| text_on_disabled | #A29082 | #A29082 | the words on it |

## Typefaces

### Pair 1: Book from Bulaq (recommended)

Amiri is the Naskh of an old printed book of poems, its strokes swell and grow thin and it has every vowel sign; in 700 even the thinnest stroke stays firm on the dark ground without glasses.

| Role | Family | Points | Weight | Line height | Note |
| --- | --- | --- | --- | --- | --- |
| display | Amiri | 44 | 700 | 1.8 | Only the verse of tonight. One size for every verse: a half that does not fit goes on in a second or third row and never gets smaller. Break only between words. Never space the letters out or stretch them. The marks belong to the font, do not draw them separately. The area of a row must not cut off anything: 16 points of free room above and below it. |
| title | Amiri | 30 | 700 | 1.8 | The verses in What I know, with all their marks; also the name of the poet on his own page. |
| heading | Amiri | 24 | 700 | 1.6 |  |
| body | Amiri | 20 | 400 | 1.7 | Amiri looks small for its size, therefore 20. Below 20 points never take 400 on the dark ground, its fine strokes disappear. |
| label | Amiri | 22 | 700 | 1.4 | The words one can touch, without vowel signs, so that only the verse carries marks. |
| small | Amiri | 18 | 700 | 1.5 | Nothing in the app is smaller than this. |
| number | Amiri | 24 | 400 | 1.5 | Eastern Arabic digits (٠١٢٣٤٥٦٧٨٩). Only for the years of a poet. |

### Pair 2: Broader rows

Noto Naskh Arabic keeps the swelling pen stroke but stands larger and more open at the same size and leaves more room for the vowel signs, for somebody who sees badly and can do with less of the old book.

| Role | Family | Points | Weight | Line height | Note |
| --- | --- | --- | --- | --- | --- |
| display | Noto Naskh Arabic | 40 | 600 | 1.8 | Looks as large as Amiri at 44. The same rules: never smaller, break between words, nothing cut off. |
| title | Noto Naskh Arabic | 28 | 600 | 1.8 | The verses in What I know, with all their marks. |
| heading | Noto Naskh Arabic | 22 | 600 | 1.6 |  |
| body | Noto Naskh Arabic | 19 | 400 | 1.7 |  |
| label | Noto Naskh Arabic | 20 | 600 | 1.4 | Without vowel signs. |
| small | Noto Naskh Arabic | 17 | 500 | 1.5 |  |
| number | Noto Naskh Arabic | 22 | 400 | 1.5 | Eastern Arabic digits, only for years. |

With the largest letters set on the phone, body, label and small grow to twice their size; display, title, heading and number by about a third, or a long word no longer fits into a line, but never below the grown body: what is largest stays largest.

Every number, price, code and clock time is set with `fontVariant: ['lining-nums', 'tabular-nums']`: many typefaces otherwise draw digits that stand higher and lower, or that change their width while they count.

## Shapes, depth, touch

- **Shapes:** There are only two kinds of shape. The light: a round fading patch whose middle lies 40 points outside the upper right edge of the glass, level with the first row of the verse; it reaches as far as 110 percent of the width of the screen, is 14 percent strong in the middle and nothing at its rim, smooth, without rings, grain or edge. And the flat area: the switch, a field or the ground of what is chosen, with corners rounded by 20 points and without any edge. The verses in What I know lie on strips from one side of the glass to the other, without corners. No lines, frames, dividers or ornaments.
- **Corner radius:** 20 points
- **Spacing:** 12 between a word and what belongs to it (poet and his years), 28 between groups and between two verses in What I know, 64 between the two halves of a verse, on top of the normal height of a row. No fixed distance is larger than these 64; what lies between verse and switch is left over and differs from phone to phone. The middle of the verse stands at 42 percent of the height of the screen. (usual edge 28 points)
- **Depth:** There is no above and below, everything lies on one page. What stands in the light counts now, what lies in the dark rests. Nothing slides over anything else, no shadow, no glass, no darkened page behind a window; a question or a message takes a free place on the page or a page of its own.
- **Icons:** None. Each way is a word, set large: 'من قاله؟' (who said it?) and 'ما أحفظ' (What I know) at the foot, 'رجوع' (back) at the upper right. The lamp, a hand, a moon or a book are not drawn. The only mark that is not a letter is the grip in the switch: an upright stroke, 4 wide and 32 high, with round ends, in the tone of the text.
- **Pictures:** None on any screen, also no portrait of the poet and no picture of paper behind the verse. Nothing stands in their place; the space stays empty ground.
- **Touch feedback:** What is touched gets light: a word goes from the quiet tone to the full text tone within 200 milliseconds and returns as slowly when let go. A strip in What I know gets the soft light from its right end. While the switch is pulled, one very light tick of 10 milliseconds is felt for each word that goes dark or returns, so that it works with closed eyes; it is missing when vibration is switched off in the phone.
- **Sound:** None, never. The line is said under the breath, and somebody may be asleep beside the reader.
- **Patterns it recommends:** PAT.bar.1, PAT.list_row.1, PAT.detail_page.1, PAT.form.1, PAT.sheet.1, PAT.empty_state.1, PAT.feedback.1, PAT.motion.1

## Motion

| What moves | Why | How fast | With motion switched off |
| --- | --- | --- | --- |
| The words go dark: when the left end of the switch is pulled to the right, the last word of the verse disappears first, then the one before it, through the second half and then the first. Always the whole word with all its marks; its place stays empty and no other word moves. Pulled back, they return in the reverse order. | This is the lamp, the test by heart and the end of the evening in one movement. | each word 500 milliseconds, begins gently and ends gently; it starts when the thumb passes the place of this word, two words may overlap | The word is there or not there, the moment the thumb passes its place. |
| The soft light behind the verse draws back to the upper right, as far as the words that are still lit, and is gone with the first word. | One sees that the light goes and not that words are deleted. | follows the thumb 300 milliseconds late, without springing | The light stays as wide as it was and is gone at once with the last visible word. |
| In the evening the page opens dark, and the light comes up once from the right over the whole verse. | The eyes are used to the dark; nothing may flash. | 1200 milliseconds, very slow at first, dies away slowly | The verse stands there at once on the dark ground. |
| Change of screen: the words of the old page go dark, the ground stays as it is, the new words come up and move 24 points from left to right into their place, as a page is turned in an Arabic book; on the way back from right to left. | A page is turned; between two screens there is never a bright moment. | 350 milliseconds to go, 550 to come, both begin and end gently | The new words stand there at once on the same ground. |

## The main components in this look

| Component | Looks | States |
| --- | --- | --- |
| MainButton | On the page of the verse it is the switch: a track in card from 28 to 28 points, 72 points high, corners 20, its lower edge at least 112 points above the lower edge of the glass, so that pulling never closes the app. On it, beginning at the right end, lies the flat area in main, mixed half with the ground, as long as the light: all words lit, it covers the track; half of them lit, half of it. The grip stands 20 points from its left end. No word on it. A plain touch on the lamp-coloured area takes one word away, on the empty track it brings one back. On other pages with one thing to do it is the same area in full length, with the word in label at the right, 24 points from its end, in text. | touched: the area gets a little brighter, 60 instead of 50 parts of main. Turned right down: only a piece of 72 by 72 points at the right end in card with the grip in quiet text, everything else on the page dark. Cannot be used now: track in card with the word in quiet text. Waiting: stays as it is and its word is replaced by one saying what is being done. |
| SecondButton | A word alone, in label, in quiet text, without ground, edge or line. Place to touch 56 points high and at least 112 wide, the word at its right side. It stands only at the foot of the page or at the upper right; words that do nothing never stand in these two places. | touched: the word in the full text tone. Chosen: does not occur. Cannot be used now: it is not there. Waiting: the word stays bright until the next page comes. |
| ItemRow | In What I know each verse is a strip from edge to edge of the glass, ground second at 30 percent, no corners, no line; the two halves under each other in title with all marks, beginning at the right 28 points from the edge, 28 above the first and below the last row, 24 between the halves. 28 points of bare page between two strips. Poet, date and number are not there. Other rows, such as those on the page of the poet, are words in body on the bare ground, at least 56 points high. | touched or open: the blue goes and the soft light in main lies on the strip from the right, letters a shade brighter; only one at a time. Removed: the strip goes dark, the others close up slowly. Cannot be used now: does not occur. Waiting: strip without words in the same height. |
| GroupCard | There is no box. What would be a card elsewhere is a page of its own on the same ground: 'who said it?' shows at the height at which the verse began the name of the poet in title, 12 points below it his years in number and quiet text, 28 points further down two or three sentences in body, everything beginning at the right, in the soft light from the upper right. | touched: nothing changes, only words that lead on react as second_button. Chosen: does not occur. Not known: the sentence says plainly that nobody knows who said it. Waiting: the name first, the rest comes up when it is there. |
| ItemPicture | Does not exist in this look, not even as a small sign or as a texture. Where another app has a picture, the page stays empty; the height of the free space above the verse is at least 72 points on every phone, less only when the verse has more than four rows. | none, because there is none. |
| TextField | An area in card, 72 points high, corners 20, without an edge, from 28 to 28 points. The word saying what belongs in stands above it at the right in label, 12 points away. Letters in heading in text, beginning at the right 24 points from the end. For a whole verse it is 200 points high and the letters stand in title with room for the marks. The writing mark is an upright stroke of 4 points in the tone of the text. | touched, writing: the soft light lies behind its right end, at most 14 percent strong. Something missing: a sentence in body below it says what to do, without red and without a sign. Cannot be used now: letters in quiet text. Waiting: letters stay, the light rests. |
| ChoiceRow | Words below each other, each 64 points high, in heading, beginning at the right 28 points from the edge, without a sign in front and without lines between. | chosen: behind the word lies a flat area in second, 64 points high, corners 20, 24 points longer than the word on both sides, word in full text tone. The others: no area, quiet text; so one sees it by the area and not only by the colour. Touched: word brighter. Cannot be used now: it is not in the list. Waiting: the area stands already, the word stays quiet. |
| PlacesBar | No bar and no line. At the foot of the page of the verse stand two words, each 56 points high to touch, their lower edge 32 points above the lower edge of the glass: at the right 'من قاله؟', at the left 'ما أحفظ', 28 points from the edges, in quiet text; 24 points above them lies the switch. On every other page there is only 'رجوع' at the upper right, 28 points from the edge, and nothing at the foot. | touched: full text tone. When the light is pulled back beyond the first half, both words grow dark with it; turned right down they are gone. Chosen: does not occur, because the page one is on is not named. The phone's own signs at the upper edge are in quiet text. |
| MessageLine | One sentence in body in text, on the bare ground, at the place of the two words at the foot, beginning at the right; the two words make room for it. Never over the verse, never in an area, no sign in front. It says what is so and what one can do, never praise and never a greeting. | comes up in 550 milliseconds like the words of a new page; stays until the page is touched. If something can be done, the last word of the sentence is a second_button. If tonight's verse cannot be fetched, a verse one knows already stands there and there is no message. |
| EmptyState | The page with its soft light at the upper right, and at the height where the verse would begin one sentence in title in quiet text, beginning at the right, for example 'هنا تبقى الأبيات التي حفظتها' (here stay the verses you have learned). Below it nothing, no drawing, no area; at the upper right 'رجوع'. | touched: nothing. Waiting for the first verse ever: only the light, without a sentence, for at most 3 seconds, then the sentence saying what is missing. |
| BigNumber | Only the years of a poet: Eastern Arabic digits in number, quiet text, 12 points below the name, read from right to left like the rest. Nowhere a count of verses, evenings, words or hits. Never in second, it cannot be read on this ground. | touched and chosen: do not occur. Not known: the line is left out, no dash and no question mark. |

## Three things that would spoil it

| Would spoil it | Better |
| --- | --- |
| Letting the dark run over the verse as one smooth veil that follows the thumb. Then half a word or a word without its kasra stands there, and somebody learns the verse wrongly. | Each word has its own light, on or off. The thumb decides how many words are lit, never how much of one. Only the glow behind the letters is a smooth shape. |
| Using the lamp tone at full strength or as a fine thing: a shining switch, an edge, a line between the halves, golden letters for the poet. At once it is the page of prayers in gold that was not wanted. | Two uses, no third: the flat switch, half as strong because it is mixed with the ground, and the glow with at most 14 percent. Everything else that should stand out does so by size and space. |
| Filling the large empty part between verse and switch because it looks unfinished: a hint how the switch works, word 3 of 9, the date, a good night. | It stays empty. The switch explains itself: it has a grip, and pulling it by the width of a finger already takes one word away and gives it back. |
