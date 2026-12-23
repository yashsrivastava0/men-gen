"""Builds the recorded examples of the website from saved runs of our agents.

    uv run python apps/web/app/scripts/recordings/build_recordings.py [slug ...]
        [--sources <repository>] [--show]

Every example has one readable file next to this one: yoga_studio.py, produce_market.py and
freight_fleet.py. It names the saved runs (interview, research, plan) and says what we left out, merged,
reworded or drew by hand. This script reads the runs, applies that file and writes
app/demo/recordings/<slug>/card.json and recording.json. With --show it prints what a visitor will read.
Where the words of a plan are good enough to be read (TEXTS in the example's file), files.json holds the texts
of the plan's files as the run wrote them. Only the id of our interview is replaced, by the name of the app.

What a run measured or decided comes from the run and is never typed by hand: the kind of a question and
its answer, where a fact was read, how well it is supported, how a topic ended, the numbers and times,
which screens there are, their pattern, who may open them, which features they serve, and the files of the
plan.

It writes nothing and says why when the two do not fit: an id the run does not have, a question that is
neither used nor explained, a quote nobody said, a text that is too long for the page, a code or an agent's
name where a visitor would read it, a plan file that changed since the run or holds something private.
Running it twice writes the same files. It needs Python 3.12 and no packages.

--sources is the repository that holds the runs; without it, the main working copy (this branch may not
have the newest runs yet).
"""

from __future__ import annotations

import argparse
import fnmatch
import hashlib
import importlib
import itertools
import json
import re
import sys
import unicodedata
from datetime import datetime
from pathlib import Path
from types import ModuleType
from typing import Any

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / "app" / "demo" / "recordings"
EXAMPLES = {
    "yoga-studio": "yoga_studio",
    "produce-market": "produce_market",
    "freight-fleet": "freight_fleet",
}

Data = dict[str, Any]

CARD_TYPES = {
    "choose_one": "choose_one",
    "pick_many": "pick_many",
    "priority": "rank",
    "open_prompt": "open",
    "quick_form": "form",
    "upload_or_link": "file",
}
EVIDENCE = {"official": "official", "single_source": "one", "unverified": "unchecked"}
PATTERNS = {"permission": "onboarding"}  # the one pattern of a plan the website has no word for

# Texts a visitor must never read. Paths, addresses and ids are not checked.
FORBIDDEN = [
    (re.compile("[\u2014!]"), "an em dash or an exclamation mark"),
    (re.compile(r"\b[a-z]+_[a-z]+\b"), "a code instead of a word"),
    (re.compile(r"\b(?:SCR|FTR|ROL|MOD|ENT|RI|Q|T|ASM|RR|FCT|APP)-[A-Z]?\d"), "one of our ids"),
    (re.compile(r"\b(?:Compass|Spec|Verify|Mobigen)\b"), "the name of one of our agents"),
    (
        re.compile(
            r"\b(?:seamless|leverag|robust|streamlin|empower|cutting-edge|effortless|game-chang|"
            r"world-class|delight|state-of-the-art|solution)\w*",
            re.IGNORECASE,
        ),
        "a buzzword",
    ),
    (re.compile("\ufffd|\u00e2\u20ac|\u00c3."), "broken characters"),
]
# What the texts of the plan files must not hold.
SESSION = re.compile(r"\bses_[0-9A-HJKMNP-TV-Z]{26}\b")
PRIVATE = [
    (re.compile(r"\b[A-Za-z]:\\|/(?:Users|home)/|file://"), "a path on somebody's computer"),
    (re.compile(r"[\w.+-]+@[\w-]+\.\w+"), "an email address"),
    (re.compile(r"(?<![\d.])(?:\+91[ -]?)?[6-9]\d{4}[ -]?\d{5}(?![\d.])"), "a phone number"),
    (
        re.compile(r"\b(?:sk-|ghp_|github_pat_|AKIA|xox[bp]-|eyJ)[\w-]{8,}|BEGIN [A-Z ]*KEY"),
        "a key",
    ),
    (re.compile(r"\b(?:ses|run|usr|evt|call)_[0-9A-HJKMNP-TV-Z]{26}\b"), "one of our internal ids"),
]
MOST_TEXT = 350 * 1024  # bytes in one files.json, because a visitor loads it whole
NOT_READ = frozenset(
    [
        "id",
        "path",
        "url",
        "slug",
        "after",
        "until",
        "accent",
        "onAccent",
        "type",
        "kind",
        "state",
        "pattern",
        "size",
        "level",
        "by",
    ]
)


class Check:
    """Collects everything that is wrong, so one run shows all of it."""

    def __init__(self) -> None:
        self.problems: list[str] = []

    def fail(self, where: str, what: str) -> None:
        self.problems.append(f"{where}: {what}")

    def text(
        self, where: str, text: str | None, letters: int | None = None, words: int | None = None
    ) -> None:
        if text is None:
            return
        if not text.strip() or text != text.strip():
            self.fail(where, f"empty, or spaces at an end: {text!r}")
        if letters and len(text) > letters:
            self.fail(where, f"{len(text)} characters, at most {letters}: {text}")
        if words and len(text.split()) > words:
            self.fail(where, f"{len(text.split())} words, at most {words}: {text}")

    def words(self, where: str, value: Any) -> None:
        """Walks through a finished file and finds what must not be read there."""
        if isinstance(value, dict):
            for key, inner in value.items():
                if key not in NOT_READ and not key.endswith(("Id", "Ids")):
                    self.words(f"{where}.{key}", inner)
        elif isinstance(value, list):
            for i, inner in enumerate(value):
                self.words(f"{where}[{i}]", inner)
        elif isinstance(value, str):
            for pattern, what in FORBIDDEN:
                found = pattern.search(value)
                if found:
                    self.fail(where, f"{what} ({found.group()!r}) in: {value}")


