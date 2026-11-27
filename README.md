# png-squeeze-01 — v5

Lossless PNG re-encoder for 1280×720 screenshots (make.fun bounty
"Squeeze screenshots into the smallest PNG, 27 November 2026").

- Practice score (kit scorer, local): **718,851** — 8/8 exact, passed=1,
  reproduced byte-for-byte across two runs.
- Runtime: ~32 s on this VM (1 CPU); v4 was ~28 s.
- v5 vs v4 (714,563): adaptive block splitting after the optimal parse
  (each 128 KiB block's tokens split where per-part Huffman tables win)
  + large-stream hash chain 32 → 128. Measured +4,288 points.
- Pipeline: own PNG decode, colour-form + per-row filter screening with
  zlib level 6, re-encode with min(zlib level 9, own optimal-parse deflate
  in the manner of zopfli). No dependencies, no clock, no randomness.

## Ceiling note

A 1,000,000 score needs every instance at scale_bytes/2 (total ≤ 291,036 B
on the practice set). That is not reachable: even a lower bound that assumes
impossible 1-bit Huffman codes caps the score at 986,911, and the best
measured deflate (zopfli, 1 iteration) reaches only 777 on these streams;
the reference scores ~760–790 and oxipng ~789–802 (RULES.txt). Realistic
ceiling ≈ 800–810. v5 chases rank 1 toward it.
