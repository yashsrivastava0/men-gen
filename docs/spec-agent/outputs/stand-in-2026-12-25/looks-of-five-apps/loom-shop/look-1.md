# Look 1: Between two hooks

**Free.** Use it, change it or do better, as long as the fixed half (`works/`) holds. Choose once and then keep it everywhere.

- **Idea:** Two iron hooks sit in a lime-washed wall, and everything the app has to show hangs from them and sags by its weight: the photo of one net, deeper the wider the piece is, then the parcel on its thread, and for a piece that is gone the bare thread alone.
- **Against what the person chose:** inside
- **Tokens:** `look-1.tokens.json`

## Colours by role

| Role | Light | Dark | Used for |
| --- | --- | --- | --- |
| ground | #E6E2D6 | #1C1915 | Lime-washed wall in the shade: the whole wall around and under the photo. Flat, no plaster texture, never pure white. |
| card | #F2EFE6 | #2A2621 | The same wall where light falls on it: only the sheet with the whole order and the place one writes on. |
| text | #2A1F18 | #F4EEEA | Brown-black: every word and figure, the family's name first of all. |
| quiet_text | #6B5446 | #CABBB1 | what is read second; never something one must not miss |
| main | #2C5638 | #69B47F | Deep green of the trees: only the one button, filled, with light words. Never a mark, never a heading, never on the photo. |
| text_on_main | #FFFFFF | #0E2314 | letters and signs on the main colour |
| second | #5E4334 | #C49C87 | Old iron with some rust: the two hooks, the thread, the two people in the width drawing, the small hook beside what is chosen. Never a filled area. |
| text_on_second | #FFFFFF | #281A13 | letters and signs on the second colour |
| line | #C9C3B8 | #35322E | thin lines between rows |
| success | #C0F7CD | #1A3723 | the ground of a message that something worked, always with words |
| text_on_success | #285937 | #9DE2AF | the words on it; can also be read on ground and card |
| warning | #F9E4BF | #3B2D11 | the ground of a message that something is missing or late, always with words |
| text_on_warning | #614918 | #EACA92 | the words on it; can also be read on ground and card |
| error | #FBE0D9 | #4B2117 | the ground of a message that something failed, and of a button that takes something away for good |
| text_on_error | #7C3321 | #F1C3B7 | the words on it; can also be read on ground and card |
| disabled | #C8C6C1 | #33312D | the ground of a button that cannot be used now; it can still be touched and says why |
| text_on_disabled | #644E40 | #A89588 | the words on it |

One hammock: photo 55 to 62, wall 28 to 34, words 5, green button 5, iron 1. A piece that is gone: wall 92, words 6, thread and hooks 2. Order sheet: wall 30, light sheet 50, photo 10, words 6, button 4.

## The tested other colours: Blue wall, zinc hooks

| Role | Light | Dark | Used for |
| --- | --- | --- | --- |
| ground | #D9E0E0 | #12191C | A wall washed with a little blue, as in the shade of a courtyard: the whole wall. |
| card | #E9EEED | #1D272B | Only the order sheet and the place one writes on. |
| text | #1A2428 | #EBF0F3 | Every word and figure. |
| quiet_text | #465A62 | #AFC0C9 | what is read second; never something one must not miss |
| main | #7E3820 | #E98B6C | Burnt clay of a roof tile: only the one filled button, with light words. |
| text_on_main | #FFFFFF | #331207 | letters and signs on the main colour |
| second | #455C66 | #8AA7B4 | Zinc instead of iron: hooks, thread, the two people, the mark of what is chosen. |
| text_on_second | #FFFFFF | #151F24 | letters and signs on the second colour |
| line | #B9C1C1 | #2B3235 | thin lines between rows |
| success | #CAF5C0 | #20361B | the ground of a message that something worked, always with words |
| text_on_success | #32582A | #ABE09F | the words on it; can also be read on ground and card |
| warning | #FBE2CB | #412A11 | the ground of a message that something is missing or late, always with words |
| text_on_warning | #6A4318 | #EFC7A0 | the words on it; can also be read on ground and card |
| error | #FBE0D9 | #4B2117 | the ground of a message that something failed, and of a button that takes something away for good |
| text_on_error | #7C3321 | #F1C3B7 | the words on it; can also be read on ground and card |
| disabled | #BDC4C4 | #2C3032 | the ground of a button that cannot be used now; it can still be touched and says why |
| text_on_disabled | #40535A | #8599A5 | the words on it |

