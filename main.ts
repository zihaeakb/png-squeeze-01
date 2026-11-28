// png-squeeze-01-v17 — lossless PNG re-encoder for 1280x720 screenshots.
// v17 changes vs v15 (all measured on v15's exact streams via the WASM
// harness in exp-v17, CPU-timed; full-entry grade-local + wall runs in
// VERIFICATION-v17.md):
//   * THE v17 lever — deepChain coveredChain 256 -> 512: covered
//     positions (a shifted match >= 32 long already covers this spot)
//     hold ~92% of the deepening gain (v16 probe-c3). The chain curve
//     on the two large filter-0 banded streams: i002 -526/-552/-639/
//     -792/-822 B and i007 -86/-700/-890/-1,280/-1,895 B at coveredChain
//     512/640/768/896/1024. 640 buys +835 pts more than 512, but the
//     full entry at 640 measures 32.5-33.3 s user CPU — inside the
//     timeout grey zone (v5 passed at 32.2 s, v8 timed out at ~34 s),
//     so 512 is the safe level (entry wall ~= v15's own 31.0-31.8 s).
//     576 is a dead level (i007 -131 B, barely above 512's -86 B — the
//     i007 jump lives at depth ~580-640). Property-based (large +
//     filter-0 + banded), so it applies to any i002/i007-type stream
//     on the final set.
//   * Funding trims (all measured, WASM DP passes are cheap — the chain
//     walk dominates, so a pass costs only ~0.1 s): passes 5 -> 4
//     everywhere except trim3 (i003 stays 2) and reparsePasses 6 -> 5
//     (small) / 5 -> 4 (large). Combined: -323 pts for -2.14 s CPU.
//     Two of the four trims are FREE gains on the practice set
//     (i005 passes 5->4: -12 B; i008 passes 5->4: -1 B) — the rest
//     cost <= 16 B per stream.
//   * CUT (measured, v17): maxChain 64 -> 96/128 on unigram streams
//     (chains already exhausted: -6/-4 B on i003, +1/-1 B on i006);
//     hashBits 19/20 (byte-identical on all 4 large streams, no time
//     saving — there are no false 3-byte collisions to remove);
//     blockBytes 512K -> 256K on large (+203/+206/+486/+537 B WORSE);
//     splitDepth 3 (byte-identical); subLensFinal 5 (byte-identical);
//     finer splits 2048/1024 on large (noise: -1/-11/+19 B); L1
//     screen (picks a different filter/band on 5/8 instances —
//     zlib-1 is too coarse to see the 0.5-2% banding gains, and it
//     only saves ~1.1 s of the ~7.2 s screening anyway);
//     breakAt 256 -> 128 / 128 -> 64 (sells bytes at 900+ pts/s —
//     worse than the covered-chain buying rate, so a net loss);
//     coveredChain 1024 on unigram large (i003 +274 pts but i006
//     only +48, combined 97 pts/s — no wall for it); palette
//     coveredChain 4096 and grey-f0-small 2048 (+423/+81 pts but
//     +2.01/+0.34 s — no wall left after the deepChain buy).
//   * v16 was an honest negative (no entry built): palette order x Sub
//     filter, unigram filter iteration, chain-8192 and bucket-array
//     hashwalk all measured dead/too expensive — see VERIFICATION-v16.md.
// v15 changes vs v14 (all measured in the ENTRY, grade-local + direct runs;
// grade-local 773,804 (+2,363); wall 31.7-31.9 s — see VERIFICATION-v15.md):
//   * Band-5 fallback for large brute streams (THE v15 lever, -1,982 B on
//     i006): when band45 misses the 0.5% screen gate, re-try the gate at
//     band22/band5 and apply the better screen if it clears 0.5%. The
//     screen UNDERESTIMATES banding on rich unigram streams (i006: b45
//     screen gain 0.36%, b5 0.56%; optimal encoder: band5 -1,982 B,
//     band22 -1,759 B, band45 -1,853 B vs unbanded). Finer than 5 does
//     not help (band3/band2 screens worse on i006/i003). Only reached
//     when b45 fails, so it costs ~0.4 s and only on i006-type streams.
//     The other large streams keep their picks (screen ranking == optimal
//     ranking there: i002 band90, i003 band22, i007 band45 — verified by
//     running the optimal encoder on every band height).
//   * Large passes 3 -> 5 + reparsePasses 3 -> 5: -435 B entry
//     (i002 -81, i003 -129, i006 -21, i007 -204) for ~+1.8 s. Split
//     measured: passes 3->5 is -119 B on i007 but only -5 B on i002;
//     reparse 3->5 is -65/-80 B on i002/i007. Both kept (no clean trim).
//   * Palette chain 1024 -> 2048: -124 B (i001 -79, i005 -45) for ~+1.0 s.
//     v12 CUT this in the JS era (+3 s on i005); the WASM port changed
//     the economics (chain walk 1.6x faster). KEEP.
//   * Small grey filter-0 chain 1024 -> 1536: -93 B on i008 for ~+0.4 s.
//     Grey BRUTE stays 768 (1536 there is -69 B for +1.8 s — CUT).
//   * CUT (measured, v15): palette filter search (filter 0 wins by
//     700-2,100 B over 1/2/4/minsum/brute on i001/i005); 'minsum' filter
//     (never wins the screen anywhere); band11/band5 on i002/i003/i007
//     (screens worse than the current picks); subLens=4 on non-final
//     passes (i007 +22 B WORSE, +1.2-2.2 s per large instance); small
//     passes 5 -> 8 (net +7 B worse); large K 40 -> 48 (net +15 B
//     worse); i003 passes 2 -> 3 (+5 B worse); joint split<->reparse
//     convergence loop NOT built (v13 measured the whole joint resplit
//     at -5/-29 B — not worth a WASM change at this wall).
//   * Wall: direct 31.7-31.9 s (user 31.5-31.8 s), RSS 352-403 MiB —
//     inside the ~32 s hard limit but with almost no margin (v5/v7
//     passed live at ~32 s local; v8 at ~34 s timed out). See
//     VERIFICATION-v15.md for the honest timeout-risk assessment.
// v14 changes vs v13 (WASM architecture break — see VERIFICATION-v14.md):
//   * The optimal-parse deflate core (collectPairs/dpParse/rangeCost/
//     findSplits/emit, i.e. deflateV6) now runs in WebAssembly: the JS core
//     was ported 1:1 to AssemblyScript (~/workspace/makefun/exp-v14/wasm/
//     deflate.ts) and compiled to deflate.wasm (14,844 bytes, embedded
//     below as base64). Output is BYTE-IDENTICAL to the JS core on all 8
//     practice streams (full v13 opts incl. splits/reparse/unigram/
//     subLensFinal=4), all input prefixes, and 5 opt variants.
//   * Speed (this VM, i002 stream): deflate 1.65x (v13 opts) to 2.26x
//     (with subLensFinal=4); DP alone 7.6x, hash-chain walk only 1.6x
//     (memory-latency bound). Whole-entry wall: 26.1-26.6 s direct
//     (v13: 37.8-38.3 s) — back under the ~32 s live ceiling (v5/v7
//     passed live at ~32 s CPU; v8 at ~34 s timed out).
//   * Scoring change vs v13 (measured in the ENTRY, not the harness):
//     subLensFinal=4 on ALL streams (was: small + deep-chain only):
//     -154 B (i003 -88, i006 -66) for +0.9 s; splitDepth 2 on large
//     streams too (was: small only): -39 B (i002 -17, i003 -22) for
//     ~0 s. Total -193 B vs v13. CUT again in the entry (not worth it):
//     xxfine splits on small (-6 B net, i004 +26 worse, +0.7 s),
//     K64 on large (-3 B net, i007 +21 worse, +0.6 s).
//   * Fallback: if WASM instantiation fails, deflateV6JS (the untouched
//     v13 JS core, kept below) runs instead — same bytes out.
//   * Probe notes: zopfli-15 is NOT the path (30-58 s PER STREAM natively,
//     measured exp-v12); emscripten apt install stalled (proxy), so the
//     port used AssemblyScript (npm, installed fine). Two port bugs found
//     and fixed by byte-diffing: adler32 i32 overflow (b exceeds 2^31 per
//     5552-byte chunk — now i64) and SUBALL_DATA under-allocation (5520
//     entries needed, 2600 allocated — heap overflow).
// v13 changes vs v12 (all measured on the kit practice set, 1 CPU, this VM;
// grade-local 771,300 (+793); entry file sizes i001 11,185, i002 44,161,
// i003 90,906, i004 96,279, i005 15,251, i006 157,654, i007 57,304,
// i008 22,620 — total -705 B vs v12):
//   * findSplits BUG FIX (the v13 find): the shipped entry hardcoded
//     MIN_PART 4096 / STEP 8192, ignoring the SPLIT_STEP/SPLIT_MIN
//     globals — v12's documented small-stream splitStep 4096 and every
//     finer split since NEVER RAN in the entry (only in the harness,
//     whose streams are also slightly stale: i003's real band22 stream
//     is 337 B smaller than the dumped one). Fixed to honour the
//     globals, as the harness reference does. Lesson: verify the entry
//     (grade-local + direct runs), never trust the harness alone.
//   * Finer block splits (now actually live): small 4096/2048 depth 2;
//     large 4096/2048 depth 1; large unigram RGB (i006-type) 2048/1024.
//     Unigram RGBA (i003-type) 4096/2048 — finer HURT its real band22
//     stream by +17 B in the entry.
//   * subLensFinal=4 on large filter-0 banded (deep-chain) streams:
//     -332 B entry (i002+i007 hold most of the slf4-all gain). Briefly
//     CUT for the wall, then RESTORED: direct wall runs show it costs
//     ~0 s (37.2/38.1 s with it vs 37.9/38.2 s without — the harness DP
//     delta was throttling noise).
//   * CUT (measured, v13): subLensFinal=4 on large unigram streams
//     (-156 B, unclear cost, unmeasured in entry); joint parse<->split
//     resplit (-5 B fine, -29 B xfine); K64 on large (-31 B for
//     +1.2 s DP); i004 chain 1536/2048/3072 (-34/-101/-219 B for
//     +1.7/+3.0/+5.6 s); small passes 6 (-8 B); unigram passes 5
//     (-13 B); all batch-6 funding trims (coveredChain 128 +789 B,
//     breakAt 128 +450 B, maxChain 512 +847 B, reparsePasses 2 +106 B —
//     deep chains are byte-efficient, do not fund with them); split
//     1024/512 on large (-43 B more than xfine for +10 s); xxfine
//     splits on small (-92 B entry for ~+1 s).
//   * Wall: direct 37.8-38.3 s, RSS 358-435 MiB (v12: 36.2-36.8 s).
//     Sits ON v3's fatal line (~38 s local timed out live) — see
//     VERIFICATION-v13.md before submitting. The +5,000-pt target was
//     NOT reached: the wall-safe gains total +793 pts; the remaining
//     levers (slf4 on unigram streams, i004 chain 3072, xxfine large)
//     all cost +4-10 s each and would push the wall past ~42 s — a dead
//     entry. v13 is still ~28.7k below the prize line; see
//     VERIFICATION-v13.md.
// v12 changes vs v11 (all measured on the kit practice set, 1 CPU, this VM):
//   * DataView dword match extension (extMode 2), hoisted out of the
//     per-position loop: byte-identical output on all 8 practice instances,
//     faster collect. v11 allocated one DataView PER POSITION (millions of
//     short-lived objects — GC pressure and run-to-run CPU variance).
//   * Small-stream chains, TRIMMED for the wall (batch 7/11): palette
//     stays 1024 (i001/i005 are indistinguishable by every cheap metric,
//     yet chain 2048 costs +3 s on i005 for +0.1 s on i001 — no safe
//     discriminator, so the palette-2048 lever is CUT); grey filter-0
//     -> 1024 (1536 kept 93% of the chain-2048 gain, but 1024 is -0.69 s
//     cheaper and the wall needs it), grey brute -> 768 (gains 22 B AND
//     -1.15 s vs 1024 — the K=48 cap interacts with chain depth, deeper
//     is not monotonic). Untrimmed v12 was 40.3-41.0 s direct-run wall
//     (v11: 35.2 s) — past the ~35 s local ceiling (v3 at ~38 s local
//     timed out on the slower grader); the trim brings it to 36.2-36.8 s
//     direct-run wall (user 36.8-37.0 s, RSS 352-359 MiB) — still ~1.5 s
//     over v11, in v3's fatal zone; see the wall note below. CoveredChain
//     follows maxChain — never lower it (long matches live at covered
//     positions; coveredChain 512 with maxChain 2048 costs i001 +731 B).
//   * Small-stream passes 5 + reparsePasses 6 + splitStep 4096 (was 4/4
//     and 8192): passes 5 costs only -63 pts for -0.4 s DP (batch 11;
//     reparse 5 saves ~0 s, kept 6); splitMin 2048.
//   * Deep chains: breakAt 128 -> 256 (measured on i002/i007: -325/-134 B,
//     ~free; breakAt 258/320 is byte-identical to 256 for +0-3 s — the
//     walk already stops at the 258 max match; breakAt 96/160 kill gain).
//   * Large K 48 -> 40: -66 B vs K32, ~same time as K48 (K32's time saving
//     did not reproduce across processes — CPU noise on this VM is +-20%;
//     K40 is the safe middle). K24/K16 cost too many bytes for the saving.
//   * Large brute-RGBA (i003-type: unigram streams): passes 3 -> 2
//     (funding: +55 B for -0.7..-1.8 s — the cheapest funding measured).
//   * Band height 22 for large brute banded streams (i003-type): the
//     entry tried only band heights 45 and 90. Measured with the real
//     optimal encoder: i003 band22 -269 B vs band45 (screen agrees:
//     106,631 < 106,916, so the screen-pick rule takes it); band22 is
//     worse on filter-0 streams (i002 +93 B, i007 +88 B vs their winners),
//     so it is built ONLY when the winning filter is 'brute' and banding
//     already applies. Build cost ~0.2 s per stream.
//   * CUT (measured, not taken): subLensFinal=4 on large streams
//     (-504 B but +4.1 s — 139 pts/s, does not fit the wall); subLens=4
//     on all small passes (-117 B for +0.8 s on top of passes 6 — poor
//     ratio vs the final-pass-only subLensFinal); hashLen 4 (collect -10 s
//     wall but +2,623 B — 3-byte matches are invisible to a 4-byte hash);
//     hashBits 19 (byte-identical to 18, no time saving); breakAt 64/96
//     on small streams (+1,510/+807 B — the walk stops before the long
//     matches); coveredSkip — skipping the chain walk where the shifted
//     match is already long (+7,975 to +11,708 B: the walk finds much
//     longer matches at covered positions, the shift alone is not enough);
//     level-1 screening (picks 'brute' on i002/i008 where level 6 picks
//     filter 0 — wrong winners; the screen deflate is only ~1.1 s of
//     the ~7 s entry overhead anyway); block 128 KiB on small (+390 B);
//     splitStep 16384 on large (+353 B); 256 KiB blocks on i006/i007
//     (+530/+216 B); joint-lite resplit (the v11 joint round was -12 B
//     total — not worth a second split); K32 on small (i005 +30 B —
//     palette streams want the pairs); stale limits (CUT twice: stale64
//     costs +1,241/+1,304 B on i005/i008); reparsePasses 5 (no saving).
//   * Honest assessment (measured, kit scorer): v12 grade-local 770,507
//     (+2,130 over v11's 768,377), 8/8 exact, passed=1, L1 regrade
//     reproduced byte-for-byte, two direct runs byte-identical. Direct
//     wall 36.2-36.8 s (user 36.8-37.0 s) — ~1.5 s over v11 and inside
//     v3's fatal zone, so the wall is the open risk: the ~35 s inferred
//     ceiling is unproven (v10/v11 live results will calibrate it), and
//     at the v3-implied factor (>=1.58x) 36.5 s local is ~58 s on the
//     grader — a pass, but with <2 s of margin. Still ~29k below the
//     prize line (~799.5k) and ~36k below rank 1: even matching zopfli-15
//     everywhere (~792k) would not reach the prize line — the leaders
//     beat zopfli-15 on the hidden set. v12 is the biggest jump available
//     inside the wall; the remaining gap needs a fundamentally faster
//     collect or a cheaper joint iteration, neither of which was found
//     in v12 (see VERIFICATION-v12.md for the full CUT list and trims).

