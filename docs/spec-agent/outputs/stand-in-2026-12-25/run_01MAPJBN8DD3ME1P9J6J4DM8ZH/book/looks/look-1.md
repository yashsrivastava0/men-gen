# Look 1: Side of the carton

**Free.** Use it, change it or do better, as long as the fixed half (`works/`) holds. Choose once and then keep it everywhere.

- **Idea:** The screen is the side of a moving carton in pale, flat cardboard with one number in its printed square in the upper corner: the app speaks in print, the two parents in thick pen straight on the cardboard, and a white piece of paper with a printed line around it is stuck on it only where a hand has something to do.
- **The main screen in it:** Phone of 360 x 800, everything straight on pale cardboard, no line between the rows. 47 status line of the phone. 6 air. 48 the number “23” in stencil letters of 40 points, in the upper right corner in its square, the only darker brown on the screen; the rest of this height is empty. 4. 22 “days to moving day” below it, set to the right as well. 15 air. 276 the one white paper, 328 wide, with a line of 2 points around it: 16 inside, “Do this now” 26, 8, “Cancel the electricity in the old flat” in pen over three lines 104, 8, “by today” in large print and “Lena” in pen 28, 14, the green button “Done” 56, 16 inside. 24 air. 26 “This week” in print. 6. 60 row: round white sticker with its line, “Register Emil at school” in pen, below it “Thursday” in print and “Tom” in pen. 12 air. 60 row: “Fetch the new keys”, below it “Friday” and in words “nobody has it yet”. 12 air. 48 one line: left the double arrow and “Later: 14 tasks”, both in the dark text colour, right the button “New task”. 44 the last line, “Moving day” in print and its date in pen, for example “14 June”. 56 bar with “Tasks”, “Boxes”, “Children”, “Our move” in the dark text colour, a pen stroke below “Tasks”. 34 foot of the phone. Together 800. What leads: paper and cardboard are almost equally light, so the paper is seen by its line, its size and the largest pen letters on the screen; the number at 40 points stands in its corner and comes second. The bar and the line “Moving day” stand still, so the screen always ends with moving day; the rest scrolls and fades out over the last 12 points above that line. Only when “Later” is open does the line “Moving day” leave the foot and stand between the rows, where it belongs by its date. Not in the first view: “Show done tasks”, 48, below “Later”; “Late”, 26 and 6, with its rows between the paper and “This week”, only when there are late tasks. Hard cases: more than 60 letters are set in 24 points; 120 letters need seven lines, 202, and “Done” then ends 500 from the top. Fourteen rows are 1008 and scroll. “Wednesday” and “nobody has it yet” take 266 of 284 on one line; with “Booked” before it the words go on the next line and the row becomes 88, the same with a name of 20 letters. With 100 days and more the square grows to the left. With very large letters of the phone the task grows to 36 points at most, the number stays, the words in the bar grow to 21, all others grow fully, day and name stand below each other, “New task” goes below “Later”. Tried on other screens: Our move shows the way as a path of cartons, one for every week still ahead, the first open, all others closed; 23 days are four cartons, seven fit on a line, see number. Twenty boxes are 84 each, six whole ones are in sight, the rest scrolls; a room with a long name, “Grandmother's sewing room”, goes over two lines beside the number, the box becomes 113. On Write a box: status line 47, arrow back and number 94, 12, the question 26 and 6, eight rooms in four lines 208, 24, the second question 26 and 6, the field 56, 12, “Open first” 52 and the button with the foot 106 are 675, 125 stay free.
- **To mend while building:** Show the way to moving day on 'Our move' as the wished path of boxes, the next one open and all others closed, because no screen here shows it; take about 40 instead of 56 points for the '23' on Tasks, because it is nearly twice as large as the task and is seen first, although the words of the task are to lead; set 'Later' and the words in the bar in the dark text colour instead of the quiet one, because 4.5 on this brown is the very limit and the room is half dark.
- **Against what the person chose:** inside
- **Recommended:** yes
- **Chosen:** yes
- **Tokens:** `look-1.tokens.json`

## Colours by role

