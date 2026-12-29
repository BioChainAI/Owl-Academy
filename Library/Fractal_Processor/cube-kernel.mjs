/*
 * The Abrahamic Cube as the Fractal Processor's address space: reference code for Part II of the plan in this folder.
 *
 * One 64-bit word is the cube's 4 x 4 x 4 = 64 voxels, one bit each. The word's eight bytes are the eight octants, and
 * eight words, then 64, make the next cubes up by the same rule. The word stays in its default layout
 * (scripts/kernel-layouts.js); the cube only says where its bits sit, how they turn and what eight of them fold into.
 *
 * Words are BigInt, bit 0 is the least significant. Checked by tests/unit/fractal-cube.test.mjs. This is a slow, exact
 * reference, not the production path.
 */
import layouts from "../../scripts/kernel-layouts.js";

const { byId, unpack, problem: layoutProblem } = layouts.KernelLayouts;
const M64 = (1n << 64n) - 1n;
const popcount = (w) => { let n = 0; for (; w; w &= w - 1n) n++; return n; };
export const xor = (words) => words.reduce((a, b) => a ^ b, 0n);

// ---------------------------------------------------------------- 1. packing and validity
export function pack(id, fields) {
  let w = 0n;
  for (const f of byId[id].fields) {
    const v = fields[f.name] ?? 0, span = 2 ** f.width;
    const [lo, hi] = f.signed ? [-span / 2, span / 2] : [0, span];
    if (!Number.isInteger(v) || v < lo || v >= hi) throw new RangeError(`${id}.${f.name} = ${v} does not fit`);
    w |= BigInt(v < 0 ? v + span : v) << BigInt(f.lsb);
  }
  if (byId[id].even_parity && popcount(w) % 2) w ^= 1n << 59n;
  return w;
}
export const MODULI = { rx: 881, ry: 883, rz: 887 };
const codexParity = (v) => popcount(BigInt(v.w ^ v.x ^ v.y ^ v.z)) % 2;

// Why a word is not valid under a layout, or null. Adds to kernel-layouts.js the two rules it leaves to the programs
// that own them: canonical remainders in a verse tile, and the parity bit of an Owl codex packet.
export function problem(id, word) {
  if (byId[id].legacy) return "the legacy layout is for reference only: upgrade it to layout 1 first";
  const p = layoutProblem(id, word);
  if (p) return p;
  const v = unpack(id, word);
  if (id === "verse-tile") for (const [axis, m] of Object.entries(MODULI)) if (v[axis] >= m) return `${axis} is not a remainder modulo ${m}`;
  if (id === "owl-codex-packet" && v.parity !== codexParity(v)) return "the parity bit does not match w, x, y and z";
  return null;
}

// ---------------------------------------------------------------- 2. bits as voxels
// Bit index i = 32 oz + 16 oy + 8 ox + 4 vz + 2 vy + vx: the octant (one byte), then the voxel inside it.
const split = (i) => [0, 1, 2].map((t) => [(i >> (3 + t)) & 1, (i >> t) & 1]);
export const voxelOfBit = (i) => split(i).map(([o, v]) => 2 * o + v);
export const bitOfVoxel = (xyz) => xyz.reduce((i, c, t) => i | ((c >> 1) << (3 + t)) | ((c & 1) << t), 0);
// Octant 0-7 as a vertex of the core cube K. This is the imaginary part of the sector generator 2 +- i +- j +- k.
export const vertexOfOctant = (o) => [0, 1, 2].map((t) => ((o >> t) & 1 ? 1 : -1));

// ---------------------------------------------------------------- 3. turns
// A rotation sends (x0, x1, x2) to (s0 x[p0], s1 x[p1], s2 x[p2]).
const det = ({ p, s }) => ([[0, 1, 2], [1, 2, 0], [2, 0, 1]].some((e) => e.every((v, t) => v === p[t])) ? 1 : -1) * s[0] * s[1] * s[2];
export const ROTATIONS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]
  .flatMap((p) => Array.from({ length: 8 }, (_, m) => ({ p, s: [0, 1, 2].map((t) => ((m >> t) & 1 ? -1 : 1)) }))).filter((g) => det(g) === 1);
