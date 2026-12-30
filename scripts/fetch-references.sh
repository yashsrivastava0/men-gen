#!/usr/bin/env bash
# Fetch the three harnesses agent 5 was studied from, at the commits the study cites, into
# harness-references/ (never in git). Safe to run again. Read only: docs/harness-study/sources/code.md.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p harness-references
failed=0

fetch() { # name url commit
  local dir="harness-references/$1"
  if [ -d "$dir/.git" ] && [ "$(git -C "$dir" rev-parse HEAD 2>/dev/null || true)" = "$3" ]; then
    echo "fetch-references: $1 is already there"
    return
  fi
  git init -q "$dir"
  git -C "$dir" remote get-url origin >/dev/null 2>&1 || git -C "$dir" remote add origin "$2"
  if git -C "$dir" fetch -q --depth 1 origin "$3" && git -C "$dir" checkout -q FETCH_HEAD; then
    echo "fetch-references: $1 at ${3:0:7}"
  else
    echo "fetch-references: $1 could not be fetched from $2" >&2
    failed=1
  fi
}

fetch pi https://github.com/earendil-works/pi.git 99807607b652a36197568751315ed14405b5c9d4
fetch cline https://github.com/cline/cline.git 9989d14323e87ca176c90916100e9437751b9129
fetch openhands-sdk https://github.com/OpenHands/software-agent-sdk.git a0ff958f9174a54133fcf6d9684913f7809cb5cf

if [ "$failed" -ne 0 ]; then
  echo "fetch-references: a cloud session may reach only its own repositories on GitHub; add the missing one to the session and run this again" >&2
fi
exit "$failed"