// png-squeeze-01-v10 — lossless PNG re-encoder for 1280x720 screenshots.
// v10 changes vs v9 (all measured on the kit practice set, 1 CPU, this VM):
//   * Unigram initial tables (THE v10 lever, +~7,400 score points). Pass 1
//     with FIXED Huffman costs makes literals look expensive (8-9 bits), so
//     the DP locks into a match-heavy parse and later passes only refine
//     inside that basin — v9 diagnosed it but never escaped it. Starting
//     pass 1 from the raw byte unigram frequencies makes frequent bytes
//     cheap from the start, so the DP reaches the literal-heavy basin
//     zopfli-15 lives in (its i006 parse is 88% literals, lit-0 at 1 bit).
//     Measured: i006 -8,340 B, i003 -4,102 B at the same time. Applied ONLY
//     when the stream is LARGE (>1 MiB) and the winning filter is 'brute':
//     on small streams it is noise (+18..+34 B), on grey-brute i004 it
//     HURTS (+1,243 B — the match-heavy basin is right there), on filter-0
//     streams it is neutral (+4/-42 B). A unigram stream also needs less
//     chain (64, same bytes) and fewer passes (3, -57 B): literals dominate,
//     matches are rare.
//   * 512 KiB blocks (except one profile): zopfli emits ~12 blocks where
//     v9 emits ~33 on i007 — fewer, bigger blocks cut table overhead.
//     Measured: i002 -330 B, i003 -411 B, i007 -477 B (vs 128 KiB), small
//     streams -86..-129 B at 256 KiB. The exception is a large brute RGB
//     stream (i006: +525 B at 256 KiB, +1,644 B at 512 KiB — heterogeneous
//     rich data wants local tables), which keeps 128 KiB blocks. Small
//     streams use 256 KiB (512 KiB is a wash there, +/-30 B, and slower).
//   * Shifted-match propagation (free bytes): when position i-1 found a
//     match of length L at distance D, position i has the same match shifted
//     by one byte (L-1, same D) — exact, not a heuristic. Added as an extra
//     DP candidate (the walk itself is NOT limited — v9's limited walk cost
//     +3,503 B). Measured: i007 -86 B, i002 -118 B, ~free in time.
//   * Unrolled-4 match extension: byte-identical output, ~13% faster
//     collect (the chain walk is 60-70% of deflate time).
//   * K 64 -> 48: same bytes (+25 B over the set, noise) for less DP work.
//   * CUT (measured, not taken): subLens=ALL (-105..-286 B for +2-3 s per
//     instance — 0.03-0.09 B/ms); chain 1024 on large filter-0 (-1,865 B on
//     i007 at 128 KiB blocks but ~0 at 256/512 KiB blocks, +8 s — the gain
//     lives only at 128 KiB, and the time is not there); chain 2048
//     (0.07-0.15 B/ms); breakAt 32/64, stale 16/32, adaptive chain (all lose
//     +700..+3,200 B — every shortcut through the chain walk costs bytes);
//     adaptive+chain1024 (+2,978 B — the chainFn cuts exactly where the far
//     matches live); finer bands 15/30 rows (+/-100 B, not selectable by the
//     zlib-6 screen); passes 8/12 without unigram (only -178/-214 B on
//     i006 — iteration count was never the problem, the START was);
//     K 96 (0 B); hash4 (cut again).
//   * Honest assessment: v10 lands ~765k local, still ~30k below the prize
//     line (rank 50 ~795k) and ~41k below rank 1 — the remaining gap is
//     zopfli-15-grade joint iteration the 60 s wall cannot fund in JS
//     (zopfli-15 in C alone takes ~194 s on these streams). v10 is worth
//     submitting (clear +~10,700 over v9, the biggest single-version jump
//     in the series, at ~v9's runtime) — expect roughly rank 100-130, no
//     prize, but the closest yet.

// v9 changes vs v8 (all measured on the kit practice set, 1 CPU, this VM):
//   * Multi-band filter choice (NEW, the one fundamental v9 lever): the
//     winning filtered stream is re-built band by band (45 rows, then 90
//     rows if 45 looks promising): each band picks the best of the six
//     filter strategies by the real zlib-6 size of that band, with the
//     preceding 32 KiB as dictionary. Screenshots are regional — a title
//     bar wants filter 1/2, a flat area wants filter 0, text wants brute —
//     so one filter for the whole image leaves bytes on the table. Measured
//     under the optimal encoder: i002 band90 -3,684 B, i003 band45 -1,226 B,
//     i007 band45 -353 B (total -5,263 B, ~+8,700 score points). The banded
//     stream is used only for LARGE streams (>1 MiB filtered) and only when
//     its zlib-6 gain is >= 0.5% of the winner's screen — smaller gains do
//     not transfer to the optimal encoder (measured: i006 banded +745 B
//     worse, i005 small-stream banding +204 B worse, i001 +20 B worse).
//     Band assemblies reuse the screening streams (no extra applyFilters);
//     cost ~1.4 s over the whole set. A banded stream uses chain 256, not
//     the filter-0 512: its residual bands make deep chains uneconomical
//     (measured: banded 256 -> 512 costs +5,558 ms for only -1,119 B).
//     Net vs v8 on practice: -4,444 B IDAT (i002 -3,075, i003 -1,226,
//     i007 -143) at ~v8's runtime (assemblies +1.4 s, deflate -0.9 s).
//   * CUT (measured, not taken): covered-skip chain walk (saves ~2x collect
//     time but +3,503 B on i007 — far long matches at "covered" positions
//     matter); hash4 (no faster, +65..+884 B — 3-byte matches matter);
//     greedy-init DP start (i006 166,327 vs 166,208 — the DP does NOT sit in
//     a bad fixed point; zopfli-15's edge is joint parse+split iteration,
//     not the start); entropy-brute filter (worse than zlib-4 brute on all 4
//     big instances); fixed filter 3 (far worse everywhere); chain 1024 for
//     large filter-0 streams (i007 -1,655 B but +3.0 s — unaffordable in the
//     wall budget; the bytes are real but the time is not there, see below);
//     chain 2048 (0.07 B/ms); passes 5+ (still improving per-block but the
//     re-parse already captures it: full-set 4 -> 15 is only -221 B);
//     breakAt 258 (-164 B for +1.8 s); small-stream banding (does not
//     transfer); finer block splits (4K/2K: -219 B for +2-3 s, still bad).
//   * Honest assessment: v9 lands ~756k, still ~32k below the prize
//     line (rank 50 ~788,539) and ~49k below rank 1. The remaining gap is
//     deflate quality: zopfli-15 reaches 485,888 IDAT on these streams vs
//     our ~512,000 — its joint parse+table+split iteration converges to a
//     literal-heavy parse ours does not reach (our per-block passes keep
//     improving through pass 7 but the split+reparse pipeline caps the
//     gain). Closing that needs a joint parse/split iteration that does not
//     fit the ~35 s wall budget. v9 is worth submitting (clear +~7,400 over
//     v8, same wall class) — expect roughly rank 150-170, no prize.
//   * v8 scored 748,957 local (submitted live 28 Nov, grading); v9 must
//     beat it clearly to be submitted.


