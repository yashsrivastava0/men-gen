# Components

| Id | Name | Job | Holds | States | A screen reader says | Used on |
| --- | --- | --- | --- | --- | --- | --- |
| CMP-01 | `MainButton` | The one thing one can do next | a verb and what it does | ready, touched, waiting, cannot be used now | the words, button | SCR-001, SCR-002, SCR-003, SCR-004 |
| CMP-02 | `SecondButton` | What one can do instead | a verb | ready, touched, cannot be used now | the words, button | SCR-001, SCR-002, SCR-003, SCR-004 |
| CMP-03 | `ItemRow` | One entry of a list | the name, and what decides at the right | ready, touched, chosen | the name, then the figure | SCR-001, SCR-002, SCR-003, SCR-004 |
| CMP-04 | `GroupCard` | What belongs together | a heading and its lines | ready | the heading, then its lines | SCR-001, SCR-002, SCR-003, SCR-004 |
| CMP-05 | `ItemPicture` | The picture of an entry | the picture, or its first letter | there, loading, missing | what is to be seen, image | SCR-001, SCR-002, SCR-003, SCR-004 |
| CMP-06 | `TextField` | One thing to type | what is asked, and what was typed | empty, typing, filled, wrong | what is asked, text field, what stands in it | SCR-001, SCR-002, SCR-003, SCR-004 |
| CMP-07 | `ChoiceRow` | One of a few options | the options beside each other | ready, chosen, cannot be used now | the option, one of so many, chosen | SCR-001, SCR-002, SCR-003, SCR-004 |
| CMP-08 | `PlacesBar` | The way to the main places | a sign and a word for each place | here, elsewhere | the place, tab, one of so many | SCR-001, SCR-002, SCR-003, SCR-004 |
| CMP-09 | `MessageLine` | Something one has to know now | one sentence and what one can do | good, missing, failed | the sentence, read out at once | SCR-001, SCR-002, SCR-003, SCR-004 |
| CMP-10 | `EmptyState` | What to do when nothing is there yet | one sentence and one button | ready | the sentence, then the button | SCR-001, SCR-002, SCR-003, SCR-004 |
| CMP-11 | `BigNumber` | The figure one came for | the figure and what it counts | there, loading, changed | the figure with what it counts | SCR-001, SCR-002, SCR-003, SCR-004 |
| CMP-12 | `VerseTwoHalves` | The verse: two halves with all vowel signs in display, each half in one or more rows, with a fixed large gap between them. Single words can carry a stroke and be touched, light up one after the other with the voice, and (layout C) go out under a finger. States: at rest, being read, note open, second half covered. |  |  |  | SCR-001 |
| CMP-13 | `NoteWordTwo` | The note at a word: one or two rows in body directly under the row of the word, without a frame; it makes room for itself and closes with a touch. States: closed, open. |  |  |  | SCR-001 |
| CMP-14 | `StripPaperLayout` | The strip of paper in layout B: a flat area at the foot whose edge always looks out with one row of text and a handle; it follows the finger, holds the buttons and stays the way it was left. States: in, being pulled, out. |  |  |  | SCR-001 |
