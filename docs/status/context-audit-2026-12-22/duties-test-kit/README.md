# Duties test kit

Everything needed to repeat the [five tests of 2026-12-24](../duties-test-2026-12-24.md) and to disagree with a single mark. Run them again after the needs list exists in code, with the same messages.

| What | File |
| --- | --- |
| The 47 needs, as the readers saw them | [needs.md](needs.md) |
| Test 1, four readers | `out-X-1.json`, `out-X-2.json` (dating, clinic, water), `out-Y-1.json`, `out-Y-2.json` (candles, food, tutors) |
| Test 2, every question judged | [real-interviews.md](real-interviews.md) |
| Test 3, the owners' real answers and two guessers | `truth.json`, `guess-1.json`, `guess-2.json`, `grade.json` |
| Test 4, every fact followed to its screen | `facts-small.json`, `facts-medium.json`, `loss-small.json`, `loss-medium.json` |
| Test 5, the open points and who closes them | `open-small.json`, `open-medium.json`, `lead-open.json`, `reader-open.json` |

The two packs are in `docs/spec-agent/outputs/stand-in-2026-12-23/` (small `run_01MAGWXW3EPPG7BBG06Y9BDR4R`, medium `run_01MAH07EBM5T12P83XKXMD44XS`).

## Rules for all readers

Each reader is a separate assistant. It reads only its own brief, no repository, no web, no other reader's file. It is told that there is no expected answer. Nobody tells it the limits the owner has in mind.

## Brief of test 1

> A person types one short message to a service that builds mobile apps. Nothing else is known about them. The service first makes an app that people can click through on their own phone, with pretend answers from a pretend server. The real server, real payments and real messages are made later, after the person has seen and approved that first app. For each message, go through the 47 needs and say who can fill each one. Then write the questions you would ask.
>
> Exactly one class per need:
> - `SAID`: the message already says it.
> - `WORKED`: nobody has to be asked. It follows from the message by plain thinking, or it is a writer's or engineer's craft once the other points are known.
> - `NORMAL`: the person did not say it, but there is a usual answer for this kind of app. If it is wrong they notice it when they see the app, and it is changed quickly in one or two places.
> - `LOOKUP`: it has to be looked up outside (web, app stores, documentation).
> - `WAIT`: it matters only when real money, real messages or the real server come.
> - `ASK`: only this person can know it, and a wrong guess would annoy them or change many screens.
>
> Be honest in both directions. Do not mark `ASK` to be on the safe side, and do not mark `NORMAL` because it is convenient.
>
> Then write the questions that close every `ASK`. As few as possible, as many as needed. Nobody tells you how many are right. One question may close several needs, but an ordinary person must be able to answer it in one go: by tapping, by one or two sentences, or by adding a file. Never ask what the message says, what plain thinking gives, or what has a usual answer. Use the words of the idea. Put first the one whose wrong guess would hurt most.

The six messages:

- dating: "I want a dating app for people who love trekking. They make a profile, see others near them, and can chat when both like each other."
- clinic: "An app for our eye clinic. Patients book appointments and see their reports, the front desk manages the day, and the doctors see their patients."
- water: "A simple app that reminds me and my family to drink water and shows how much everybody drank today."
- candles: "I make scented candles at home and sell them on Instagram. I want my own shop app where people can see the candles, order and pay. I have photos of all my candles."
- food: "A food delivery app for our town. People order from the local restaurants, riders deliver, and the restaurants see their orders."
- tutors: "I want to connect parents with home tutors in my city. Parents search, book a trial class and pay, and tutors manage their students and their earnings."

## Brief of test 3

> Three owners each typed one message to a service that builds mobile apps. You see only that message. For every question, write the answer you would assume without asking them: the most usual answer for this kind of business in this place. One concrete answer, a number where a number is asked. Then say how sure you are (0 to 100) that the owner would give the same answer.

The messages are the first messages of the yoga studio, the produce marketplace and the home services company (`docs/compass/research-inputs/`, `docs/compass/outputs/stand-in-medium-home-services-pune.json`). The 67 questions ask for exactly the facts that the owners gave **after** their first message, in `truth.json`.

