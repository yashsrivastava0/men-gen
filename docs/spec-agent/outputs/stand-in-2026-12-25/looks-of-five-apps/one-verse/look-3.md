# Look 3: Only the marks stay

**Free.** Use it, change it or do better, as long as the fixed half (`works/`) holds. Choose once and then keep it everywhere.

- **Idea:** One soft lamplight lies on the page where the verse begins; when one tries it by heart the letters of two or three words go out, their vowel marks stay hanging in exactly their places, and the same light goes to them and waits there until the letters come back.
- **Against what the person chose:** bolder
- **Tokens:** `look-3.tokens.json`

## Colours by role

| Role | Light | Dark | Used for |
| --- | --- | --- | --- |
| ground | #0D1019 | #0D1019 | Night ink: the whole page on every screen, by day as well, also in the moment between two pages. Never a pattern, never a white page. |
| card | #151A28 | #151A28 | Only the place in which one writes a word. Never behind the verse. |
| text | #F7F2E7 | #F7F2E7 | The marks of the verse, the lightest thing on every screen. The letters of the verse stand in the same tone one small step softer, #DBD7CE, and never weaker than that. All other words are quiet text or this tone. |
| quiet_text | #B8B09F | #B8B09F | what is read second; never something one must not miss |
| main | #6D82B1 | #6D82B1 | Dark ink blue: only the one flat place at the foot that one touches. It is darker than the lamplight and far quieter than the writing. Never a line, never a word in this colour. |
| text_on_main | #000000 | #000000 | letters and signs on the main colour |
| second | #E0A458 | #E0A458 | Lamplight: the one soft round of light on every page, 24 percent strong in its middle and dying away to nothing. Behind the beginning of the verse, behind the gap, behind what is chosen. Never a mark, letter, number, line, edge or button, there it would turn into gold. |
| text_on_second | #2A1A05 | #2A1A05 | letters and signs on the second colour |
| line | #292C33 | #292C33 | thin lines between rows |
| success | #193725 | #193725 | the ground of a message that something worked, always with words |
| text_on_success | #9AE2B5 | #9AE2B5 | the words on it; can also be read on ground and card |
| warning | #412A11 | #412A11 | the ground of a message that something is missing or late, always with words |
| text_on_warning | #EFC7A0 | #EFC7A0 | the words on it; can also be read on ground and card |
| error | #4E1D20 | #4E1D20 | the ground of a message that something failed, and of a button that takes something away for good |
| text_on_error | #F2C1C1 | #F2C1C1 | the words on it; can also be read on ground and card |
| disabled | #28292C | #28292C | the ground of a button that cannot be used now; it can still be touched and says why |
| text_on_disabled | #978F7C | #978F7C | the words on it |

Verse of tonight: night ink 61, lamplight 24 (most of it very faint), letters and marks 8, dark ink blue 7. While trying the same shares; the light only lies in another place. What I know: night ink 60, lamplight 22, writing 11, dark ink blue 7.

## The tested other colours: Old book cover

| Role | Light | Dark | Used for |
| --- | --- | --- | --- |
| ground | #1B1013 | #1B1013 | The inside of an old dark red book cover: the whole page, warm instead of blue. |
| card | #27181C | #27181C | Only the place in which one writes a word. |
| text | #F4E9DB | #F4E9DB | The marks and the words; the letters of the verse one step softer, #DACFC3. |
| quiet_text | #BDB1A2 | #BDB1A2 | what is read second; never something one must not miss |
| main | #B47183 | #B47183 | Dark cloth red: only the flat place at the foot, darker than the light. Never a warning. |
| text_on_main | #2D151C | #2D151C | letters and signs on the main colour |
| second | #D8977A | #D8977A | A lamp with a reddish shade: only the one round of light, 24 percent strong in its middle. Never letters, marks or lines. |
| text_on_second | #2D170D | #2D170D | letters and signs on the second colour |
| line | #372B2C | #372B2C | thin lines between rows |
| success | #20361B | #20361B | the ground of a message that something worked, always with words |
| text_on_success | #ABE09F | #ABE09F | the words on it; can also be read on ground and card |
| warning | #412A11 | #412A11 | the ground of a message that something is missing or late, always with words |
| text_on_warning | #EFC7A0 | #EFC7A0 | the words on it; can also be read on ground and card |
| error | #4E1D20 | #4E1D20 | the ground of a message that something failed, and of a button that takes something away for good |
| text_on_error | #F2C1C1 | #F2C1C1 | the words on it; can also be read on ground and card |
| disabled | #2F2A2B | #2F2A2B | the ground of a button that cannot be used now; it can still be touched and says why |
| text_on_disabled | #9D907F | #9D907F | the words on it |

