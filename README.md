# png-squeeze-01 — v13

Lossless PNG re-encoder for 1280×720 screenshots (make.fun bounty
"Squeeze screenshots into the smallest PNG, 27 November 2026").

- Practice score (kit scorer, local): **771,300** — 8/8 exact, passed=1,
  L1 regrade reproduced byte-for-byte; two direct runs byte-identical.
  Entry size 86,857 bytes over 2 files.
- Runtime: **direct wall 37.8–38.3 s, user 38.2–38.7 s, peak RSS
  358–435 MiB** (limit 60 s wall / 512 MiB). **Wall risk (read before
  submitting)**: 38 s local is ~1.5 s over v12 (36.5 s) and sits ON
  v3's fatal line (v3 at ~38 s local timed out live). The ~35 s inferred
  ceiling is unproven — v10 (34.1 s) and v11 (35.2 s) have not been
  graded live yet; their live results calibrate the ceiling. At the
  v3-implied grader slowdown (≥1.58×) 38 s local is ~60 s on the grader
  — a coin flip. If v11 passes live, v13 is probably safe; if v11
  fails, the honest fallback is the v12 entry (the trim options below
  save ~0 s in direct measurement — wall noise swamps them).
- v13 vs v12 (770,507): measured **+793 points** (grade-local).
  - **findSplits BUG FIX (the v13 find)**: the shipped entry hardcoded
    MIN_PART 4096 / STEP 8192, ignoring the SPLIT_STEP/SPLIT_MIN globals
    — v12's documented small-stream splitStep 4096 and every finer split
    since NEVER RAN in the entry (only in the harness, whose streams are
    also slightly stale: i003's real band22 stream is 337 B smaller than
    the dumped one). Fixed to honour the globals. Lesson: verify the
    entry (grade-local + direct runs), never trust the harness alone.
  - **Finer block splits (now actually live)**: small 4096/2048 depth 2;
    large 4096/2048 depth 1; large unigram RGB (i006-type) 2048/1024.
    Entry file sizes vs v12: i001 −10 B, i002 −133 B, i003 0, i004 −71 B,
    i005 −4 B, i006 −287 B, i007 −199 B, i008 −1 B (total −705 B).
    Unigram RGBA (i003-type) 4096/2048 — finer HURT its real band22
    stream by +17 B in the entry (harness said −124 B on the stale
    stream).
  - **subLensFinal=4 on large filter-0 banded (deep-chain) streams**:
    −332 B entry. Briefly CUT for the wall, then RESTORED: direct wall
    runs show it costs ~0 s (37.2/38.1 s with it vs 37.9/38.2 s without
    — the harness DP delta was throttling noise).
  - **DataView dword match extension, hoisted** (the v12 collect
    lever): v11 allocated one DataView PER POSITION in the match
    extension (millions of short-lived objects — GC pressure and
    run-to-run CPU variance). Hoisting it out of the loop + extending
    matches a dword at a time is byte-identical on all 8 practice
    instances and measurably faster (collect −1.6 s in harness).
  - **Small-stream passes 5 + reparsePasses 6 + splitStep 4096**
    (was 4/4 and 8192): −126 B for ~no CPU (small DP is cheap);
    passes 5 (batch 11) costs only −63 pts for −0.4 s DP; reparse 5
    saves ~0 s, kept 6. splitMin 2048.
  - **Small-stream chains, trimmed for the wall** (batch 7): palette
    stays 1024 — i001/i005 are indistinguishable by every cheap metric
    tested (palette entries 23 vs 20, distinct triples 223 vs 262,
    sameByteFrac 0.982 vs 0.968, maxRun 53,835 vs 52,616, triple-freq
    >2048 fraction 0.957 vs 0.957) yet chain 2048 costs +3 s on i005
    for +0.1 s on i001 — no safe discriminator, so palette-2048 is
    CUT. Grey filter-0 → 1024 (1536 kept 93% of the chain-2048 gain
    but 1024 is −0.69 s cheaper and the wall needs it); grey brute →
    768 (gains 22 B AND −1.15 s vs 1024 — the K=48 cap interacts with
    chain depth, deeper is not monotonic). coveredChain follows
    maxChain — never lower it (long matches live at covered positions;
    coveredChain 512 with maxChain 2048 costs i001 +731 B).
  - **Deep chain breakAt 128 → 256** (large filter-0 banded streams):
    i002 −325 B, i007 −134 B, ~free; breakAt 258/320 is byte-identical
    to 256 for +0–3 s — the walk already stops at the 258 max match;
    breakAt 96/160 kill the gain.
  - **Large K 48 → 40**: −66 B vs K32, ~same time as K48 (K32's time
    saving did not reproduce across processes — CPU noise on this VM
    is ±20%; K40 is the safe middle). K24/K16 cost too many bytes for
    the saving.
  - **Large brute-RGBA (i003-type: unigram streams): passes 3 → 2**
    (funding: +55 B for −0.7..−1.8 s — the cheapest funding measured).
  - **Band height 22 for large brute banded streams** (i003-type):
    the entry tried only band heights 45 and 90. Measured with the
    real optimal encoder: i003 band22 −269 B vs band45 (screen agrees:
    106,631 < 106,916, so the screen-pick rule takes it); band22 is
    worse on filter-0 streams (i002 +93 B, i007 +88 B vs their
    winners), so it is built ONLY when the winning filter is 'brute'
    and banding already applies. Build cost ~0.2 s per stream.
  - CUT (measured, v12): subLensFinal=4 on large streams (−504 B but
    +4.1 s — 139 pts/s, does not fit the wall); subLens=4 on all
    small passes (−117 B for +0.8 s on top of passes 6 — poor ratio);
    hashLen 4 (collect −10 s wall but +2,623 B — 3-byte matches are
    invisible to a 4-byte hash); hashBits 19 (byte-identical to 18,
    no saving); breakAt 64/96 on small streams (+1,510/+807 B — the
    walk stops before the long matches); coveredSkip — skipping the
    chain walk where the shifted match is already long (+7,975 to
    +11,708 B: the walk finds much longer matches at covered
    positions, the shift alone is not enough); level-1 screening
    (picks 'brute' on i002/i008 where level 6 picks filter 0 — wrong
    winners; the screen deflate is only ~1.1 s of the ~7 s entry
    overhead anyway); block 128 KiB on small (+390 B); splitStep
    16384 on large (+353 B); 256 KiB blocks on i006/i007 (+530/+216
    B); joint-lite resplit (the v11 joint round was −12 B total);
    K32 on small (i005 +30 B — palette streams want the pairs);
    stale limits (CUT twice: stale64 costs +1,241/+1,304 B on
    i005/i008); reparsePasses 5 (no saving).
  - Untrimmed v12 (chains 2048/1536, passes 6) graded 771,488 in the
    harness but ran 40.3–41.0 s direct — past the wall, so it is NOT
    shipped. The trim ladder below is the way back if the wall binds.
