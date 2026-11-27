# png-squeeze-01 — v6

Lossless PNG re-encoder for 1280×720 screenshots (make.fun bounty
"Squeeze screenshots into the smallest PNG, 27 November 2026").

- Practice score (kit scorer, local): **738,267** — 8/8 exact, passed=1,
  reproduced byte-for-byte across two runs (L1 regrade).
- Runtime: **29.9 s** on this VM (1 CPU); v5 was ~32 s, v4 ~28 s.
- v6 vs v5 (718,851): a zopfli-grade deflate rebuild. Measured +19,416 points.
  - **Pareto match cache**: one hash-chain walk per 128 KiB block collects
    the non-dominated (len, dist) pairs per position (increasing distance,
    strictly increasing length); the DP then runs several passes over the
    cached pairs, so iteration costs a DP pass, not a new chain walk.
  - **Iterative DP (4 passes)**: pass 1 uses fixed Huffman costs; later
    passes use the tables built from the previous pass. Symbols unused in
    the previous pass get the fixed-Huffman length as their cost (never 0 —
    a zero cost makes the DP think the symbol is free and the parse
    collapses; caught by measurement, P2 was catastrophic before the fix).
  - **Sub-lengths**: for each pair, also relax the two largest length-code
    bases below L. This closes the i002/i007 gap where zlib-9 used to win:
    the optimal parse now beats zlib-9 on all 8 practice instances.
  - **17-bit hash**: a pure speed win at the same quality (fewer false
    chain candidates); the deflate runs ~25% faster than hash16, which
    funds the extra DP passes. (A bigger hash needs a matching `head`
    array — a hardcoded 2^16 head silently drops most matches.)
  - **Finer block splitting**: 8 KiB step / 4 KiB min part (was 16 KiB /
    8 KiB).
  - Large-stream chain stays 128, small streams 1024 (chain 256 was +1,688 B
    but +1.8 s, over the ~30 s wall; passes 5→4 saves ~1 s for −242 points).
- Pipeline: own PNG decode, colour-form + per-row filter screening with
  zlib level 6, re-encode with min(zlib level 9, own optimal-parse deflate
  in the manner of zopfli). No dependencies, no clock, no randomness.

## Per-instance (practice, kit scorer)

| instance | v6 | v5 |
|---|---|---|
| i001 | 767,334 | 742,926 |
| i002 | 706,980 | 700,442 |
| i003 | 727,796 | 690,654 |
| i004 | 745,901 | 726,201 |
| i005 | 766,748 | 750,928 |
| i006 | 731,981 | 702,687 |
| i007 | 704,557 | 701,871 |
| i008 | 754,843 | 735,097 |

## Ceiling note

A 1,000,000 score needs every instance at scale_bytes/2 (total ≤ 291,036 B
on the practice set). That is not reachable: even a lower bound that assumes
impossible 1-bit Huffman codes caps the score at 986,911, and the best
measured deflate (zopfli, 1 iteration) reaches only 777 on these streams;
the reference scores ~760–790 and oxipng ~789–802 (RULES.txt). Realistic
ceiling ≈ 800–810. v6 closes ~19,400 of the ~86,000-point gap to rank 1
(top 1 live 803,104); the remaining gap is deflate quality toward zopfli
(501,383 B → 777) and beyond. Known next lever, not yet taken: the zlib-6
screening misranks i002's filter — under the v6 encoder 'brute' beats
filter 0 by 794 B; a cheap tie-breaker proxy (1-pass Pareto deflate)
ranks it correctly, but costs ~2 s per candidate and does not fit the
~30 s wall yet.