## Typefaces

### Pair 1: Broad pen (recommended)

A calm, heavy Naskh with room for the vowel signs, so the marks can be enlarged to nearly the thickness of the pen stroke without touching the next row.

| Role | Family | Points | Weight | Line height | Note |
| --- | --- | --- | --- | --- | --- |
| display | Noto Naskh Arabic | 46 | 700 | 1.8 | The verse, at 46 on every phone; what does not fit goes on in another row. The marks are 1.35 times their size and at least 4 points thick, each grown from the point where it sits at its letter; a shadda and the vowel on it grow together as one sign. The row box never cuts anything off at top or bottom. |
| title | Noto Naskh Arabic | 34 | 700 | 1.8 | A verse in What I know, with all marks, 1.35 times their size and at least 3 points thick. |
| heading | Noto Naskh Arabic | 26 | 600 | 1.6 | The name of the poet, a question, a choice. Without vowel marks. |
| body | Noto Naskh Arabic | 20 | 500 | 1.7 | Without vowel marks, like every word that is not the verse. |
| label | Noto Naskh Arabic | 24 | 600 | 1.4 | The one word at the foot and the words that lead to another page. |
| small | Noto Naskh Arabic | 18 | 500 | 1.5 | Nothing on any screen is smaller than this. |
| number | Noto Naskh Arabic | 26 | 600 | 1.4 | Arabic-Indic digits, in the colour of the words. Only for an hour that somebody has set. |

### Pair 2: School exercise book

Thick ink written by a hand, as a poem was once copied out at school; its short strokes below the row leave the marks their air, and what is read in small stays in the calmer Naskh.

| Role | Family | Points | Weight | Line height | Note |
| --- | --- | --- | --- | --- | --- |
| display | Aref Ruqaa | 48 | 700 | 1.8 | The words slant down to the row, so each mark is placed by the drawn letter and every verse is looked at by a person before it is shown. Marks 1.35 times their size and at least 4 points thick. |
| title | Aref Ruqaa | 36 | 700 | 1.8 | A verse in What I know, marks enlarged in the same way. |
| heading | Aref Ruqaa | 28 | 700 | 1.6 |  |
| body | Noto Naskh Arabic | 20 | 500 | 1.7 |  |
| label | Aref Ruqaa | 26 | 700 | 1.4 |  |
| small | Noto Naskh Arabic | 18 | 500 | 1.5 |  |
| number | Aref Ruqaa | 28 | 700 | 1.4 | Arabic-Indic digits. |

With the largest letters set on the phone, body, label and small grow to twice their size; display, title, heading and number by about a third, or a long word no longer fits into a line, but never below the grown body: what is largest stays largest.

Every number, price, code and clock time is set with `fontVariant: ['lining-nums', 'tabular-nums']`: many typefaces otherwise draw digits that stand higher and lower, or that change their width while they count.

## Shapes, depth, touch

