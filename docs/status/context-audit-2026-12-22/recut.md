# Cut a pack for parallel workers, and count what is not said

Added 2026-12-24. Plain code, no model call, no network, a few seconds. It takes the **same facts** of a finished pack and writes them another way: one global sheet per app and one packet per screen. Nothing is added. Where a fact is missing it writes `NOT STATED`, so it is also a measuring stick. It is a prototype of the cut that [CONTEXT-MAP.md](../../frontend-engine/CONTEXT-MAP.md) proposes (section 8, finding PCK-15), not product code.

## 1. Run it

Save the two scripts below to temporary files and run from the repository root:

```
uv run python <recut.py> docs/spec-agent/outputs/stand-in-2026-12-23/run_01MAGWXW3EPPG7BBG06Y9BDR4R <out>/B-small
uv run python <recut.py> docs/spec-agent/outputs/stand-in-2026-12-23/run_01MAH07EBM5T12P83XKXMD44XS <out>/B-medium
uv run python <gaps.py> <out>
```

## 2. Values on 2026-12-24

Tokens are characters divided by 3. Today's numbers come from the pack's own build plan, without the 4,000 it reserves for the builder's instructions. A task today holds 1 to 10 screens, so old and new are compared task by task, with the same screens.

| Measure | Small (16 screens) | Medium (58) |
| --- | --- | --- |
| Screen tasks today, middle / largest | 14,845 / 20,856 | 23,007 / 28,727 |
| The same tasks in the new form, middle / largest | 8,532 / 8,610 | 11,725 / 15,668 |
| All of them together, today / new | 63,532 / 33,666 | 740,312 / 395,399 |
| Global sheet per app | 5,654 | 10,494, 9,812, 8,800 |
| Screen packet, middle / largest | 620 / 1,905 | 1,122 / 2,353 |
| One worker for one single screen, middle / largest | 6,274 / 7,559 | 10,824 / 12,847 |
| The whole app with one worker per single screen | 101,514 | 820,835 |
| `NOT STATED` marks / screens that have one | 29 / 14 | 207 / 56 |
| Screens where the call that loads the data is not said | 8 | 45 |
| Values a button sends: all / without a source | 23 / 10 | 186 / 121 |
| Ids in the address of a call without a source | 4 | 14 |
| Lists in answers whose items are not described | 0 | 9 |
| Screens that name no button that opens them, start screens included | 6 | 16 |
| Buttons without any effect | 1 | 2 |
| Status moves without a call or a person | 4 of 8 | 11 of 48 |
| Things that do not say whose records a person sees | 4 | 13 |

**Limits.** "Without a source" is judged by name: a value counts as explained only when an input or a route parameter has the same name. Some could be worked out by a person; the point is that nothing says so. Rules are linked to a screen only through shared evidence ids, which finds a link for 0 of 23 and 29 of 77 rules.

**Who could fill the missing sources** (sorted by rough rules, an estimate): of the 10 / 121 values, plain code could fill 6 / 45 (the record of the route or of the touched row, the signed-in person, a record chosen on an earlier screen, values only the server may set). 0 / 35 are optional fields that no screen asks for: drop them from the call or ask for them. 4 / 41 need a written answer, by the screen call of Spec or by the person.

**A whole path in one hand** (2026-12-24): the global sheet plus the packets of all screens a path names. Small: 4 paths of 1 to 3 screens, middle 8,532, largest 8,610. Medium: 16 paths of 2 to 7 screens, middle 14,914, largest 19,965 ("Book a service"). 8 of 16 and 46 of 58 screens are on at least one path.

## 3. recut.py