export const rotate = ({ p, s }, x) => p.map((from, t) => s[t] * x[from]);
export const compose = (g, h) => ({ p: g.p.map((t) => h.p[t]), s: g.p.map((t, u) => g.s[u] * h.s[t]) }); // h first
export const inverse = (g) => ROTATIONS.find((h) => [1, 2, 3].every((v, t) => rotate(h, rotate(g, [1, 2, 3]))[t] === v));

// The same rule at every scale: a turn acts on each base-8 digit of a position separately. A word is two digits.
export function turnDigit({ p, s }, d) { return p.reduce((o, from, t) => o | ((((d >> from) & 1) ^ (s[t] < 0 ? 1 : 0)) << t), 0); }
export function turnIndex(g, i, digits) {
  let out = 0;
  for (let k = digits - 1; k >= 0; k--) out = out * 8 + turnDigit(g, Math.floor(i / 8 ** k) % 8);
  return out;
}
export function turnWord(g, w) {
  let out = 0n;
  for (let i = 0; i < 64; i++) if ((w >> BigInt(i)) & 1n) out |= 1n << BigInt(turnIndex(g, i, 2));
  return out;
}
// The same turn as masked swaps, the form a CPU, GPU or FPGA would use: at most eight, and four for the
// clock's quarter turn. swapAxis exchanges two bits of the index, flipAxis complements one.
const maskOf = (test) => Array.from({ length: 64 }, (_, i) => i).reduce((m, i) => (test(i) ? m | (1n << BigInt(i)) : m), 0n);
const flipBit = (w, b) => { const m = maskOf((i) => !((i >> b) & 1)), d = 1n << BigInt(b); return ((w >> d) & m) | ((w & m) << d); };
const swapBits = (w, hi, lo) => {
  const m = maskOf((i) => !((i >> hi) & 1) && (i >> lo) & 1), d = BigInt((1 << hi) - (1 << lo));
  const t = ((w >> d) ^ w) & m;
  return w ^ t ^ (t << d);
};
export function turnWordBySwaps({ p, s }, word) {
  let w = word, swaps = 0;
  const at = [0, 1, 2]; // at[t]: which original axis now sits at t
  for (let t = 0; t < 2; t++) {
    const from = at.indexOf(p[t]);
    if (from === t) continue;
    for (const level of [0, 3]) { w = swapBits(w, level + from, level + t); swaps++; }
    [at[t], at[from]] = [at[from], at[t]];
  }
  s.forEach((sign, t) => { if (sign < 0) for (const level of [0, 3]) { w = flipBit(w, level + t); swaps++; } });
  return { word: w & M64, swaps };
}

// The frame of the n-th word of a segment. k = n mod 8 is the clock (1+i)^k. (1+i) is the quarter turn about the first
// axis, so k and k + 4 turn the voxels alike and differ only in the spinor sign. On that second sheet (k = 4-7) the
// frame adds a half turn about the second axis. The eight frames are then different, and together they take every
// voxel to eight different places. Nothing is stored: a word's position gives its frame.
export const CLOCK = { p: [0, 2, 1], s: [1, -1, 1] };
export const SHEET_FLIP = { p: [0, 1, 2], s: [-1, 1, -1] };
export const FRAMES = Array.from({ length: 8 }, (_, k) => {
  let g = { p: [0, 1, 2], s: [1, 1, 1] };
  for (let t = 0; t < k % 4; t++) g = compose(CLOCK, g);
  return k < 4 ? g : compose(SHEET_FLIP, g);
});
export const turnSegment = (words) => words.map((w, n) => turnWord(FRAMES[n % 8], w));
export const unturnSegment = (words) => words.map((w, n) => turnWord(inverse(FRAMES[n % 8]), w));

