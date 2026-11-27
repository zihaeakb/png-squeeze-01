// png-squeeze-01 — lossless PNG re-encoder for 1280x720 screenshots.
// Written in this session for the make.fun bounty "Squeeze screenshots into
// the smallest PNG, 27 November 2026". Node 22, no dependencies, no I/O
// outside /input, /output, /bot and /tmp, no clock, no randomness: the same
// input always produces the same bytes.
//
// How it works, per image:
//   1. Decode the stored RGBA PNG (own inflate via node:zlib, own unfilter).
//   2. Analyse the pixels: how many distinct RGBA colours (<=256 -> a palette
//      form is possible), all-grey, all-opaque, and whether every transparent
//      pixel shares one colour (then a tRNS key replaces the alpha channel).
//   3. Build candidate encodings (colour form + per-row filter choice) and
//      screen each with zlib level 6, counting PLTE/tRNS overhead, keeping
//      the smallest. Filter choices per row: fixed 0..4, minimum absolute
//      residual sum, fewest distinct byte pairs, and brute force — each row's
//      filter picked by the real deflated size of that row given the 32 KiB
//      that precede it (level 4).
//   4. Re-encode the winning filtered stream with the smallest of several
//      final deflates: sync zlib level 9 / memLevel 8 and 9, default and
//      filtered strategies, plus streaming deflates that force a fresh block
//      every 32/64/128 KiB (a new Huffman table per block tracks the image's
//      changing statistics).

import { deflateSync, inflateSync, createDeflate, constants } from 'node:zlib';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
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

// Number of distinct adjacent byte pairs — another cheap compressibility proxy.
function distinctPairCount(row, seen, stamp) {
  let n = 0;
  for (let i = 1; i < row.length; i++) {
    const pair = (row[i - 1] << 8) | row[i];
    if (seen[pair] !== stamp) {
      seen[pair] = stamp;
      n++;
    }
  }
  return n;
}

const BRUTE_WINDOW = 32768; // deflate's dictionary window

// Filter `samples` (width x height x bpp) into a filtered byte stream.
// `choice` is a fixed filter 0..4, or 'minsum' / 'pairs' / 'brute'.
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
  const seen = new Uint32Array(65536);
  let stamp = 0;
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
      else if (choice === 'pairs') cost = distinctPairCount(trials[t].subarray(1), seen, ++stamp);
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
      ['luminance', [0, 'minsum', 'brute']],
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
    filters: [0, 1, 2, 3, 4, 'minsum', 'pairs', 'brute'],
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
// Deflate variants for the final write
// ---------------------------------------------------------------------------

const SCREEN_OPTS = { level: 6, memLevel: 8, strategy: constants.Z_DEFAULT_STRATEGY };

// Deflate `data` as one zlib stream, forcing a fresh deflate block every
// `blockBytes` (Z_BLOCK flush). The write/flush sequence is fixed by the code,
// so the result is deterministic regardless of stream timing.
function deflateWithBlocks(data, blockBytes, level, memLevel, strategy) {
  return new Promise((resolve, reject) => {
    const stream = createDeflate({ level, memLevel, strategy });
    const parts = [];
    stream.on('data', (c) => parts.push(c));
    stream.on('error', reject);
    stream.on('end', () => resolve(Buffer.concat(parts)));
    let at = 0;
    const pump = () => {
      let ok = true;
      while (at < data.length && ok) {
        const end = Math.min(data.length, at + blockBytes);
        ok = stream.write(data.subarray(at, end));
        at = end;
        if (at < data.length) stream.flush(constants.Z_BLOCK);
      }
      if (at >= data.length) stream.end();
      else stream.once('drain', pump);
    };
    pump();
  });
}

// ---------------------------------------------------------------------------
// One image: screen candidates, re-encode the winner as small as we can.
// ---------------------------------------------------------------------------

async function squeezeImage(rgba, width, height) {
  let best = null;
  for (const form of candidateForms(rgba)) {
    const overhead = overheadBytes(form);
    for (const choice of form.filters) {
      const filtered = applyFilters(form.samples, width, height, form.bpp, choice);
      const size = deflateSync(filtered, SCREEN_OPTS).length + overhead;
      if (best === null || size < best.size) best = { form, filtered, size };
    }
  }
  let idat = null;
  const consider = (z) => {
    if (idat === null || z.length < idat.length) idat = z;
  };
  for (const [level, memLevel, strategy] of [
    [9, 8, constants.Z_DEFAULT_STRATEGY],
    [9, 8, constants.Z_FILTERED],
    [9, 9, constants.Z_DEFAULT_STRATEGY],
    [9, 9, constants.Z_FILTERED],
    [6, 8, constants.Z_DEFAULT_STRATEGY],
  ]) {
    consider(deflateSync(best.filtered, { level, memLevel, strategy }));
  }
  for (const blockBytes of [32768, 65536, 131072]) {
    for (const strategy of [constants.Z_DEFAULT_STRATEGY, constants.Z_FILTERED]) {
      consider(await deflateWithBlocks(best.filtered, blockBytes, 9, 8, strategy));
    }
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
  writeFileSync(join(OUTPUT_DIR, id, 'image.png'), await squeezeImage(rgba, width, height));
}
