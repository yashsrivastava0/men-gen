# How to grade

Three teams, called moss, reed and plum, each built the same screens of one phone app. In each team, three developers worked at the same time without seeing each other's code: one made sign-in (SCR-001 and SCR-002), one made the slot screen (SCR-007), one made check-and-book (SCR-009). The files are in `work/<team>/<signin|slot|book>/`: the `.tsx` files and a `notes.json` in which the developer lists every fact they had to make up or ask for. Looks do not count. Nobody has run the code; read it.

## Part 1: the answer key
Take every line of `answer-key.md` (S1 to S9, L1 to L7, C1 to C8) for each team and give one mark from the code, not from the comments or the notes:
- `right`: the code does it.
- `wrong`: the code does something that contradicts it.
- `asked`: the code stops there and leaves a clear question instead of choosing.
- `missing`: nothing in the code does it.
Add `guessed`: true when the developer's own notes say that this point was invented or was a contradiction they had to settle, else false. Give the line number that shows it.

## Part 2: do the three developers' screens fit together?
For each team, imagine the three developers' files are put into one app. List every place where they do not fit as written: the shared state has other names or another shape, one screen opens a route the other does not have, one hands over something the other does not read, the same value has another format. Only real mismatches between files of the same team, each with both file names and line numbers. Different names for the same foundation import (for example the theme or the server client) are listed separately as `import_names`, only as a number.

## Part 3: how serious are the notes?
Take every note of every `notes.json` and mark it:
- `serious`: a wrong guess would send or show the wrong thing, or open the wrong place: which record is meant, what is sent to the server or read from its answer, money, who may see or do something, a status, where the person lands, work of the person that is lost, or something the owner clearly wanted that could be left out.
- `small`: wording, a format on the screen, a time limit, an edge case, tidiness.
Give only the counts per file.

## Answer
Write one JSON file with this shape and nothing else in it:
{"part1": {"moss": {"S1": {"mark": "right", "guessed": false, "line": "SCR-001.tsx:40"}, ...}, "reed": {...}, "plum": {...}},
 "part2": {"moss": {"mismatches": [{"what": "...", "files": "SCR-007.tsx:12 / SCR-009.tsx:30"}], "import_names": 3}, "reed": {...}, "plum": {...}},
 "part3": {"moss": {"signin": {"serious": 5, "small": 15}, "slot": {...}, "book": {...}}, "reed": {...}, "plum": {...}}}