# ---- the saved runs -------------------------------------------------------------------------------


class Run:
    """The files of one example's runs, as they were saved."""

    def __init__(self, root: Path, sources: dict[str, str]) -> None:
        def load(path: Path) -> Any:
            return json.loads(path.read_text(encoding="utf-8"))

        research, spec = root / sources["research"], root / sources["spec"]
        self.interview = load(root / sources["compass"])
        self.research = load(research / "research.json")
        self.summary = load(research / "summary.json")
        self.graph = load(spec / "graph.json")
        self.pack = spec / "pack"
        self.files: dict[str, Data] = load(self.pack / "MANIFEST.json")["files"]
        self.asked: dict[str, Data] = {q["card_id"]: q for q in self.interview["interview"]["qa"]}
        self.items: dict[str, Data] = {i["id"]: i for i in self.research["items"]}
        self.screens: dict[str, Data] = self.graph["screens"]
        self.serves: dict[str, list[str]] = {}  # the features a screen is needed for
        for story in self.graph["stories"].values():
            for screen in story["screen_ids"]:
                self.serves.setdefault(screen, []).extend(story["feature_ids"])
        # a live interview can leave screens as templates; a copy with all of them written out is then named
        written = load(root / sources["screens"]) if "screens" in sources else self.interview
        self.first_screens: dict[str, Data] = {s["id"]: s for s in written["brief"]["screens"]}

    def said(self) -> list[str]:
        """Everything the person typed: the answers, and the parts of the message the run quoted."""
        texts: list[str] = []
        for q in self.asked.values():
            if isinstance(q["answer"], str):
                texts.append(q["answer"])
            if q["custom_text"]:
                texts.append(q["custom_text"])
        texts += [f["quote"] for f in self.interview["interview"]["facts"] if f.get("quote")]
        for reference in self.interview["brief"].get("references", []):
            texts += [p["quote"] for p in reference.get("provenance", []) if p.get("quote")]
        return [plain(t) for t in texts]

    def took(self) -> Data:
        """Seconds a person waited, measured from the times in the run."""
        times = sorted(
            {
                (moment(q["asked_at"]), moment(q["answered_at"]))
                for q in self.asked.values()
                if q["asked_at"] and q["answered_at"]
            }
        )
        rounds: list[tuple[datetime, datetime]] = []
        for asked, answered in times:
            if rounds and (asked - rounds[-1][0]).total_seconds() < 1:
                continue
            rounds.append((asked, answered))
        idea = (rounds[0][0] - moment(self.interview["session"]["created_at"])).total_seconds()
        waits = [
            (after[0] - before[1]).total_seconds() for before, after in itertools.pairwise(rounds)
        ]
        took: Data = {"idea": round(idea)}
        if waits:
            took["next"] = round(sum(waits) / len(waits))
        took["research"] = self.summary["budget"]["seconds"]
        return took


def moment(text: str) -> datetime:
    return datetime.fromisoformat(text)


def plain(text: str) -> str:
    """For comparing quotes: straight quotes, single spaces, small letters."""
    straight = text.replace("\u2019", "'").replace("\u2018", "'")
    return re.sub(r"\s+", " ", straight.replace("\u201c", '"').replace("\u201d", '"')).lower()


def slug(text: str) -> str:
    ascii_text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", ascii_text.lower()).strip("-")


def short(source: str) -> str:
    """ "RI-058" becomes "f058", "T-04" becomes "t04"."""
    kind, number = source.split("-", 1)
    return f"{'f' if kind == 'RI' else kind.lower()}{number}"


# ---- the interview --------------------------------------------------------------------------------