// ---------------------------------------------------------------- 4. the Address word points at everything
const TOP = 18;
// path: octants from the largest cube down. Level = path length.
export function addressOfPath(path, form = 4) {
  if (path.length > TOP) throw new RangeError("an address has at most 18 levels");
  const [x, y, z] = [0, 1, 2].map((t) => path.reduce((v, o, d) => v + (((o >> t) & 1) << (TOP - 1 - d)), 0));
  return pack("address", { form_id: form, level: path.length, x, y, z });
}
export function pathOfAddress(word) {
  const bad = problem("address", word);
  if (bad) throw new RangeError(bad);
  const { level, x, y, z } = unpack("address", word);
  return Array.from({ length: level }, (_, d) => [x, y, z].reduce((o, v, t) => o | (((v >> (TOP - 1 - d)) & 1) << t), 0));
}
// A word sits at level L (at most 16); its bytes are the cells at L + 1 and its bits the cells at L + 2.
export const addressOfBit = (wordAddress, bit) => addressOfPath([...pathOfAddress(wordAddress), bit >> 3, bit & 7], Number(wordAddress >> 60n));
export function join(words) { // the smallest cell that holds them all: the Address layout's 8-to-1 fold
  const paths = words.map(pathOfAddress);
  let n = 0;
  while (paths.every((p) => n < p.length && p[n] === paths[0][n])) n++;
  return addressOfPath(paths[0].slice(0, n), Number(words[0] >> 60n));
}

// Octree paths and the norm-7 sector tree. A path may step into any of eight octants; a reduced sector word may not
// undo its last letter, so only seven follow. Octants therefore cannot be used as letters one for one. Numbering both
// sets fixes it: number the paths of level 0, 1, 2, ... in order and take the reduced word with the same number.
const partnerOctant = (o) => 7 - o;
export const backtracks = (path) => path.some((o, d) => d > 0 && o === partnerOctant(path[d - 1]));
const countBelow = (first, base, L) => { let n = 0n; for (let l = 0; l < L; l++) n += l === 0 ? 1n : BigInt(first) * BigInt(base) ** BigInt(l - 1); return n; };
export function sectorWordOfPath(path) {
  let n = path.reduce((v, o) => v * 8n + BigInt(o), 0n) + countBelow(8, 8, path.length), L = 0;
  while (n >= countBelow(8, 7, L + 1)) L++;
  n -= countBelow(8, 7, L);
  if (!L) return [];
  const digits = [];
  for (let t = 1; t < L; t++) { digits.unshift(Number(n % 7n)); n /= 7n; }
  const word = [Number(n)];
  for (const d of digits) { const no = partnerOctant(word.at(-1)); word.push(d < no ? d : d + 1); }
  return word;
}
export function pathOfSectorWord(word) {
  if (backtracks(word)) throw new RangeError("not a reduced word");
  if (!word.length) return [];
  let n = BigInt(word[0]);
  for (let t = 1; t < word.length; t++) n = n * 7n + BigInt(word[t] > partnerOctant(word[t - 1]) ? word[t] - 1 : word[t]);
  n += countBelow(8, 7, word.length);
  let level = 0;
  while (n >= countBelow(8, 8, level + 1)) level++;
  n -= countBelow(8, 8, level);
  return Array.from({ length: level }, (_, d) => Number((n >> BigInt(3 * (level - 1 - d))) & 7n));
}
export const qmul = ([a, b, c, d], [e, f, g, h]) => [a * e - b * f - c * g - d * h, a * f + b * e + c * h - d * g, a * g - b * h + c * e + d * f, a * h + b * g - c * f + d * e];
export const certificate = (sectorWord) => sectorWord.reduce((q, o) => qmul(q, [2n, ...vertexOfOctant(o).map(BigInt)]), [1n, 0n, 0n, 0n]);

// ---------------------------------------------------------------- 5. turning the value a word holds
// Different from turnWord: the word stays readable, and what it describes is turned. Only layouts whose fields are
// geometry have one. Layout 1 would need its Form's own codec, so it is not here.
export const EDGES = [0, 1, 2].flatMap((axis) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => { const v = [a, b]; v.splice(axis, 0, 0); return v; }));
export function turnValue(id, g, word) {
  const bad = problem(id, word);
  if (bad) throw new RangeError(bad);
  const v = unpack(id, word);
  if (id === "signal") { const [b_i, c_j, d_k] = rotate(g, [v.b_i, v.c_j, v.d_k]).map((n) => n + 0); return pack(id, { ...v, b_i, c_j, d_k }); }
  if (id === "address") return addressOfPath(pathOfAddress(word).map((o) => turnDigit(g, o)), v.form_id);
  if (id === "memory") {
    const out = { form_id: v.form_id };
    EDGES.forEach((e, i) => { const to = rotate(g, e); out[`face${EDGES.findIndex((f) => f.every((c, t) => c === to[t])) + 1}`] = v[`face${i + 1}`]; });
    return pack(id, out);
  }
  if (id === "owl-codex-packet") { // the parts are 8-bit floats, so a change of sign is the top bit
    const from = [v.x, v.y, v.z], [x, y, z] = g.p.map((f, t) => (from[f] & 0x7f ? from[f] ^ (g.s[t] < 0 ? 0x80 : 0) : from[f]));
    return pack(id, { ...v, x, y, z, parity: codexParity({ w: v.w, x, y, z }) });
  }
  throw new TypeError(`${byId[id].name} has no value to turn`);
}