// make.fun bounty "Squeeze screenshots into the smallest PNG, 27 November
// 2026". Node 22, no dependencies, no I/O outside /input, /output, /bot and
// /tmp, no clock, no randomness, no environment reads as a source of
// variation: the same input always produces the same bytes.
//
// Pipeline, per image:
//   1. Decode the stored RGBA PNG (own inflate via node:zlib, own unfilter).
//   2. Analyse the pixels: distinct colours (<=256 -> a palette form is
//      possible), all-grey, all-opaque, and whether every transparent pixel
//      shares one colour (then a tRNS key replaces the alpha channel).
//   3. Build candidate encodings (colour form + per-row filter choice) and
//      screen each with zlib level 6, counting PLTE/tRNS overhead, keeping
//      the smallest. Filter choices per row: fixed 0/1/2/4, minimum absolute
//      residual sum, and brute force — each row's filter picked by the real
//      deflated size of that row given the 32 KiB that precede it.
//   4. Re-encode the winning filtered stream with the smaller of zlib level 9
//      and an own optimal-parse deflate (hash-chain LZ77 + forward dynamic
//      programming over literal/match choices + optimal Huffman tables per
//      128 KiB block, in the manner of zopfli), written from scratch here.
//
// v5 changes vs v4 (all measured on the kit practice set, 1 CPU, this VM):
//   * Adaptive block splitting (zopfli-style): after the optimal parse, each
//     128 KiB block's token stream is split where per-part Huffman tables
//     reduce total bits (split points every 16 KiB of input, parts >= 8 KiB,
//     at most 2 splits per block). Measured: -1,734 B at the same chain.
//   * Large-stream chain 32 -> 128: the deeper chain finds the far matches
//     that splitting then exploits (i003 -1,741 B, i006 -2,752 B vs chain 32
//     with splitting). Chain 256 adds only 849 B more; not worth the time.
//   * Everything else is v4: same screening (zlib-6), same filter search,
//     same optimal-parse DP, same byte budget. v5 reuses v4's verified code;
//     only the block emission and the large-stream chain changed.
//   * WHY v5 exists: v4 scored 714,563 live (rank 568/2758); top 1 is
//     800,545. The gap is deflate quality: the reference zopfli-grade
//     compressor scores ~760-790 and oxipng ~789-802 on this data (RULES.txt).
//     v5 closes part of that gap with block splitting + a deeper chain.
//     A 1,000,000 score is NOT reachable: it needs every instance at
//     scale_bytes/2 (total <= 291,036 B), but even a lower bound that assumes
//     impossible 1-bit Huffman codes caps the score at 986,911, and the best
//     measured deflate (zopfli, 1 iteration) reaches only 777 on these
//     streams. Realistic ceiling ~800-810; v5 chases rank 1 toward it.
//     (Ceiling proof: out/ceiling-1m.md in the v5 work notes.)
//
// Local verification (kit scorer, practice set): score TBD, 8/8 exact,
// passed=1. v4 live scored 714,563; v5 must beat it clearly to be submitted.

import { deflateSync, inflateSync, constants } from 'node:zlib';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

// ---------------------------------------------------------------------------
// v14: WASM deflate — the optimal-parse deflate core (deflateV6JS below,
// the JS original) ported to AssemblyScript and compiled to WebAssembly.
// Byte-identical output for identical inputs/opts (verified on all 8
// practice streams, all prefixes, and 5 opt variants incl. subLensFinal=4).
// Speed on this VM (i002 stream, no-split): 1.65x (full v13 opts) to 2.26x
// (with subLensFinal=4); the DP alone is 7.6x faster, the hash-chain walk
// only 1.6x (memory-latency bound: pointer-chasing through prev[]).
// The wasm bytes live in this file as base64 (repo stays far under 1 MiB);
// they are instantiated synchronously at startup. If instantiation ever
// fails, the entry falls back to the JS original (same bytes out).
// NOTE: the grader runs node /bot/main.ts with no network and no installs;
// WebAssembly.Module/Instance are Node builtins, so no dependency is added.
// ---------------------------------------------------------------------------
const WASM_B64 = 'AGFzbQEAAAABWAtgAn9/AX9gBH9/f38Bf2AGf39/f39/AGAEf39/fwBgA39/fwBgAAF/YAAAYAh/f39/f39/fwF/YAF/AGATf39/f39/f39/f39/f39/f39/fwF/YAF/AX8CDQEDZW52BWFib3J0AAMDFhUAAAEEBwECAwMIBQACBgEGBQQJAgoFBgEBgASAQAanA1N/AUEAC38BQQALfwFBAAt/AUEAC38BQQALfwFBAAt/AUEAC38BQQALfwFBAAt/AUEAC38BQQALfwFBAAt/AUEAC38BQQALfwFBAAt/AUEAC38BQQALfwFBAAt/AUEAC38BQQALfwFBAAt/AUEAC38BQQALfwFBAAt/AUEAC38BQQALfwFBAAt/AUEAC38BQQALfwFBAAt/AUEAC38BQQALfwFBAAt/AUEAC38BQQALfwFBAAt/AUEAC38BQQALfwFBfwt/AUEAC38BQQALfwFBAAt/AUEAC38BQQALfwFBAAt/AUEAC38BQQALfwFBAAt/AUEAC38BQQALfwFBgIABC38BQYDAAAt/AUEAC38BQQALfwFBAAt/AUEAC38BQQALfwFBAAt/AUEAC38BQQALfwFBAAt/AUEAC38BQQALfwFBAAt/AUEAC38BQQALfwFBAAt/AUEAC38BQQALfwFBAAt/AUEAC38BQQALfwFBAAt/AUEAC38BQYACC38BQSgLfwFBAwt/AUEDC38BQX8LfwFBAAt/AUEDC38BQYACC38BQYABCwcmBAVhbGxvYwAVB2RlZmxhdGUAEwdoZWFwVG9wABEGbWVtb3J5AgAIAQ4MARAKyGkVLAAgASAAQRRrKAIQQQJ2TwRAQcANQYAOQc4AQSkQAAALIAAgAUECdGooAgALxAQBCH8gACABIwgjCRAGGiMZQaACQQ8jGxADRQRAA0AgBUGgAkgEQCMbIAVqIwggBWotAAA6AAAgBUEBaiEFDAELCwsjGkEgQQ8jHBADRQRAA0AgAkEgSARAIxwgAmojCSACai0AADoAACACQQFqIQIMAQsLCwNAIANBHkgEQEEBIAQjHCADai0AABshBCADQQFqIQMMAQsLIARFBEAjHEEBOgAACyAAIAEjGyMcEAYhCAJ/IxshAiMcIQdBACEEQZ4CIQMDQCADQYECSgR/IAIgA2pBAWstAAAFQQELRQRAIANBAWshAwwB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';
let wasm = null;
try {
  const wasmMod = new WebAssembly.Module(Buffer.from(WASM_B64, 'base64'));
  wasm = new WebAssembly.Instance(wasmMod, {
    env: { abort() { throw new Error('wasm abort'); } },
  }).exports;
} catch (e) { wasm = null; }

function deflateV6(data, opts) {
  if (wasm === null) return deflateV6JS(data, opts);
  const dPtr = wasm.alloc(data.length);
  new Uint8Array(wasm.memory.buffer).set(data, dPtr);
  const oPtr = wasm.alloc(data.length + 65536);
  const outLen = wasm.deflate(
    dPtr, data.length, oPtr,
    opts.hashBits, opts.maxChain, opts.K, opts.passes, opts.subLens,
    opts.subLensFinal === undefined ? -1 : opts.subLensFinal,
    opts.splitStep || 16384, opts.splitMin || 8192,
    opts.splitDepth === undefined ? 1 : opts.splitDepth,
    opts.reparse ? 1 : 0, opts.reparsePasses || 2,
    opts.initTables === 'unigram' ? 1 : 0,
    opts.blockBytes || 131072,
    opts.coveredThresh === undefined ? 1e9 : opts.coveredThresh,
    opts.coveredChain === undefined ? opts.maxChain : opts.coveredChain,
    opts.breakAt === undefined ? 128 : opts.breakAt,
  );
  return new Uint8Array(wasm.memory.buffer.slice(oPtr, oPtr + outLen));
}

import { join } from 'node:path';

const INPUT_DIR = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// ---------------------------------------------------------------------------
// PNG container: CRC, chunk assembly, IHDR
// ---------------------------------------------------------------------------

const PNG_SIG = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf, from, to) {
  let c = -1;
  for (let i = from; i < to; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function chunkBytes(type, data) {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out, 4, 8 + data.length));
  return out;
}