def interview(c: ModuleType, run: Run, check: Check) -> Data:
    used: set[str] = set()
    batches: list[Data] = []
    answers: Data = {}
    sketches: Data = {}
    drawn = {s["id"]: len(s["blocks"]) for s in c.SCREENS}

    def sketch(where: str, screen: str, reveal: int, touched: int | None = None) -> Data:
        if screen not in drawn:
            check.fail(where, f"no drawn screen {screen!r}")
        elif reveal > drawn[screen] or (touched is not None and touched >= reveal):
            check.fail(where, f"{screen} has {drawn[screen]} parts, not {reveal} with {touched}")
        shown: Data = {"screenId": screen, "reveal": reveal}
        return shown if touched is None else {**shown, "touched": touched}

    for b, groups in enumerate(c.BATCHES, 1):
        made_groups: list[Data] = []
        for g, grouped in enumerate(groups, 1):
            cards: list[Data] = []
            for asked in grouped["cards"]:
                where = f"question {asked['id']}"
                qa = run.asked.get(asked["source"])
                if qa is None or qa["status"] != "answered":
                    check.fail(where, f"the run has no answered question {asked['source']}")
                    continue
                used.add(asked["source"])
                card, answer = question(asked, qa, where, check)
                cards.append(card)
                answers[asked["id"]] = answer
                if asked["shows"]:
                    sketches[asked["id"]] = sketch(where, *asked["shows"])
            made_groups.append({"id": f"b{b}-g{g}", "title": grouped["title"], "cards": cards})
        batch: Data = {"id": f"b{b}", "groups": made_groups}
        batches.append({**batch, "closing": True} if b == len(c.BATCHES) else batch)

    for source in sorted(run.asked.keys() - used - c.LEFT_OUT.keys()):
        check.fail("questions", f"{source} is neither used nor explained in LEFT_OUT")
    for source in sorted(c.LEFT_OUT.keys() & used):
        check.fail("questions", f"{source} is used and in LEFT_OUT")
    for row in c.SO_FAR:
        if row["after"] != "idea" and row["after"] not in answers:
            check.fail("so far", f"{row['id']} waits for an unknown question {row['after']!r}")
        check.text(f"so far {row['id']}", row["label"], letters=24)
    return {
        "about": c.ABOUT,
        "understood": {"items": c.UNDERSTOOD, "unclear": c.UNCLEAR},
        "batches": batches,
        "answers": answers,
        "start": sketch("start", *c.START),
        "sketches": sketches,
        "soFar": c.SO_FAR,
        "open": [
            {"text": row["label"], "until": row["after"]}
            for row in c.SO_FAR
            if row["after"] != "idea"
        ],
    }


def question(asked: Data, qa: Data, where: str, check: Check) -> tuple[Data, Data]:
    """A question as the page shows it, and what the person answered."""
    source = qa["card"]
    kind = CARD_TYPES[source["type"]]
    text = asked["question"] or source["question"]
    why = asked["why"] or source["why_we_ask"]
    check.text(where, text, words=26)
    check.text(f"{where}, why", why, letters=140)

    options: list[Data] = []
    ids: dict[str, str] = {}
    for option in source["options"]:
        if option["id"] in asked["leave"]:
            continue
        label, about = asked["options"].get(
            option["id"], (option["label"], option["description"] or None)
        )
        about = about.rstrip(".") if about else None
        check.text(f"{where}, option", label, words=8)
        check.text(f"{where}, under {label}", about, words=14)
        ids[option["id"]] = slug(label)
        made: Data = {"id": ids[option["id"]], "label": label}
        if about:
            made["description"] = about
        if option["id"] in asked["looks"]:
            made["look"] = asked["looks"][option["id"]]
        options.append(made)
    for letter in [*asked["options"], *asked["leave"], *asked["looks"]]:
        if letter not in {o["id"] for o in source["options"]}:
            check.fail(where, f"the run has no option {letter}")

    card: Data = {"id": asked["id"], "type": kind, "question": text, "why": why, "options": options}
    answer: Data
    if asked["fields"]:
        card["fields"] = [{"id": i, "label": label} for i, (label, _) in asked["fields"].items()]
        answer = {"kind": "fields", "values": {i: v for i, (_, v) in asked["fields"].items()}}
        said = ", ".join(f"{label}: {value}" for label, value in asked["fields"].values())
    elif options:
        given = qa["answer"] or []
        letters = asked["picks"] or ((given,) if isinstance(given, str) else tuple(given))
        if unknown := [x for x in letters if x not in ids]:
            check.fail(where, f"answered with options that are not shown: {unknown}")
        picks = [ids[x] for x in letters if x in ids]
        answer = {"kind": "picks", "ids": picks}
        own = asked["own"] or qa["custom_text"]
        if own:
            answer["text"] = own
        said = ", ".join(
            [o["label"] for i in picks for o in options if o["id"] == i] + ([own] if own else [])
        )
    else:
        said = asked["says"] or qa["answer"]
        answer = {"kind": "text", "text": said}
        card["examples"] = [said, *asked["or_says"]]
        for example in card["examples"]:
            check.text(f"{where}, example", example, letters=220)
    card["allowOther"] = bool((source.get("custom_input") or {}).get("enabled"))
    card["allowDecide"] = bool((source.get("you_decide") or {}).get("enabled"))
    card["allowSkip"] = bool((source.get("skip") or {}).get("enabled"))
    card["decideAs"] = asked["decide"] or said
    card["language"] = "en"
    return card, answer


# ---- the Brief ------------------------------------------------------------------------------------


