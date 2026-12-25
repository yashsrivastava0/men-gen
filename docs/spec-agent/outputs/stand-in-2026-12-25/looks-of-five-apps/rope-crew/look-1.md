# Look 1: The answer sprays it

**Free.** Use it, change it or do better, as long as the fixed half (`works/`) holds. Choose once and then keep it everywhere.

- **Idea:** The number waits bare and dark on one light steel plate, and the answer is the can: yes sprays it orange with a thick stroke under it, no drives a black bar through it, so that not checked, may be used and is out are three shapes, each with its word.
- **Against what the person chose:** inside
- **Recommended:** yes
- **Tokens:** `look-1.tokens.json`

## Colours by role

| Role | Light | Dark | Used for | Named by the person |
| --- | --- | --- | --- | --- |
| ground | #F2F3F1 | #121A1F | The bright steel plate: the whole screen and everything the number stands on. Never a second grey beside it. |  |
| card | #FFFFFF | #1D282E | Only the place where one types a number or a word. Never as a box round something one reads. |  |
| text | #101312 | #EDF0EF | All words, and the names of the people who are still missing. Also words in small, nothing is paler than quiet text. |  |
| quiet_text | #4B5653 | #B5C0BC | what is read second; never something one must not miss |  |
| main | #C2410C | #EC8B6C | Helmet orange in two places only: the one large plate that says yes or goes on, with white words, and what got its yes, a number or on Ready to go a name, always with its stroke. Never for a warning, a sign or something not checked. | S: exact in light |
| text_on_main | #FFFFFF | #341207 | letters and signs on the main colour |  |
| second | #22313A | #89A8BB | Blue-black steel: the number that is not checked, the bar through a number, the plate 'Kassert', the edge of what is chosen. |  |
| text_on_second | #FFFFFF | #141F26 | letters and signs on the second colour |  |
| line | #D0D2D0 | #2B3338 | thin lines between rows |  |
| success | #CAF5C0 | #20361B | the ground of a message that something worked, always with words |  |
| text_on_success | #32582A | #ABE09F | the words on it; can also be read on ground and card |  |
| warning | #FBE2CB | #412A11 | the ground of a message that something is missing or late, always with words |  |
| text_on_warning | #6A4318 | #EFC7A0 | the words on it; can also be read on ground and card |  |
| error | #FBE0D9 | #4B2117 | the ground of a message that something failed, and of a button that takes something away for good |  |
| text_on_error | #7C3321 | #F1C3B7 | the words on it; can also be read on ground and card |  |
| disabled | #D5D7D3 | #2D3134 | the ground of a button that cannot be used now; it can still be touched and says why |  |
| text_on_disabled | #565F5C | #8E9B97 | the words on it |  |

One piece: light plate 58, orange plate 20, dark plate 12, number and words 10. After a yes the number adds 6 of orange for a moment. Ready to go with people missing: light 72, dark names 22, orange 6. What is broken: light 70, dark 30, no orange.

## The tested other colours: Dry rope

| Role | Light | Dark | Used for | Named by the person |
| --- | --- | --- | --- | --- |
| ground | #F1E8D6 | #18130D | Dry rope and unpainted wood instead of steel: the whole screen, warm and still bright enough for low sun. |  |
| card | #FFFBF2 | #272018 | Only the place where one types. |  |
| text | #17120C | #F4EEEA | All words and the names of those who are missing. |  |
| quiet_text | #6A5A48 | #C4B4A9 | what is read second; never something one must not miss |  |
| main | #C2410C | #E98463 | The one large yes plate with white words, and numbers or names that got their yes, always with the stroke. | S: exact in light |
| text_on_main | #FFFFFF | #341207 | letters and signs on the main colour |  |
| second | #1F3B33 | #6DAA98 | Dark moss green of a dam wall: unchecked numbers, the bar, the plate 'Kassert'. |  |
| text_on_second | #FFFFFF | #0F221D | letters and signs on the second colour |  |
| line | #D1C8B8 | #332E28 | thin lines between rows |  |
| success | #CAF5C0 | #20361B | the ground of a message that something worked, always with words |  |
| text_on_success | #32582A | #ABE09F | the words on it; can also be read on ground and card |  |
| warning | #FBE2CB | #412A11 | the ground of a message that something is missing or late, always with words |  |
| text_on_warning | #6A4318 | #EFC7A0 | the words on it; can also be read on ground and card |  |
| error | #FBE0D9 | #4B2117 | the ground of a message that something failed, and of a button that takes something away for good |  |
| text_on_error | #7C3321 | #F1C3B7 | the words on it; can also be read on ground and card |  |
| disabled | #CFCCC8 | #2E2C29 | the ground of a button that cannot be used now; it can still be touched and says why |  |
| text_on_disabled | #635443 | #A49184 | the words on it |  |

