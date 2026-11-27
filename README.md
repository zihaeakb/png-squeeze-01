# png-squeeze-01 — v11

Lossless PNG re-encoder for 1280×720 screenshots (make.fun bounty
"Squeeze screenshots into the smallest PNG, 27 November 2026").

- Practice score (kit scorer, local): **768,377** — 8/8 exact, passed=1,
  L1 regrade reproduced byte-for-byte; two direct runs byte-identical.
- Runtime: **35.0–35.8 s user CPU** (wall 34.6–35.8 s, back-to-back vs
  v10's 34.4 s user CPU in the same hour — v11 costs ~+1–1.5 s of CPU
  over v10). Same `wall_budget_over_half` flag as v5, which passed live
  grading; v3 at ~38 s timed out, so the wall is ~35 s on the grader's
  clock — v11 sits just above that line (see the risk note below).
  Peak RSS 395–402 MiB in the verification runs (limit 512 MiB; one
  earlier run peaked at 515 MiB — GC-timing noise, v10 also ranged
  425–505 MiB across runs).
- v11 vs v10 (764,749): measured **+3,628 points** (−1,767 B IDAT).
  - **subLensFinal=4 on SMALL streams only** (the zopfli-1 gap lever):
    zopfli-1 beats our parse by 600–1,100 B on small instances because
    it takes fewer, longer matches and tries every length-code top as a
    sub-length. Trying every sub-length on every pass costs +3.2 s;
    using it ONLY on the final DP pass (when the tables are accurate)
    keeps ~77% of the gain for ~40% of the time. Small streams only:
    on large streams the same lever costs +3.8 s for only −468 B.
    Measured (small): −442 B; with passes 4/reparse 4 below: −570 B.
  - **Small-stream passes 4 + reparsePasses 4** (was 3/3): −157 B for
    ~+0.3 s on small streams (their DP is cheap); large streams keep 3/3.
  - **Deep chain, funded** (corrects a v10 error): chain 1024 at 512 KiB
    blocks gains −1,922 B on i007 and −933 B on i002 — the v10 note's
    "gain lives only at 128 KiB blocks" was WRONG (exp5 captured
    coveredChain BEFORE maxChain was bumped, so 99.9% of positions still
    walked 256 steps). Full chain 1024 costs +8 s, but capping the walk
    at 256 steps ONLY where the shifted match is already ≥ 32 long
    (coveredThresh 32) keeps most of the gain: i007 −813 B, i002 −354 B
    for +~1.8 s. Applied only to large filter-0 banded streams.
  - **Screening funding**: 'minsum' dropped from every filter list (it
    never wins anywhere — loses by 2,000–14,000 B on every practice
    instance; it IS picked by one band of i003's band45, so that band
    falls back to its runner-up, ~0 B measured) and b90 is built only
    when the b45 gain is ≥ 2% of the screen (b90 won only on i002, whose
    b45 gain was 5.1%; i003/i007 at 0.66%/0.55% keep b45 — the 0.5% gate
    still decides whether banding applies at all). Together ~−1.3 s.
  - **hashBits 17 → 18**: byte-identical output on all 8 practice
    instances, ~4% faster collect at deep chains.
  - CUT (measured): joint parse+split iteration (re-split after reparse:
    −12 B for +1.8 s — split points are stable after reparse); greedy-init
    (+7/−44/+32/+35 B, no basin change on small streams); unigram init on
    small streams (+41/+1,513/+40/−1 B — hurts grey-brute); chain 4096/
    2048 on small streams (−1,230 B for +25 s, i004 alone +15 s);
    breakAt 64/96 and stale limits with deep chains (kill the gain);
    covered-limit thresh 64/128 at chain 256 (worse pts/s than
    t32-c256); subLens 2 (slower AND worse); chain 512 (only −768 B for
    +1.4 s); palette 'brute' filter (worse than filter 0 everywhere);
    brute level-1 scoring (different streams, no faster); splitDepth 2
    (0/−35 B); subLensFinal on reparse passes only (block-only variant:
    −332 pts for −0.4–1.0 s — kept as a wall-trim option, not adopted).
  - v10's levers, unchanged: unigram init for large brute streams,
    512 KiB blocks (128 KiB for large brute RGB), shiftAdd, K 48 Pareto
    pairs, multi-band filter choice (45/90 rows, large streams only),
    re-parse, split 8K/4K depth 1.