The questions, as the two guessers saw them, are the keys of `truth.json` turned into questions ("Until when can a member cancel and get the credit back?").

Brief of the grader:

> Compare every assumption with the real answer. **match:** `SAME` (the app would be built the same way), `CLOSE` (the idea is right, a detail differs), `DIFFERENT` (another idea, or the important part is missing). **harm**, what it would cost if the app were built on this assumption: `NONE`; `SMALL` (one number, word or option has to be changed, the screens and steps stay); `BIG` (a screen, a step, a button, a field, a kind of person or who may see something would be missing, superfluous or work in another way). Judge what the app would do, not how the sentence sounds. The numbers in `sure` must not influence you.

## Brief of test 4

> For every fact: find where it is stated in the shared files; decide which one to three screens need it most, and read these screen files; look for anything that says otherwise. A screen that lists the fact as an open question although the owner has answered it counts as contradicted. Verdicts: `ON_SCREEN` (the screen states it completely), `SHARED_ONLY` (complete in a shared file, but the screen does not mention it and does not point to it by id), `WEAKENED` (an important part is missing), `CONTRADICTED`, `LOST`, `NO_SCREEN` (true background). Prefer the milder verdict when in doubt.

## Brief of test 5

> Decide for every open point who can close it. `ANSWERED`: the owner's own facts answer it completely, name the fact. `HALF`: they answer an important part. `WRITER`: not a question for the owner at all, a link or a field is missing that the writer has to make. `NORMAL`: there is a usual answer. `LATER`: matters only when real money, a real server or a lawyer's text comes. `USER`: only the owner can say it, and a wrong guess would annoy them. Prefer `HALF` to `ANSWERED` when in doubt, and `NORMAL` to `USER` when a wrong guess is cheap.

## Count again

Save the scripts below to temporary files and run them from the repository root. Plain counting, no model, no network, one second each.

```
uv run python <kit_eval.py> docs/status/context-audit-2026-12-22/duties-test-kit
uv run python <figures.py>
```

`kit_eval.py`, all five tests:

```python
"""Counts of the duties test. Usage: python kit_eval.py docs/status/context-audit-2026-12-22/duties-test-kit"""
import collections, json, sys
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
kit = Path(sys.argv[1])
load = lambda name: json.loads((kit / name).read_text(encoding="utf-8"))
count = lambda items, order: {k: collections.Counter(items)[k] for k in order}

# test 1: who can fill the 47 needs, how many questions are left
size = dict(water="small", dating="small", candles="small", clinic="medium", food="medium", tutors="medium")
order = ["SAID", "WORKED", "NORMAL", "LOOKUP", "WAIT", "ASK"]
apps = collections.defaultdict(list)
for f in sorted(kit.glob("out-*.json")):
    for app, v in load(f.name).items():
        apps[app].append(v)
for app, readers in apps.items():
    print(app, size[app], [(count([x["class"] for x in v["needs"].values()], order), len(v["questions"])) for v in readers])
for s in ("small", "medium"):
    r = [v for a, vs in apps.items() if size[a] == s for v in vs]
    print(s, {c: round(sum(x["class"] == c for v in r for x in v["needs"].values()) / len(r), 1) for c in order},
          "questions", sorted(len(v["questions"]) for v in r))
pairs = [(a["needs"][n]["class"], b["needs"][n]["class"]) for a, b in apps.values() for n in a["needs"]]
print("readers agree", sum(a == b for a, b in pairs), "| on ask", sum((a == "ASK") == (b == "ASK") for a, b in pairs), "of", len(pairs))
print("questions that need the web", sum(v["needs"][n]["class"] == "LOOKUP" for r in apps.values() for v in r for q in v["questions"] for n in q["closes"]))

# test 3: is an assumption right?
grade, guess = load("grade.json"), {g: load(f"guess-{g[1]}.json") for g in ("g1", "g2")}
for part, name in (("Y", "yoga"), ("P", "produce"), ("H", "home services"), ("", "all")):
    rows = [(k, g) for k in grade if k.startswith(part) for g in guess]
    print(name, len(rows), count([grade[k][g]["match"] for k, g in rows], ["SAME", "CLOSE", "DIFFERENT"]),
          count([grade[k][g]["harm"] for k, g in rows], ["NONE", "SMALL", "BIG"]))
for low, high in ((0, 40), (40, 60), (60, 80), (80, 101)):
    rows = [grade[k][g] for k in grade for g in guess if low <= guess[g][k]["sure"] < high]
    print(f"sure {low}-{high - 1}:", len(rows), count([r["match"] for r in rows], ["SAME", "CLOSE", "DIFFERENT"]), count([r["harm"] for r in rows], ["NONE", "SMALL", "BIG"]))

# test 4: which facts reach the screen; test 5: who closes the open points
for s in ("small", "medium"):
    print(s, count([x["verdict"] for x in load(f"loss-{s}.json")], ["ON_SCREEN", "SHARED_ONLY", "WEAKENED", "CONTRADICTED", "LOST", "NO_SCREEN"]))
lead, reader = load("lead-open.json"), load("reader-open.json")
order = ["ANSWERED", "HALF", "WRITER", "NORMAL", "LATER", "USER"]
for p in "SM":
    print(p, "lead", count([lead[k] for k in lead if k[0] == p], order), "reader", count([reader[k]["class"] for k in lead if k[0] == p], order))
print("same class", sum(lead[k] == reader[k]["class"] for k in lead), "of", len(lead))
```

