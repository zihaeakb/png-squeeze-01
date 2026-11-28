# png-squeeze-01-v15

Lossless PNG re-encoder for 1280x720 screenshots (make.fun bounty
png-squeeze-01-run-20261127). One program, `main.ts`, answers all 8
instances of a set in one run (Node 22, no dependencies beyond Node
builtins).

## What v15 changes vs v14

Grade-local **773,804 (+2,363 vs v14's 771,441)**, 8/8 exact, L1 regrade
byte-identical. All changes measured in the entry (grade-local + direct
runs), not the harness:

- **Band-5 fallback for large brute streams (−1,982 B on i006):** when
  band45 misses the 0.5% screen gate, the gate is re-tried at band22/band5
  and the better screen applies if it clears 0.5%. The zlib-6 screen
  underestimates banding on rich unigram streams — the optimal encoder
  says band5 is −1,982 B vs unbanded on i006. The other large streams
  keep their picks (i002 band90, i003 band22, i007 band45 — verified by
  running the optimal encoder on every band height).
- **Large passes 3 → 5 + reparsePasses 3 → 5 (−435 B):** i002 −81,
  i003 −129, i006 −21, i007 −204, for ~+1.8 s.
- **Palette chain 1024 → 2048 (−124 B):** i001 −79, i005 −45, for ~+1.0 s.
  (v12 cut this in the JS era; the WASM port changed the economics.)
- **Small grey filter-0 chain 1024 → 1536 (−93 B on i008)** for ~+0.4 s.

CUT in v15 (all measured): palette filter search, 'minsum' filter,
band11/band5 on i002/i003/i007, subLens=4 on non-final passes (hurts
i007), small passes 5 → 8, large K 40 → 48, i003 passes 2 → 3, and the
joint split↔reparse convergence loop (v13 measured it at −5/−29 B —
not worth a WASM change at this wall).

## Wall — read before submitting

Direct runs: **31.7–31.9 s** (user 31.5–31.8 s), RSS 352–403 MiB.
Inside the ~32 s hard limit, but with almost no margin: v5/v7 passed
live at ~32 s local CPU, v8 at ~34 s timed out. v15 is the
highest-scoring entry that plausibly survives the grader, and the
riskiest on the wall since v13. Submit v14 (27.9–28.4 s, 771,441)
first; submit v15 only after v14's live result is known, and only if
the live wall picture still leaves room.

## The WASM core (from v14)

The optimal-parse deflate core runs in **WebAssembly**: the JS core
(`deflateV6`, kept below as `deflateV6JS`) was ported 1:1 to
AssemblyScript (`exp-v14/wasm/deflate.ts`) and compiled to a 14,844-byte
`.wasm` module, embedded in `main.ts` as base64 and instantiated
synchronously at startup. Output is **byte-identical** to the JS core
(verified on all 8 practice streams, all input prefixes, and 5 option
variants). If WASM instantiation ever fails, the entry falls back to the
JS core — same bytes out. (Note: v15's new levers are all in the
JS-side option/banding selection, so the WASM blob is unchanged from
v14 and the byte-identity proof still stands.)

## Verification

See `VERIFICATION-v15.md` in `~/workspace/makefun/exp-v15/` for the
full report: grade-local score, per-instance points, direct-run walls,
RSS, byte-identity checks, CUT levers, and the honest assessment
(still ~27k below the prize line — not a prize candidate).

## Grade locally

From the kit directory:

```
node cli/makefun.mjs grade-local --kit . --bot /path/to/png-squeeze-01-v15 --driver process
```