## Typefaces

### Pair 1: Straight book (recommended)

Sturdy book letters with small feet and open round forms stay readable by lamplight without being bold, and stand quietly under the only thing that hangs.

| Role | Family | Points | Weight | Line height | Note |
| --- | --- | --- | --- | --- | --- |
| display | Literata | 36 | 400 | 1.15 | The family's name, or the day it comes. One per screen, over two rows if it is long. There are only two sizes in this look, 36 and 18. |
| title | Literata | 36 | 400 | 1.15 | The same as display on screens without a photo. |
| heading | Literata | 18 | 600 | 1.35 | Same size as the reading text, only heavier. |
| body | Literata | 18 | 400 | 1.5 |  |
| label | Literata | 18 | 600 | 1.2 |  |
| small | Literata | 18 | 400 | 1.4 | On purpose not smaller than body: it steps back by the colour quiet text. |
| number | Literata | 36 | 400 | 1.15 | The width and the whole amount. Figures of one height, so they stand straight on the row. |

### Pair 2: Letter from the village

Lighter letters with feet for the names, soft beside the thread, and the phone's own letters for amount and address, where every figure has to be plain.

| Role | Family | Points | Weight | Line height | Note |
| --- | --- | --- | --- | --- | --- |
| display | Rasa | 42 | 400 | 1.1 | Rasa looks small for its size, therefore 42. |
| title | Rasa | 42 | 400 | 1.1 |  |
| heading | system | 18 | 600 | 1.35 |  |
| body | system | 18 | 400 | 1.5 |  |
| label | system | 18 | 600 | 1.2 |  |
| small | system | 18 | 400 | 1.4 | In quiet text. |
| number | Rasa | 42 | 500 | 1.1 |  |

With the largest letters set on the phone, body, label and small grow to twice their size; display, title, heading and number by about a third, or a long word no longer fits into a line, but never below the grown body: what is largest stays largest.

Every number, price, code and clock time is set with `fontVariant: ['lining-nums', 'tabular-nums']`: many typefaces otherwise draw digits that stand higher and lower, or that change their width while they count.

## Shapes, depth, touch

- **Shapes:** Only what hangs is curved; words, buttons and the sheet are straight. The two hooks are drawn, not photographed: 28 points high, a 5 point round stroke in second, open side up, each 14 points from the left and right edge, always 8 points below the bar at the top, so they never meet the camera or the way back. The photo fills the full width between the edges of the glass. Its upper edge sags from hook to hook by 20 points; its lower edge is one even curve, deepest in the middle: 48 points for the narrowest piece in the shop, 128 for the widest, all others in proportion between them. The deepest point never lies lower than 56 percent of the screen height, with the largest letter setting 44; if it would, the photo gets shorter at its sides, not flatter in its curve. So the family's name is always on the first screen. A thread is a line 2 points thick that sags 16 points when it is bare and 40 when something hangs on it.
- **Corner radius:** 10 points
- **Spacing:** 6 points between lines that belong together, as thread and knot under the name; 24 points between groups and from the deepest point of the curve to the name; 56 points between sections. (usual edge 24 points)
- **Depth:** The hooks lie in front of the photo, the photo hangs in front of the wall. That is seen only by overlap: the hook covers the corner of the net by 10 points. No shadow under the photo and none under the button. The order sheet is the same wall one tone lighter and pushes nothing aside.
- **Icons:** Drawn like the hooks, with a 2 point round stroke in second, 24 points large, and always with a word beside them. Only three exist: the way back, a small hook for what is chosen, a parcel with string for on its way. No heart, no cart, no stars.
- **Pictures:** The family's own photos by daylight, at least 1800 points wide, cut from so near that at least one knot is 24 points large on the screen. Four per piece, each hung up in the same place and size: the net, the knot, the whole hammock between two trees, the hands of the family. Nothing is written on them. In the sheet and on the thread the same photo is 88 points wide and keeps the curve of its piece. While it loads, only its curved outline hangs there, 2 points in second. Without a photo the piece is not shown at all, never another one's photo in its place.
- **Touch feedback:** What hangs gives way a little: a touched photo sinks 4 points in the middle of its curve and comes back when let go. The button gets one step darker. Two fingers pull the net nearer, up to four times, while hooks and words stay. One soft tick of the phone only when a piece has been taken for good.
- **Sound:** None. It is looked at on the sofa in the evening, and nothing in it asks for attention.
- **Patterns it recommends:** PAT.bar.1, PAT.list_row.1, PAT.detail_page.1, PAT.form.1, PAT.sheet.1, PAT.empty_state.1, PAT.feedback.1, PAT.motion.1

