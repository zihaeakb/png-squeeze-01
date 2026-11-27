# png-squeeze-01 — v7

Lossless PNG re-encoder for 1280×720 screenshots (make.fun bounty
"Squeeze screenshots into the smallest PNG, 27 November 2026").

- Practice score (kit scorer, local): **745,710** — 8/8 exact, passed=1,
  reproduced byte-for-byte across two runs (L1 regrade) and two direct runs.
- Runtime: **~31–32 s CPU** on this VM (1 CPU; wall 33 s under low load,
  inflated to 42–54 s when the shared VM is contended — load average was
  2.39). v6 was 29.9 s, v5 ~32 s. Same `wall_budget_over_half` flag as v5,
  which passed live grading; v3 at ~38 s timed out, so the wall is ~35 s.
- v7 vs v6 (738,267): measured +7,443 points.
  - **Corrected sub-lengths**: the useful shorter lengths are the largest
    length-code TOPS below L (base + 2^extra − 1), not the bases — within
    one length-code every length costs the same, so the top dominates.
    v6 tried the base below L (e.g. 99 for L=100 — same code as 100,
    hence useless) and 83 (dominated by 98 at the same cost). Plus a
    third sub-length. Measured: −1,193 B on the big four.
  - **K 6 → 12 Pareto pairs** per position: the DP is cheap, the chain
    walk is paid once. Measured: −1,016 B, ~free in time.
  - **Large-stream chain 128 → 256**. Measured: −1,622 B.
  - **Re-parse per part**: each split part is re-parsed with its own
    cost model (3 passes), kept only when its bit cost drops. Measured:
    −322 B. Splitting alone had plateaued (depth 2 ≈ −9 B).
  - **Chain by form**: palette forms keep 1024 (flat runs need far
    matches); other small streams drop to 512 (saves ~2.7 s for ~580 B).
  - **zlib-9 fallback only when opt looks weak** (opt > 0.92 × screen
    zlib-6): on practice opt beats z9 by ≥1,300 B on all 8 instances
    (opt/z6 ≤ 0.927), so skipping it saves ~1 s; the check keeps the
    insurance for any scored instance where opt is unusually weak.
  - CUT (measured): stale-break (loses far more bytes than time saved),
    hash4 (worse bytes, same time), hash 18/19 (no change), and the
    filter tie-breaker — zlib-6 ranks correctly under this encoder on
    all 8 instances (the i002 flip seen under v6 is gone; the i008
    "flip" vanishes once PLTE overhead is counted — the screening was
    right). A cheap entropy/repeat proxy was tested and ranks filter 4
    first everywhere — wrong, cut.
- Pipeline: own PNG decode, colour-form + per-row filter screening with
  zlib level 6, re-encode with min(zlib level 9 when needed, own
  optimal-parse deflate in the manner of zopfli). No dependencies, no
  clock, no randomness.

## Per-instance (practice, kit scorer)

| instance | v7 | v6 | v5 |
|---|---|---|---|
| i001 | 769,844 | 767,334 | 742,926 |
| i002 | 733,640 | 706,980 | 700,442 |
| i003 | 732,065 | 727,796 | 690,654 |
| i004 | 748,694 | 745,901 | 726,201 |
| i005 | 777,425 | 766,748 | 750,928 |
| i006 | 734,539 | 731,981 | 702,687 |
| i007 | 715,498 | 704,557 | 701,871 |
| i008 | 753,973 | 754,843 | 735,097 |

## Ceiling note

A 1,000,000 score needs every instance at scale_bytes/2 (total ≤ 291,036 B
on the practice set). That is not reachable: even a lower bound that assumes
impossible 1-bit Huffman codes caps the score at 986,911, and the best
measured deflate (zopfli, 1 iteration) reaches only 777 on these streams;
the reference scores ~760–790 and oxipng ~789–802 (RULES.txt). Realistic
ceiling ≈ 800–810. v7 (745,710) is ~40,000 below the prize line (rank 50
≈ 785,594) and ~57,000 below rank 1 (top 1 live 803,104). The deflate
levers are now all diminishing (P5−P4 ≈ −400 B, depth 2 ≈ −9 B, chain
512 ≈ −2,619 B for +7 s — over the wall); the remaining gap needs a
fundamentally better match finder / cost model, not more of the same.