// ---------------------------------------------------------------- 6. folding eight into one
// How each layout folds. "parity" is the exclusive-or: a check, never a data word.
export const FOLD = {
  "einstein-tile": "parity", "blackwell-word": "parity", signal: "sum", address: "join", meaning: "parity", memory: "parity",
  carrier: "none", "rfc01-tile": "parity", "verse-tile": "parity", "owl-codex-packet": "parity", "style-word": "parity", "style-link": "parity",
};
// Every level of the fold of 8^m words, leaves first. A Signal sum is kept as four BigInts: the sum can outgrow 15 bits
// after one level, and rounding it back into a word is the caller's decision.
export function foldUp(id, words) {
  if (!Number.isInteger(Math.round(Math.log2(words.length) * 1e9) / 3e9)) throw new RangeError("the fold needs 1, 8, 64, 512, ... words");
  words.forEach((w, n) => { const bad = problem(id, w); if (bad) throw new RangeError(`word ${n}: ${bad}`); });
  const op = FOLD[id];
  if (op === "none") throw new TypeError("a Carrier word is a header and is not folded");
  const parts = (w) => { const v = unpack(id, w); return [v.a_w, v.b_i, v.c_j, v.d_k].map(BigInt); };
  const fold = op === "sum" ? (c) => c.reduce((a, b) => a.map((n, t) => n + b[t])) : op === "join" ? join : xor;
  const levels = [op === "sum" ? words.map(parts) : [...words]];
  while (levels.at(-1).length > 1) levels.push(Array.from({ length: levels.at(-1).length / 8 }, (_, n) => fold(levels.at(-1).slice(8 * n, 8 * n + 8))));
  return { op, levels };
}

// ---------------------------------------------------------------- 7. one segment through the cube
// Kind says which reading a segment uses. Layouts 9 and 10 have no Kind yet and cannot enter.
// An RFC 01 tile (layout 8) enters under Kind 9 and is read as layout 1. Nothing is guessed from the bits.
export const layoutsOfKind = (kind) => Object.values(byId).filter((l) => !l.legacy && l.kinds.includes(kind)).map((l) => l.id);
export function layoutOfWord(kind, word) {
  const ids = layoutsOfKind(kind);
  if (!ids.length) throw new RangeError(`Kind ${kind} holds no words in a default layout`);
  const form = Number(word >> 60n);
  if (kind === 2) throw new TypeError("Kind 2 is a framed byte stream: open it with its own reader");
  return ids.length === 1 ? ids[0] : ids.find((id) => form >= byId[id].forms[0] && form <= byId[id].forms[1]);
}
export function admit(kind, words) {
  return words.map((w, n) => {
    const id = layoutOfWord(kind, w), bad = problem(id, w);
    if (bad) throw new RangeError(`word ${n} (${byId[id].name}): ${bad}`);
    return id;
  });
}

// ---------------------------------------------------------------- 8. the plan's trefoil, as Signal words
export const TREFOIL_SCALE = 8191;
export const trefoil = (t) => [Math.sin(t) + 2 * Math.sin(2 * t), Math.cos(t) - 2 * Math.cos(2 * t), -Math.sin(3 * t)];
export function signalOfPoint(p) { // the direction only; the caller recomputes the length from t
  const r = Math.hypot(...p);
  if (!(r > 0)) throw new RangeError("the zero vector has no direction");
  const [b_i, c_j, d_k] = p.map((c) => 2 * Math.round((TREFOIL_SCALE * c) / r) + 0);
  return pack("signal", { form_id: 1, a_w: 0, b_i, c_j, d_k });
}
export const pointOfSignal = (w) => { const v = unpack("signal", w); return [v.b_i, v.c_j, v.d_k].map((n) => n / (2 * TREFOIL_SCALE)); };
