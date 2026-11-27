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
with per-row filter choices (fixed, minimum-sum, and brute force by real
deflated row size), screens them at zlib level 6, and re-encodes the winner
with the smaller of zlib level 9 and an own optimal-parse deflate (hash-chain
LZ77 + forward dynamic programming over literal/match choices + optimal
Huffman tables per 128 KiB block, in the manner of zopfli), with a hybrid
chain policy (chain 1024 for filtered streams ≤ 1 MiB, 256 above) and a
24 MB optimal-parse byte budget across the set. Deterministic: no clock,
no randomness, no environment reads.

Local practice-set score: **717,637** (house fixed-paeth baseline 420,399),
8/8 answered, ~37 s for the set, byte-identical across runs.