- **Trim options, measured** (if the wall binds after v10/v11 live
  results): drop the deep chain on i002-type streams (−535 pts,
  −~0.6 s) or on both i002/i007-type streams (−1,592 pts, −~1.8 s);
  i008 chain 1024 → 768 is NOT measured — do not guess it.
  Trim2 (large i002-type passes 2/reparse 2 + i003-type reparse 2)
  was measured and REVERTED: −450 pts for ~0 s saved (DP is not the
  bottleneck; collect is ~70%).
- v11's levers, unchanged: subLensFinal=4 on small streams only;
  deep chain 1024 at coveredThresh 32 / coveredChain 256 on large
  filter-0 banded streams; 'minsum' dropped from filter lists; b90
  built only when the b45 gain is ≥ 2%; hashBits 18; unigram init
  for large brute streams; 512 KiB blocks (128 KiB for large brute
  RGB); shiftAdd; K 48 Pareto pairs (K 40 in v12); multi-band filter
  choice (45/90 rows, large streams only); re-parse; split 8K/4K
  depth 1.
- Pipeline: own PNG decode, colour-form + per-row filter screening
  with zlib level 6, multi-band rebuild for large streams, re-encode
  with min(zlib level 9 when needed, own optimal-parse deflate in the
  manner of zopfli). No dependencies, no clock, no randomness.

## Per-instance (practice, kit scorer)

| instance | v13 | v12 | v11 | v10 | v9 | v8 | v7 |
|---|---|---|---|---|---|---|
| i001 | 782,885 | 782,393 | 782,294 | 775,208 | 771,763 | 771,763 | 769,844 |
| i002 | 798,656 | 796,828 | 792,893 | 788,607 | 782,311 | 745,081 | 733,640 |
| i003 | 771,623 | 771,623 | 770,091 | 769,906 | 740,419 | 732,844 | 732,065 |
| i004 | 752,573 | 752,144 | 750,419 | 749,358 | 749,255 | 749,255 | 748,694 |
| i005 | 788,709 | 788,566 | 788,280 | 782,495 | 780,210 | 780,210 | 777,425 |
| i006 | 766,114 | 765,081 | 765,063 | 765,063 | 735,133 | 735,133 | 734,539 |
| i007 | 739,059 | 736,664 | 735,274 | 726,843 | 720,258 | 718,775 | 715,498 |
| i008 | 770,784 | 770,759 | 762,702 | 760,513 | 758,598 | 758,598 | 753,973 |

## Ceiling note

A 1,000,000 score needs every instance at scale_bytes/2 (total ≤ 291,036 B
on the practice set). That is not reachable: even a lower bound that assumes
impossible 1-bit Huffman codes caps the score at 986,911, and the best
measured deflate (zopfli, 1 iteration) reaches only 777 on these streams;
the reference scores ~760–790 and oxipng ~789–802 (RULES.txt). Realistic
ceiling ≈ 800–810. v13 (771,300) is ~28,700 below the prize line (rank 50
≈ 800,018 live) and ~35,400 below rank 1 (top 1 live 806,746). The remaining
gap is deflate quality: zopfli-15 reaches 485,888 IDAT on these streams
vs our 495,801 — its joint parse+table+split iteration and deep chains
converge further than ours. The joint iteration was measured and cut
(−12 B for +1.8 s — split points are stable after reparse); the deep
chains are measured and partially funded (t32-c256, breakAt 256). Closing
the rest needs either a much faster collect (so chain 1024/2048 fits the
wall) or a cheaper approximation of zopfli's joint iteration — v12 tested
coveredSkip, hashLen 4, hashBits 19, small breakAt, and stale limits for
the first and found nothing that buys time without losing more bytes
than it saves.
