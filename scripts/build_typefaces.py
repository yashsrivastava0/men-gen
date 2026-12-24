"""Refresh the facts of ``packages/spec-core/src/mde_spec_core/data/fonts/typefaces.yaml``.

    uv run python scripts/build_typefaces.py            # read the sources, write the file again
    uv run python scripts/build_typefaces.py --check    # read the sources, say what would change, write nothing

Two columns are written by hand in that file and stay: ``character`` and ``used_very_often``. Everything else comes from the
sources: licence, scripts and weights from ``METADATA.pb`` of the Google Fonts repository; whether an app can install the
family from the npm registry (``@expo-google-fonts/<name>``). To add a family, add its name with the two hand columns and
run this. A family that has no free licence or no package stops the script with its name: take it out by hand.

Few requests at once, a plain client name, nothing about the user or the project in them.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from typing import Any

import yaml

from mde_spec_core.book.typefaces import PATH, package_of

FONTS = "https://raw.githubusercontent.com/google/fonts/main/{licence}/{folder}/METADATA.pb"
NPM = "https://registry.npmjs.org/{package}"
LICENCES = {"ofl": "OFL-1.1", "apache": "Apache-2.0", "ufl": "UFL-1.0"}
AT_ONCE, TRIES = 4, 3
KINDS = {
    "SERIF": "serif",
    "SANS_SERIF": "sans",
    "DISPLAY": "display",
    "HANDWRITING": "handwriting",
    "MONOSPACE": "mono",
}
HEADER = """\
# Free typefaces an app can use: 100 to 150 families of very different character, some for every script the languages need.
# scripts/build_typefaces.py reads licence, scripts and weights from the Google Fonts repository (METADATA.pb) and checks
# that the package @expo-google-fonts/<name> exists on npm. `character` and `used_very_often` are written by hand and stay.
# `used_very_often`: people have seen it in a great many apps, so it gives an app no face of its own.
# There is no column that says for which kind of app a typeface is good: the look decides that, never this list.
# Kinds and names of scripts are those of the typeface list of agent 2; `codes` ties them to ISO 15924 (data/languages.yaml).
"""


def fetch(url: str) -> str | None:
    """The text of a page, or None when it does not exist."""
    request = urllib.request.Request(  # noqa: S310  (only the two https addresses above)
        url, headers={"User-Agent": "typeface-list/1.0"}
    )
    for attempt in range(1, TRIES + 1):
        try:
            with urllib.request.urlopen(request, timeout=30) as answer:  # noqa: S310
                return answer.read().decode("utf-8")
        except urllib.error.HTTPError as exc:
            if exc.code == 404:
                return None
            if attempt == TRIES:
                raise
        except (urllib.error.URLError, TimeoutError):
            if attempt == TRIES:
                raise
        time.sleep(2.0 * attempt)
    return None


def read_metadata(text: str, subsets: dict[str, str]) -> dict[str, Any]:
    """Kind, scripts, weights and italic of one ``METADATA.pb``. A font with a weight axis has every step of 100 in it."""
    upright = {
        int(m[1])
        for block in re.findall(r"fonts \{(.*?)\n\}", text, re.S)
        if 'style: "normal"' in block and (m := re.search(r"weight: (\d+)", block))
    }
    for block in re.findall(r"axes \{(.*?)\n\}", text, re.S):
        if 'tag: "wght"' in block:
            low, high = (
                float(m[1]) if (m := re.search(rf"{end}_value: ([\d.]+)", block)) else 400.0
                for end in ("min", "max")
            )
            upright |= {w for w in range(100, 1000, 100) if low <= w <= high}
    given = re.findall(r'^subsets: "([\w-]+)"', text, re.M)
    kind = re.search(r'^category: "(\w+)"', text, re.M)
    # some files name only the shape of the strokes
    stroke = re.search(r'^stroke: "(\w+)"', text, re.M)
    named = (kind or stroke)[1] if (kind or stroke) else ""  # type: ignore[index]
    return {
        "kind": KINDS.get(named, "sans"),
        "scripts": [name for subset, name in subsets.items() if subset in given],
        "weights": sorted(upright),
        "italic": 'style: "italic"' in text,
    }


def facts(name: str, subsets: dict[str, str]) -> dict[str, Any]:
    folder = re.sub(r"[^a-z0-9]", "", name.lower())
    for licence, title in LICENCES.items():
        text = fetch(FONTS.format(licence=licence, folder=folder))
        if text is None:
            continue
        package = fetch(NPM.format(package=package_of(name).replace("/", "%2F")))
        if package is None or json.loads(package).get("name") != package_of(name):
            raise SystemExit(f"{name}: there is no package {package_of(name)}")
        return {**read_metadata(text, subsets), "licence": title}
    raise SystemExit(f"{name}: not in the Google Fonts repository")


def row(name: str, x: dict[str, Any]) -> str:
    def words(items: list[Any]) -> str:
        return "[" + ", ".join(json.dumps(i) if " " in str(i) else str(i) for i in items) + "]"

    return (
        f"  {json.dumps(name)}:\n"
        f"    {{kind: {x['kind']}, weights: {words(x['weights'])}, italic: {str(x['italic']).lower()}, "
        f"licence: {x['licence']}, used_very_often: {str(x['used_very_often']).lower()},\n"
        f"     scripts: {words(x['scripts'])},\n"
        f"     character: {json.dumps(x['character'], ensure_ascii=False)}}}\n"
    )


def printed(data: dict[str, Any]) -> str:
    out = [HEADER, f"version: {data['version']}\n", f'checked_on: "{data["checked_on"]}"\n']
    out.append(
        "\n# name of the script: the subset of Google Fonts it comes from, and its codes\nscripts:\n"
    )
    for name, x in data["scripts"].items():
        out.append(
            f"  {json.dumps(name)}: {{subset: {x['subset']}, codes: [{', '.join(x['codes'])}]}}\n"
        )
    out.append(
        "\n# languages in Latin letters whose signs are all in the plain Latin set; all others need Latin extended\n"
    )
    out.append(f"plain_latin: [{', '.join(json.dumps(x) for x in data['plain_latin'])}]\n")
    out.append(f"\ntypefaces:  # {len(data['typefaces'])}\n")
    out += [row(name, data["typefaces"][name]) for name in sorted(data["typefaces"], key=str.lower)]
    return "".join(out)


def main() -> int:
    parser = argparse.ArgumentParser(description=(__doc__ or "").splitlines()[0])
    parser.add_argument("--check", action="store_true", help="write nothing, say what differs")
    asked = parser.parse_args()
    data = yaml.safe_load(PATH.read_text(encoding="utf-8"))
    subsets = {x["subset"]: name for name, x in data["scripts"].items()}
    names = list(data["typefaces"])
    with ThreadPoolExecutor(AT_ONCE) as pool:
        found = dict(zip(names, pool.map(lambda n: facts(n, subsets), names), strict=True))
    changed = []
    for name, x in found.items():
        old = data["typefaces"][name]
        if any(old.get(k) != v for k, v in x.items()):
            changed.append(name)
        data["typefaces"][name] = {**old, **x}
    if changed:
        data["checked_on"] = datetime.now(UTC).date().isoformat()
    text = printed(data)
    print(f"{len(names)} families, {len(changed)} with new facts: {', '.join(changed[:20])}")
    if asked.check:
        return 1 if text != PATH.read_text(encoding="utf-8") else 0
    PATH.write_text(text, encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
