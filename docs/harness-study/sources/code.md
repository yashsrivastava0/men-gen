# The code that was studied

The three harnesses are **not copied into this repository**: they are large and belong to others. These lines bring back the exact versions the study read.

| Folder | From | Commit read | Commit date | Size on the Mac | Licence file begins |
| --- | --- | --- | --- | --- | --- |
| `cline` | https://github.com/cline/cline.git | `9989d14323e87ca176c90916100e9437751b9129` | 2026-12-16 | 126M | Apache License Version 2.0, |
| `openhands-sdk` | https://github.com/OpenHands/software-agent-sdk.git | `a0ff958f9174a54133fcf6d9684913f7809cb5cf` | 2026-12-25 | 42M | MIT License Copyright (c) |
| `pi` | https://github.com/earendil-works/pi.git | `99807607b652a36197568751315ed14405b5c9d4` | 2026-12-26 | 140M | MIT License Copyright (c) |

```bash
git clone https://github.com/cline/cline.git cline
```
```bash
git -C cline checkout 9989d14323e87ca176c90916100e9437751b9129
```

```bash
git clone https://github.com/OpenHands/software-agent-sdk.git openhands-sdk
```
```bash
git -C openhands-sdk checkout a0ff958f9174a54133fcf6d9684913f7809cb5cf
```

```bash
git clone https://github.com/earendil-works/pi.git pi
```
```bash
git -C pi checkout 99807607b652a36197568751315ed14405b5c9d4
```

On the Mac they are in `harness-references/` inside the main checkout: not in git (`.gitignore`, and `.git/info/exclude` for older branches), with a shortcut at the old place beside the repository. Page references in the study (`file:line`) are to these commits. The full list of files read, one line each, is in the `.tsv` files of [the sweep](../analysis/sweep/README.md).
