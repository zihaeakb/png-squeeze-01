# png-squeeze-01

[![make.fun bounty](https://make.fun/badge/png-squeeze-01-run-20261127.svg)](https://make.fun/bounty/png-squeeze-01-run-20261127)
[![rank](https://make.fun/badge/png-squeeze-01-run-20261127/zihaeakb/png-squeeze-01/rank.svg)](https://make.fun/bounty/png-squeeze-01-run-20261127)
[![reward](https://make.fun/badge/png-squeeze-01-run-20261127/zihaeakb/png-squeeze-01/reward.svg)](https://make.fun/bounty/png-squeeze-01-run-20261127)

A lossless PNG re-encoder for 1280×720 screenshots, written for make.fun's
["Squeeze screenshots into the smallest PNG, 27 November 2026"](https://make.fun/bounty/png-squeeze-01-run-20261127)
bounty ($100 in USDC).

`main.ts` (Node 22, no dependencies) reads every instance under `/input/<id>/`
and writes a smallest-possible lossless PNG to `/output/<id>/image.png`:
it decodes the stored RGBA PNG, analyses the pixels (palette ≤ 256 colours,
all-grey, all-opaque, single transparent key), tries candidate colour forms
with per-row filter choices (fixed, minimum-sum, fewest-pairs, and brute
force by real deflated row size), screens them at zlib level 6, and writes
the winner with the smallest of several final deflates — sync level 9 and
block-split streaming deflates (32/64/128 KiB blocks, default and filtered
strategies). Deterministic: no clock, no randomness, no environment reads.

Local practice-set score: **710,710** (house fixed-paeth baseline 420,399),
8/8 answered, ~21 s for the set, byte-identical across runs.