function assemblePng(chunks) {
  let total = PNG_SIG.length;
  for (const c of chunks) total += c.length;
  const out = new Uint8Array(total);
  out.set(PNG_SIG, 0);
  let at = PNG_SIG.length;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

function ihdr(width, height, colourType) {
  const data = new Uint8Array(13);
  const view = new DataView(data.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  data[8] = 8; // bit depth
  data[9] = colourType;
  return chunkBytes('IHDR', data);
}

// ---------------------------------------------------------------------------
// Decoding: PNG -> RGBA pixels
// ---------------------------------------------------------------------------

const CHANNELS = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };

function paethPredictor(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  return pb <= pc ? b : c;
}

function decodePng(bytes) {
  if (bytes.length < 8) throw new Error('file too short for a PNG');
  for (let i = 0; i < 8; i++) if (bytes[i] !== PNG_SIG[i]) throw new Error('not a PNG');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let at = 8;
  let header = null;
  let palette = null;
  let trns = null;
  const idatParts = [];
  while (at + 8 <= bytes.length) {
    const len = view.getUint32(at);
    const type = String.fromCharCode(bytes[at + 4], bytes[at + 5], bytes[at + 6], bytes[at + 7]);
    const data = bytes.subarray(at + 8, at + 8 + len);
    at += 12 + len;
    if (type === 'IHDR') {
      const dv = new DataView(data.buffer, data.byteOffset, 13);
      header = { width: dv.getUint32(0), height: dv.getUint32(4), depth: data[8], colourType: data[9] };
    } else if (type === 'PLTE') palette = data;
    else if (type === 'tRNS') trns = data;
    else if (type === 'IDAT') idatParts.push(data);
    else if (type === 'IEND') break;
  }
  if (header === null) throw new Error('no IHDR');
  const { width, height, colourType } = header;
  const bpp = CHANNELS[colourType];
  const stride = width * bpp;
  const rawLen = height * (stride + 1);
  const raw = inflateSync(idatParts.length === 1 ? idatParts[0] : Buffer.concat(idatParts), {
    maxOutputLength: rawLen + 1,
  });
  if (raw.length !== rawLen) throw new Error('unexpected inflate length');
  const samples = new Uint8Array(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const src = y * (stride + 1) + 1;
    const dst = y * stride;
    const above = dst - stride;
    for (let i = 0; i < stride; i++) {
      const left = i >= bpp ? samples[dst + i - bpp] : 0;
      const up = y > 0 ? samples[above + i] : 0;
      const upLeft = y > 0 && i >= bpp ? samples[above + i - bpp] : 0;
      let predict = 0;
      if (filter === 1) predict = left;
      else if (filter === 2) predict = up;
      else if (filter === 3) predict = (left + up) >> 1;
      else if (filter === 4) predict = paethPredictor(left, up, upLeft);
      samples[dst + i] = (raw[src + i] + predict) & 0xff;
    }
  }
  const count = width * height;
  const rgba = new Uint8Array(count * 4);
  if (colourType === 6) {
    rgba.set(samples);
  } else if (colourType === 2) {
    const key = trns === null ? -1 : (trns[1] << 16) | (trns[3] << 8) | trns[5];
    for (let i = 0, s = 0, d = 0; i < count; i++, s += 3, d += 4) {
      const rgb = (samples[s] << 16) | (samples[s + 1] << 8) | samples[s + 2];
      rgba[d] = samples[s];
      rgba[d + 1] = samples[s + 1];
      rgba[d + 2] = samples[s + 2];
      rgba[d + 3] = rgb === key ? 0 : 255;
    }
  } else if (colourType === 0) {
    const key = trns === null ? -1 : trns[1];
    for (let i = 0, d = 0; i < count; i++, d += 4) {
      const g = samples[i];
      rgba[d] = g;
      rgba[d + 1] = g;
      rgba[d + 2] = g;
      rgba[d + 3] = g === key ? 0 : 255;
    }
  } else if (colourType === 4) {
    for (let i = 0, s = 0, d = 0; i < count; i++, s += 2, d += 4) {
      rgba[d] = samples[s];
      rgba[d + 1] = samples[s];
      rgba[d + 2] = samples[s];
      rgba[d + 3] = samples[s + 1];
    }
  } else {
    // palette
    const entries = palette.length / 3;
    const lut = new Uint8Array(entries * 4);
    for (let e = 0; e < entries; e++) {
      lut[e * 4] = palette[e * 3];
      lut[e * 4 + 1] = palette[e * 3 + 1];
      lut[e * 4 + 2] = palette[e * 3 + 2];
      lut[e * 4 + 3] = trns !== null && e < trns.length ? trns[e] : 255;
    }
    for (let i = 0, d = 0; i < count; i++, d += 4) {
      const e = samples[i];
      rgba[d] = lut[e * 4];
      rgba[d + 1] = lut[e * 4 + 1];
      rgba[d + 2] = lut[e * 4 + 2];
      rgba[d + 3] = lut[e * 4 + 3];
    }
  }
  return { width, height, rgba };
}

// ---------------------------------------------------------------------------
// Row filters
// ---------------------------------------------------------------------------

function filterRow(type, cur, prev, bpp, out) {
  const n = cur.length;
  if (type === 0) {
    out.set(cur);
    return;
  }
  for (let i = 0; i < n; i++) {
    const left = i >= bpp ? cur[i - bpp] : 0;
    const up = prev === null ? 0 : prev[i];
    const upLeft = prev !== null && i >= bpp ? prev[i - bpp] : 0;
    let predict = 0;
    if (type === 1) predict = left;
    else if (type === 2) predict = up;
    else if (type === 3) predict = (left + up) >> 1;
    else predict = paethPredictor(left, up, upLeft);
    out[i] = (cur[i] - predict) & 0xff;
  }
}

// Sum of |signed byte| residuals — a cheap proxy for how compressible a row is.
function absResidualSum(row) {
  let sum = 0;
  for (let i = 0; i < row.length; i++) {
    const v = row[i];
    sum += v < 128 ? v : 256 - v;
  }
  return sum;
}

const BRUTE_WINDOW = 32768; // deflate's dictionary window

// Filter `samples` (width x height x bpp) into a filtered byte stream.
// `choice` is a fixed filter 0..4, or 'minsum' / 'brute'.
// 'brute' scores each row's five filters by the real deflated size of that
// single row, with the preceding 32 KiB as the dictionary (level 4).
function applyFilters(samples, width, height, bpp, choice) {
  const stride = width * bpp;
  const raw = new Uint8Array(height * (stride + 1));
  const trials = [];
  for (let t = 0; t < 5; t++) {
    const row = new Uint8Array(stride + 1);
    row[0] = t;
    trials.push(row);
  }
  for (let y = 0; y < height; y++) {
    const cur = samples.subarray(y * stride, (y + 1) * stride);
    const prev = y === 0 ? null : samples.subarray((y - 1) * stride, y * stride);
    const at = y * (stride + 1);
    if (typeof choice === 'number') {
      raw[at] = choice;
      filterRow(choice, cur, prev, bpp, raw.subarray(at + 1, at + 1 + stride));
      continue;
    }
    const context = raw.subarray(Math.max(0, at - BRUTE_WINDOW), at);
    let bestType = 0;
    let bestCost = Infinity;
    for (let t = 0; t < 5; t++) {
      filterRow(t, cur, prev, bpp, trials[t].subarray(1));
      let cost;
      if (choice === 'minsum') cost = absResidualSum(trials[t].subarray(1));
      else {
        cost = deflateSync(
          trials[t],
          context.length === 0
            ? { level: 4, memLevel: 9 }
            : { level: 4, memLevel: 9, dictionary: context },
        ).length;
      }
      if (cost < bestCost) {
        bestCost = cost;
        bestType = t;
      }
    }
    raw.set(trials[bestType], at);
  }
  return raw;
}

// ---------------------------------------------------------------------------
// Image analysis: which colour forms can represent these pixels exactly?
// ---------------------------------------------------------------------------

function pixelWords(rgba) {
  const aligned = rgba.byteOffset % 4 === 0 ? rgba : rgba.slice();
  return new Uint32Array(aligned.buffer, aligned.byteOffset, aligned.length >>> 2);
}

function analyseImage(rgba) {
  const total = rgba.length >>> 2;
  const words = pixelWords(rgba);
  let allOpaque = true;
  let allGrey = true;
  const counts = new Map();
  let tooManyColours = false;
  for (let i = 0, d = 0; i < total; i++, d += 4) {
    if (rgba[d + 3] !== 255) allOpaque = false;
    if (rgba[d] !== rgba[d + 1] || rgba[d] !== rgba[d + 2]) allGrey = false;
    if (!tooManyColours) {
      const w = words[i];
      const prev = counts.get(w);
      if (prev === undefined) {
        if (counts.size === 256) tooManyColours = true;
        else counts.set(w, 1);
      } else counts.set(w, prev + 1);
    }
  }
  let colours = null;
  if (!tooManyColours) {
    colours = [...counts.entries()].map(([word, count]) => {
      const bytes = new Uint8Array(Uint32Array.of(word).buffer);
      return { rgba: [bytes[0], bytes[1], bytes[2], bytes[3]], word, count };
    });
  }
  return { allOpaque, allGrey, colours };
}

// If every non-opaque pixel is fully transparent AND shares one colour, and no
// opaque pixel uses that colour, the image can drop its alpha channel and key
// that one colour with tRNS instead. Returns that colour's value, else null.
function singleTransparentKey(rgba, grey) {
  let key = -1;
  for (let d = 0; d < rgba.length; d += 4) {
    const a = rgba[d + 3];
    if (a === 255) continue;
    if (a !== 0) return null;
    const v = grey ? rgba[d] : (rgba[d] << 16) | (rgba[d + 1] << 8) | rgba[d + 2];
    if (key === -1) key = v;
    else if (key !== v) return null;
  }
  if (key === -1) return null;
  for (let d = 0; d < rgba.length; d += 4) {
    if (rgba[d + 3] !== 255) continue;
    const v = grey ? rgba[d] : (rgba[d] << 16) | (rgba[d + 1] << 8) | rgba[d + 2];
    if (v === key) return null;
  }
  return key;
}

function channelSamples(rgba, colourType) {
  const total = rgba.length >>> 2;
  if (colourType === 6) return rgba;
  const ch = colourType === 0 ? 1 : colourType === 4 ? 2 : 3;
  const out = new Uint8Array(total * ch);
  for (let i = 0, d = 0, s = 0; i < total; i++, d += 4, s += ch) {
    if (colourType === 0) out[s] = rgba[d];
    else if (colourType === 4) {
      out[s] = rgba[d];
      out[s + 1] = rgba[d + 3];
    } else {
      out[s] = rgba[d];
      out[s + 1] = rgba[d + 1];
      out[s + 2] = rgba[d + 2];
    }
  }
  return out;
}

// Palette order: transparent entries first (so tRNS can be short), then by
// frequency ('count') or by luminance ('luminance').
function orderPalette(colours, order) {
  const luminance = (c) => 299 * c.rgba[0] + 587 * c.rgba[1] + 114 * c.rgba[2];
  return [...colours].sort((x, y) => {
    const tx = x.rgba[3] === 255 ? 1 : 0;
    const ty = y.rgba[3] === 255 ? 1 : 0;
    if (tx !== ty) return tx - ty;
    if (tx === 0 && x.rgba[3] !== y.rgba[3]) return x.rgba[3] - y.rgba[3];
    if (order === 'luminance') return luminance(x) - luminance(y) || x.word - y.word;
    return y.count - x.count || x.word - y.word;
  });
}

function buildPaletteForm(rgba, colours, order) {
  const entries = orderPalette(colours, order);
  const indexOf = new Map(entries.map((c, i) => [c.word, i]));
  const plte = new Uint8Array(entries.length * 3);
  let lastTransparent = 0;
  entries.forEach((c, i) => {
    plte[i * 3] = c.rgba[0];
    plte[i * 3 + 1] = c.rgba[1];
    plte[i * 3 + 2] = c.rgba[2];
    if (c.rgba[3] !== 255) lastTransparent = i + 1;
  });
  const trns =
    lastTransparent === 0
      ? null
      : Uint8Array.from(entries.slice(0, lastTransparent), (c) => c.rgba[3]);
  const total = rgba.length >>> 2;
  const words = pixelWords(rgba);
  const indices = new Uint8Array(total);
  for (let i = 0; i < total; i++) indices[i] = indexOf.get(words[i]);
  return { plte, trns, indices };
}

// All candidate encodings for one image. Each form: colour type, bytes per
// pixel, sample bytes, optional PLTE/tRNS, and the filter choices to try.
function candidateForms(rgba) {
  const { allOpaque, allGrey, colours } = analyseImage(rgba);
  const forms = [];
  if (colours !== null) {
    for (const [order, filters] of [
      ['count', [0]],
      ['luminance', [0]],
    ]) {
      const p = buildPaletteForm(rgba, colours, order);
      forms.push({ colourType: 3, bpp: 1, samples: p.indices, plte: p.plte, trns: p.trns, filters });
    }
    if (!allGrey) return forms; // palette already covers every pixel exactly
  }
  const key = allOpaque ? null : singleTransparentKey(rgba, allGrey);
  let colourType;
  let trns = null;
  if (allGrey) {
    colourType = allOpaque || key !== null ? 0 : 4;
    if (key !== null) trns = Uint8Array.of(0, key);
  } else {
    colourType = allOpaque || key !== null ? 2 : 6;
    if (key !== null) {
      trns = Uint8Array.of(0, key >>> 16, 0, (key >>> 8) & 0xff, 0, key & 0xff);
    }
  }
  const bpp = { 0: 1, 2: 3, 4: 2, 6: 4 }[colourType];
  forms.push({
    colourType,
    bpp,
    samples: channelSamples(rgba, colourType),
    plte: null,
    trns,
    filters: [0, 1, 2, 4, 'brute'],
  });
  return forms;
}

function overheadBytes(form) {
  return (
    (form.plte === null ? 0 : 12 + form.plte.length) +
    (form.trns === null ? 0 : 12 + form.trns.length)
  );
}

function encodeForm(width, height, form, idat) {
  const chunks = [ihdr(width, height, form.colourType)];
  if (form.plte !== null) chunks.push(chunkBytes('PLTE', form.plte));
  if (form.trns !== null) chunks.push(chunkBytes('tRNS', form.trns));
  chunks.push(chunkBytes('IDAT', idat));
  chunks.push(chunkBytes('IEND', new Uint8Array(0)));
  return assemblePng(chunks);
}

// ---------------------------------------------------------------------------
// Optimal-parse deflate (zopfli-style), written from scratch for this entry.
// Hash-chain LZ77 match finding, forward dynamic-programming optimal parsing
// over literal/match choices, optimal Huffman tables per 128 KiB block.
// One DP pass per block, with the fixed Huffman costs as the cost model:
// further passes were measured to cost time and grow the tables without
// shrinking the output on these screenshots.
// ---------------------------------------------------------------------------

const LEN_BASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const LEN_EXTRA = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DIST_BASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
const DIST_EXTRA = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];

const LEN_CODE = new Int16Array(259);
const LEN_EBITS = new Uint8Array(259);
const LEN_EVAL = new Int16Array(259);
for (let c = 0; c < 29; c++) {
  for (let v = 0; v < (1 << LEN_EXTRA[c]); v++) {
    const L = LEN_BASE[c] + v;
    LEN_CODE[L] = 257 + c;
    LEN_EBITS[L] = LEN_EXTRA[c];
    LEN_EVAL[L] = v;
  }
}
const DIST_CODE = new Int16Array(32769);
const DIST_EBITS = new Uint8Array(32769);
const DIST_EVAL = new Int32Array(32769);
for (let c = 0; c < 30; c++) {
  for (let v = 0; v < (1 << DIST_EXTRA[c]); v++) {
    const d = DIST_BASE[c] + v;
    DIST_CODE[d] = c;
    DIST_EBITS[d] = DIST_EXTRA[c];
    DIST_EVAL[d] = v;
  }
}

const FIXED_LIT_LEN = new Uint8Array(288);
for (let i = 0; i < 144; i++) FIXED_LIT_LEN[i] = 8;
for (let i = 144; i < 256; i++) FIXED_LIT_LEN[i] = 9;
for (let i = 256; i < 280; i++) FIXED_LIT_LEN[i] = 7;
for (let i = 280; i < 288; i++) FIXED_LIT_LEN[i] = 8;
const FIXED_DIST_LEN = new Uint8Array(32).fill(5);

const CL_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

