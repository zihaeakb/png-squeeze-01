# png-squeeze-01-v14

Lossless PNG re-encoder for 1280x720 screenshots (make.fun bounty
png-squeeze-01-run-20261127). One program, `main.ts`, answers all 8
instances of a set in one run (Node 22, no dependencies beyond Node
builtins).

## What v14 changes vs v13

The optimal-parse deflate core now runs in **WebAssembly**: the JS core
(`deflateV6`, kept below as `deflateV6JS`) was ported 1:1 to
AssemblyScript (`exp-v14/wasm/deflate.ts`) and compiled to a 14,844-byte
`.wasm` module, embedded in `main.ts` as base64 and instantiated
synchronously at startup. Output is **byte-identical** to the JS core
(verified on all 8 practice streams, all input prefixes, and 5 option
variants). If WASM instantiation ever fails, the entry falls back to the
JS core — same bytes out.

Whole-entry wall on this VM: **26.1–26.6 s direct** (v13: 37.8–38.3 s),
back under the ~32 s live ceiling (v5/v7 passed live at ~32 s CPU;
v8 at ~34 s timed out). Deflate alone is 1.65x faster (v13 opts) to
2.26x (with subLensFinal=4); the DP is 7.6x faster, the hash-chain
walk only 1.6x (memory-latency bound).

Scoring change vs v13 (measured in the entry, not the harness):
`subLensFinal=4` on all streams (−154 B) and `splitDepth 2` on large
streams too (−39 B). Total **−193 B** vs v13.

## Verification

See `VERIFICATION-v14.md` in `~/workspace/makefun/exp-v14/` for the
full report: grade-local score, per-instance points, direct-run walls,
RSS, byte-identity checks, CUT levers re-measured in the entry, and the
honest assessment (not a prize candidate; best shippable entry if the
grader tolerates ~27 s local).

## Grade locally

From the kit directory:

```
node cli/makefun.mjs grade-local --kit . --bot /path/to/png-squeeze-01-v14 --driver process
```