```python
"""Divides the SAME facts of a finished pack in another way: one global sheet per app and one packet per screen.

Plain code only, nothing is added: where a fact is not in the pack, the packet says "NOT STATED".
Usage: python -I recut.py <run folder> <out folder>
"""
import json
import re
import statistics as st
import sys
from pathlib import Path

run, out = Path(sys.argv[1]), Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
g = json.loads((run / "graph.json").read_text(encoding="utf-8"))
S, E, O, R, F, ST, RL, APPS, MODS = (g[k] for k in ("screens", "entities", "operations", "rules", "flows", "stories", "roles", "apps", "modules"))
copy = g["locale_copy"].get("en") or next(iter(g["locale_copy"].values()))
agents = (run / "pack/AGENTS.md").read_text(encoding="utf-8")


def tok(text):
    return len(text) // 3


def app_of_role(role):
    home = RL[role]["home_screen"]
    return S[home]["app_id"] if home in S else None


def refs(x, prefix):
    return {p["ref"] for p in x["provenance"] if p["ref"].startswith(prefix)} | {p["quote_id"] for p in x["provenance"] if p["quote_id"] and p["quote_id"].startswith(prefix)}


def label(ref):
    ent, _, field = ref.partition(".")
    return f"{E[ent]['name']}.{field}" if ent in E else ref


def ftype(f):
    t = f["type"]
    if f["enum_values"]:
        t += " (" + ", ".join(f["enum_values"]) + ")"
    if f["ref_entity"] and f["ref_entity"] in E:
        t = f"id of {E[f['ref_entity']]['name']}"
    if f["constraint"]:
        t += f" [{f['constraint']}]"
    return t


def said(screen, key):
    return copy.get(f"{screen.lower().replace('-', '_')}.{key}", key.replace("_", " "))


def rule_line(r):
    cond = f" (when: {r['condition']})" if r["condition"] else ""
    return f"- {r['id']}: {r['statement']}{cond}"


def rules_of(sid):
    s = S[sid]
    feats = refs(s, "FTR") | {f for x in s["stories"] if x in ST for f in ST[x]["feature_ids"]}
    facts = {x for f in feats if f in g["features"] for x in refs(g["features"][f], "FCT")}
    return [k for k, r in R.items() if refs(r, "FTR") & feats or refs(r, "FCT") & facts]


def screens_of(app):
    return [k for k, s in S.items() if app in s["app_ids"] or s["app_id"] == app]


def global_sheet(app):
    mine = screens_of(app)
    roles = [r for r in RL if app_of_role(r) == app] or list(RL)
    ents = sorted({b.partition(".")[0] for k in mine for x in S[k]["regions"] for b in x["bind"]} | {O[e["target"]]["entity"] for k in mine for a in S[k]["actions"] for e in a["effect"] if e["verb"] == "call" and e["target"] in O and O[e["target"]]["entity"]})
    ents = [e for e in ents if e in E]
    keep = [x for x in agents.strip().split("\n") if not re.search(r"prefix\.bundle|A card may name|^Recipes|^All at once|^# AGENTS", x)]
    L = [f"# GLOBAL SHEET: {APPS[app]['name']}", "", *keep, "", "## People"]
    for r in roles:
        L.append(f"- {RL[r]['name']} ({r}): {RL[r]['goal']} First screen after sign-in: {S[RL[r]['home_screen']]['name']} ({RL[r]['home_screen']}).")
    L += ["", "## Screens and routes of this app"]
    for k in mine:
        s = S[k]
        L.append(f"- {k} {s['name']}: {s['route']['path']}" + (f" (needs {', '.join(p['name'] for p in s['route']['params'])})" if s["route"]["params"] else ""))
    L += ["", "## Things and their words"]
    for e in ents:
        x = E[e]
        L.append(f"### {x['name']} ({e})")
        L.append("; ".join(f"{f['key']}: {ftype(f)}" + (" (server writes)" if f["writer"] == "server" else "") for f in x["fields"]))
        states = x.get("lifecycle") or x.get("states") or {}
        moves = states.get("transitions", []) if isinstance(states, dict) else []
        for t in moves:
            L.append(f"- status {t['from_state']} -> {t['to_state']}: by {', '.join(RL[r]['name'] for r in t.get('roles', []) if r in RL) or 'NOT STATED'}, on {t.get('on') or 'NOT STATED'}")
        L.append("access: " + "; ".join(f"{RL[a['role_id']]['name']} {'/'.join(a['actions'])}" for a in x["access"] if a["role_id"] in roles) + ". Whose records: NOT STATED")
    L += ["", "## API", "Lists answer items + next_cursor; ask with cursor and limit (25, at most 100). A create or a money call sends an Idempotency-Key header. A change sends If-Match with the last ETag."]
    for o in O.values():
        if o["kind"] == "standard":
            L.append(f"- {o['method']} {o['path']}({', '.join(f['key'] for f in o['request'])}) -> ({', '.join(f['key'] for f in o['response'])}); errors: {', '.join(e['code'] for e in o['errors'])}")
    L += ["", "## Rules for more than one screen"]
    linked = {r for k in mine for r in rules_of(k)}
    mods = set(APPS[app]["module_ids"])
    L += [rule_line(r) for k, r in R.items() if k not in linked and r["module_id"] in mods]
    L += ["", "## Behaviour everywhere"]
    L += [f"- {b['category']}: {b['text']}" for b in g["behaviors"].values()]
    d = next(iter(g["directions"].values()))
    L += ["", "## Look: a starting theme, yours to extend", (run / "pack/global/design-direction.md").read_text(encoding="utf-8").strip()]
    t = json.loads((run / "pack/global/tokens.dtcg.json").read_text(encoding="utf-8"))
    light = t["color"]["light"]
    L.append("light colours: " + ", ".join(f"{k} {v['$value']}" for k, v in light.items()))
    dark = t["color"]["dark"]
    L.append("dark colours: " + ", ".join(f"{k} {v['$value']}" for k, v in dark.items()))
    rest = {k: v for k, v in t.items() if not k.startswith("$") and k != "color"}
    L.append("type, space, shape, motion: " + re.sub(r'"\$(type|value)":', lambda m: '' if m[1] == 'value' else '"type":', json.dumps(rest, ensure_ascii=False, separators=(",", ":"))))
    return "\n".join(L) + "\n"


def operation_block(o, s):
    have = {i["key"] for i in s["inputs"]}
    params = {p["name"] for p in s["route"]["params"]}
    L = [f"{o['method']} {o['path']} ({o['name']})"]
    for p in re.findall(r"\{(\w+)\}", o["path"]):
        src = next((f"route {x}" for x in params if x == p or x.endswith("_" + p)), "NOT STATED")
        L.append(f"  - path {p}: from {src}")
    for f in o["request"]:
        src = "input on this screen" if f["key"] in have else "route" if f["key"] in params else "NOT STATED"
        L.append(f"  - send {f['key']}: {ftype(f)}{'' if f['required'] else ', optional'}; comes from: {src}")
    if o["response"]:
        L.append("  - answers: " + ", ".join(f["key"] + (" (items NOT STATED)" if f["type"] == "list" else "") for f in o["response"]))
    return L


def packet(sid):
    s = S[sid]
    came = [f"{S[r.partition('.')[0]]['name']} ({r.partition('.')[0]}), button \"{said(r.partition('.')[0], r.partition('.')[2])}\"" for r in s["reached_from"] if r.partition(".")[0] in S]
    L = [f"# SCREEN {sid}: {s['name']}", "", f"Job: {s['purpose']}", f"Type: {s['screen_type']}. Who: {', '.join(RL[r]['name'] for r in s['role_ids'])}.", f"Route: {s['route']['path']}" + (f" with {', '.join(p['name'] for p in s['route']['params'])}" if s["route"]["params"] else ", no parameters"), "Opened from: " + ("; ".join(came) or "NOT STATED")]
    if s["role_conditions"]:
        L.append("Differences by role: " + s["role_conditions"])
    for f in F.values():
        for x in f["stages"]:
            if sid in x["screen_ids"] and f["primary"]:
                L.append(f"In the journey \"{f['name']}\", step {x['n']}: {x['goal']}. Worry: {x['pain']}")
    L += ["", "## What it shows"]
    for x in s["regions"]:
        L.append(f"- {x['key']} ({x['shape']}, {x['importance']}): {x['what']}" + (f". Fields: {', '.join(label(b) for b in x['bind'])}" if x["bind"] else ""))
    ents = {b.partition(".")[0] for x in s["regions"] for b in x["bind"]}
    called = [O[e["target"]] for a in s["actions"] for e in a["effect"] if e["verb"] == "call" and e["target"] in O]
    reads = [o for o in O.values() if o["method"] == "GET" and o["entity"] in ents and o["kind"] == "crud"]
    if reads:
        L.append("Calls that can load it (which one: NOT STATED): " + "; ".join(f"{o['method']} {o['path']}" for o in reads))
    if s["inputs"]:
        L += ["", "## What the person gives"]
        L += [f"- {said(sid, i['key'])} ({i['key']}): {i['type']}{'' if i['required'] else ', optional'}{', ' + i['constraint'] if i['constraint'] else ''}" for i in s["inputs"]]
    L += ["", "## Buttons"]
    for a in s["actions"]:
        eff = []
        for e in a["effect"]:
            eff.append(f"call {O[e['target']]['method']} {O[e['target']]['path']}" if e["verb"] == "call" and e["target"] in O else f"open {S[e['target']]['name']} {S[e['target']]['route']['path']}" if e["target"] in S else e["verb"] + (f" {e['target']}" if e["target"] else ""))
        L.append(f"- \"{said(sid, a['key'])}\" ({a['importance']}): {a['what']}." + (f" Only when {a['precondition']}." if a["precondition"] else "") + f" Then: {', then '.join(eff) or 'NOT STATED'}." + (f" Can fail with: {', '.join(e if isinstance(e, str) else e['code'] for e in a['errors'])}." if a["errors"] else ""))
    if called:
        L += ["", "## The calls, field by field"]
        seen = set()
        for o in called:
            if o["id"] not in seen:
                seen.add(o["id"])
                L += operation_block(o, s)
                L.append("  - errors: " + ", ".join(f"{e['code']} -> {e['recovery']}" for e in o["errors"]))
    special = [x for x in s["states"] if x["kind"].startswith("domain:") and x.get("origin") != "library"]
    if special:
        L += ["", "## States special to this screen"] + [f"- {x['kind']}: {x['message']}" for x in special]
    rl = rules_of(sid)
    if rl:
        L += ["", "## Rules that apply"] + [rule_line(R[r]) for r in rl]
    own = [a for a in s["acceptance"] if s["name"] not in a.get("when", "") + a.get("given", "") and "typical data" not in a.get("given", "") and "the server fails" not in a.get("given", "") and "no network" not in a.get("given", "") and "sends the same thing twice" not in a.get("given", "")]
    done = [f"- given {a['given']}, when {a['when']}, then {a['then']}" for x in s["stories"] if x in ST for a in ST[x]["acceptance"]] + [f"- given {a['given']}, when {a['when']}, then {a['then']}" for a in own]
    if done:
        L += ["", "## Done when"] + done
    if s["accessibility"]:
        L.append("Accessibility: " + s["accessibility"])
    if s["confirm"]:
        L += ["", "## Still open"] + [f"- {c}" for c in s["confirm"]]
    if s["could"]:
        L += ["", "## Ideas, free to ignore"] + [f"- when {c['when']}: {c['effect']}" for c in s["could"]]
    return "\n".join(L) + "\n"


for app in APPS:
    (out / f"GLOBAL-{app}.md").write_text(global_sheet(app), encoding="utf-8")
sizes = {}
for sid in S:
    p = packet(sid)
    (out / f"{sid}.md").write_text(p, encoding="utf-8")
    sizes[sid] = tok(p)
plan = json.loads((run / "pack/build/build-plan.json").read_text(encoding="utf-8"))["tasks"]
today = [t["read_tokens"]["total"] for t in plan if t["wave"] != "W0"]
gs = {a: tok(global_sheet(a)) for a in APPS}
v = sorted(sizes.values())
print("today: screen tasks", len(today), "median", st.median(today), "max", max(today))
print("new: global sheet per app", gs)
print("new: screen packet median", st.median(v), "90th", v[int(len(v) * 0.9)], "max", v[-1], [k for k, n in sizes.items() if n == v[-1]])
print("new: one worker, one screen: median", int(st.median(v) + st.mean(gs.values())), "max", max(v) + max(gs.values()))
per_app = [len(screens_of(a)) for a in APPS]
print("whole app read once per screen: today sum", sum(today), "| new sum", sum(gs[a] + sizes[k] for a in APPS for k in screens_of(a)))
print("NOT STATED marks in the packets:", sum((out / f"{k}.md").read_text(encoding="utf-8").count("NOT STATED") for k in S), "on", sum("NOT STATED" in (out / f"{k}.md").read_text(encoding="utf-8") for k in S), "of", len(S), "screens")
```