- **Shapes:** Nothing has an outline. The page is bare; the only thing with a shape is the flat place at the foot, 312 wide and 64 high on a small phone, corners 28 points. The verse begins at the right margin and every half begins there again. On a screen of 360 x 800 points the page of tonight is, from the top: 112 empty, two rows of 83, 64 empty, two rows of 83, 180 empty, the place at the foot 64, 48 empty for the phone's own strip; together 800. If a half needs three rows, the verse begins at 72 instead of 112, so six rows still end 54 points above the foot; if it needs still more, the page gets longer and the place at the foot moves down with it, it never lies over the verse. Under this first sight the page goes on for 112 points, and there stand the ways to the poet and to What I know; one pushes the page up to see them. A gap is nothing but the missing letters: the row keeps its length to the point. Everything runs from right to left.
- **Corner radius:** 28 points
- **Spacing:** Between two rows of the same half 83 points from foot to foot; at least 12 of them stay free between the lowest mark of one row and the highest of the next, otherwise the lower row moves down until they are. Between the two halves 64 empty points, the widest gap inside a verse. Between two verses, and above the first, 112. A sentence stands 36 above the place at the foot. (usual edge 24 points)
- **Depth:** Three things lie behind one another, and all belong to the verse: in front the marks, one small step softer the letters with their dots, behind both the light. The light is round, has its middle behind the first word of the verse, about 70 points from the right edge and half way up the first row, is 24 percent strong there and has died away evenly after 220 points; one never sees where it ends. There is exactly one on each page, and it is always brighter than the place at the foot. If a phone shows rings in it, it is made weaker, never grainy. No shadow, no line, nothing lies on top of the page.
- **Icons:** None. The ways are words: 'غيبا' to try it by heart, 'أرني' to be shown the letters, 'من قاله' for the poet, 'ما أحفظ' for What I know, 'رجوع' for the way back. No lamp, no moon, no book and no arrow is drawn.
- **Pictures:** None on any screen; the writing is the picture. The verse is drawn as two sets of outlines that lie exactly on each other, the letters with their dots and the marks, so that letters can go while marks stay. If a verse exists only as plain text, it is shown whole with its normal marks and the word 'غيبا' is missing until both sets are there; no mark is ever guessed.
- **Touch feedback:** Slow and soft, for a hand in bed: what is touched gets one step lighter within 200 milliseconds and stays so while the hand lies on it. For the gap the finger may land anywhere on it and up to 24 points around it. The phone does not shake, somebody may be sleeping beside it.
- **Sound:** None. One says the word under one's own breath, and any sound would be louder than that.
- **Patterns it recommends:** PAT.bar.1, PAT.list_row.1, PAT.detail_page.1, PAT.form.1, PAT.sheet.1, PAT.empty_state.1, PAT.feedback.1, PAT.motion.1

## Motion

| What moves | Why | How fast | With motion switched off |
| --- | --- | --- | --- |
| The letters of two or three neighbouring words in one row withdraw together with their dots, the marks stay, and the light goes from the beginning of the verse to the middle of this gap. | The marks whisper how the missing word sounds; the light says which word is asked, so nothing has to be drawn into the gap. | The letters 900 milliseconds, only their brightness changes. The light 1200 milliseconds on a straight way, begins and ends slowly, equally strong all the time. | The letters are gone and the light lies behind the gap in one step; the page as a whole gets neither lighter nor darker. |
| After a touch on the gap or on 'أرني' the letters come back under their marks, then the light goes back to the beginning of the verse. | Like a lamp that is turned up softly: one can still say the word before it is there. | The letters 1400 milliseconds, the first third almost dark, then even. The light stays 600 milliseconds longer and then takes 1200 for its way back. | The letters are there again and the light lies at the beginning, in one step. |
| From one page to the next the writing goes out, the light stays where it is on the bare ink, then the new writing comes into it. | The lamp stays on while a page is turned; no bright picture ever crosses the dark. | 350 milliseconds out, 100 with only the light, 450 in, all soft. | The old writing is replaced by the new one directly, the light does not change. |
| In What I know the light goes to the verse at which the hand has stopped. | One reads one verse, the others wait in the dark. | 700 milliseconds after the page has come to rest, begins and ends slowly. | The light lies behind the verse as soon as the page rests. |

## The main components in this look