| Role | Light | Dark | Used for | Named by the person |
| --- | --- | --- | --- | --- |
| ground | #F7F0E6 | #221A12 | The person's own pale cardboard, on every screen from edge to edge, flat; the pen writes straight on it. Never with ribs, never a second brown beside it except the square under a number. |  |
| card | #FFFFFF | #31271C | Paper stuck on the cardboard. It is hardly lighter than the ground (1.1 to 1), so it always has its line around it: the one task for now, stickers for crossing off, squares, fields, “New task”, messages. Never behind an ordinary row. |  |
| text | #2E2419 | #F5EEE9 | The pen: words of the family, names, strokes and crosses, also the stroke that shows what is chosen; the number, “Later” and the words in the bar. The rest of the print and the line around paper take the quiet text that is computed from it, 6.4 to 1 on this ground. |  |
| quiet_text | #65553F | #CDBEB4 | what is read second; never something one must not miss |  |
| main | #1F7A3D | #228342 | Only buttons: one filled, others as edge and letters on white. Filled it lies on the paper with the one task or straight on the cardboard at the foot. As letters only on white, never on the cardboard, never as a sign for done. | S: exact in light |
| text_on_main | #FFFFFF | #FFFFFF | letters and signs on the main colour |  |
| second | #2A6458 | #5CB6A4 | Only the filled field “Open first”, the darkest area there is on the pale list of boxes, its print white by day and dark at night. Numbers are seen by their square and stencil letters, what is chosen by the pen. |  |
| text_on_second | #FFFFFF | #0A231E | letters and signs on the second colour |  |
| line | #D6CEC3 | #3B332B | thin lines between rows |  |
| success | #C1F7CB | #1B3721 | the ground of a message that something worked, always with words |  |
| text_on_success | #295935 | #9FE2AC | the words on it; can also be read on ground and card |  |
| warning | #F9E4BF | #3B2D11 | the ground of a message that something is missing or late, always with words |  |
| text_on_warning | #614918 | #EACA92 | the words on it; can also be read on ground and card |  |
| error | #FBE0D9 | #4B2117 | the ground of a message that something failed, and of a button that takes something away for good |  |
| text_on_error | #7C3321 | #F1C3B7 | the words on it; can also be read on ground and card |  |
| disabled | #D7D4D0 | #363330 | the ground of a button that cannot be used now; it can still be touched and says why |  |
| text_on_disabled | #6B5842 | #AA988A | the words on it |  |

On Tasks: pale cardboard 59, white paper 24, pen, print and number 10, green 6, number square 1, blue-green 0. On Boxes: pale cardboard 73, pen, print and numbers 13, number squares 9, blue-green up to 5, white and green nothing but the button. The pale ground is always more than half of the screen, the darker brown never more than a tenth.

## The tested other colours: Grey board and stamp ink

| Role | Light | Dark | Used for | Named by the person |
| --- | --- | --- | --- | --- |
| ground | #C9C6BD | #17191B | The grey board of cartons made from old paper, flat, from edge to edge. |  |
| card | #FFFFFF | #242629 | Paper stuck on the grey board, with the same line around it, in the same places as in the first set. |  |
| text | #1C2127 | #EDF0F3 | The pen, the number, “Later” and the words in the bar, a black with a little blue. |  |
| quiet_text | #3F4853 | #B2BEC9 | what is read second; never something one must not miss |  |
| main | #1F7A3D | #218040 | Only buttons, exactly as in the first set; as letters only on white. | S: exact in light |
| text_on_main | #FFFFFF | #FFFFFF | letters and signs on the main colour |  |
| second | #2F4468 | #8BA6D3 | Only the field “Open first”, in the blue of a stamp. |  |
| text_on_second | #FFFFFF | #121E31 | letters and signs on the second colour |  |
| line | #AAA9A3 | #303234 | thin lines between rows |  |
| success | #C1F7CB | #1B3721 | the ground of a message that something worked, always with words |  |
| text_on_success | #295935 | #9FE2AC | the words on it; can also be read on ground and card |  |
| warning | #F9E4BF | #3B2D11 | the ground of a message that something is missing or late, always with words |  |
| text_on_warning | #614918 | #EACA92 | the words on it; can also be read on ground and card |  |
| error | #FBE0D9 | #4B2117 | the ground of a message that something failed, and of a button that takes something away for good |  |
| text_on_error | #7C3321 | #F1C3B7 | the words on it; can also be read on ground and card |  |
| disabled | #ADABA4 | #2E3134 | the ground of a button that cannot be used now; it can still be touched and says why |  |
| text_on_disabled | #38404A | #8B9AA8 | the words on it |  |