// Build Huffman code lengths from symbol frequencies, capped at maxBits.
// Returns a Uint8Array of lengths, or null if the cap cannot be met (the
// caller then falls back to fixed Huffman for that block).
function huffmanLengths(freq, maxBits) {
  const n = freq.length;
  const lengths = new Uint8Array(n);
  const syms = [];
  for (let i = 0; i < n; i++) if (freq[i] > 0) syms.push(i);
  const m = syms.length;
  if (m === 0) return lengths;
  if (m === 1) {
    lengths[syms[0]] = 1;
    return lengths;
  }
  // Binary heap over node ids. Leaves are 0..m-1 (syms[leaf]); internal nodes
  // are m..2m-2. Ties break by node id so the result is deterministic.
  const w = new Float64Array(2 * m);
  const parent = new Int32Array(2 * m).fill(-1);
  for (let i = 0; i < m; i++) w[i] = freq[syms[i]];
  const heap = new Int32Array(2 * m);
  let heapSize = 0;
  const heapLess = (a, b) => w[a] < w[b] || (w[a] === w[b] && a < b);
  const heapPush = (id) => {
    let i = heapSize++;
    heap[i] = id;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!heapLess(heap[i], heap[p])) break;
      const t = heap[i];
      heap[i] = heap[p];
      heap[p] = t;
      i = p;
    }
  };
  const heapPop = () => {
    const top = heap[0];
    heap[0] = heap[--heapSize];
    let i = 0;
    for (;;) {
      const l = 2 * i + 1, r = l + 1;
      let s = i;
      if (l < heapSize && heapLess(heap[l], heap[s])) s = l;
      if (r < heapSize && heapLess(heap[r], heap[s])) s = r;
      if (s === i) break;
      const t = heap[i];
      heap[i] = heap[s];
      heap[s] = t;
      i = s;
    }
    return top;
  };
  for (let i = 0; i < m; i++) heapPush(i);
  let next = m;
  for (let k = 0; k < m - 1; k++) {
    const a = heapPop();
    const b = heapPop();
    w[next] = w[a] + w[b];
    parent[a] = next;
    parent[b] = next;
    heapPush(next);
    next++;
  }
  const root = next - 1;
  let maxLen = 0;
  for (let i = 0; i < m; i++) {
    let d = 0;
    let node = i;
    while (node !== root) {
      node = parent[node];
      d++;
    }
    lengths[syms[i]] = d;
    if (d > maxLen) maxLen = d;
  }
  if (maxLen <= maxBits) return lengths;
  // Clamp to maxBits, then repair the Kraft sum to exactly 1 (in units of
  // 2^-maxBits) with a greedy lengthen/shorten loop: lengthen the
  // least-frequent code at the longest length below the cap (smallest Kraft
  // step, cheapest in bits); if that overshoots below 1, shorten the most
  // frequent code at the cap back down by one. Terminates: each lengthen
  // drops the sum by >= 1, each shorten raises it by exactly 1, and a
  // lengthened code is never shortened back in the same repair.
  const unit = 1 << maxBits;
  let total = 0;
  for (let i = 0; i < n; i++) {
    if (lengths[i] > maxBits) lengths[i] = maxBits;
    if (lengths[i] > 0) total += 1 << (maxBits - lengths[i]);
  }
  if (total === unit) return lengths;
  const touched = new Uint8Array(n);
  let guard = 0;
  while (total !== unit) {
    if (++guard > 100000) return null;
    if (total > unit) {
      let best = -1, bestLen = -1, bestFreq = Infinity;
      for (let i = 0; i < n; i++) {
        const l = lengths[i];
        if (l > 0 && l < maxBits && (l > bestLen || (l === bestLen && freq[i] < bestFreq))) {
          best = i;
          bestLen = l;
          bestFreq = freq[i];
        }
      }
      if (best < 0) return null;
      lengths[best]++;
      touched[best] = 1;
      total -= 1 << (maxBits - bestLen - 1);
    } else {
      let best = -1, bestFreq = -1;
      for (let i = 0; i < n; i++) {
        if (lengths[i] === maxBits && !touched[i] && freq[i] > bestFreq) {
          best = i;
          bestFreq = freq[i];
        }
      }
      if (best < 0) {
        for (let i = 0; i < n; i++) {
          if (lengths[i] === maxBits && freq[i] > bestFreq) {
            best = i;
            bestFreq = freq[i];
          }
        }
        if (best < 0) return null;
      }
      lengths[best]--;
      total += 1;
    }
  }
  return lengths;
}

// Canonical Huffman codes from lengths. Returns { codes, lengths } where
// codes[sym] is the code with its bits reversed, so it can be written with a
// plain LSB-first bit writer (deflate emits Huffman codes MSB-first).
function canonicalCodes(lengths) {
  const n = lengths.length;
  let maxLen = 0;
  for (let i = 0; i < n; i++) if (lengths[i] > maxLen) maxLen = lengths[i];
  const blCount = new Int32Array(maxLen + 1);
  for (let i = 0; i < n; i++) if (lengths[i] > 0) blCount[lengths[i]]++;
  const nextCode = new Int32Array(maxLen + 1);
  let code = 0;
  for (let b = 1; b <= maxLen; b++) {
    code = (code + blCount[b - 1]) << 1;
    nextCode[b] = code;
  }
  const codes = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    const l = lengths[i];
    if (l === 0) continue;
    let c = nextCode[l]++;
    let r = 0;
    for (let k = 0; k < l; k++) {
      r = (r << 1) | (c & 1);
      c >>= 1;
    }
    codes[i] = r;
  }
  return { codes, lengths };
}

// Bit writer (LSB-first packing, as deflate requires).
class BitWriter {
  constructor() {
    this.bytes = [];
    this.acc = 0;
    this.nbits = 0;
  }
  writeBits(value, count) {
    if (count === 0) return;
    this.acc |= (value & ((1 << count) - 1)) << this.nbits;
    this.nbits += count;
    while (this.nbits >= 8) {
      this.bytes.push(this.acc & 0xff);
      this.acc >>>= 8;
      this.nbits -= 8;
    }
  }
  writeCode(reversedCode, len) {
    this.writeBits(reversedCode, len);
  }
  alignToByte() {
    if (this.nbits > 0) {
      this.bytes.push(this.acc & 0xff);
      this.acc = 0;
      this.nbits = 0;
    }
  }
  finish() {
    this.alignToByte();
    return Uint8Array.from(this.bytes);
  }
}

// LZ77 match finding + optimal parsing (v6): a Pareto match cache plus an
// iterative dynamic-programming parse with sub-lengths.
//   * One hash-chain walk per block collects the Pareto-optimal (len, dist)
//     pairs per position (increasing distance, strictly increasing length --
//     a later pair is kept only if it beats every earlier pair, which is
//     exactly the non-dominated set). The DP then runs several passes over
//     the cached pairs, so iteration costs a DP pass, not a new chain walk.
//   * Pass 1 uses fixed Huffman costs; later passes use the tables built
//     from the previous pass. Symbols unused in the previous pass get the
//     fixed-Huffman length as their cost (never 0 -- a zero cost makes the
//     DP think the symbol is free and the parse collapses).
//   * Sub-lengths: for each pair, also relax the two largest length-code
//     bases below L. This closes the i002/i007 gap where zlib-9 used to win.
//   * A 17-bit hash is a pure speed win at the same quality (fewer false
//     chain candidates): the deflate runs ~25% faster than hash16.
// Measured (practice set): v5 544,859 B IDAT @ 25.1 s -> v6 ~524,600 B @
// ~21.7 s (P5, sub2, chain 128 large / 1024 small, split 8 KiB / 4 KiB).
let HASH_BITS = 16;
let HASH_SIZE = 1 << HASH_BITS;
let HASH_MASK = HASH_SIZE - 1;
function setHashBits(b) {
  HASH_BITS = b;
  HASH_SIZE = 1 << b;
  HASH_MASK = HASH_SIZE - 1;
}
const BLOCK_BYTES = 131072;
let SPLIT_STEP = 16384;
let SPLIT_MIN = 8192;

function hash3(data, p) {
  return ((data[p] << 10) ^ (data[p + 1] << 5) ^ data[p + 2]) & HASH_MASK;
}

// --- v6: Pareto match cache + iterative optimal parse ---
// Match collection is done ONCE per block (the expensive hash-chain walk);
// the DP then runs several passes over the cached pairs with improving cost
// models, so iteration costs a DP pass, not a new chain walk.
const WINDOW = 32768;
const MAX_MATCH = 258;

function v6hash(data, p, mask) {
  return ((data[p] << 10) ^ (data[p + 1] << 5) ^ data[p + 2]) & mask;
}

// Collect Pareto-optimal (len, dist) pairs per position in [bs, be).
// Pairs are stored flat (count per position, up to K pairs), ordered by
// increasing distance (chain order) with strictly increasing length: a later
// pair is kept only if its length beats every earlier pair's length, which is
// exactly the non-dominated set (an earlier pair is both closer and at least
// as long as any later pair that fails the test).
function collectPairs(data, bs, be, state, maxChain, K, bufs, opts) {
  const n = be - bs;
  const { count, len, dist } = bufs;
  const { head, prev } = state;
  const mask = HASH_SIZE - 1;
  head.fill(-1);
  let inserted = Math.max(0, bs - WINDOW);
  // v10: shifted-match propagation. When position i-1 found a match of
  // length L at distance D, position i has the SAME match shifted by one
  // byte (length L-1, same distance) — exact, not a heuristic. It is added
  // as an extra DP candidate, so the DP can use the far long match even
  // when the capped chain walk never reaches it. The walk itself is NOT
  // limited (v9's limited walk cost +3,503 B); only the candidate is added.
  const coveredThresh = opts && opts.coveredThresh !== undefined ? opts.coveredThresh : 1e9;
  const coveredChain = opts && opts.coveredChain !== undefined ? opts.coveredChain : maxChain;
  const breakAt = opts && opts.breakAt !== undefined ? opts.breakAt : 128;
  // v12: DataView dword match extension, hoisted out of the per-position
  // loop (v11 allocated one DataView per position — millions of short-lived
  // objects). Byte-identical to the unrolled-4 loop.
  const dv = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let shiftLen = 0;
  let shiftDist = 0;
  for (let i = 0; i < n; i++) {
    const g = bs + i;
    while (inserted < g) {
      const hh = v6hash(data, inserted, mask);
      prev[inserted] = head[hh];
      head[hh] = inserted;
      inserted++;
    }
    const maxLen = Math.min(MAX_MATCH, be - g);
    if (maxLen < 3) { count[i] = 0; shiftLen = 0; continue; }
    const h = v6hash(data, g, mask);
    let cand = head[h];
    let best = 2;
    let bestDist = 0;
    let c = 0;
    const limit = g - WINDOW;
    let steps = 0;
    const base = i * K;
    // v10: covered positions (a shifted match is available) keep the deep
    // walk; uncovered positions use maxChain. On unigram streams maxChain
    // is 64 but coveredChain stays at the v9-rule depth (256) — the shift
    // pair's source lives far back in the chain.
    const covered = shiftLen >= coveredThresh && shiftLen <= maxLen;
    const effChain = covered ? coveredChain : maxChain;
    while (cand >= limit && cand >= 0 && steps < effChain) {
      steps++;
      const d = g - cand;
      if (best < maxLen && data[cand + best] === data[g + best]) {
        // v12: DataView dword extension — byte-identical to the v10
        // unrolled-4 loop, faster collect (measured).
        let L = 0;
        const lim = maxLen - 3;
        while (L < lim) {
          if (dv.getUint32(cand + L, true) !== dv.getUint32(g + L, true)) break;
          L += 4;
        }
        while (L < maxLen && data[cand + L] === data[g + L]) L++;
        if (L > best) {
          if (c < K) { len[base + c] = L; dist[base + c] = d; c++; }
          best = L;
          bestDist = d;
          if (best >= breakAt) break;
        }
      }
      cand = prev[cand];
    }
    if (shiftLen >= coveredThresh && shiftLen <= maxLen && best < shiftLen) {
      if (c < K) { len[base + c] = shiftLen; dist[base + c] = shiftDist; c++; }
      best = shiftLen;
      bestDist = shiftDist;
    }
    count[i] = c;
    if (best >= 3 && bestDist > 0) { shiftLen = best - 1; shiftDist = bestDist; }
    else { shiftLen = 0; shiftDist = 0; }
  }
  return bufs;
}

// Sub-lengths: for a match of length L, the useful shorter lengths are the
// LARGEST lengths of each length-code below L (a code's top: base + 2^extra - 1).
// Within one length-code every length costs the same (same code + same number
// of extra bits), so the longest length of a code dominates all shorter ones
// in that code. (v6 used the code BASES instead — e.g. for L=100 it tried 99,
// same code as 100 hence useless, and 83, dominated by 98 at the same cost.)
// Precomputed once: SUB1T/SUB2T/SUB3T[L] = the three largest code-tops < L.
// v11: SUBALL[L] = every length-code top below L (for subLens>=4: try all of
// them, like zopfli's optimal parse, instead of only the top 3).
const CODE_TOP = new Int16Array(29);
for (let c = 0; c < 29; c++) CODE_TOP[c] = LEN_BASE[c] + (1 << LEN_EXTRA[c]) - 1;
const SUB1T = new Int16Array(259);
const SUB2T = new Int16Array(259);
const SUB3T = new Int16Array(259);
const SUBALL = new Array(259);
for (let L = 3; L <= 258; L++) {
  let s1 = 0, s2 = 0, s3 = 0;
  const all = [];
  for (let b = 0; b < 29; b++) {
    const t = CODE_TOP[b];
    if (t >= L) break;
    s3 = s2; s2 = s1; s1 = t;
    all.push(t);
  }
  SUB1T[L] = s1;
  SUB2T[L] = s2;
  SUB3T[L] = s3;
  SUBALL[L] = all;
}