- **Wall risk (read before submitting)**: v11's user CPU is 35.0–35.8 s
  vs v10's 33.7–34.4 s in the same hours — ~+1–1.5 s over v10 and ~1–1.8 s
  over the ~34 s target. It is well below the ~38 s line where v3 timed
  out, but v10 itself (34.1 s) has not been graded live yet, so the
  ~35 s inferred ceiling is unproven. Trim options, measured: drop the
  deep chain on i002-type streams (−535 pts, −~0.6 s CPU) or on both
  i002/i007-type streams (−1,592 pts, −~1.8 s CPU, back to ~v10's CPU).
  - **Unigram initial tables** (the v10 lever): the DP's first pass
    starts from raw byte unigram frequencies instead of fixed Huffman
    costs. The old fixed start locks the parse into a match-heavy basin
    (i006: 119,728 tokens, 42,064 literals vs zopfli-15's 316,490
    tokens, 88% literals) that later passes never escape. Applied only
    when the stream is LARGE (>1 MiB) AND the winning filter is
    'brute': small streams are noise (+18..+34 B), grey-brute hurts
    (+1,243 B on i004), filter-0 is neutral. Measured: i006 −8,340 B,
    i003 −4,102 B at the same time. A unigram stream also needs only
    chain 64 (same bytes) and 3 passes (−57 B).
  - **512 KiB blocks** (except one profile): i002 −330 B, i003 −411 B,
    i007 −477 B vs 128 KiB; small streams −86..−129 B at 256 KiB.
    Exception: large brute RGB (i006-type) keeps 128 KiB (+1,644 B at
    512 KiB — heterogeneous rich data wants local tables). Small
    streams use 256 KiB.
  - **Shifted-match propagation (shiftAdd)**: when position i−1 found a
    match (L, D), position i gets the same match shifted by one
    (L−1, same D) as an extra DP candidate; the walk itself is NOT
    limited. i007 −86 B, i002 −118 B, ~free in time. (v9's walk-limited
    version cost +3,503 B — do not limit the walk.) Covered positions
    keep the v9-rule chain depth (256) even on unigram streams, where
    the base chain is 64 — the shift pair's source lives far back in
    the chain (coveredChain 64 instead of 256 costs +680 B on i003).
  - **Unrolled-4 match extension**: byte-identical output, ~13% faster
    collect. **K 64 → 48**: same bytes (+25 B over the set, noise).
  - **Wall buy-back (batch 8/9)**: passes 4 → 3 and reparsePasses 5 →
    3 for every stream: +393 B total (≈ −759 points) for −6.5 s of
    deflate CPU. The pre-trim entry graded 765,508; the final entry
    grades 764,749 and is faster than v9 in the same hour.
  - CUT (measured): subLens=ALL (−105..−286 B for +2–3 s/instance),
    chain 1024 on large filter-0 (−1,865 B on i007 at 128 KiB blocks
    but ~0 at 256/512 KiB, +8 s), chain 2048 (0.07–0.15 B/ms),
    breakAt 64/32 (+710/+3,175 B worse), stale 16/32, adaptive chain
    (+1,578/+1,804 B worse), adaptive+chain1024 (+2,978 B worse on
    i007), finer bands 15/30 rows (±100 B, not selectable by the
    zlib-6 screen), passes 8/12 without unigram (−178/−214 B on i006
    only — iteration count was never the problem; the start was),
    K96 (0 B), hash4 (cut again), chain 2048 on small palette streams
    (noise), split step 16K (+12..+151 B, slower).
  - v9's levers, unchanged: multi-band filter choice (45/90 rows, large
    streams only, zlib-6 gain ≥ 0.5%), K 48 Pareto pairs, deep chain
    512 for large filter-0 streams, re-parse, split 8K/4K depth 1.
- Pipeline: own PNG decode, colour-form + per-row filter screening with
  zlib level 6, multi-band rebuild for large streams, re-encode with
  min(zlib level 9 when needed, own optimal-parse deflate in the manner
  of zopfli). No dependencies, no clock, no randomness.

## Per-instance (practice, kit scorer)

| instance | v11 | v10 | v9 | v8 | v7 |
|---|---|---|---|---|---|
| i001 | 782,294 | 775,208 | 771,763 | 771,763 | 769,844 |
| i002 | 792,893 | 788,607 | 782,311 | 745,081 | 733,640 |
| i003 | 770,091 | 769,906 | 740,419 | 732,844 | 732,065 |
| i004 | 750,419 | 749,358 | 749,255 | 749,255 | 748,694 |
| i005 | 788,280 | 782,495 | 780,210 | 780,210 | 777,425 |
| i006 | 765,063 | 765,063 | 735,133 | 735,133 | 734,539 |
| i007 | 735,274 | 726,843 | 720,258 | 718,775 | 715,498 |
| i008 | 762,702 | 760,513 | 758,598 | 758,598 | 753,973 |

## Ceiling note

A 1,000,000 score needs every instance at scale_bytes/2 (total ≤ 291,036 B
on the practice set). That is not reachable: even a lower bound that assumes
impossible 1-bit Huffman codes caps the score at 986,911, and the best
measured deflate (zopfli, 1 iteration) reaches only 777 on these streams;
the reference scores ~760–790 and oxipng ~789–802 (RULES.txt). Realistic
ceiling ≈ 800–810. v11 (768,377) is ~26,600 below the prize line (rank 50
≈ 794,957) and ~37,800 below rank 1 (top 1 live 806,128). The remaining
gap is deflate quality: zopfli-15 reaches 485,888 IDAT on these streams
vs our 496,838 — its joint parse+table+split iteration and deep chains
converge further than ours. The joint iteration was measured and cut
(−12 B for +1.8 s — split points are stable after reparse); the deep
chains are measured and partially funded (t32-c256). Closing the rest
needs either a much faster collect (so chain 1024/2048 fits the wall) or
a cheaper approximation of zopfli's joint iteration.