## Typefaces

### Pair 1: Filled stencil (recommended)

One very heavy letter that fills its square gives broad, blunt digits without bridges, and a stout squarish letter beside it carries long Norwegian words in the same weight.

| Role | Family | Points | Weight | Line height | Note |
| --- | --- | --- | --- | --- | --- |
| display | Black Han Sans | 96 | 400 | 1.0 | The number of the piece. As large as fits between the margins, from 84 with five signs up to 200 with two. Digits and capitals get a prepared rough rim, at most 2 points deep; the inside stays full. |
| title | Rubik | 34 | 800 | 1.1 | The state in one word under the number, the question after a no. Rubik is seen in many apps; it is taken for its blunt squarish corners and because it has æ, ø and å in weight 800. |
| heading | Rubik | 26 | 800 | 1.15 |  |
| body | Rubik | 20 | 600 | 1.35 | At most one sentence on a screen. |
| label | Rubik | 34 | 800 | 1.05 | A word that is too long goes down to 28, then breaks into two rows. Never smaller. |
| small | Rubik | 18 | 700 | 1.25 | Nothing on any screen is smaller. |
| number | Black Han Sans | 44 | 400 | 1.0 | How many are left, the number in a row. Smooth rim, only the display number is sprayed. |

### Pair 2: Cockpit and can

Every digit fills an equally fat block, so a number always has the same length for the same count of digits, and the words come from letters made for instruments one reads at a glance.

| Role | Family | Points | Weight | Line height | Note |
| --- | --- | --- | --- | --- | --- |
| display | Rubik Mono One | 96 | 400 | 1.0 | All signs have the same width: from 72 with five signs up to 170 with two. The same prepared rough rim. |
| title | B612 | 32 | 700 | 1.15 |  |
| heading | B612 | 24 | 700 | 1.2 |  |
| body | system | 20 | 600 | 1.35 |  |
| label | B612 | 32 | 700 | 1.1 | Down to 26 for a long word, then two rows. |
| small | B612 | 18 | 700 | 1.25 |  |
| number | Rubik Mono One | 36 | 400 | 1.0 | Numbers of one width, so they stand exactly under each other. |

With the largest letters set on the phone, body, label and small grow to twice their size; display, title, heading and number by about a third, or a long word no longer fits into a line, but never below the grown body: what is largest stays largest.

Every number, price, code and clock time is set with `fontVariant: ['lining-nums', 'tabular-nums']`: many typefaces otherwise draw digits that stand higher and lower, or that change their width while they count.

## Shapes, depth, touch