function relaxMatch(cost, endLen, endDist, i, L, D, ci, litBits, distBits) {
  const mc = ci + litBits[LEN_CODE[L]] + LEN_EBITS[L] + distBits[DIST_CODE[D]] + DIST_EBITS[D];
  if (mc < cost[i + L]) { cost[i + L] = mc; endLen[i + L] = L; endDist[i + L] = D; }
}

// Forward DP over the cached Pareto pairs, with integer (bit) costs.
// litBits/distBits are Uint8Array code lengths. Returns tokens like optimalParse.
// subLens: 0 = pairs only; 1-3 = also relax the top sub-lengths per pair.
// pairBase: pairs are indexed by (g - pairBase); for a whole block it equals
// bs, for a re-parsed part it is the block start. Match lengths are capped
// at (be - g) so a part's tokens never cross the part boundary.
function dpParse(data, bs, be, pairs, K, litBits, distBits, scratch, subLens, pairBase) {
  if (pairBase === undefined) pairBase = bs;
  const n = be - bs;
  const { count, len, dist } = pairs;
  const cost = scratch.cost;
  const endLen = scratch.endLen;
  const endDist = scratch.endDist;
  const tmp = scratch.tmp;
  const INF = 1e9;
  cost.fill(INF, 0, n + 1);
  cost[0] = 0;
  for (let i = 0; i < n; i++) {
    const ci = cost[i];
    if (ci === INF) continue;
    const g = bs + i;
    const lc = ci + litBits[data[g]];
    if (lc < cost[i + 1]) { cost[i + 1] = lc; endLen[i + 1] = 1; endDist[i + 1] = 0; }
    const pi = g - pairBase;
    const cnt = count[pi];
    const base = pi * K;
    const maxL = be - g;
    for (let k = 0; k < cnt; k++) {
      let L = len[base + k];
      if (L > maxL) L = maxL;
      if (L < 3) continue;
      const D = dist[base + k];
      relaxMatch(cost, endLen, endDist, i, L, D, ci, litBits, distBits);
      if (subLens >= 1) {
        const s1 = SUB1T[L];
        if (s1 >= 3) relaxMatch(cost, endLen, endDist, i, s1, D, ci, litBits, distBits);
      }
      if (subLens >= 2) {
        const s2 = SUB2T[L];
        if (s2 >= 3) relaxMatch(cost, endLen, endDist, i, s2, D, ci, litBits, distBits);
      }
      if (subLens >= 3) {
        const s3 = SUB3T[L];
        if (s3 >= 3) relaxMatch(cost, endLen, endDist, i, s3, D, ci, litBits, distBits);
      }
      if (subLens >= 4) {
        // v11: every length-code top below L. SUBALL is ascending, so the
        // last three entries are SUB1T/SUB2T/SUB3T (already relaxed above);
        // relax the rest.
        const all = SUBALL[L];
        for (let q = 0; q < all.length - 3; q++) {
          relaxMatch(cost, endLen, endDist, i, all[q], D, ci, litBits, distBits);
        }
      }
    }
  }
  let t = 0;
  let p = n;
  while (p > 0) {
    const L = endLen[p];
    if (L <= 0) throw new Error('dpParse: unreachable position');
    if (L === 1) {
      tmp[t * 4] = data[bs + p - 1];
      tmp[t * 4 + 1] = -1;
      tmp[t * 4 + 2] = -1;
      tmp[t * 4 + 3] = 0;
      t++;
      p -= 1;
    } else {
      const d = endDist[p];
      tmp[t * 4] = LEN_CODE[L];
      tmp[t * 4 + 1] = LEN_EVAL[L];
      tmp[t * 4 + 2] = DIST_CODE[d];
      tmp[t * 4 + 3] = DIST_EVAL[d];
      t++;
      p -= L;
    }
  }
  const tokens = new Int32Array(t * 4);
  for (let i = 0; i < t; i++) {
    const s = (t - 1 - i) * 4;
    tokens[i * 4] = tmp[s];
    tokens[i * 4 + 1] = tmp[s + 1];
    tokens[i * 4 + 2] = tmp[s + 2];
    tokens[i * 4 + 3] = tmp[s + 3];
  }
  return tokens;
}

// Tables for the next DP pass, built from the previous pass's tokens.
// Zero lengths are patched to fixed-Huffman (never 0 — a zero cost makes
// the DP think the symbol is free and the parse collapses).
function tablesFromTokens(tokens) {
  const stats = tokenStats(tokens, FIXED_LIT_LEN, FIXED_DIST_LEN);
  let ll = huffmanLengths(stats.freqLit, 15);
  let dl = huffmanLengths(stats.freqDist, 15);
  if (ll === null) ll = FIXED_LIT_LEN;
  if (dl === null) dl = FIXED_DIST_LEN;
  ll = ll.slice();
  dl = dl.slice();
  for (let i = 0; i < 288; i++) if (ll[i] === 0) ll[i] = FIXED_LIT_LEN[i];
  for (let i = 0; i < 32; i++) if (dl[i] === 0) dl[i] = FIXED_DIST_LEN[i];
  let anyDist = false;
  for (let i = 0; i < 30; i++) if (dl[i] > 0) anyDist = true;
  if (!anyDist) { dl[0] = 1; }
  return { litBits: ll, distBits: dl };
}

// One block: collect Pareto pairs once, then DP passes. Pass 1 uses fixed
// Huffman costs; later passes use the tables built from the previous pass.
// v10: unigram initial tables (see header). Pass 1 from the raw byte
// frequencies instead of fixed Huffman costs, so frequent bytes are cheap
// from the start and the DP can reach the literal-heavy basin. Dist codes
// stay fixed (no distance distribution is known before parsing). Symbols
// absent from the block are patched to fixed lengths, never 0.
function unigramTables(data, bs, be) {
  const freq = new Int32Array(288);
  for (let i = bs; i < be; i++) freq[data[i]]++;
  let ll = huffmanLengths(freq, 15);
  if (ll === null) ll = FIXED_LIT_LEN;
  ll = ll.slice();
  for (let i = 0; i < 288; i++) if (ll[i] === 0) ll[i] = FIXED_LIT_LEN[i];
  return { litBits: ll, distBits: FIXED_DIST_LEN };
}

function parseBlock(data, bs, be, state, opts, pairBufs, scratch) {
  collectPairs(data, bs, be, state, opts.maxChain, opts.K, pairBufs, opts);
  let litBits = FIXED_LIT_LEN;
  let distBits = FIXED_DIST_LEN;
  if (opts.initTables === 'unigram') {
    const u = unigramTables(data, bs, be);
    litBits = u.litBits;
    distBits = u.distBits;
  }
  let tokens = dpParse(data, bs, be, pairBufs, opts.K, litBits, distBits, scratch, opts.subLens || 0);
  for (let pass = 1; pass < opts.passes; pass++) {
    const t = tablesFromTokens(tokens);
    litBits = t.litBits;
    distBits = t.distBits;
    // v11: subLensFinal — the extra sub-lengths only matter on the final pass
    // (when the tables are accurate); earlier passes use plain subLens.
    const sl = (pass === opts.passes - 1 && opts.subLensFinal !== undefined) ? opts.subLensFinal : (opts.subLens || 0);
    tokens = dpParse(data, bs, be, pairBufs, opts.K, litBits, distBits, scratch, sl);
  }
  return tokens;
}

// v7: re-parse one part [ps, pe) of a block with its own cost model, reusing
// the block's cached Pareto pairs (no new chain walk). Matches are capped at
// the part end. Returns tokens covering exactly [ps, pe).
function parsePart(data, ps, pe, pairBufs, blockBs, opts, scratch, passes) {
  let litBits = FIXED_LIT_LEN;
  let distBits = FIXED_DIST_LEN;
  if (opts.initTables === 'unigram') {
    const u = unigramTables(data, ps, pe);
    litBits = u.litBits;
    distBits = u.distBits;
  }
  let tokens = dpParse(data, ps, pe, pairBufs, opts.K, litBits, distBits, scratch, opts.subLens || 0, blockBs);
  for (let pass = 1; pass < passes; pass++) {
    const t = tablesFromTokens(tokens);
    litBits = t.litBits;
    distBits = t.distBits;
    const sl = (pass === passes - 1 && opts.subLensFinal !== undefined) ? opts.subLensFinal : (opts.subLens || 0);
    tokens = dpParse(data, ps, pe, pairBufs, opts.K, litBits, distBits, scratch, sl, blockBs);
  }
  return tokens;
}

// Byte length covered by tokens[a..b).
function partByteRange(tokens, a, b) {
  let bytes = 0;
  for (let t = a; t < b; t++) {
    const d = tokens[t * 4 + 2];
    if (d < 0) bytes += 1;
    else bytes += LEN_BASE[tokens[t * 4] - 257] + tokens[t * 4 + 1];
  }
  return bytes;
}

// Count token frequencies and the token bit cost under given code lengths.
function tokenStats(tokens, litLen, distLen) {
  const freqLit = new Int32Array(288);
  const freqDist = new Int32Array(32);
  let bits = 0;
  const ntok = tokens.length >> 2;
  for (let t = 0; t < ntok; t++) {
    const sym = tokens[t * 4];
    if (tokens[t * 4 + 2] < 0) {
      freqLit[sym]++;
      bits += litLen[sym];
    } else {
      freqLit[sym]++;
      freqDist[tokens[t * 4 + 2]]++;
      bits += litLen[sym] + LEN_EXTRA[sym - 257] + distLen[tokens[t * 4 + 2]] + DIST_EXTRA[tokens[t * 4 + 2]];
    }
  }
  freqLit[256]++; // end of block
  bits += litLen[256];
  return { freqLit, freqDist, bits };
}

// RLE-encode a code-length array into (symbol, extraVal, extraBits) triples,
// following the 16/17/18 repeat codes.
function rleLengths(lengths) {
  const seq = [];
  const freq = new Int32Array(19);
  let i = 0;
  const n = lengths.length;
  const push = (sym, val, bits) => {
    seq.push(sym, val, bits);
    freq[sym]++;
  };
  while (i < n) {
    const v = lengths[i];
    if (v === 0) {
      let run = 0;
      while (i + run < n && lengths[i + run] === 0) run++;
      i += run;
      while (run >= 11) {
        const take = Math.min(run, 138);
        push(18, take - 11, 7);
        run -= take;
      }
      if (run >= 3) {
        push(17, run - 3, 3);
        run = 0;
      }
      while (run > 0) {
        push(0, 0, 0);
        run--;
      }
    } else {
      push(v, 0, 0);
      i++;
      let run = 0;
      while (i + run < n && lengths[i + run] === v) run++;
      i += run;
      while (run >= 3) {
        const take = Math.min(run, 6);
        push(16, take - 3, 2);
        run -= take;
      }
      while (run > 0) {
        push(v, 0, 0);
        run--;
      }
    }
  }
  return { seq: Int32Array.from(seq), freq };
}

// Plan a dynamic block: returns null when the Huffman tables cannot be built
// (caller falls back to a fixed block), else a plan with the exact bit cost.
function planDynamic(tokens, litLen, distLen, tokenBits) {
  let hlit = 286;
  while (hlit > 257 && litLen[hlit - 1] === 0) hlit--;
  let hdist = 30;
  while (hdist > 1 && distLen[hdist - 1] === 0) hdist--;
  const all = new Uint8Array(hlit + hdist);
  all.set(litLen.subarray(0, hlit), 0);
  all.set(distLen.subarray(0, hdist), hlit);
  const { seq, freq } = rleLengths(all);
  const clLen = huffmanLengths(freq, 7);
  if (clLen === null) return null;
  const cl = canonicalCodes(clLen);
  let hclen = 19;
  while (hclen > 4 && clLen[CL_ORDER[hclen - 1]] === 0) hclen--;
  let bits = 3 + 5 + 5 + 4 + 3 * hclen;
  const nseq = seq.length / 3;
  for (let s = 0; s < nseq; s++) {
    bits += clLen[seq[s * 3]] + seq[s * 3 + 2];
  }
  bits += tokenBits;
  return { hlit, hdist, hclen, clLen, clCodes: cl.codes, seq, bits };
}