def brief(c: ModuleType, run: Run, check: Check) -> Data:
    said = run.said()
    asked = {card["id"] for groups in c.BATCHES for g in groups for card in g["cards"]}
    understood = {row["id"] for row in c.UNDERSTOOD}
    sections: list[Data] = []
    for part in c.BRIEF["sections"]:
        rows: list[Data] = []
        for i, row in enumerate(part["rows"], 1):
            where = f"brief {part['id']}.{i}"
            check.text(where, row["label"], letters=28)
            values = row["value"] if isinstance(row["value"], list) else [row["value"]]
            if isinstance(row["value"], list) and len(values) > 8:
                check.fail(where, f"{len(values)} lines, at most 8")
            for value in values:
                check.text(where, value, letters=60 if isinstance(row["value"], list) else 140)
            check.text(where, row.get("note"), letters=140)
            quote = row.get("quote")
            if quote and not any(plain(quote) in text for text in said):
                check.fail(where, f"nobody said: {quote}")
            if row.get("cardId", "") and row["cardId"] not in asked:
                check.fail(where, f"no question {row['cardId']!r}")
            if row.get("understoodId") and row["understoodId"] not in understood:
                check.fail(where, f"no understood line {row['understoodId']!r}")
            rows.append({"id": f"{part['id']}.{i}", **row})
        sections.append({**part, "rows": rows})

    known = {a["id"] for a in run.interview["brief"]["assumptions"]}
    assumptions: list[Data] = []
    for i, assumption in enumerate(c.BRIEF["assumptions"], 1):
        source = assumption["source"]
        if source not in known:
            check.fail(f"assumption {i}", f"the run has no {source}")
        known.discard(source)
        shown = {key: value for key, value in assumption.items() if key != "source"}
        assumptions.append({"id": f"a{i}", **shown})
    for source in sorted(known - set(c.BRIEF["left_out"])):
        check.fail("assumptions", f"{source} is neither used nor explained")

    screens: list[Data] = []
    for page in c.BRIEF_SCREENS:
        source = run.first_screens.get(page["source"])
        if source is None:
            check.fail(f"brief screen {page['id']}", f"the run has no {page['source']}")
            continue
        screens.append(brief_screen(page, source, check))
    counts = run.interview["structure"]["counts"]
    return {
        "title": c.CARD["title"],
        "oneLine": c.BRIEF["oneLine"],
        "sections": sections,
        "assumptions": assumptions,
        "open": [{"id": f"o{i}", "text": t} for i, t in enumerate(c.BRIEF["open"], 1)],
        "lookup": [{"id": f"l{i}", "text": t} for i, t in enumerate(c.BRIEF["lookup"], 1)],
        "screens": screens,
        "counts": {
            "screens": counts["screens"],
            "areas": counts["modules"],
            "roles": c.BRIEF["roles"],
            "journeys": counts["flows"],
        },
        "blockers": [],
    }


def brief_screen(page: Data, source: Data, check: Check) -> Data:
    where = f"brief screen {page['id']}"
    check.text(where, page["name"], letters=26)
    check.text(where, page["purpose"], letters=64)
    made = {
        "id": page["id"],
        "name": page["name"],
        "purpose": page["purpose"],
        "pattern": page["pattern"] or PATTERNS.get(source["pattern"], source["pattern"]),
        "areaId": page["area"],
    }
    return {**made, "previewId": page["preview"]} if page["preview"] else made


# ---- research -------------------------------------------------------------------------------------


def research(c: ModuleType, run: Run, check: Check) -> Data:
    failed = {slot["target"]: slot for slot in run.summary["failed_slots"]}
    needed: dict[str, set[str]] = {}
    for item in run.items.values():
        needed.setdefault(item["target_id"], set()).add(item["slot"])

    topics: list[Data] = []
    topic_of: dict[str, str] = {}
    for topic in c.TOPICS:
        filled = wanted = 0
        for source in topic["sources"]:
            topic_of[source] = short(topic["sources"][0])
            if source in failed:
                filled += failed[source]["filled"]
                wanted += failed[source]["required"]
            elif source in needed:
                filled += len(needed[source])
                wanted += len(needed[source])
            else:
                check.fail(f"topic {source}", "the run does not have it")
        check.text(f"topic {topic['sources'][0]}", topic["label"], letters=44)
        state = "covered" if filled == wanted else "partly" if filled else "not_found"
        topics.append(
            {
                "id": short(topic["sources"][0]),
                "label": topic["label"],
                "helps": topic["helps"],
                "state": state,
                "filled": filled,
                "needed": wanted,
            }
        )

    facts: list[Data] = []
    shown: dict[str, str] = {}
    for fact in c.FACTS:
        where = f"fact {fact['source']}"
        item = run.items.get(fact["source"])
        if item is None:
            check.fail(where, "the run does not have it")
            continue
        topic = topic_of.get(fact["under"] or item["target_id"])
        if topic is None:
            check.fail(where, f"its topic {item['target_id']} is not shown")
            continue
        page = item["sources"][0]
        check.text(where, fact["label"], letters=90)
        check.text(where, fact["claim"], letters=220)
        if plain(fact["claim"]) == plain(item["claim"]):
            check.fail(where, "copied word for word from the run; say it in our own words")
        if not page["url"].startswith("https://"):
            check.fail(where, f"not a secure address: {page['url']}")
        shown[fact["source"]] = topic
        made: Data = {
            "id": short(fact["source"]),
            "topicId": topic,
            "label": fact["label"],
            "claim": fact["claim"],
            "site": site(page),
            "url": page["url"],
        }
        if page["published_on"]:
            made["published"] = page["published_on"]
        facts.append({**made, "evidence": EVIDENCE[item["evidence"]], "state": "checked"})

    activities: list[Data] = []
    for step in c.ACTIVITIES:
        check.text(f"activity {step['text'][:30]}", step["text"], letters=90)
        made = {"kind": step["kind"], "text": step["text"]}
        if step["kind"] == "read":
            if step["source"] not in shown:
                check.fail("activities", f"reads {step['source']}, which is not a shown fact")
                continue
            made["site"] = site(run.items[step["source"]]["sources"][0])
            made["topicId"] = shown[step["source"]]
        else:
            if step["topic"] not in topic_of:
                check.fail("activities", f"no topic {step['topic']}")
                continue
            made["topicId"] = topic_of[step["topic"]]
        activities.append(made)
    busy = {a["topicId"] for a in activities}
    for topic in topics:
        if topic["id"] not in busy:
            check.fail(f"topic {topic['label']}", "nothing in ACTIVITIES looks for it")

    changes: list[Data] = []
    for change in c.CHANGES:
        where = f"change {change['id']}"
        check.text(where, change["text"], letters=90)
        check.text(where, change["why"], letters=140)
        for source in change["facts"]:
            if source not in shown:
                check.fail(where, f"{source} is not a shown fact")
        made = {k: change[k] for k in ("id", "kind", "text", "why")}
        made["factIds"] = [short(s) for s in change["facts"]]
        if change["seen"]:
            made["seen"] = change["seen"]
        changes.append({**made, "suggested": change["suggested"]})
    return {
        "topics": topics,
        "facts": facts,
        "activities": activities,
        "counts": {
            "searches": run.summary["budget"]["searches_used"],
            "pages": run.summary["budget"]["pages_read"],
            "facts": run.summary["items"],
        },
        "result": {
            "changes": changes,
            "conflicts": [{"id": f"x{i}", "text": t} for i, t in enumerate(c.CONFLICTS, 1)],
            "gaps": [{"id": f"g{i}", "text": t} for i, t in enumerate(c.GAPS, 1)],
            "seconds": run.summary["budget"]["seconds"],
        },
    }