`figures.py`, which figures of the users reach a screen, and by which way (section 4 of the test page):

```python
"""Which figures of the users' rules reach a screen, and where Compass had written them down."""
import collections, json, re, sys
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
PACKS = Path("docs/spec-agent/outputs/stand-in-2026-12-23")
APPS = {
    "small": ("docs/compass/research-inputs/quick-yoga-studio-bengaluru.json", "run_01MAGWXW3EPPG7BBG06Y9BDR4R", {"4 hours": r"(?<!\d)4[ -]hours?|four hours"}),
    "medium": ("docs/compass/outputs/stand-in-medium-home-services-pune.json", "run_01MAH07EBM5T12P83XKXMD44XS", {
        "4 hours": r"(?<!\d)4[ -]hours?|four hours", "Rs 149": r"149", "Rs 199": r"\b199", "18 percent": r"\b18 ?(percent|per cent|%)",
        "7 days": r"\b7 days|seven days", "two hours": r"two[ -]hour|2[ -]hour", "8 am to 8 pm": r"8 am", "5 photos": r"(5|five) photos",
        "10 minutes": r"10 minutes|ten minutes", "4 digits": r"4[ -]digit|four[ -]digit", "below 3 stars": r"3 stars|three stars",
        "Rs 99": r"Rs 99\b", "30 minutes": r"30 minutes", "Rs 100": r"Rs 100\b", "3 jobs": r"3 (accepted )?jobs|three (accepted )?jobs",
        "12 months": r"12 months|twelve months", "6 months": r"6 months|six months", "every Monday": r"Monday", "24 hours": r"24 hours",
        "3 days": r"3 days|three days", "Rs 5,000": r"5,?000"}),
}
total = collections.Counter()
for app, (export, run, figures) in APPS.items():
    brief = json.loads(Path(export).read_text(encoding="utf-8"))["brief"]
    in_screens, in_steps = (json.dumps(brief[k], ensure_ascii=False) for k in ("screens", "flows"))
    cards = [p.read_text(encoding="utf-8") for p in (PACKS / run / "pack" / "screens").glob("*.md")]
    for name, pattern in figures.items():
        way = "sentence about a screen" if re.search(pattern, in_screens) else "steps of a job" if re.search(pattern, in_steps) else "only a rule"
        on = sum(bool(re.search(pattern, c)) for c in cards)
        total[way, "on a screen" if on else "on no screen"] += 1
        print(f"{app:6} {name:14} {way:24} on {on} screens")
for k, v in sorted(total.items()):
    print(*k, v)
```
