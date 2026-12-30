#!/usr/bin/env bash
# The three harnesses agent 5 was studied from, at the commits the study cites, into harness-references/
# (never in git). Read only: docs/harness-study/sources/code.md. Safe to run again.
#   bash scripts/fetch-references.sh                      all three, whole
#   bash scripts/fetch-references.sh file pi <path>       one file, when a whole copy cannot be fetched
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p harness-references

repo_of() { # name -> "owner/repo commit"
  case "$1" in
    pi) echo "earendil-works/pi 99807607b652a36197568751315ed14405b5c9d4" ;;
    cline) echo "cline/cline 9989d14323e87ca176c90916100e9437751b9129" ;;
    openhands-sdk) echo "OpenHands/software-agent-sdk a0ff958f9174a54133fcf6d9684913f7809cb5cf" ;;
    *) echo "fetch-references: unknown harness '$1' (pi, cline, openhands-sdk)" >&2; return 1 ;;
  esac
}

if [ "${1:-}" = "file" ]; then
  [ "$#" -eq 3 ] || { echo "usage: fetch-references.sh file <pi|cline|openhands-sdk> <path>" >&2; exit 2; }
  spec="$(repo_of "$2")"
  case "$3" in /* | *..*) echo "fetch-references: give a path inside the repository" >&2; exit 2 ;; esac
  out="harness-references/$2/$3"
  mkdir -p "$(dirname "$out")"
  curl -fsS --retry 2 -o "$out" "https://raw.githubusercontent.com/${spec% *}/${spec#* }/$3"
  echo "$out"
  exit
fi

failed=0
for name in pi cline openhands-sdk; do
  spec="$(repo_of "$name")"
  url="https://github.com/${spec% *}.git"
  commit="${spec#* }"
  dir="harness-references/$name"
  force=""
  if [ -d "$dir/.git" ]; then
    if [ "$(git -C "$dir" rev-parse HEAD 2>/dev/null || true)" = "$commit" ]; then
      echo "fetch-references: $name is already there"
      continue
    fi
  else
    force="--force" # single files fetched earlier may be in the way
  fi
  git init -q "$dir"
  git -C "$dir" remote get-url origin >/dev/null 2>&1 || git -C "$dir" remote add origin "$url"
  # shellcheck disable=SC2086
  if git -C "$dir" fetch -q --depth 1 origin "$commit" && git -C "$dir" checkout -q $force FETCH_HEAD; then
    echo "fetch-references: $name at ${commit:0:7}"
  else
    echo "fetch-references: $name could not be fetched from $url" >&2
    failed=1
  fi
done

if [ "$failed" -ne 0 ]; then
  echo "fetch-references: take single files instead: bash scripts/fetch-references.sh file <name> <path>" >&2
  echo "fetch-references: which files matter is in docs/harness-study/analysis/ (blueprint.md first)" >&2
fi
exit "$failed"