def site(page: Data) -> str:
    return page["domain"].removeprefix("www.")


# ---- the plan -------------------------------------------------------------------------------------


def features(c: ModuleType, run: Run, check: Check) -> dict[str, Data]:
    """What the visitor can put off, by the run's feature numbers."""
    chosen: dict[str, Data] = {}
    for feature in getattr(c, "FEATURES", []):
        check.text(f"feature {feature['id']}", feature["name"], letters=44)
        for source in feature["sources"]:
            if source not in run.graph["features"] or source in chosen:
                check.fail("features", f"{source} is not in the run, or used twice")
            chosen[source] = feature
    if chosen:
        for source in sorted(run.graph["features"].keys() - chosen.keys()):
            check.fail("features", f"{source} {run.graph['features'][source]['name']} is missing")
    return chosen


def releases(c: ModuleType) -> Data:
    """The question before the plan: what belongs in the first version, and what can wait."""
    made: Data = {"first": [], "later": []}
    for feature in c.FEATURES:
        named = {"id": feature["id"], "name": feature["name"]}
        if feature["later"]:
            made["later"].append({**named, "why": feature["later"]})
        else:
            made["first"].append(named)
    return made


def plan(c: ModuleType, run: Run, check: Check) -> Data:
    p = c.PLAN
    serves = features(c, run, check)
    roles = [{"id": r["id"], "name": r["name"], "goal": r["goal"]} for r in p["roles"]]
    role_of = {source: r["id"] for r in p["roles"] for source in r["sources"]}
    for r in p["roles"]:
        check.text(f"role {r['id']}", r["name"], letters=20)
    for source in sorted(run.graph["roles"].keys() - role_of.keys()):
        check.fail("roles", f"{source} of the run belongs to no role here")

    order = [r["id"] for r in roles]
    areas: list[Data] = []
    screens: list[Data] = []
    access: list[Data] = []
    used: set[str] = set()
    for area in p["areas"]:
        if area["source"] not in run.graph["modules"]:
            check.fail(f"area {area['id']}", f"the run has no part {area['source']}")
        made = [
            plan_screen(page, area, run, role_of, order, serves, check) for page in area["screens"]
        ]
        used |= {page["source"] for page in area["screens"]}
        inside = [r for r in order if any(r in s["roleIds"] for s in made)]
        areas.append(
            {
                "id": area["id"],
                "appId": area["app"],
                "name": area["name"],
                "purpose": area["purpose"],
                "roleIds": inside,
            }
        )
        access.append(
            {
                "areaId": area["id"],
                "levels": [
                    "full"
                    if all(r in s["roleIds"] for s in made)
                    else "some"
                    if r in inside
                    else "none"
                    for r in order
                ],
            }
        )
        screens += made
    for source in sorted(run.screens.keys() - used):
        check.fail("plan screens", f"{source} {run.screens[source]['name']} is not in the plan")

    known = {s["id"] for s in screens}
    journeys: list[Data] = []
    for j in p["journeys"]:
        steps: list[Data] = []
        for text, screen in j["steps"]:
            check.text(f"journey {j['id']}", text, letters=42)
            if screen is not None and screen not in known:
                check.fail(f"journey {j['id']}", f"no screen {screen!r}")
            steps.append({"text": text, "screenId": screen} if screen else {"text": text})
        made_journey: Data = {
            "id": j["id"],
            "name": j["name"],
            "goal": j["goal"],
            "roleIds": j["roles"],
            "steps": steps,
        }
        if j["exceptions"]:
            made_journey["exceptions"] = j["exceptions"]
        journeys.append(made_journey)

    check.text("plan summary", p["summary"], letters=240)
    if len(p["confirm"]) > 8:
        check.fail("plan", "more than 8 things to confirm")
    return {
        "summary": p["summary"],
        "apps": p["apps"],
        "roles": roles,
        "areas": areas,
        "screens": screens,
        "journeys": journeys,
        "data": p["data"],
        "access": access,
        "differences": p["differences"],
        "confirm": [
            {"id": f"c{i}", "about": about, "text": text}
            for i, (about, text) in enumerate(p["confirm"], 1)
        ],
        "risks": [{"text": text, "level": level} for level, text in p["risks"]],
        "storeRules": [{"store": s, "text": t, "url": u} for s, t, u in p["storeRules"]],
        "later": [{"name": name, "why": why} for name, why in p["later"]],
        "added": [{"id": change["id"], "text": change["added"]} for change in c.CHANGES],
        "notes": [],
        "look": p["look"],
        "check": {
            "state": p["check"]["state"],
            "items": [{"id": f"k{i}", **item} for i, item in enumerate(p["check"]["items"], 1)],
        },
        "files": files(run, p.get("files"), check),
    }


