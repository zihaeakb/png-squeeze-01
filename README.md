# png-squeeze-01 — v9

Lossless PNG re-encoder for 1280×720 screenshots (make.fun bounty
"Squeeze screenshots into the smallest PNG, 27 November 2026").

- Practice score (kit scorer, local): **754,743** — 8/8 exact, passed=1,
  L1 regrade reproduced byte-for-byte; two direct runs byte-identical.
- Runtime: **~43 s CPU** on this VM (1 CPU; direct runs 42.7–42.8 s user,
  wall ~43 s). v8 measured 42.5–44.3 s in the same conditions, so v9
  runs in the same wall class. Same `wall_budget_over_half` flag as v5,
  which passed live grading; v3 at ~38 s timed out, so the wall is
  ~35 s on the grader's clock — v9 sits where v8 sits. Peak RSS 425 MiB
  (limit 512 MiB).
- v9 vs v8 (748,957): measured +5,786 points.
  - **Multi-band filter choice** (the v9 lever): the winning filtered
    stream is re-built band by band (45 rows, then 90 rows if 45 looks
    promising), each band taking the best filter by its real zlib-6 size
    with the preceding 32 KiB as dictionary. Screenshots are regional —
    a title bar wants filter 1/2, a flat area wants filter 0, text wants
    brute — so one filter for the whole image leaves bytes on the table.
    Used only for large streams (>1 MiB filtered) and only when the
    zlib-6 gain is >= 0.5% of the winner's screen (smaller gains do not
    transfer to the optimal encoder: i006 banded +745 B worse,
    small-stream banding +20..+204 B worse). Measured under the optimal
    encoder: i002 band90 −3,684 B, i003 band45 −1,226 B, i007 band45
    −353 B. A banded stream uses chain 256, not the filter-0 512: its
    residual bands make deep chains uneconomical (banded 256 → 512
    costs +5,558 ms for only −1,119 B). Net vs v8: −4,444 B IDAT.
  - CUT (measured): covered-skip chain walk (+3,503 B on i007), hash4
    (no faster, worse bytes), greedy-init DP start (no gain), entropy-
    brute filter (worse than zlib-4 brute), fixed filter 3 (far worse),
    chain 1024 for large filter-0 streams (−1,655 B but +3.0 s —
    unaffordable), chain 2048 (0.07 B/ms), passes 5+ (re-parse already
    captures it), breakAt 258 (−164 B for +1.8 s), small-stream banding
    (does not transfer), finer block splits (still bad).
  - v8's levers, unchanged: K 64 Pareto pairs, deep chain 512 for large
    filter-0 streams, re-parse 5 passes, split 8K/4K depth 1.
- Pipeline: own PNG decode, colour-form + per-row filter screening with
  zlib level 6, multi-band rebuild for large streams, re-encode with
  min(zlib level 9 when needed, own optimal-parse deflate in the manner
  of zopfli). No dependencies, no clock, no randomness.

## Per-instance (practice, kit scorer)

| instance | v9 | v8 | v7 | v6 |
|---|---|---|---|---|
| i001 | 771,763 | 771,763 | 769,844 | 767,334 |
| i002 | 782,311 | 745,081 | 733,640 | 706,980 |
| i003 | 740,419 | 732,844 | 732,065 | 727,796 |
| i004 | 749,255 | 749,255 | 748,694 | 745,901 |
| i005 | 780,210 | 780,210 | 777,425 | 766,748 |
| i006 | 735,133 | 735,133 | 734,539 | 731,981 |
| i007 | 720,258 | 718,775 | 715,498 | 704,557 |
| i008 | 758,598 | 758,598 | 753,973 | 754,843 |

## Ceiling note

A 1,000,000 score needs every instance at scale_bytes/2 (total ≤ 291,036 B
on the practice set). That is not reachable: even a lower bound that assumes
impossible 1-bit Huffman codes caps the score at 986,911, and the best
measured deflate (zopfli, 1 iteration) reaches only 777 on these streams;
the reference scores ~760–790 and oxipng ~789–802 (RULES.txt). Realistic
ceiling ≈ 800–810. v9 (754,743) is ~34,000 below the prize line (rank 50
≈ 788,539) and ~50,000 below rank 1 (top 1 live 805,100). The remaining
gap is deflate quality: zopfli-15 reaches 485,888 IDAT on these streams
vs our ~513,000 — its joint parse+table+split iteration converges to a
literal-heavy parse ours does not reach. Closing that needs a joint
parse/split iteration that does not fit the wall budget.