## 4. gaps.py

```python
import re,sys
from pathlib import Path
for name in ('B-small','B-medium'):
    d=Path(sys.argv[1])/name
    files=sorted(d.glob('SCR-*.md'))
    kinds={'which call loads the data':r'which one: NOT STATED','where a value sent to the server comes from':r'comes from: NOT STATED','where the id in the address of a call comes from':r'path \w+: from NOT STATED','what the items of an answer are':r'items NOT STATED','no button leads to the screen':r'Opened from: NOT STATED','a button with no effect':r'Then: NOT STATED'}
    print('==',name,len(files),'screens')
    for k,p in kinds.items():
        n=[len(re.findall(p,f.read_text(encoding='utf-8'))) for f in files]
        print(f'  {k}: {sum(n)} times on {sum(x>0 for x in n)} screens')
    sent=sum(len(re.findall(r'^  - send ',f.read_text(encoding='utf-8'),re.M)) for f in files)
    req=sum(len(re.findall(r'^  - send (?!.*optional).*NOT STATED',f.read_text(encoding='utf-8'),re.M)) for f in files)
    clean=[f.stem for f in files if 'NOT STATED' not in f.read_text(encoding='utf-8')]
    print('  values sent in all',sent,'| required ones without a source',req,'| screens with nothing missing by this check',clean)
    g=[f.read_text(encoding='utf-8') for f in d.glob('GLOBAL-*.md')]
    print('  global: status moves with no call or no person', sum(len(re.findall(r'^- status .*NOT STATED',t,re.M)) for t in g[:1]), 'of', sum(len(re.findall(r'^- status ',t,re.M)) for t in g[:1]), '| things with "whose records" not said', sum(t.count('Whose records: NOT STATED') for t in g[:1]))
```