## Colours only this look has

| Name | Light | Dark | Letters on it, light | Letters on it, dark | Used for |
| --- | --- | --- | --- | --- | --- |
| Number square | #DFCBA8 | #382E1C | #2E2419 | #F5EEE9 | The brown of a real carton for one single thing in both sets: the square under a number, the days on Tasks, the number of a box on Boxes, Box and Write a box. On the pale ground it is what makes the screen a carton with a number on it. Always with a printed line around it, only the number in it. Never a ground, a strip, a row, a button or a drawing. |

## Typefaces

### Pair 1: Felt pen, slab print, stencil number (recommended)

Zen Maru Gothic 900 has the round ends of a felt pen but stands still, Zilla Slab has square feet like the print on a crate and is not narrow, so nobody mixes up the two voices even in the dark, and Stardos Stencil gives only the numbers the cut of a stencil.

| Role | Family | Points | Weight | Line height | Note |
| --- | --- | --- | --- | --- | --- |
| display | Zen Maru Gothic | 30 | 900 | 1.15 | Pen: the one task on the paper. More than 60 letters: 24 points, line height 1.2. A room is written in 24 points of the same weight. |
| title | Zilla Slab | 26 | 700 | 1.2 | Print: name of a screen, the one question on New move. |
| heading | Zilla Slab | 22 | 700 | 1.2 | Print: “Do this now”, “This week”, the day on the paper, “Moving day”. |
| body | Zen Maru Gothic | 19 | 700 | 1.3 | Pen: everything the parents wrote or decided, in rows and fields, every name, a booked day. |
| label | Zilla Slab | 20 | 700 | 1.2 |  |
| small | Zilla Slab | 18 | 700 | 1.3 | Print: days in rows, “nobody has it yet”, sentences of help. The smallest letters of the look, never lighter than 700. Below the number and in the bar line height 1.2. |
| number | Stardos Stencil | 40 | 700 | 1.0 | Only numbers, never words. 40 on Tasks and Boxes in the corner, so that the words of the task lead; 44 in the list of boxes, 56 on Box and Write a box, where the number leads. Always set to the right, so that 9 and 23 end at the same place. |

### Pair 2: Marker and clear print

Shantell Sans is closer to a real marker, Atkinson Hyperlegible Next was drawn for people who see badly and keeps the days readable without a lamp, and Big Shoulders makes the number high and square.

| Role | Family | Points | Weight | Line height | Note |
| --- | --- | --- | --- | --- | --- |
| display | Shantell Sans | 29 | 800 | 1.2 | Without the bounce, all letters on one line. More than 60 letters: 23 points. |
| title | Atkinson Hyperlegible Next | 24 | 800 | 1.25 |  |
| heading | Atkinson Hyperlegible Next | 21 | 700 | 1.25 |  |
| body | Shantell Sans | 18 | 700 | 1.4 | Without the bounce. |
| label | Atkinson Hyperlegible Next | 19 | 700 | 1.2 |  |
| small | Atkinson Hyperlegible Next | 17 | 600 | 1.4 | Print that is read in the dark: never lighter than 600. |
| number | Big Shoulders | 40 | 800 | 1.0 | Only numbers, never words. 40 on Tasks and Boxes in the corner, so that the words of the task lead; 44 in the list of boxes, 56 on Box and Write a box, where the number leads. Always set to the right, so that 9 and 23 end at the same place. |

With the largest letters set on the phone, body, label and small grow to twice their size; display, title, heading and number by about a third, or a long word no longer fits into a line, but never below the grown body: what is largest stays largest.