function emitTokens(bw, tokens, litCodes, litLen, distCodes, distLen) {
  const ntok = tokens.length >> 2;
  for (let t = 0; t < ntok; t++) {
    const sym = tokens[t * 4];
    bw.writeCode(litCodes[sym], litLen[sym]);
    const d = tokens[t * 4 + 2];
    if (d >= 0) {
      bw.writeBits(tokens[t * 4 + 1], LEN_EXTRA[sym - 257]);
      bw.writeCode(distCodes[d], distLen[d]);
      bw.writeBits(tokens[t * 4 + 3], DIST_EXTRA[d]);
    }
  }
  bw.writeCode(litCodes[256], litLen[256]);
}

function emitFixed(bw, tokens, isFinal) {
  bw.writeBits(isFinal ? 1 : 0, 1);
  bw.writeBits(1, 2);
  const litCodes = canonicalCodes(FIXED_LIT_LEN).codes;
  const distCodes = canonicalCodes(FIXED_DIST_LEN).codes;
  emitTokens(bw, tokens, litCodes, FIXED_LIT_LEN, distCodes, FIXED_DIST_LEN);
}

function fixedBits(tokens) {
  let bits = 3;
  const ntok = tokens.length >> 2;
  for (let t = 0; t < ntok; t++) {
    const sym = tokens[t * 4];
    if (tokens[t * 4 + 2] < 0) bits += FIXED_LIT_LEN[sym];
    else {
      bits += FIXED_LIT_LEN[sym] + LEN_EXTRA[sym - 257] + 5 + DIST_EXTRA[tokens[t * 4 + 2]];
    }
  }
  bits += FIXED_LIT_LEN[256];
  return bits;
}

// Adler-32 (zlib trailer, over the uncompressed data).
function adler32(data) {
  let a = 1, b = 0;
  const MOD = 65521;
  let i = 0;
  while (i < data.length) {
    const end = Math.min(data.length, i + 5552);
    // Four bytes per step: a += d0+d1+d2+d3; b += 4*aOld + 4*d0 + 3*d1
    // + 2*d2 + d3 (expanding b's running sum over the four bytes).
    const wend = end - 3;
    for (; i < wend; i += 4) {
      const d0 = data[i], d1 = data[i + 1], d2 = data[i + 2], d3 = data[i + 3];
      b += 4 * a + 4 * d0 + 3 * d1 + 2 * d2 + d3;
      a += d0 + d1 + d2 + d3;
    }
    for (; i < end; i++) {
      a += data[i];
      b += a;
    }
    a %= MOD;
    b %= MOD;
  }
  return ((b << 16) | a) >>> 0;
}

// Deflate `data` (Uint8Array) with optimal parsing. Returns a zlib stream.
// `maxChain` bounds the hash-chain walk in findMatches.

// ---------------------------------------------------------------------------
// v5: adaptive block splitting (zopfli-style). After the optimal parse produces
// tokens for a 128 KiB block, try splitting the token stream so each part gets
// its own Huffman tables; keep splits that reduce total bits. Tokens are
// unchanged (no re-parse). Measured: -1,734 B vs v4 on the practice set at the
// same chain, and it unlocks more of the deeper chain's gain on large streams.
// ---------------------------------------------------------------------------
function rangeCost(tokens) {
  const fs = tokenStats(tokens, FIXED_LIT_LEN, FIXED_DIST_LEN);
  let litLen = huffmanLengths(fs.freqLit, 15);
  let distLen = huffmanLengths(fs.freqDist, 15);
  if (litLen === null) litLen = FIXED_LIT_LEN;
  if (distLen === null) distLen = FIXED_DIST_LEN;
  let anyDist = false;
  for (let i = 0; i < 30; i++) if (distLen[i] > 0) anyDist = true;
  if (!anyDist) { distLen = distLen.slice(); distLen[0] = 1; }
  const stats = tokenStats(tokens, litLen, distLen);
  const dyn = planDynamic(tokens, litLen, distLen, stats.bits);
  const dynBits = dyn === null ? Infinity : dyn.bits;
  const fixBits = fixedBits(tokens);
  return { bits: Math.min(dynBits, fixBits), dyn, litLen, distLen, fixBits };
}
function emitRange(bw, tokens, isFinal) {
  const { dyn, litLen, distLen, fixBits } = rangeCost(tokens);
  if (dyn !== null && dyn.bits <= fixBits) {
    const litCodes = canonicalCodes(litLen).codes;
    const distCodes = canonicalCodes(distLen).codes;
    bw.writeBits(isFinal ? 1 : 0, 1);
    bw.writeBits(2, 2);
    bw.writeBits(dyn.hlit - 257, 5);
    bw.writeBits(dyn.hdist - 1, 5);
    bw.writeBits(dyn.hclen - 4, 4);
    for (let k = 0; k < dyn.hclen; k++) bw.writeBits(dyn.clLen[CL_ORDER[k]], 3);
    const nseq = dyn.seq.length / 3;
    for (let s = 0; s < nseq; s++) {
      const sym = dyn.seq[s * 3];
      bw.writeCode(dyn.clCodes[sym], dyn.clLen[sym]);
      bw.writeBits(dyn.seq[s * 3 + 1], dyn.seq[s * 3 + 2]);
    }
    emitTokens(bw, tokens, litCodes, litLen, distCodes, distLen);
  } else {
    emitFixed(bw, tokens, isFinal);
  }
}
function tokenBytePos(tokens) {
  const ntok = tokens.length >> 2;
  const pos = new Int32Array(ntok + 1);
  for (let t = 0; t < ntok; t++) {
    const d = tokens[t * 4 + 2];
    if (d < 0) pos[t + 1] = pos[t] + 1;
    else pos[t + 1] = pos[t] + LEN_BASE[tokens[t * 4] - 257] + tokens[t * 4 + 1];
  }
  return pos;
}
function findSplits(tokens, a, b, depth) {
  const whole = rangeCost(tokens.subarray(a * 4, b * 4));
  const pos = tokenBytePos(tokens.subarray(a * 4, b * 4));
  const totalBytes = pos[pos.length - 1];
  // v13 BUG FIX (found 28 Nov, diffing entry vs harness): this used to
  // hardcode MIN_PART 4096 / STEP 8192, silently ignoring the SPLIT_STEP /
  // SPLIT_MIN globals that deflateV6 sets from opts — so v12's documented
  // small-stream splitStep 4096 and every finer split since never ran in
  // the shipped entry (only in the harness). Now honours the globals, as
  // the harness reference implementation does.
  const MIN_PART = SPLIT_MIN;
  const STEP = SPLIT_STEP;
  let best = null;
  for (let cutBytes = STEP; cutBytes + MIN_PART <= totalBytes; cutBytes += STEP) {
    let lo = 0, hi = pos.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (pos[mid] < cutBytes) lo = mid + 1; else hi = mid; }
    const s = a + lo;
    if (s <= a || s >= b) continue;
    const cL = rangeCost(tokens.subarray(a * 4, s * 4)).bits;
    const cR = rangeCost(tokens.subarray(s * 4, b * 4)).bits;
    if (best === null || cL + cR < best.cost) best = { s, cost: cL + cR };
  }
  if (best === null || best.cost >= whole.bits) return [];
  if (depth <= 0) return [best.s];
  return [
    ...findSplits(tokens, a, best.s, depth - 1),
    best.s,
    ...findSplits(tokens, best.s, b, depth - 1),
  ];
}

function deflateV6JS(data, opts) {
  const n = data.length;
  if (n === 0) {
    // One empty fixed block.
    const bw0 = new BitWriter();
    bw0.writeBits(1, 1);
    bw0.writeBits(1, 2);
    const litCodes0 = canonicalCodes(FIXED_LIT_LEN).codes;
    bw0.writeCode(litCodes0[256], FIXED_LIT_LEN[256]);
    const body0 = bw0.finish();
    const out0 = new Uint8Array(body0.length + 6);
    out0[0] = 0x78;
    out0[1] = 0x9c;
    out0.set(body0, 2);
    out0[out0.length - 1] = 1; // adler32 of empty input
    return out0;
  }
  setHashBits(opts.hashBits);
  const BB = opts.blockBytes || BLOCK_BYTES;
  SPLIT_STEP = opts.splitStep || 16384;
  SPLIT_MIN = opts.splitMin || 8192;
  const splitDepth = opts.splitDepth === undefined ? 1 : opts.splitDepth;
  const head = new Int32Array(HASH_SIZE).fill(-1);
  const prev = new Int32Array(n);
  const state = { head, prev, inserted: 0 };
  const bw = new BitWriter();
  const pairBufs = {
    count: new Uint8Array(BB),
    len: new Int16Array(BB * opts.K),
    dist: new Int32Array(BB * opts.K),
  };
  const scratch = {
    cost: new Int32Array(BB + 1),
    endLen: new Int32Array(BB + 1),
    endDist: new Int32Array(BB + 1),
    tmp: new Int32Array(BB * 4),
  };
  let bs = 0;
  while (bs < n) {
    const be = Math.min(n, bs + BB);
    const isFinal = be === n;
    const tokens = parseBlock(data, bs, be, state, opts, pairBufs, scratch);
    const storedBytes = 5 * Math.ceil((be - bs) / 65535) + (be - bs);
    const wholeCost = rangeCost(tokens).bits;
    if (storedBytes <= Math.ceil(wholeCost / 8) && storedBytes <= Math.ceil(fixedBits(tokens) / 8)) {
      let at = bs;
      while (at < be) {
        const chunk = Math.min(65535, be - at);
        const last = at + chunk === be && isFinal;
        bw.writeBits(last ? 1 : 0, 1);
        bw.writeBits(0, 2);
        bw.alignToByte();
        bw.writeBits(chunk, 16);
        bw.writeBits(0xffff ^ chunk, 16);
        for (let k = 0; k < chunk; k++) bw.bytes.push(data[at + k]);
        at += chunk;
      }
    } else {
      const cuts = findSplits(tokens, 0, tokens.length >> 2, splitDepth);
      const bounds = [0, ...cuts, tokens.length >> 2];
      for (let p = 0; p < bounds.length - 1; p++) {
        let part = tokens.subarray(bounds[p] * 4, bounds[p + 1] * 4);
        if (opts.reparse && bounds.length > 2) {
          // Byte range of this part within the block.
          let ps = bs;
          for (let q = 0; q < bounds[p]; q++) {
            const d = tokens[q * 4 + 2];
            ps += d < 0 ? 1 : LEN_BASE[tokens[q * 4] - 257] + tokens[q * 4 + 1];
          }
          const pe = ps + partByteRange(tokens, bounds[p], bounds[p + 1]);
          const retok = parsePart(data, ps, pe, pairBufs, bs, opts, scratch, opts.reparsePasses || 2);
          if (rangeCost(retok).bits < rangeCost(part).bits) part = retok;
        }
        emitRange(bw, part, isFinal && p === bounds.length - 2);
      }
    }
    bs = be;
  }
  const body = bw.finish();
  const out = new Uint8Array(body.length + 6);
  out[0] = 0x78; out[1] = 0x9c;
  out.set(body, 2);
  const ad = adler32(data);
  out[out.length - 4] = (ad >>> 24) & 0xff;
  out[out.length - 3] = (ad >>> 16) & 0xff;
  out[out.length - 2] = (ad >>> 8) & 0xff;
  out[out.length - 1] = ad & 0xff;
  return out;
}


// ---------------------------------------------------------------------------
// One image: screen candidates, re-encode the winner as small as we can.
// ---------------------------------------------------------------------------

const SCREEN_OPTS = { level: 6, memLevel: 8, strategy: constants.Z_DEFAULT_STRATEGY };

// Work budget for the optimal-parse deflate, in filtered input bytes, across
// the whole set. The run has a 60 s wall for 8 images and the program must
// not read the clock, so the budget is counted in bytes, not seconds: past
// ~24 MB of optimal-parse input the remaining images fall back to zlib
// level 9, which keeps the run inside the wall instead of timing out and
// scoring nothing. A set of this competition's shape totals ~17 MB.
let optimalBytesUsed = 0;
const OPTIMAL_BYTE_BUDGET = 24 * 1024 * 1024;

