# png-squeeze-01 — v8

Lossless PNG re-encoder for 1280×720 screenshots (make.fun bounty
"Squeeze screenshots into the smallest PNG, 27 November 2026").

- Practice score (kit scorer, local): **748,957** — 8/8 exact, passed=1,
  L1 regrade reproduced byte-for-byte; two direct runs byte-identical.
- Runtime: **~34 s CPU** on this VM (1 CPU; user 34.2 s / 33.8 s on two
  direct runs, wall ~33–34 s). v7 was 31–32 s, v5 ~32 s. Same
  `wall_budget_over_half` flag as v5, which passed live grading; v3 at
  ~38 s timed out, so the wall is ~35 s. v8 sits ~2 s above v5's passing
  level and ~4 s below v3's failing level — likely passes, margin thin.
  The extra time buys +3,247 points; the d384 trim (748,230, ~33.6 s)
  was measured and rejected — it saves <1 s for −727 points.
- v8 vs v7 (745,710): measured +3,247 points.
  - **K 12 → 64 Pareto pairs** per position: the DP is cheap, the chain
    walk is paid once and K only relaxes more already-collected
    candidates. Measured: −1,613 B on the full set (K24 −1,224; K32
    −1,467; K48 −1,581; K96 −1,630 — saturating). ~free in time.
  - **Deep chain for large RAW streams**: when the winning filter choice
    is 0 (raw bytes), the stream is pixel-aligned and the 3-byte prefix
    chain is long, so a 256 cap truncates it before the far long match.
    Chain 512 for large filter-0 streams; other large streams stay 256
    (their filtered residuals are less repetitive: at chain 1024, i003
    −247 B and i006 −42 B vs i002 −1,089 B and i007 −1,821 B). The rule
    keys on the winning filter choice, NOT on instance ids, so it
    transfers to the scored set. Measured: −675 B on top of K24.
  - **Re-parse passes 3 → 5**. Measured: −335 B.
  - CUT (measured): split step 4K/2K (−219 B but +2–3 s CPU — the
    rangeCost evaluations double), chain 1024 for all small streams
    (−555 B but ~+2 s), adaptive chain (loses 0.26–1.59 B per ms saved
    — cannot fund the deep chain), hash4 (worse bytes AND slower),
    brute filter level 1 vs 4 (~0.5 s saved), P5 (−306 B for +2 s).
    Stream confirmed optimal: under zopfli-1, filter 0 wins i007 by
    ~14k B and i002 by 755 B over the next choice; under this encoder
    filter 0 beats brute by 630 B on i002 and 13,870 B on i007.
- Pipeline: own PNG decode, colour-form + per-row filter screening with
  zlib level 6, re-encode with min(zlib level 9 when needed, own
  optimal-parse deflate in the manner of zopfli). No dependencies, no
  clock, no randomness.

## Per-instance (practice, kit scorer)

| instance | v8 | v7 | v6 |
|---|---|---|---|
| i001 | 771,763 | 769,844 | 767,334 |
| i002 | 745,081 | 733,640 | 706,980 |
| i003 | 732,844 | 732,065 | 727,796 |
| i004 | 749,255 | 748,694 | 745,901 |
| i005 | 780,210 | 777,425 | 766,748 |
| i006 | 735,133 | 734,539 | 731,981 |
| i007 | 718,775 | 715,498 | 704,557 |
| i008 | 758,598 | 753,973 | 754,843 |

## Ceiling note

A 1,000,000 score needs every instance at scale_bytes/2 (total ≤ 291,036 B
on the practice set). That is not reachable: even a lower bound that assumes
impossible 1-bit Huffman codes caps the score at 986,911, and the best
measured deflate (zopfli, 1 iteration) reaches only 777 on these streams;
the reference scores ~760–790 and oxipng ~789–802 (RULES.txt). Realistic
ceiling ≈ 800–810. v8 (748,957) is ~37,000 below the prize line (rank 50
≈ 785,594) and ~54,000 below rank 1 (top 1 live 803,104). The deflate
levers are now all diminishing (K saturates at ~64, chain 512 is the
wall-limited max, split/re-parse plateaued); the remaining gap (~16 KB
of IDAT to zopfli-grade, ~35 KB to rank 1) needs a fundamentally faster
and better match finder, not more of the same levers.