- **Shapes:** Flat plates with square corners, nothing rounded. Three marks carry the state everywhere, in every size: bare number means not checked; a stroke under it, as wide as the number and a ninth of its height, means may be used; a bar through its middle, level, sticking out 12 points on both sides and a fifth of its height thick, means out. The word of the state stands under the number each time: 'Ikke sjekket', 'Kan brukes', 'Kassert'. The plate 'Kassert' has its upper right corner cut off at 45 degrees, 32 points long; no other thing in the app has a cut corner. The number always stands with its middle at 28 percent of the screen height, whatever the screen.
- **Corner radius:** 0 points
- **Spacing:** 8 points between the number, its stroke and its word; 20 points between groups and between two rows; 44 points of bare plate between the two answers, wider than a gloved thumb slips. (usual edge 16 points)
- **Depth:** Everything is paint on one plate, so nothing lies above anything: no shadow, no raised edge. The bar is the only thing that lies on top of something, and it covers the number completely where it crosses. A question that comes after a no replaces the two answers in the lower half, the number with its bar stays above.
- **Icons:** None on the way through a round: shape and word do the work. Two words stand where other apps draw signs: 'Tilbake' at the upper left and 'Finn nummer'. No tick, no cross, no warning triangle, because a wet thumb covers them and the sun wipes them out.
- **Pictures:** Only the photo of a damage. It runs from edge to edge, 4 to 3, square corners, no words on it; the number with its bar stands above it, what is broken in heading below. Without a photo there is no empty frame, only the words 'Uten bilde' in small.
- **Touch feedback:** The plate turns inside out at once when the glove lands: ground and letters change places, so one sees it round the thumb. The answer counts when the thumb is lifted from the same plate; sliding off cancels it. A yes is felt as one jolt of 40 milliseconds, a no as two of 60 with 80 between them. After an answer both plates take nothing for 350 milliseconds, so that a doubled touch never answers the next piece.
- **Sound:** One short dry click, 50 milliseconds, like a hook that shuts, when an answer is stored on the phone; the same for yes and no. Nobody has to hear it in the wind, word, shape and jolt say it too. Silent when the phone is silent.
- **Patterns it recommends:** PAT.bar.1, PAT.list_row.1, PAT.detail_page.1, PAT.form.1, PAT.sheet.1, PAT.empty_state.1, PAT.feedback.1, PAT.motion.1

## Motion

| What moves | Why | How fast | With motion switched off |
| --- | --- | --- | --- |
| On yes the paint shoots into the number from its middle to the rim, some fine dots stay within 10 points round it, the stroke is drawn under it and the word changes to 'Kan brukes'. | The answer is seen on the thing itself, not beside it. | 140 milliseconds, fast at the beginning, hard stop; the answer is stored at the first moment, not at the end. | Number, stroke and word are orange and there in one step. |
| On no the bar goes through the number from left to right, the word changes to 'Kassert', and the question what is broken stands in the lower half. | Throwing out must look like a deed, not like a missing yes. | 120 milliseconds, even, hard stop. | The bar and the word are there in one step. |
| The next number is pushed in from the right and pushes the answered one out to the left, where it stays small in the bar at the top. | A round done by habit goes blind; one must see that this is another piece. | Begins 350 milliseconds after the yes, takes 130, stops hard without swinging. | The plate is empty for 100 milliseconds, then the next number stands there. |

## The main components in this look

