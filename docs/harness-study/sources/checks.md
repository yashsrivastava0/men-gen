# Checks run in the chat, with their scripts

Kept so that they can be run again. Run them from the repository root.

## bookhash.py

Recomputes the fingerprint of the two sample books. Result on 2026-12-27: **both differ from the `package_hash` they state** (first book: computed `649f898b…`, stated `808abd99…`; second: computed `13f59cbb…`, stated `e6a9b22b…`). The same at commit `56277a5e`. Cause not known.

```python
import json, hashlib, pathlib
def canon(v): return json.dumps(v, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
def norm(t):
    l=[x.rstrip() for x in t.replace("\r\n","\n").replace("\r","\n").split("\n")]
    while l and l[-1]=="": l.pop()
    return "\n".join(l)+"\n"
base=pathlib.Path("docs/spec-agent/outputs/stand-in-2026-12-25")
for run in sorted(base.glob("run_*")):
    rec=json.loads((run/"run.json").read_text())
    root=run/"book"
    files={p.relative_to(root).as_posix(): p.read_bytes().decode("utf-8") for p in root.rglob("*") if p.is_file()}
    h=hashlib.sha256(norm(canon(dict(sorted(files.items())))).encode()).hexdigest()
    print(run.name[:12], len(files), "files")
    print("  computed    ", h[:16])
    print("  package_hash", str(rec.get("package_hash"))[:16], "(final print, after the look)")
    print("  approved    ", str(rec.get("approved_hash"))[:16], "(print before the look was chosen)")
```

## linkcheck.py

Checks relative links and heading anchors of the harness pages (written for the folders as they were before the move). Result before the move: 235 links, none broken.

```python
import pathlib, re, collections, sys
root = pathlib.Path("docs/frontend-engine")
files = sorted((root/"harness-design").glob("*.md")) + sorted((root/"harness-study").glob("*.md"))
def slugs(p):
    seen = collections.Counter(); out=set(); code=False
    for line in p.read_text().splitlines():
        if line.startswith("```"): code = not code; continue
        m = re.match(r"^(#{1,6})\s+(.*)", line)
        if code or not m: continue
        t = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", m.group(2))
        t = t.strip().lower().replace("`","")
        s = re.sub(r"[^\w\- ]", "", t).replace(" ", "-")
        n = seen[s]; seen[s]+=1
        out.add(s if n==0 else f"{s}-{n}")
    return out
cache={}; bad=[]; n=0
for p in files:
    code=False
    for i,line in enumerate(p.read_text().splitlines(),1):
        if line.startswith("```"): code = not code; continue
        if code: continue
        for m in re.finditer(r"\]\(([^)\s]+)\)", re.sub(r"`[^`]*`","",line)):
            u=m.group(1)
            if re.match(r"^(https?:|mailto:)",u): continue
            n+=1
            path,_,frag = u.partition("#")
            t = (p.parent/path).resolve() if path else p.resolve()
            if not t.exists(): bad.append((str(p),i,u,"no file")); continue
            if frag and t.suffix==".md":
                cache.setdefault(t, slugs(t))
                if frag not in cache[t]: bad.append((str(p),i,u,"no anchor"))
print(n,"links checked,",len(bad),"bad")
for b in bad: print(*b)
```