def plan_screen(
    page: Data,
    area: Data,
    run: Run,
    role_of: dict[str, str],
    order: list[str],
    serves: dict[str, Data],
    check: Check,
) -> Data:
    where = f"screen {page['id']}"
    check.text(where, page["name"], letters=26)
    check.text(where, page["purpose"], letters=64)
    source = run.screens.get(page["source"]) or run.first_screens.get(page["source"])
    if source is None:
        check.fail(where, f"the run has no screen {page['source']}")
        source = {"pattern": "detail", "roles": []}
    needs = [serves[f] for f in run.serves.get(page["source"], []) if f in serves]
    if page["features"] is not None:
        needs = [f for f in serves.values() if f["id"] in page["features"]]
    ids = list(dict.fromkeys(f["id"] for f in needs))
    waits = page["later"] or (bool(needs) and all(f["later"] for f in needs))
    if page["source"] in run.screens and page["later"]:
        check.fail(where, "only screens the run left for later are marked later")
    if page["source"] not in run.screens and not waits:
        check.fail(where, "the run left this screen for later")
    if page["features"] and len(ids) != len(page["features"]):
        check.fail(where, f"unknown features in {page['features']}")
    pattern = source.get("screen_type") or source["pattern"]
    given = {role_of[r] for r in source.get("role_ids") or source.get("roles") or []}
    if page["roles"] is not None:
        given = set(page["roles"])
    made: Data = {
        "id": page["id"],
        "areaId": area["id"],
        "name": page["name"],
        "purpose": page["purpose"],
        "pattern": page["pattern"] or PATTERNS.get(pattern, pattern),
        "roleIds": [r for r in order if r in given],
        "release": "later" if waits else "first",
    }
    if page["parts"]:
        made["parts"] = page["parts"]
    if page["states"]:
        made["states"] = [{"name": n, "text": t} for n, t in page["states"].items()]
    if page["actions"]:
        made["actions"] = page["actions"]
    if page["research"]:
        made["fromResearch"] = page["research"]
    if ids:
        made["featureIds"] = ids
    if page["preview"]:
        made["previewId"] = page["preview"]
    return made


def files(run: Run, choice: list[tuple[str, int]] | None, check: Check) -> list[Data]:
    """The files of the plan with their length in tokens: all of them, or the first few of each kind."""
    sizes = {path: entry["tokens"] for path, entry in run.files.items()}
    if choice is None:
        return [{"path": path, "size": size} for path, size in sizes.items()]
    chosen: list[str] = []
    for pattern, most in choice:
        found = [p for p in sizes if fnmatch.fnmatchcase(p, pattern) and p not in chosen]
        if not found:
            check.fail("files", f"nothing matches {pattern}")
        chosen += found[:most]
    if len(chosen) > 60:
        check.fail("files", f"{len(chosen)} files, at most 60")
    return [{"path": path, "size": sizes[path]} for path in sizes if path in chosen]


def texts(c: ModuleType, run: Run, listed: list[Data], check: Check) -> dict[str, str]:
    """The texts of the listed files that TEXTS names, word for word except for the interview's id."""
    chosen: dict[str, str] = {}
    paths = [entry["path"] for entry in listed]
    for pattern in c.TEXTS:
        if not any(fnmatch.fnmatchcase(path, pattern) for path in paths):
            check.fail("texts", f"no listed file matches {pattern}")
    for path in paths:
        if not any(fnmatch.fnmatchcase(path, pattern) for pattern in c.TEXTS):
            continue
        saved = (run.pack / path).read_bytes().replace(b"\r\n", b"\n")
        if hashlib.sha256(saved).hexdigest() != run.files[path]["sha256"]:
            check.fail(path, "it is not the file the run wrote")
        text = SESSION.sub(c.CARD["title"], saved.decode("utf-8"))
        for pattern, what in PRIVATE:
            if found := pattern.search(text):
                check.fail(path, f"{what}: {found.group()!r}")
        if text.strip():  # an empty file would open as a blank page
            chosen[path] = text
    size = sum(len(text.encode()) for text in chosen.values())
    if size > MOST_TEXT:
        check.fail("texts", f"{size // 1024} KB, at most {MOST_TEXT // 1024}")
    return chosen


# ---- the two files --------------------------------------------------------------------------------