Every number, price, code and clock time is set with `fontVariant: ['lining-nums', 'tabular-nums']`: many typefaces otherwise draw digits that stand higher and lower, or that change their width while they count.

## Shapes, depth, touch

- **Shapes:** Four things only. The cardboard, without lines below rows and without columns. White paper with corners of 8 and around it a line of 2 points in quiet text, by day and at night, closed on all sides, because white and pale cardboard are almost the same and only the line shows the paper. The square under a number, corners of 8, line of 1.5 points in quiet text. The pen: strokes 5 points thick in text, with round ends, rising 3 points from left to right. The sticker for crossing off is a round piece of paper of 32; the square before a room is 28 with corners of 6, both with the line of 2 points. One single line runs across the screen, 1.5 points in quiet text above the bar: it is the lower edge of the carton. The only strong filled colours are the button and the field “Open first”.
- **Corner radius:** 8 points
- **Spacing:** 4 between the lines of one task (words, day, name), 12 between two rows, 24 between two sections such as the paper and “This week”; the distance does the work that lines do elsewhere. Inside the paper 16 to its edge. (usual edge 16 points)
- **Depth:** Paper is stuck flat on cardboard: no shadows, nothing floats. White is hardly lighter than the cardboard, so the closed line around it says that something lies on top. The one task leads because it is the only large paper and has the largest pen letters. A message is a second piece of paper that covers rows for a few seconds.
- **Icons:** One sign that belongs to cartons: the double arrow, two arrows side by side, 28 wide and 24 high, line 3, corners a little rounded, in text. It points down before “Later” when that is closed and up when it is open. Besides it only the arrow back, 24, line 3, at the upper left of every screen without a bar. No glass, no umbrella, no signs in the bar, none on buttons.
- **Pictures:** No photos. Two line drawings, both of cartons, line 3 in text, never filled, so they stay lighter than the words. Where a list is still empty: two closed cartons on top of each other, seen from the front, 96 wide and 88 high, the double arrow on the upper one. On Our move: the path of small cartons to moving day, 40 wide and 32 high, the first with two flaps standing open, all others shut by a line across the top.
- **Touch feedback:** What is touched turns darker within 80 milliseconds, a veil of 10 percent of text over the whole row, paper or button, and goes back when it is let go. The sticker has a touch field of 56 wide from the edge of the screen, as high as the row, and ends 4 before the words. Crossing off gives one short, light tap of the phone; nothing else trembles.
- **Sound:** None. The children sleep, and the thick stroke is seen at once; the light tap of the phone when crossing off takes the place of a sound.
- **Patterns it recommends:** PAT.bar.1, PAT.list_row.1, PAT.detail_page.1, PAT.form.2, PAT.sheet.2, PAT.empty_state.1, PAT.feedback.1, PAT.motion.1

## Motion

| What moves | Why | How fast | With motion switched off |
| --- | --- | --- | --- |
| The pen stroke starts in the sticker and runs through the words from left to right, line after line; on the paper it starts at the first word | It is the one thing that says done, and the hand that touched must see its own stroke | 220 milliseconds for one line, 400 at most for several; begins fast and ends slowly | The stroke is there at once in full length |
| The crossed-off row stays for a moment, then its place closes and the rows below move up; on the paper the words of the next task appear where the old ones were, the paper itself stays | One sees that it left and what comes next, without having to search | Stays 900 milliseconds, then closes in 240, slow at the end | After 900 milliseconds the row is gone and the next one stands there |
| “Later: 14 tasks” opens downwards, the double arrow turns up, and the line “Moving day” goes to its place between the rows | It shows where the small rows come from, that the same touch closes them, and that moving day is one point on the way | 220 milliseconds, slow at the end | The rows are there at once, the arrows point up, “Moving day” stands between them |

## The main components in this look