| Component | Looks | States |
| --- | --- | --- |
| MainButton | The flat place at the foot, the same on every page: 64 points high, 24 from both sides, 48 above the lower end of the screen, corners 28, ground in main, no edge. In its middle one word in label in quiet text, never in the lightest tone, so that the verse stays lighter: 'غيبا' where a verse can be tried, 'رجوع' on every page one has gone to for reading. It is the only word at the foot in the first sight. | Touched: the ground one step lighter, still darker than the light. While trying: the word is 'أرني'. After the letters are back: 'غيبا' again, for another gap. Waiting: the word at half its strength. Cannot be used now: the whole place is missing. |
| SecondButton | Only a word in label in quiet text, without ground, edge or underline, in a touch place 64 points high and at least 120 wide. It never stands in the first sight, but in the part of the page that one pushes up, below the flat place: at the right margin or at the left. | Touched: the word rises to the lightest tone. Cannot be used now: it is not shown. |
| ItemRow | In What I know a row is a whole verse: both halves complete, letters and marks, in title at 34 points, rows of 61, 64 empty between the halves, 112 to the next verse. No line, number, date or poet. The page always comes to rest with the first row of a verse 112 from the top; on 360 x 800 one then sees this verse whole (245 of rows and 64 between) and under it the first half of the next. The lowest 128 points stay bare for the place at the foot; writing that comes near them dies away over 24 points. | At rest at the top: the light lies behind its first word. The next one: the same letters, without light. Touched: its marks and letters rise together to the lightest tone, then it opens at 46 points on a page like that of tonight. Loading: the light on bare ink until the whole verse can be drawn at once, never half a verse. |
| GroupCard | There are no cards. The page of the poet, where another app would use one, is the bare ground: the name in heading at the right margin, 112 from the top with the light behind it, 36 under it one to three sentences in body, 'رجوع' at the foot. | None; only the word at the foot can be touched. |
| ItemPicture | Not used. Where a picture could be expected there is dark ground. No portrait of the poet, no page of a manuscript, no lamp. | None. |
| TextField | Hardly ever needed, because nobody signs in. Where a word must be written: a flat place in card, 72 points high, corners 28, 24 from both sides, no edge, the word in body 24 points from its right end. Its question stands in heading 24 above it, with the light behind the first word of the question. | Empty: a short word in quiet text. Being written: the light has gone behind the field, the caret is 3 points wide in the lightest tone. Not accepted: one sentence in body under it says what is missing, without red. Cannot be used now: not shown. |
| ChoiceRow | Words under one another in heading at the right margin, each in a touch place 72 points high, at most five, for example the hours at which the verse should be there. No circles, ticks or lines. | Not chosen: quiet text. Chosen: the lightest tone, weight 700, and the one light of the page lies behind it. Touched: the light goes there within 700 milliseconds. Cannot be used now: not shown. |
| PlacesBar | There is none in the first sight. Its work is done by the end of the page: directly under the first 800 points one strip of 64 and 48 empty below it. In it at the right 'من قاله', at the left 'ما أحفظ', each a second_button, 24 from its edge. A verse opened from What I know has 'من قاله' at the right and 'رجوع' at the left there. This is where one finds the poet and What I know, on every evening in the same place. | On the first evening one sentence tells of it (see message). While trying: both words have gone out, only verse and foot are left. Where one is: not marked, the page itself shows it. |
| MessageLine | One or two rows in body in quiet text at the right margin, 36 above the flat place. No ground, no sign, no colour of its own. On the first evening: 'ادفع الصفحة إلى أعلى: من قاله، وما تحفظ' (push the page up: who said it, and what you know). Another example: the verse of tonight will come when there is a network, until then last night's stands here. | Comes and goes as softly as writing does. The sentence of the first evening is gone for ever once the page has been pushed up. If something can be done, the word at the foot does it. It never praises and never warns. |
| EmptyState | What I know before the first verse: one sentence in heading at the right margin, 112 from the top, where a verse would begin, with the light behind its first word: 'هنا تبقى الأبيات التي تحفظها' (here the verses you know will stay). At the foot 'رجوع'. No drawing, no pale lines that hold a place. | First verse known: the sentence is gone and the verse stands in its place in the same light. |
| BigNumber | Numbers are left out wherever they can be: no counter, no days, no share of what one knows. The one number is an hour somebody has set, in number at 26 points at the right margin, in the colour of the words, never in the lamp tone. | Chosen: the lightest tone with the light behind it. Otherwise quiet text. |

## Three things that would spoil it

| Would spoil it | Better |
| --- | --- |
| Drawing something into the gap, a line, dots, a box or a shimmer, so that one sees where a word is missing. | The gap shows only the marks in their exact places, and the light has come to lie behind them. The row keeps its length to the point. |
| Setting the letters so much weaker that only the marks shine, or giving the marks the lamp tone because they are the special thing. | Marks in #F7F2E7, letters in #DBD7CE and not a step less. The lamp tone stays light behind the writing and never becomes a stroke. |
| Filling the quiet at the foot: a bright button, or the poet and What I know set beside it because there is room, or a second light for them. | In the first sight one dark place with one quiet word, darker than the lamplight. The other two words stand in the 112 points below, and there is only one light on a page. |