// v9: build a multi-band filtered stream. `streams` maps each filter choice
// of the winning form to its full filtered stream (built during screening).
// Each band of `bandRows` rows takes the filter whose band bytes deflate
// smallest under zlib-6, with the preceding 32 KiB of the assembled stream
// as the dictionary (so cross-band matches within the window still count).
// Deterministic: no clock, no randomness; the same input always picks the
// same filters.
function bandedStream(streams, width, height, bpp, bandRows) {
  const stride = width * bpp;
  const rowLen = stride + 1;
  const out = new Uint8Array(height * rowLen);
  const keys = Object.keys(streams);
  for (let b = 0; b < Math.ceil(height / bandRows); b++) {
    const y0 = b * bandRows;
    const y1 = Math.min(height, y0 + bandRows);
    const at = y0 * rowLen;
    const ctx = out.subarray(Math.max(0, at - BRUTE_WINDOW), at);
    let bestKey = keys[0];
    let bestLen = Infinity;
    for (const k of keys) {
      const seg = streams[k].subarray(y0 * rowLen, y1 * rowLen);
      const n = deflateSync(
        seg,
        ctx.length === 0
          ? { level: 6, memLevel: 8 }
          : { level: 6, memLevel: 8, dictionary: ctx },
      ).length;
      if (n < bestLen) {
        bestLen = n;
        bestKey = k;
      }
    }
    out.set(streams[bestKey].subarray(y0 * rowLen, y1 * rowLen), y0 * rowLen);
  }
  return out;
}

function squeezeImage(rgba, width, height) {
  let best = null;
  let bestScreen = 0; // zlib-6 size of the winning filtered stream (no overhead)
  let bestStreams = null; // choice -> filtered stream, for the winning form
  for (const form of candidateForms(rgba)) {
    const overhead = overheadBytes(form);
    const streams = {};
    for (const choice of form.filters) {
      const filtered = applyFilters(form.samples, width, height, form.bpp, choice);
      streams[choice] = filtered;
      const screen = deflateSync(filtered, SCREEN_OPTS).length;
      const size = screen + overhead;
      if (best === null || size < best.size) {
        best = { form, filtered, size, choice };
        bestScreen = screen;
        bestStreams = streams;
      }
    }
  }
  // v9: multi-band filter choice, large streams only. Rebuild the winning
  // stream band by band (45 rows first; 90 rows only if 45 already looks
  // promising), each band taking the best filter by its real zlib-6 size
  // with the preceding 32 KiB as dictionary. Apply only when the gain is
  // >= 0.5% of the winner's screen: smaller gains do not transfer to the
  // optimal encoder (measured on practice: i006 banded +745 B worse,
  // small-stream banding +20..+204 B worse). best.choice is left as the
  // original winner's choice, so the chain rule below still keys on it.
  // A banded stream uses chain 256, not the filter-0 512: its residual
  // bands make deep chains uneconomical (measured on banded streams,
  // 256 -> 512 costs +5,558 ms for only -1,119 B, 0.20 B/ms; the pure
  // filter-0 streams keep v8's 512).
  let banded = false;
  if (best.filtered.length > 1048576) {
    const b45 = bandedStream(bestStreams, width, height, best.form.bpp, 45);
    const s45 = deflateSync(b45, SCREEN_OPTS).length;
    if (bestScreen - s45 >= 0.005 * bestScreen) {
      // v11: b90 is BUILT only when b45's gain is >= 2% of the screen (b90
      // won only on i002, whose b45 gain was 5.1%; i003/i007 at 0.66%/0.55%
      // kept b45). The 0.5% gate still decides whether banding applies at
      // all — raising it to 2% here would silently drop banding for i003/i007.
      let bandedStreamBytes = b45;
      let sBand = s45;
      if (bestScreen - s45 >= 0.02 * bestScreen) {
        const b90 = bandedStream(bestStreams, width, height, best.form.bpp, 90);
        const s90 = deflateSync(b90, SCREEN_OPTS).length;
        if (s90 <= s45) {
          bandedStreamBytes = b90;
          sBand = s90;
        }
      }
      // v12: band height 22 for large brute banded streams (i003-type):
      // measured with the real optimal encoder, band22 beats band45 by
      // 269 B there (screen agrees: 106,631 < 106,916, so the screen-pick
      // rule takes it). On filter-0 streams band22 is worse (+88/+93 B),
      // so it is only built when the winning filter is 'brute'. Build
      // cost ~0.2 s per stream.
      if (best.choice === 'brute') {
        const b22 = bandedStream(bestStreams, width, height, best.form.bpp, 22);
        const s22 = deflateSync(b22, SCREEN_OPTS).length;
        if (s22 <= sBand) {
          bandedStreamBytes = b22;
          sBand = s22;
        }
      }
      best.filtered = bandedStreamBytes;
      bestScreen = sBand;
      best.size = sBand + overheadBytes(best.form);
      banded = true;
    } else if (best.choice === 'brute') {
      // v15: b45 missed the 0.5% gate, but a finer band can still clear it
      // (measured: i006 b45 gain 0.36%, b22 0.42%, b5 0.56%; the optimal
      // encoder says band5 is -1,982 B vs unbanded, band22 -1,759 B —
      // the screen UNDERESTIMATES banding on rich unigram streams, so
      // the gate must be re-tried at the finer heights, not just b45).
      // Only reached when b45 fails, so the extra builds cost ~0.4 s
      // and only on streams like i006. Pick the better screen of b22/b5.
      const b22 = bandedStream(bestStreams, width, height, best.form.bpp, 22);
      const s22 = deflateSync(b22, SCREEN_OPTS).length;
      const b5 = bandedStream(bestStreams, width, height, best.form.bpp, 5);
      const s5 = deflateSync(b5, SCREEN_OPTS).length;
      const sFine = Math.min(s22, s5);
      if (bestScreen - sFine >= 0.005 * bestScreen) {
        best.filtered = s5 <= s22 ? b5 : b22;
        bestScreen = sFine;
        best.size = sFine + overheadBytes(best.form);
        banded = true;
      }
    }
  }
  let idat = null;
  if (optimalBytesUsed + best.filtered.length <= OPTIMAL_BYTE_BUDGET) {
    optimalBytesUsed += best.filtered.length;
    // Chain budget (measured): the chain walk is the bottleneck and the
    // quality limiter. Large streams whose winning filter is 0 (raw bytes:
    // pixel-aligned repeats live far apart in the stream, so the 3-byte
    // prefix chain is long and a 256 cap truncates it before the far long
    // match) get 512; other large streams stay at 256 (their filtered
    // residuals are less repetitive, chain 512 gains ~nothing there).
    // Small streams keep the v7 policy (palette 1024, other 512).
    // v10 recipe (all rules key on stream properties, never instance ids):
    // unigram init only for LARGE brute streams (i003/i006-type: the
    // literal-heavy basin; it hurts small grey-brute and is noise elsewhere);
    // a unigram stream needs only chain 64; passes=3 and reparsePasses=3
    // for every stream (batch 8/9: passes 4 / reparse 5 cost +6.5 s of CPU
    // for only −393 B); blocks are 512 KiB
    // except a large brute RGB stream (i006-type: heterogeneous rich data
    // wants local tables), which keeps 128 KiB; small streams use 256 KiB.
    const large = best.filtered.length > 1048576;
    const small = !large;
    const unigram = large && best.choice === 'brute';
    // v11: deep chain for large filter-0 banded streams (i002/i007-type):
    // uncovered positions walk the full 1024, covered positions (shifted
    // match already >= 32 long) are capped at 512 in v17 (was 256) — the
    // covered-chain curve is steep (i002 -526 B, i007 -86 B at 512;
    // 640 buys +835 pts more but the full entry then measures
    // 32.5-33.3 s user CPU, inside the timeout grey zone: v5 passed
    // at 32.2 s, v8 timed out at ~34 s — so 512 is the safe level).
    // baseChain is the v9-rule chain; a unigram stream walks only 64 steps
    // at uncovered positions, but covered positions keep the v9-rule depth
    // (the shift pair's source lives far back in the chain — measured:
    // coveredChain 64 instead of 256 costs +680 B on i003, +140 B on i006).
    // v12 small chains, TRIMMED for the wall (measured): palette stays
    // 1024 (i001/i005 are indistinguishable by every cheap metric, yet
    // chain 2048 costs +3 s on i005 for +0.1 s on i001 — no safe
    // discriminator, so no palette-2048); grey filter-0 -> 1024,
    // grey brute -> 768 (batch 7: i004-c768 gains 22 B AND -1.15 s
    // vs 1024; i008-c1536 keeps 93% of the 2048 gain but 1024 is
    // -0.69 s cheaper and the wall needs it). Small passes 5
    // (batch 11: -63 pts for -0.4 s DP; reparse 5 saves ~0 s, kept 6).
    // coveredChain follows maxChain — never lower it (long matches live
    // at covered positions).
    const smallChain = best.form.colourType === 3 ? 2048
      : (best.choice === 0 ? 1536 : 768);
    const baseChain = small
      ? smallChain
      : (banded ? 256 : (best.choice === 0 ? 512 : 256));
    const maxChain = unigram ? 64 : baseChain;
    const blockBytes = large && best.choice === 'brute' && best.form.colourType === 2
      ? 131072
      : large ? 524288 : 262144;
    const deepChain = large && !unigram && best.choice === 0 && banded;
    const trim3 = unigram && best.form.colourType === 6;
    const opt = deflateV6(best.filtered, {
      hashBits: 18,
      maxChain: deepChain ? 1024 : maxChain,
      K: large ? 40 : 48,
      passes: small ? 4 : (trim3 ? 2 : 4),
      subLens: 3,
      // v13: subLensFinal=4 ALSO on large filter-0 banded (deep-chain)
      // streams (batch 7: i002+i007 hold -332 B of the -488 B slf4-all
      // gain). It was briefly CUT for the wall, then RESTORED: direct
      // wall runs show slf4 costs ~0 s (37.2/38.1 s with it vs
      // 37.9/38.2 s without — the harness DP delta was throttling
      // noise), so +~460 pts for ~0 s is a clear keep. slf4 on
      // i003/i006 stays off (-156 B, unclear cost, unmeasured in entry).
      subLensFinal: 4,
      // v13: finer block splits (measured, batches 2-5, 9-10 + entry
      // runs): small 4096/2048 depth 2 (xxfine 1024/512 gained only
      // -92 B entry for ~+1 s split — trimmed back; depth 2 kept, it
      // holds most of the gain: entry small total -86 B); large unigram
      // RGB (i006-type) 2048/1024 (-287 B entry); other large 4096/2048
      // (-18/-32 B on i002/i007). Unigram RGBA (i003-type) also
      // 4096/2048: finer splits HURT its real band22 stream by +17 B
      // in the entry (harness said -124 B on the stale pre-band22
      // stream — the harness misleads here; the entry run decides).
      // Joint resplit CUT (batch 1/3: -5 B fine, -29 B xfine).
      splitStep: small ? 4096 : (unigram && best.form.colourType === 2 ? 2048 : 4096),
      splitMin: small ? 2048 : (unigram && best.form.colourType === 2 ? 1024 : 2048),
      splitDepth: 2,
      reparse: true,
      reparsePasses: small ? 5 : 4,
      initTables: unigram ? 'unigram' : 'fixed',
      blockBytes,
      coveredThresh: deepChain ? 32 : 3,
      coveredChain: deepChain ? 512 : baseChain,
      breakAt: deepChain ? 256 : 128,
    });
    idat = opt;
    // zlib-9 fallback only when the optimal parse looks weak: on practice
    // opt beats z9 by >=1,300 B on all 8 instances (opt/z6 <= 0.927), so
    // skipping it saves ~1 s; the check below keeps the insurance for any
    // scored instance where opt comes out unusually weak.
    if (opt.length > 0.92 * bestScreen) {
      const z9 = deflateSync(best.filtered, { level: 9, memLevel: 9 });
      if (z9.length < idat.length) idat = z9;
    }
  } else {
    idat = deflateSync(best.filtered, { level: 9, memLevel: 9 });
  }
  return encodeForm(width, height, best.form, idat);
}

// ---------------------------------------------------------------------------
// Main: every instance under /input/<id>/image.png -> /output/<id>/image.png
// ---------------------------------------------------------------------------

for (const id of readdirSync(INPUT_DIR).sort()) {
  const { width, height, rgba } = decodePng(
    new Uint8Array(readFileSync(join(INPUT_DIR, id, 'image.png'))),
  );
  mkdirSync(join(OUTPUT_DIR, id), { recursive: true });
  writeFileSync(join(OUTPUT_DIR, id, 'image.png'), squeezeImage(rgba, width, height));
}