| Component | Looks | States |
| --- | --- | --- |
| MainButton | 56 high, ground in main, corners 8, no edge, no shadow, the word in label in the middle, white by day, one or two words: “Done”, “Close box”. On the paper with the one task 296 wide, 14 below the day. On a screen where one writes it stands straight on the pale cardboard, 328 wide, 16 above the foot of the phone; the green is strong enough there and needs no paper below it. At most one on a screen. | touched: the veil over it; cannot be used now: the green goes, what stays is an edge of 2 points and the word in switched-off letter colour, above it in small what is missing, “Not yet. First choose a room.”; waiting: fill stays, the word changes to “One moment”. |
| SecondButton | 48 high, always white paper with an edge of 2 points in main and the word in label in main, corners 8, 14 inside left and right, as wide as its word: “New task”, “Bring back”. Never green words without white behind them. “Later: 14 tasks” and “Show done tasks” are no buttons to look at: words in small in the dark text colour straight on the cardboard, touch field 48 high, only “Later” with the double arrow before it. Between “Later” and “New task” at least 12 stay free. | touched: the veil inside; cannot be used now: edge and word in switched-off colour. |
| ItemRow | At least 60 high, straight on the cardboard, no line, no frame, 12 to the next one. Left a round white sticker of 32 with its line of 2 points, from 16 to 48, its middle at the first line of words. From 60 to 344: the words in body (pen), all of them, over as many lines as they need; 4 below them the day in small (print) and 12 behind it the name in body (pen), directly after each other and never in columns. A day the app worked out is printed and may move; a booked day has the printed word “Booked” before it and is itself written in pen, because it stays. In the opened “Later” the same rows without the sticker, words from 16 on, 8 between two rows; “Moving day” stands between them as it stood at the foot. | touched: the veil from edge to edge; done: the pen stroke from the sticker through all words, the words in quiet text, behind the day the name of who did it; late: the day says “since Monday” in text, no other colour; nobody yet: instead of the name the printed words “nobody has it yet” in text, no field and no line. A touch on it opens the task, where the two names stand. |
| GroupCard | The paper, once on a screen: 328 wide, white, corners 8, a line of 2 points in quiet text all round, 16 inside; from the top “Do this now” in heading (print), 8 below it the words in display (pen), 8 below them the day in heading (print) and 12 behind it the name in body (pen), 14 below that the button. A box in the list is no card and has no frame: it is written straight on the cardboard, 64 high, 20 to the next one; left the room in pen, 24 points, weight 900, 4 below it the first words of what is inside in body on one line, ending with three dots when there are more; right the number in number, 44 points, in its brown square, 52 high, 10 free left and right of the digits, ending at 344. A box that is opened first has above that, 6 higher, a field from one side of the screen to the other, 36 high, filled with second, with “Open first” in label at 16, white by day; on the pale list it is the one dark strip and is seen before anything is read. | touched: the veil over the paper or from edge to edge over the box; nobody has the large task: behind the day “nobody has it yet” in small in text; box without words: room and number only, nothing is said about it. |
| ItemPicture | Not used for things: no photo of a box or a task. The number in its square and the room say which box it is. The two line drawings of cartons are described under pictures. |  |
| TextField | A white paper that waits for the pen: 56 high, 328 wide, corners 8, line of 2 points in quiet text, 14 inside. Above it, 6 away, stands in heading (print) the question it answers, straight on the cardboard: “What is in it?”, never one dry word such as “Contents”. What is typed appears in body (pen) from the first letter on. The field for the words of a box is one line and grows to three. Nothing grey is written into the empty field. | touched: the line becomes 4 points in text, the mark for writing is 5 wide with round ends like the tip of a pen; missing: the line 4 points in the dark letter colour of that message, below it in small in text “Not yet. First write a few words.”; cannot be used now: no paper and no line, what was written stands straight on the cardboard, below it in small why it stays. |
| ChoiceRow | As on a carton where one ticks the room: every choice is 52 high, a white square of 28 with corners of 6 and a line of 2 points in quiet text, 10 behind it the word in small (print), straight on the cardboard, no frame around it. Two beside each other, each 158 wide, 12 between; a word with more than 11 letters takes the whole width. “Open first” on Write a box and the two names on Task are made the same way. | chosen: a cross in pen, 5 points thick, sticks out of the square by 4 points, and the word changes from print to pen (body); touched: the veil over square and word; cannot be used now: square and word in switched-off colour. |
| PlacesBar | 56 high above the foot of the phone, pale cardboard like the rest, above it the one line of the screen, 1.5 points in quiet text from edge to edge. In it four words in this order: “Tasks”, “Boxes”, “Children”, “Our move”, in small (print), in the dark text colour because the room is half dark, each in the middle of a field of 90 x 56, no signs, no lines between them, no round marks with numbers. It stands only on these four screens; on all others (Task, Box, Write a box, New move, Write a child, Invite) the arrow back stands at the upper left, touch field 56 x 56, on the height of the number, and the foot belongs to the button. | chosen, the place where one is now: 2 below the word a pen stroke of 5 points, as long as the word; the other three have none; touched: the veil over its field. |
| MessageLine | A piece of white paper, 328 wide, at least 60 high, corners 8, line of 2 points in quiet text, 8 above what stands still at the foot: on Tasks the line “Moving day”, elsewhere the bar or the button. Left the sentence in small in text, over two lines if needed; right, if one can do something, the word in label in main, without an edge of its own: “Crossed off. Tom sees it too.” and “Bring back”. It goes by itself after 6 seconds. | failed or no connection: the line around it is 4 points in the dark letter colour of that message, because the pale one would not be seen here, the words stay in text and say what happens next, “Not with Tom yet. It goes out as soon as there is a connection.”; this one stays until it is true no more. |
| EmptyState | Bare pale cardboard with nothing written on it: the name of the screen in title at the left, on Boxes the number “0” in its square in the corner; 120 below the top the drawing of the two cartons in the middle, 12 below it one sentence in heading (print), “No box written down yet”, 24 below that the green button, 328 wide, “Write a box”. A week without tasks: “Nothing more this week” in small below “This week”, no sticker, no drawing. | touched: only its button reacts. |
| BigNumber | The number of a screen stands where it stands on a carton, in the upper right corner, in its square: fill in the brown of the look's own colour, corners 8, line of 1.5 points in quiet text, right edge at 344, 10 free left and right of the digits, at least 48 wide. On Tasks and Boxes the square is 48 high with digits of 40 points in text, on Box and Write a box 64 high with 56 points. 4 below it in small (print), set to the right as well, what it counts: “23” and “days to moving day”, on Boxes “12” and “boxes”, on Box and Write a box “12” and “number of this box”. Left on the same height only the arrow back or the name of the screen in title; on Tasks nothing. On Our move the way to moving day stands below the title as a path: one carton for every week still ahead, 40 wide and 32 high, 8 apart, seven on a line (7 x 40 + 6 x 8 = 328), drawn in line 3 in text, not filled. The first one is open, its flaps stand 8 up, 4 below it “this week” in small; all others are closed; below the last one its date in body (pen), “14 June”, set so that it stays inside the edges. For 23 days that is four cartons. No figures, no percent, no filled bar. | touched on Tasks: the veil lies over number and words and the page with moving day opens, the same as a touch on the last line “Moving day”; a week that is over: its carton leaves the front of the path and the next one stands open; last week: one open carton with the date below it; on moving day itself no number and no square, “Today is moving day” in title at its place, and the last line is not there. |

## Three things that would spoil it

| Would spoil it | Better |
| --- | --- |
| Bringing back what a list usually has: a line below every row, a frame around every task, day and name in columns at the right, narrow letters. On this pale ground it is at once a week planner from the office. | Write each task straight on the cardboard, day and name behind each other below the words, 12 to the next one; only the one task has a line around it. If something has to lead, make the pen larger, not the frame thicker. |
| Leaving out the line around white, because the paper is white already, or sticking paper behind ordinary rows too. White on pale cardboard is not seen by itself, and with paper everywhere nothing says where the hand has to go. | White only where a hand does something now: the one task, “New task”, a sticker, a square, a field; each with its closed line of 2 points in quiet text. Everything else is dark pen or print straight on the cardboard. |
| Making it more like cardboard: a darker brown as the ground or as strips, a photo with ribs, brown tape, torn edges, crooked real handwriting, stencil letters for words. | The ground stays pale and flat, the darker brown lies only in the square under a number, stencil letters only in that square; the carton is recognised by the number in the corner and the thick pen. |
