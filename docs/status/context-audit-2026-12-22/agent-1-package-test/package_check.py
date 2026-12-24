# ruff: noqa: T201
"""The ten checks, tried on the hand-written package: references, coverage, refused words, contrast, length."""

import re
import sys
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
t = Path(sys.argv[1]).read_text(encoding="utf-8")
parts = {int(m.group(1)): m.end() for m in re.finditer(r"^## (\d+)\. ", t, re.M)}
order = sorted(parts)
sec = {
    n: t[parts[n] : (parts[order[i + 1]] if i + 1 < len(order) else len(t))]
    for i, n in enumerate(order)
}
F = dict(re.findall(r"^\*\*(F\d\d) (.+?)\*\*", sec[4], re.M))
S = dict(re.findall(r"^\*\*(S\d\d) (.+?)\*\*", sec[12], re.M))
R = set(re.findall(r"^\| (R\d\d) ", sec[7], re.M))
U = set(re.findall(r"^\| (U\d\d) ", sec[14], re.M))
M = set(re.findall(r"^\| (M\d) ", sec[8], re.M))
T = set(re.findall(r"^\| (T\d+) ", sec[9], re.M))
L = set(re.findall(r"^\| (L\d) ", sec[13], re.M))
P = set(re.findall(r"^\*\*(P\d) ", sec[6], re.M))
print(
    "features",
    len(F),
    "screens",
    len(S),
    "rules",
    len(R),
    "paths",
    len(P),
    "messages",
    len(M),
    "things",
    len(T),
    "look up",
    len(L),
    "user lines",
    len(U),
)


def expand(s):
    out = set(re.findall(r"\b([FSRUMTLP]\d+)\b", s))
    for a, x, y in re.findall(r"\b([FSRT])(\d+) to \1(\d+)\b", s):
        out |= {f"{a}{i:02d}" for i in range(int(x), int(y) + 1)}
    return out


known = set(F) | set(S) | R | U | M | T | L | P
print("unknown references:", sorted(x for x in expand(t) if x not in known))
blocks = {}
for m in re.finditer(r"^\*\*(S\d\d) .+?(?=^\*\*S\d\d |^### |\Z)", sec[12], re.M | re.S):
    blocks[m.group(1)] = m.group(0)
fb = {
    m.group(1): m.group(0)
    for m in re.finditer(r"^\*\*(F\d\d) .+?(?=^\*\*F\d\d |^### |\Z)", sec[4], re.M | re.S)
}
head = {s: expand(b.split("\n")[0]) for s, b in blocks.items()}
print("features on no screen sheet:", [f for f in F if not any(f in h for h in head.values())])
print("screens without a feature:", [s for s in S if not any(x[0] == "F" for x in head[s])])
rule_screens = {
    m.group(1): expand(m.group(2))
    for m in re.finditer(r"^\| (R\d\d) .*\| ([^|]+) \|$", sec[7], re.M)
}
bad = [(r, s) for r, ss in rule_screens.items() for s in ss if s in blocks and r not in head[s]]
print("rule says screen, screen does not say rule:", bad)
back = [(s, r) for s, h in head.items() for r in h if r in R and s not in rule_screens[r]]
print("screen says rule, rule does not say screen:", back)
fs = [
    (f, s)
    for f, b in fb.items()
    for s in expand(b.split("\n")[0])
    if s in blocks and f not in head[s]
]
print("feature says screen, screen does not say feature:", fs)
print(
    "user lines used outside part 14:",
    sorted(U - expand("".join(v for k, v in sec.items() if k != 14))) or "all",
)
print("screens on no path:", [s for s in S if s not in expand(sec[6])])
nav = {
    s
    for s in S
    if sum(s in expand(b) for k, b in blocks.items() if k != s) == 0 and s not in expand(sec[8])
}
print("screens nobody leads to:", nav)
for w in ("comment", "video", "map", "verified", "price", "voice"):
    hits = [
        (k, len(re.findall(w, sec[k], re.I))) for k in (4, 6, 8, 12) if re.search(w, sec[k], re.I)
    ]
    print("refused or later word", w, hits)


def lum(h):
    c = [int(h[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    c = [x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]


def con(a, b):
    x, y = sorted((lum(a), lum(b)), reverse=True)
    return round((x + 0.05) / (y + 0.05), 1)


for a, b, n in (
    ("#22301F", "#FAF6EE", "text"),
    ("#5A6656", "#FAF6EE", "quiet"),
    ("#FFFFFF", "#2F5D46", "on pine"),
    ("#FFFFFF", "#A8481F", "on clay"),
    ("#2F5D46", "#FAF6EE", "pine on ground"),
    ("#A8481F", "#FAF6EE", "clay on ground"),
):
    print("contrast", n, con(a, b))
w = {k: len(re.sub(r"[|*#]", " ", v).split()) for k, v in sec.items()}
print(
    "words",
    sum(w.values()),
    "pages at 450:",
    round(sum(w.values()) / 450, 1),
    "characters",
    len(t),
    w,
)
print(
    "words per feature",
    round(sum(len(b.split()) for b in fb.values()) / len(fb)),
    "per screen",
    round(sum(len(b.split()) for b in blocks.values()) / len(blocks)),
)
g = len(re.findall(r"\*guess\*", t))
u = len(re.findall(r"\*usual", t))
print("marks: guess", g, "usual", u, "said", len(re.findall(r"\bU\d\d\b", t)))