| Component | Looks | States |
| --- | --- | --- |
| MainButton | A flat plate in main, 120 points high, 16 points from both sides and 16 above the lower safe edge, square corners, no edge. The word in label, white, in the middle of the height, 24 points from the left: 'Kan brukes'. Nothing at the right. One per screen, always at the very bottom, reached by either thumb. | Touched: white ground with an 8 point edge in main, word in main. Cannot be used now: no area, only a 6 point edge in quiet text, the word in quiet text and the reason in small under it. Stored without network: works as always, the bar at the top says so. |
| SecondButton | The plate 'Kassert' in second, 88 points high, 16 points from both sides, 44 points above the main button, upper right corner cut off at 45 degrees over 32 points. The word in label, white, 24 points from the left. Where a second way is no throwing out, for example 'Tilbake', it is a plate without a cut corner: ground as the screen, 6 point edge in second, words in second. | Touched: ground white, word in second, 8 point edge in second. Cannot be used now: 6 point edge and word in quiet text, the reason in small under it. |
| ItemRow | Two sizes, both from margin to margin, no box and no line between them. Somebody or something that is missing: 88 points high, the name in label size 34, dark, with how many pieces are left in number at the right. Somebody who is through: 60 points high, the name in heading in main with the stroke under it, 'Klar' in small at the right. The missing ones stand first, the others 44 points below. A long name breaks into two rows, the row grows. | Touched: the whole row turns inside out. Out: the bar goes through the number of the piece, 'Kassert' beside it. Not known: the bare dark name and 'Ikke sjekket', never empty and never orange. |
| GroupCard | There are no cards. One screen is one plate: a piece fills it, a person fills it. What belongs together stands 8 points apart, what does not 44; that replaces the box. | The plate takes no touch itself; only the answers, rows and choices do. |
| ItemPicture | Only the damage: from edge to edge of the glass, 4 to 3, square, never cropped to a smaller sign. Above it the number with its bar, below it what is broken. To take it, the whole lower plate is the trigger, 120 points high with the word 'Ta bilde'. | Being stored: the photo is already there, 'Lagres på telefonen' in small under it. Touched: fills the screen, a touch anywhere closes it, nothing needs two fingers. None: only the words 'Uten bilde'. |
| TextField | Only to look for a number, one on a screen: a white place 112 points high from margin to margin with an 8 point line in second below it, the digits in display at up to 84 points. Under it the app's own keys, three beside each other and four rows, each 72 points high with 12 between them, digits in number, so that no small keyboard of the phone is needed. | Empty: 'Nummer' in quiet text at title size. Being typed: digits dark, the piece found stands below at once with its state. No such number: the word 'Finnes ikke' in title below, the digits stay. Key touched: turns inside out. |
| ChoiceRow | After a no: 'Hva er ødelagt?' in title, then at most four plates in the ground colour with a 6 point edge in second, each 80 points high, 16 between them, words in heading, 24 points from the left. If there are more reasons, the last plate says 'Noe annet'. One touch answers, there is no extra button to confirm. | Touched and chosen: filled in second, words white. Not chosen while another one is: the edge goes down to 3 points. Cannot be used now: not shown. |
| PlacesBar | At the top, 72 points high, no ground and no line of its own. At the left the piece answered last: its number at 28 points with its stroke or bar, and its word in small under it, a touch place of 72 by 140 points that takes the answer back. At the right how many are left, in number at 44 points with 'igjen' in small under it. No row of tabs at the bottom, that is where the answers are. | First piece of the round: the left side is empty. Taken back: that number comes into the middle again, bare and dark. All checked: 'Klar' at the right instead of 0. Without network: 'Lagret på telefonen' in small in the middle. |
| MessageLine | A plate in second from edge to edge of the glass, at least 88 points high, directly under the bar, one sentence in body, white, and what to do in heading at the right. It takes the free place between bar and number. If that is too low the number gets smaller; it is never covered and never moves away from its place. | Something has to be decided, for example a piece that was thrown out was typed in again: it fills the upper half, the number with its bar in it. It goes when the reason is gone, not by itself after seconds. |
| EmptyState | The bare plate with one large sentence in title where the number would stand, dark: 'Ikke noe utstyr her ennå'. Under it one main button with the next step. Never orange letters, never a word like 'Klar', because nothing here has been checked. | Loading: the place of the number stays empty with 'Henter' in title. Not reachable: 'Ikke hentet', with the hour of the last known state in body. |
| BigNumber | In display on the bare plate, as wide as the margins allow, middle at 28 percent of the height, left and right the same distance. The word of its state in title 8 points below the stroke, or 8 below the number when it has none. Everywhere else, in rows and in the bar, the same three marks in small. | Not checked: second, hard smooth rim, 'Ikke sjekket'. May be used: main, rough rim with fine dots, stroke, 'Kan brukes'. Out: second, bar through it, 'Kassert'. Each one can be told apart in a black and white picture. |

## Three things that would spoil it

| Would spoil it | Better |
| --- | --- |
| Taking a stencil letter with its bridges, or making the inside of the digits spotted so that it looks more like spray. | Only the rim is rough, at most 2 points deep, and a few dots lie outside it. The inside of each digit is one full, closed area. |
| Letting orange stand for everything important: the count, the chosen reason, a warning, the name of the app. | Orange is only the yes: the plate that gives it and the number that has it, with its stroke. Everything else is blue-black, also what is urgent. |
| Putting the serial number, the date, the owner and a note under the number in small fields, because the paper list had them. | The number, its word and two answers fill the screen. One question follows a no, on a screen of its own; the rest is found by looking up the number. |