def build(c: ModuleType, run: Run, check: Check) -> tuple[Data, Data]:
    """card.json and recording.json, checked."""
    recording: Data = {
        "interview": interview(c, run, check),
        "brief": brief(c, run, check),
        "research": research(c, run, check),
        "plan": plan(c, run, check),
    }
    if hasattr(c, "FEATURES"):
        recording["releases"] = releases(c)
    recording["build"] = None
    recording["took"] = run.took()

    drawn = {s["id"]: s for s in c.SCREENS}
    if len(drawn) != len(c.SCREENS):
        check.fail("drawings", "two screens have the same id")
    for screen in [*recording["plan"]["screens"], *recording["brief"]["screens"]]:
        if screen.get("previewId", c.CARD["heroScreen"]) not in drawn:
            check.fail(f"screen {screen['id']}", f"no drawing {screen['previewId']!r}")

    def drawing(screens: list[Data]) -> Data:
        return {"preview": {**c.APP, "screens": screens}, "heroScreen": c.CARD["heroScreen"]}

    recording["drawing"] = drawing(c.SCREENS)
    first = [s for s in recording["plan"]["screens"] if s["release"] == "first"]
    card = {
        "slug": c.CARD["slug"],
        "title": c.CARD["title"],
        "about": c.CARD["about"],
        "idea": c.CARD["idea"],
        "size": c.CARD["size"],
        "counts": {
            "screens": len(first),
            "areas": len(recording["plan"]["areas"]),
            "roles": len(recording["plan"]["roles"]),
        },
        "keywords": c.CARD["keywords"],
        "origin": {"by": "agents", "on": c.CARD["on"], "note": c.CARD["note"]},
        "drawing": drawing([drawn[i] for i in c.CARD["screens"]]),
    }
    if len(c.CARD["screens"]) != 4 or not 14 <= len(c.CARD["keywords"]) <= 24:
        check.fail("card", "it needs 4 drawn screens and 14 to 24 keywords")
    check.words("card", card)
    check.words("recording", {k: v for k, v in recording.items() if k != "drawing"})
    return card, recording


# ---- writing --------------------------------------------------------------------------------------

WIDTH = 110  # biome.json, formatter.lineWidth


def columns(text: str) -> int:
    """How wide a line is on screen: marks that sit on another letter take no room."""
    return sum(
        0 if unicodedata.combining(ch) else 2 if unicodedata.east_asian_width(ch) in "WF" else 1
        for ch in text
    )


def as_json(value: Any, depth: int = 0, used: int = 0) -> str:
    """JSON the way the website's formatter writes it, so `pnpm format` changes nothing.

    Objects take a line per entry; a list of words or numbers stays on one line when it fits.
    `used`: columns taken by what stands before the value on its line, and the comma after it.
    """
    inner, outer = "  " * (depth + 1), "  " * depth
    if isinstance(value, dict) and value:
        lines: list[str] = []
        for i, (key, entry) in enumerate(value.items(), 1):
            before = f"{inner}{json.dumps(key, ensure_ascii=False)}: "
            comma = i < len(value)
            lines.append(before + as_json(entry, depth + 1, columns(before) + comma))
        return "{\n" + ",\n".join(lines) + f"\n{outer}}}"
    if isinstance(value, list) and value:
        simple = not any(isinstance(entry, dict | list) for entry in value)
        flat = "[" + ", ".join(json.dumps(entry, ensure_ascii=False) for entry in value) + "]"
        if simple and used + columns(flat) <= WIDTH:
            return flat
        lines = [inner + as_json(entry, depth + 1, len(inner) + 1) for entry in value]
        return "[\n" + ",\n".join(lines) + f"\n{outer}]"
    return json.dumps(value, ensure_ascii=False)


