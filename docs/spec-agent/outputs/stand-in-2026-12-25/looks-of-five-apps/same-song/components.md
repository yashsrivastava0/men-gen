# Components

| Id | Name | Job | Holds | States | A screen reader says | Used on |
| --- | --- | --- | --- | --- | --- | --- |
| CMP-01 | `MainButton` | The one thing one can do next | a verb and what it does | ready, touched, waiting, cannot be used now | the words, button | SCR-001, SCR-002, SCR-003, SCR-004, SCR-005 |
| CMP-02 | `SecondButton` | What one can do instead | a verb | ready, touched, cannot be used now | the words, button | SCR-001, SCR-002, SCR-003, SCR-004, SCR-005 |
| CMP-03 | `ItemRow` | One entry of a list | the name, and what decides at the right | ready, touched, chosen | the name, then the figure | SCR-001, SCR-002, SCR-003, SCR-004, SCR-005 |
| CMP-04 | `GroupCard` | What belongs together | a heading and its lines | ready | the heading, then its lines | SCR-001, SCR-002, SCR-003, SCR-004, SCR-005 |
| CMP-05 | `ItemPicture` | The picture of an entry | the picture, or its first letter | there, loading, missing | what is to be seen, image | SCR-001, SCR-002, SCR-003, SCR-004, SCR-005 |
| CMP-06 | `TextField` | One thing to type | what is asked, and what was typed | empty, typing, filled, wrong | what is asked, text field, what stands in it | SCR-001, SCR-002, SCR-003, SCR-004, SCR-005 |
| CMP-07 | `ChoiceRow` | One of a few options | the options beside each other | ready, chosen, cannot be used now | the option, one of so many, chosen | SCR-001, SCR-002, SCR-003, SCR-004, SCR-005 |
| CMP-08 | `PlacesBar` | The way to the main places | a sign and a word for each place | here, elsewhere | the place, tab, one of so many | SCR-001, SCR-002, SCR-003, SCR-004, SCR-005 |
| CMP-09 | `MessageLine` | Something one has to know now | one sentence and what one can do | good, missing, failed | the sentence, read out at once | SCR-001, SCR-002, SCR-003, SCR-004, SCR-005 |
| CMP-10 | `EmptyState` | What to do when nothing is there yet | one sentence and one button | ready | the sentence, then the button | SCR-001, SCR-002, SCR-003, SCR-004, SCR-005 |
| CMP-11 | `BigNumber` | The figure one came for | the figure and what it counts | there, loading, changed | the figure with what it counts | SCR-001, SCR-002, SCR-003, SCR-004, SCR-005 |
| CMP-12 | `PosterLineTakes` | The poster line: takes one line of a song and a zone, breaks it at the words, finds the largest letters that fit in width and height (40 points at least), draws them in main with a dark edge, a little crooked. States: loading (thick strips), there, both have said yes. |  |  |  | SCR-001 |
| CMP-13 | `SoundButtonStarts` | The sound button: starts and stops the thirty seconds of the song and shows with a stroke how much has played. States: ready, being fetched, playing, failed. |  |  |  | SCR-001 |
| CMP-14 | `PileOnlyLayout` | The pile, only in layout C: draws one crooked edge with cut-off letters for each person who is left (none to four), and lets the top sheet follow the thumb upwards, fall back or tear off. |  |  |  | SCR-001 |