## Motion

| What moves | Why | How fast | With motion switched off |
| --- | --- | --- | --- |
| A swipe to the side takes the net off the hooks and hangs up the next one, which swings once to each side. | One sees that there is only ever one piece and that the next is another one, with its own depth of curve. | Off in 350 milliseconds, on in 450, then the lower edge swings 12 points to one side and 6 to the other within 1200, slower and slower until it rests. The words below change at once and stand still. | The old photo is replaced by the next in 200 milliseconds by fading, without swinging. |
| In the width drawing the two people lie down one after the other and the line sags under them. | It answers whether two fit in before one has read the number. | 300 milliseconds per person, soft at the end, once each time the piece is opened. | Both people already lie there. |
| When a piece is taken, its photo folds down to 88 points and stays hanging on the thread between the same hooks. | It is the very piece one saw that now travels. | 700 milliseconds, slow at both ends. | The next screen simply shows the small photo on the thread. |

## The main components in this look

| Component | Looks | States |
| --- | --- | --- |
| MainButton | Filled in main, 56 points high, from margin to margin, 24 points from both sides and 12 above the lower safe edge, corners 10 points, no edge and no shadow. One short word group in label in the middle, light: 'Quiero esta hamaca'. It stands straight and never hangs. One per screen, it stays in place when the rest is pushed up. | Touched: one step darker. Waiting: the words change to what happens, 'Apartando la pieza', and a thread sags under them. Cannot be used now: no area, words in quiet text, the reason in one sentence above it. Piece gone: the button is not there. |
| SecondButton | Only words in label in the colour text, with a thread under them: 2 points thick in second, sagging 4 points from the first to the last letter. Touch place 48 points high. It stands 12 points above the main button, at the left margin, for example 'Ver la siguiente', which does the same as the swipe. | Touched: the thread sags 8 points instead of 4. Cannot be used now: words in quiet text, no thread. |
| ItemRow | For facts, as thread, knot, village, address: at least 48 points high, no line between rows, no box. At the left what it is in quiet text, 112 points wide, beside it the answer in body in text. Where several hammocks stand on one screen a row is a piece of its own: from edge to edge, 236 points high, the photo 168 high between its own two small hooks with its own curve, the family's name under it in heading, thread and knot in quiet text. Never two beside each other. | Touched: the photo sinks 4 points. Gone: the bare thread between the small hooks, the family's name and 'Ya tiene dueño'. Not known, for example the price: the words 'Precio todavía sin definir' in quiet text on a thread, never a figure. |
| GroupCard | Only one, the sheet before paying: ground in card, corners 10 points, 24 from the sides, 24 inside. At its upper edge two small hooks with the photo of this very piece, 88 points wide, and the family's name beside it in heading. Below as rows the width, the place it goes to, and with 24 points distance the whole amount in number. Everything can be seen without pushing. | Something is missing: the row says which, in body, and the button waits. Paid: the sheet is gone, the small photo hangs on the thread. Taken by somebody else in the meantime: the photo is replaced by the bare thread and the sentence that says so. |
| ItemPicture | From the left to the right edge of the glass, hung on the two hooks, upper edge sagging 20 points, lower edge by the width of the piece from 48 to 128 points, side edges about 290 points long on a large iPhone. The four photos of a piece follow downwards, each hung up in the same way, and which one it is stands under it in quiet text: 'el nudo, de cerca'. The family's name always stands directly under the first. | Loading: the curved outline alone. Pulled larger: the net grows within the curve, a touch with two fingers brings it back. Not loaded: the outline with 'La foto no llegó' and 'Intentar otra vez' in it. Gone: bare thread, but the family's name stays. |
| TextField | One question to a screen where possible. The question in heading, 6 points under it a place in card, 56 points high, from margin to margin, corners 10 points, the writing in body 16 points from the left, a straight line of 2 points in second along its lower edge. | Empty: one example in quiet text. Being written: the line becomes 4 points, the caret is in text. Not right: the line stays, one sentence in text under it says what is missing. Cannot be changed now: no ground, only the words. |
| ChoiceRow | Words in body under each other, each in a touch place 56 points high, 24 points from the left, no circles and no boxes. Families or villages as a choice always carry their names in full. | Chosen: the words move 32 points to the right, into the free place comes the small hook in second, and the words are in weight 600. Touched: the words get quiet for that moment. Cannot be used now: quiet text with the reason after it. |
| PlacesBar | At the top under the camera, 44 points high, ground like the wall, no line. At the left the way back with its word, at the right 'En camino' once something has been bought. The two hooks begin 8 points below it. No row of signs at the bottom, there is only one next step. | Pushed up: it stays, the photo passes under it, and the wall behind it is opaque. Touched: the word gets quiet. On the first screen the left side is empty. |
| MessageLine | A thread from margin to margin, 2 points in second, sagging 16 points, and on it, 12 points below its deepest point, one or two sentences in body at the left margin. No area, no signal colour. It stands under the photo and above the button. | Something can be done: the words for it stand below as a second button. Urgent, for example the piece is just being bought by somebody else: the same form, the first words in heading. It stays until the reason is gone. |
| EmptyState | The two hooks in the wall with nothing between them, as in the balcony before the hammock is there. Where the family's name would be, one sentence in title: 'Aquí todavía no cuelga nada', below it one in body with the next step, and the button. | Loading: the hooks are there from the first moment, without words. On its way: a thread between the hooks, the small photo in the middle, 40 points deep, and below it the day it comes in display. Day not known: 'Todavía sin fecha' in the same place and size. |
| BigNumber | The width is shown before it is said: a sagging line in second, at most 240 points long, in proportion to the width of the piece, with two people lying in it side by side who are always drawn in the same size, 40 points high. If they do not fit they overlap, and the words say so. Under it the figure in number with its unit, and 'caben dos' or 'para una persona' in body. The amount stands in number too, without a drawing. | Not known: a thread with 'medida por confirmar', no figure. Changes with the piece: at once. The whole amount in the sheet is the only figure on its screen in this size. |

## Three things that would spoil it

| Would spoil it | Better |
| --- | --- |
| Giving all photos the same curve because it is easier, so that the sagging becomes an ornament. | The depth is calculated from the width of this piece, 48 to 128 points. Somebody who swipes from a narrow one to one for two must see the edge go down. |
| Letting other things hang too: a swinging button, a crooked name, a curved sheet, threads between all rows. | Only photo, parcel and thread hang. Words, button and sheet stand perfectly straight and still, that is why one sees the weight of the net. |
| Making the photos small and showing four beside each other, so that one sees more of the shop at once. | One net on its hooks fills the screen. Where several must be seen, they hang below each other over the full width, near enough to tell their knots apart, each with its family's name. |