def show(card: Data, recording: Data) -> str:
    """Everything a visitor reads, short enough to read in one go."""
    out = [f"# {card['title']}: {card['about']} ({card['size']}, {card['counts']})", card["idea"]]
    talk = recording["interview"]
    out += ["", "## Understood"] + [
        f"- {u['label']}: {u['value']}" for u in talk["understood"]["items"]
    ]
    out += [f"  unclear: {', '.join(talk['understood']['unclear'])}", "", "## Questions"]
    for batch in talk["batches"]:
        for g in batch["groups"]:
            out.append(f"[{batch['id']}] {g['title']}")
            for card_ in g["cards"]:
                out += [f"  {card_['type']}: {card_['question']}", f"      why: {card_['why']}"]
                out += [
                    f"      ( ) {o['label']} | {o.get('description', '')}" for o in card_["options"]
                ]
                out += [f"      e.g. {e}" for e in card_.get("examples", [])]
                out.append(
                    f"      -> {json.dumps(talk['answers'][card_['id']], ensure_ascii=False)}"
                )
                out.append(f"      shows: {talk['sketches'].get(card_['id'])}")
    out += ["", "## So far"] + [
        f"- {r['label']}: {r['value']} [{r['after']}]" for r in talk["soFar"]
    ]
    brief_ = recording["brief"]
    out += ["", f"## Brief {brief_['counts']}", brief_["oneLine"]]
    for part in brief_["sections"]:
        out.append(f"[{part['title']}]")
        for row in part["rows"]:
            tail = "".join(
                f" | {k}: {row[k]}" for k in ("tag", "note", "quote", "cardId") if k in row
            )
            out.append(f"  {row['label']}: {row['value']} ({row['source']}){tail}")
    out += [
        f"  assumed{' *' if a['important'] else ''}: {a['text']} | {a['why']}"
        for a in brief_["assumptions"]
    ]
    out += [f"  open: {o['text']}" for o in brief_["open"]]
    out += [f"  look up: {o['text']}" for o in brief_["lookup"]]
    out += [f"  screen: {s['name']} | {s['purpose']} | {s['pattern']}" for s in brief_["screens"]]
    found = recording["research"]
    out += ["", f"## Research {found['counts']} {found['result']['seconds']} s"]
    out += [
        f"- {t['label']} [{t['helps']}] {t['state']} {t['filled']}/{t['needed']}"
        for t in found["topics"]
    ]
    out += [
        f"  {f['id']} {f['topicId']} {f['evidence']}: {f['label']} | {f['claim']} | {f['site']}"
        for f in found["facts"]
    ]
    out += [
        f"  {a['kind']} {a.get('topicId')}: {a['text']} | {a.get('site', '')}"
        for a in found["activities"]
    ]
    for change in found["result"]["changes"]:
        out.append(
            f"  {change['suggested'].upper()}: {change['text']} | {change['why']} | {change['factIds']}"
            f" {change.get('seen', '')}"
        )
    out += [f"  disagrees: {x['text']}" for x in found["result"]["conflicts"]]
    out += [f"  gap: {x['text']}" for x in found["result"]["gaps"]]
    plan_ = recording["plan"]
    out += ["", "## Plan", plan_["summary"]]
    out += [f"  role: {r['name']} | {r['goal']}" for r in plan_["roles"]]
    for a in plan_["areas"]:
        out.append(f"[{a['name']}] {a['purpose']} ({a['appId']}: {', '.join(a['roleIds'])})")
        for s in plan_["screens"]:
            if s["areaId"] != a["id"]:
                continue
            out.append(
                f"  {s['name']} | {s['purpose']} | {s['pattern']} {s['release']}"
                f" {s.get('previewId', '')}"
            )
            out += [
                f"      {p['importance']}: {p['name']}: {p['text']}" for p in s.get("parts", [])
            ]
            out += [f"      when {x['name']}: {x['text']}" for x in s.get("states", [])]
            if s.get("actions"):
                out.append(f"      can: {', '.join(s['actions'])}")
    for j in plan_["journeys"]:
        out.append(f"  journey {j['name']}: {' > '.join(x['text'] for x in j['steps'])}")
        out += [f"      if: {x}" for x in j.get("exceptions", [])]
    out += [
        f"  data {d['name']}: {d['plain']} | {d['fields']} | {d['states']}" for d in plan_["data"]
    ]
    out += [f"  access {a['areaId']}: {a['levels']}" for a in plan_["access"]]
    out += [f"  differs: {x}" for x in plan_["differences"]]
    out += [f"  confirm {x['about']}: {x['text']}" for x in plan_["confirm"]]
    out += [f"  risk ({x['level']}): {x['text']}" for x in plan_["risks"]]
    out += [f"  store {x['store']}: {x['text']} | {x['url']}" for x in plan_["storeRules"]]
    out += [f"  later: {x['name']} | {x['why']}" for x in plan_["later"]]
    out += [f"  added {x['id']}: {x['text']}" for x in plan_["added"]]
    out += [
        f"  look: {plan_['look']}",
        f"  check: {plan_['check']}",
        f"  files: {len(plan_['files'])}",
    ]
    return "\n".join(out)


def main_checkout() -> Path:
    """The main working copy, also when this file is in a linked worktree."""
    root = HERE.parents[4]
    git = root / ".git"
    if git.is_file():  # "gitdir: <main>/.git/worktrees/<name>"
        return Path(git.read_text(encoding="utf-8").removeprefix("gitdir:").strip()).parents[2]
    return root


def main() -> int:
    parser = argparse.ArgumentParser(description="Builds the recorded examples of the website.")
    parser.add_argument("slugs", nargs="*", metavar="slug", help="which examples (default: all)")
    parser.add_argument("--sources", type=Path, default=main_checkout(), help="where the runs are")
    parser.add_argument("--show", action="store_true", help="print what a visitor will read")
    given = parser.parse_args()
    if unknown := set(given.slugs) - EXAMPLES.keys():
        parser.error(f"no example called {', '.join(sorted(unknown))}")

    sys.dont_write_bytecode = True
    sys.path.insert(0, str(HERE))
    say = sys.stdout.write
    bad = False
    for name in given.slugs or EXAMPLES:
        curation = importlib.import_module(EXAMPLES[name])
        check = Check()
        run = Run(given.sources, curation.SOURCES)
        card, recording = build(curation, run, check)
        made = [("card.json", card), ("recording.json", recording)]
        if hasattr(curation, "TEXTS"):
            made.append(("files.json", texts(curation, run, recording["plan"]["files"], check)))
        if given.show:
            say(show(card, recording) + "\n")
        if check.problems:
            bad = True
            say(f"\n{name}: not written, {len(check.problems)} problems\n")
            say("".join(f"  {problem}\n" for problem in check.problems))
            continue
        folder = OUT / name
        folder.mkdir(parents=True, exist_ok=True)
        for file, value in made:
            text = as_json(value) + "\n"
            (folder / file).write_text(text, encoding="utf-8", newline="\n")
            say(f"{name}/{file}: {len(text.encode()) // 1024} KB\n")
    return 1 if bad else 0


if __name__ == "__main__":
    raise SystemExit(main())
