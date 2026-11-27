# png-squeeze-01 — v10

Lossless PNG re-encoder for 1280×720 screenshots (make.fun bounty
"Squeeze screenshots into the smallest PNG, 27 November 2026").

- Practice score (kit scorer, local): **764,749** — 8/8 exact, passed=1,
  L1 regrade reproduced byte-for-byte; two direct runs byte-identical.
- Runtime: **34.0 s user CPU** (wall 34.1 s, this VM's fast hour; the
  pre-trim version measured 46.2 s user in the slow hour vs v9's 42.6 s
  back-to-back — the passes/reparse trim below bought back ~6.5 s of
  deflate CPU, so v10 final is faster than v9 in the same hour). Same
  `wall_budget_over_half` flag as v5, which passed live grading; v3 at
  ~38 s timed out, so the wall is ~35 s on the grader's clock — v10 sits
  at or just under that line. Peak RSS 450 MiB (limit 512 MiB).
- v10 vs v9 (754,743): measured **+10,006 points** — the biggest
  single-version jump in the series (−14,474 B IDAT).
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

| instance | v10 | v9 | v8 | v7 |
|---|---|---|---|---|
| i001 | 775,208 | 771,763 | 771,763 | 769,844 |
| i002 | 788,607 | 782,311 | 745,081 | 733,640 |
| i003 | 769,906 | 740,419 | 732,844 | 732,065 |
| i004 | 749,358 | 749,255 | 749,255 | 748,694 |
| i005 | 782,495 | 780,210 | 780,210 | 777,425 |
| i006 | 765,063 | 735,133 | 735,133 | 734,539 |
| i007 | 726,843 | 720,258 | 718,775 | 715,498 |
| i008 | 760,513 | 758,598 | 758,598 | 753,973 |

## Ceiling note

A 1,000,000 score needs every instance at scale_bytes/2 (total ≤ 291,036 B
on the practice set). That is not reachable: even a lower bound that assumes
impossible 1-bit Huffman codes caps the score at 986,911, and the best
measured deflate (zopfli, 1 iteration) reaches only 777 on these streams;
the reference scores ~760–790 and oxipng ~789–802 (RULES.txt). Realistic
ceiling ≈ 800–810. v10 (764,749) is ~30,000 below the prize line (rank 50
≈ 794,957) and ~41,000 below rank 1 (top 1 live 806,128). The remaining
gap is deflate quality: zopfli-15 reaches 485,888 IDAT on these streams
vs our 498,605 — its joint parse+table+split iteration converges to a
literal-heavy parse ours does not reach. Closing that needs a joint
parse/split iteration that does not fit the wall budget.
