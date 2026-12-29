// Library/Fractal_Processor/cube-kernel.mjs: the twelve default kernel layouts on the Abrahamic Cube, the reference for
// Part II of the Fractal Processor plan. Every number the plan quotes is asserted here. Run from the repository root:
//   node --test tests/unit/fractal-cube.test.mjs
//
// Set EBAYEDNOOB_DIR to a checkout of BioChainAI/Ebayednoob to compare with the cube's own core, abrahamic_core.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { join as joinPath, resolve } from "node:path";
import kernelLayouts from "../../scripts/kernel-layouts.js";
import * as C from "../../Library/Fractal_Processor/cube-kernel.mjs";

const { LAYOUTS, byId, EXAMPLES, unpack } = kernelLayouts.KernelLayouts;
const DEFAULTS = LAYOUTS.filter((l) => !l.legacy);
const IDENTITY = C.FRAMES[0];
const isIdentity = (g) => C.turnIndex(g, 0b001010, 2) === 0b001010 && C.turnIndex(g, 1, 2) === 1;
const TURNS = C.ROTATIONS.filter((g) => !isIdentity(g));

let seed = 12345;
const rnd = (n) => { // mulberry32
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n);
};
const path = (n) => Array.from({ length: n }, () => rnd(8));
const oddBits = (n) => { let p = 0; for (; n; n >>= 1) p ^= n & 1; return p; };
function randomWord(id, form, level = rnd(19)) {
  const l = byId[id], v = {};
  for (const f of l.fields) v[f.name] = f.zero ? 0 : rnd(2 ** f.width) - (f.signed ? 2 ** (f.width - 1) : 0);
  v.form_id = form ?? l.forms[0] + rnd(l.forms[1] - l.forms[0] + 1);
  if (id === "address") return C.addressOfPath(path(level), v.form_id);
  if (id === "signal") { const odd = rnd(2); for (const k of ["a_w", "b_i", "c_j", "d_k"]) v[k] = (v[k] & ~1) | odd; }
  if (id === "verse-tile") for (const [k, m] of Object.entries(C.MODULI)) v[k] = rnd(m);
  if ("style" in v) Object.assign(v, { style: 1 + rnd(24), on: 1, amount: rnd(1001) });
  if ("parity" in v) v.parity = id === "owl-codex-packet" ? oddBits(v.w ^ v.x ^ v.y ^ v.z) : 0;
  return C.pack(id, v);
}

test("64 bits are the 64 voxels once each, a byte is an octant, and the Form has the same four voxels in all twelve layouts", () => {
  const seen = new Set();
  for (let i = 0; i < 64; i++) {
    const v = C.voxelOfBit(i);
    assert.equal(C.bitOfVoxel(v), i);
    assert.deepEqual(v.map((c) => (c >> 1 ? 1 : -1)), C.vertexOfOctant(i >> 3));
    seen.add(String(v));
  }
  assert.equal(seen.size, 64);
  assert.deepEqual([60, 61, 62, 63].map(C.voxelOfBit), [[2, 2, 3], [3, 2, 3], [2, 3, 3], [3, 3, 3]]);
  for (const l of DEFAULTS) assert.equal(l.fields[0].lsb, 60, l.id);
});

test("the 24 turns permute the 64 bits, compose, invert, keep even parity, and equal at most eight masked swaps", () => {
  assert.equal(C.ROTATIONS.length, 24);
  assert.equal(TURNS.length, 23);
  let most = 0;
  for (const g of C.ROTATIONS) {
    assert.equal(new Set(Array.from({ length: 64 }, (_, i) => C.turnIndex(g, i, 2))).size, 64);
    for (let i = 0; i < 64; i++) { // the voxel rule is the geometric rotation about the cube's centre
      const centred = C.voxelOfBit(i).map((c) => 2 * c - 3);
      assert.deepEqual(C.voxelOfBit(C.turnIndex(g, i, 2)).map((c) => 2 * c - 3), C.rotate(g, centred));
    }
    const h = C.ROTATIONS[rnd(24)], w = randomWord("blackwell-word"), fast = C.turnWordBySwaps(g, w);
    assert.equal(C.turnWord(C.inverse(g), C.turnWord(g, w)), w);
    assert.equal(C.turnWord(C.compose(g, h), w), C.turnWord(g, C.turnWord(h, w)));
    assert.equal(C.problem("blackwell-word", C.turnWord(g, w)), null);
    assert.equal(fast.word, C.turnWord(g, w));
    most = Math.max(most, fast.swaps);
  }
  assert.equal(most, 8);
  assert.equal(C.turnWordBySwaps(C.CLOCK, 1n).swaps, 4);
});

test("one rule at every scale: turning a cube of 64 words is moving the words and turning each word", () => {
  const words = Array.from({ length: 64 }, () => randomWord("rfc01-tile"));
  const bitAt = (list, i) => (list[i >> 6] >> BigInt(i & 63)) & 1n;
  for (const g of C.ROTATIONS) {
    const out = [];
    words.forEach((w, n) => { out[C.turnIndex(g, n, 2)] = C.turnWord(g, w); });
    for (let i = 0; i < 4096; i++) assert.equal(bitAt(out, C.turnIndex(g, i, 4)), bitAt(words, i));
  }
});

test("a turned word must be turned back before it is read: some layouts would accept it with other values", () => {
  const share = {};
  for (const l of DEFAULTS) {
    let ok = 0;
    for (let n = 0; n < 1000; n++) if (!C.problem(l.id, C.turnWord(TURNS[rnd(23)], randomWord(l.id)))) ok++;
    share[l.number] = ok / 1000;
  }
  for (const n of [1, 2, 8]) assert.equal(share[n], 1);
  for (const n of [3, 4, 5, 6, 7, 9, 10, 11, 12]) assert.ok(share[n] < 0.6, `${n}: ${share[n]}`);
  // Form voxels: no turn but the identity keeps them in place
  assert.ok(TURNS.every((g) => [60, 61, 62, 63].some((i) => C.turnIndex(g, i, 2) < 60)));
});

test("the eight clock frames differ, send every voxel to eight places, and round-trip a segment of any layout", () => {
  for (let i = 0; i < 64; i++) assert.equal(new Set(C.FRAMES.map((g) => C.turnIndex(g, i, 2))).size, 8);
  for (const l of DEFAULTS) {
    const words = Array.from({ length: 20 }, () => randomWord(l.id));
    assert.deepEqual(C.unturnSegment(C.turnSegment(words)), words);
  }
});

test("a stuck wire: the column check misses 127 of 256 patterns with no turn, 15 with the clock alone, none with the frames", () => {
  const missed = (frames) => {
    const rows = new Set();
    for (let wire = 0; wire < 64; wire++) {
      const column = frames.map((g) => C.turnIndex(C.inverse(g), wire, 2));
      let n = 0;
      for (let hit = 1; hit < 256; hit++) if (C.xor(column.filter((_, k) => (hit >> k) & 1).map((c) => 1n << BigInt(c))) === 0n) n++;
      rows.add(n);
    }
    return [...rows];
  };
  assert.deepEqual(missed(Array(8).fill(IDENTITY)), [127]);
  assert.deepEqual(missed([0, 1, 2, 3, 0, 1, 2, 3].map((k) => C.FRAMES[k])), [15]);
  assert.deepEqual(missed(C.FRAMES), [0]);
});

test("one Address word points at any word, byte or bit, and eight addresses fold to the cell that holds them", () => {
  for (let n = 0; n < 300; n++) {
    const p = path(rnd(17)), at = C.addressOfPath(p), bit = rnd(64);
    assert.equal(C.problem("address", at), null);
    assert.deepEqual(C.pathOfAddress(at), p);
    assert.deepEqual(C.pathOfAddress(C.addressOfBit(at, bit)), [...p, bit >> 3, bit & 7]);
    assert.equal(C.join(Array.from({ length: 8 }, (_, o) => C.addressOfPath([...p, o]))), at);
  }
  assert.throws(() => C.addressOfBit(C.addressOfPath(path(17)), 0), /18 levels/);
  assert.equal(C.pathOfAddress(EXAMPLES.address.word).length, 2);
});

test("octree paths are not sector words letter for letter, but numbering both gives an exact match", () => {
  assert.ok(C.backtracks([0, 7]));
  assert.deepEqual(C.certificate([0, 7]).map(Number), [7, 0, 0, 0]); // the two letters cancel: norm 49, but a scalar
  assert.ok(Math.abs(1 - (7 / 8) ** 17 - 0.8967) < 1e-4); // the share of 18-level paths that backtrack
  const seen = new Set();
  for (let L = 0, all = [[]]; L <= 4; L++, all = all.flatMap((p) => Array.from({ length: 8 }, (_, o) => [...p, o]))) for (const p of all) {
    const w = C.sectorWordOfPath(p);
    assert.ok(!C.backtracks(w));
    assert.deepEqual(C.pathOfSectorWord(w), p);
    seen.add(w.join(""));
  }
  assert.equal(seen.size, 1 + 8 + 64 + 512 + 4096);
  assert.equal(C.sectorWordOfPath(Array(16).fill(7)).length, 18);
  const longest = C.sectorWordOfPath(Array(18).fill(7));
  assert.equal(longest.length, 20);
  assert.equal(C.certificate(longest).reduce((s, n) => s + n * n, 0n), 7n ** 20n);
});

test("values turn exactly in Signal, Address, Memory and the codex packet, and nowhere else", () => {
  for (const id of ["signal", "address", "memory", "owl-codex-packet"]) for (const g of C.ROTATIONS) {
    let w = randomWord(id);
    if (id === "signal") while (Object.values(unpack(id, w)).includes(-16384)) w = randomWord(id);
    const t = C.turnValue(id, g, w);
    assert.equal(C.problem(id, t), null);
    if (id !== "owl-codex-packet" || ![0, 128].some((z) => ["x", "y", "z"].some((k) => unpack(id, w)[k] === z))) assert.equal(C.turnValue(id, C.inverse(g), t), w, id);
  }
  const low = C.pack("signal", { form_id: 1, b_i: -16384 }), half = C.ROTATIONS.find((g) => g.s[0] < 0 && g.p[0] === 0);
  assert.throws(() => C.turnValue("signal", half, low), /does not fit/); // +16384 has no 15-bit form
  for (const id of ["einstein-tile", "blackwell-word", "meaning", "carrier", "rfc01-tile", "verse-tile", "style-word", "style-link"]) assert.throws(() => C.turnValue(id, half, randomWord(id)), TypeError);
});

test("Memory: twelve engines on the twelve edges reconcile the dodecahedron with RFC 04's cuboctahedron, for the 12 tetrahedral turns", () => {
  const PHI = (1 + Math.sqrt(5)) / 2;
  assert.equal(new Set(C.EDGES.map(String)).size, 12);
  assert.ok(C.EDGES.every((e) => e.filter((c) => c === 0).length === 1)); // cuboctahedron vertices
  // the dodecahedron's face centres point along (0, 1, phi) and its cyclic shifts, up to sign: stretch one axis of each edge
  const face = (e) => e.map((c, t) => (e[(t + 1) % 3] === 0 ? c * PHI : c));
  const keeps = C.ROTATIONS.filter((g) => C.EDGES.every((e) => C.rotate(g, face(e)).every((c, t) => Math.abs(c - face(C.rotate(g, e))[t]) < 1e-12)));
  assert.equal(keeps.length, 12);
  assert.ok(!keeps.some((g) => String(g.p) === String(C.CLOCK.p))); // a quarter turn is not among them
  // the three sets of four parallel edges (engines 1-4, 5-8, 9-12) are kept as sets by all 24 turns
  for (const g of C.ROTATIONS) for (let a = 0; a < 3; a++) assert.equal(new Set(C.EDGES.slice(4 * a, 4 * a + 4).map((e) => C.rotate(g, e).findIndex((c) => c === 0))).size, 1);
});

test("the fold: sums stay Hurwitz, parity rebuilds a lost word, a header is refused", () => {
  const eight = Array.from({ length: 64 }, () => randomWord("signal"));
  const { levels } = C.foldUp("signal", eight);
  assert.deepEqual(levels.map((l) => l.length), [64, 8, 1]);
  for (const s of levels.flat()) assert.equal(new Set(s.map((n) => ((n % 2n) + 2n) % 2n)).size, 1);
  const full = C.foldUp("signal", Array(8).fill(C.pack("signal", { form_id: 1, a_w: 16383, b_i: 16383, c_j: 16383, d_k: 16383 })));
  assert.equal(full.levels[1][0][0], 131064n); // no longer 15 bits
  for (const l of DEFAULTS.filter((d) => C.FOLD[d.id] === "parity")) {
    const words = Array.from({ length: 8 }, () => randomWord(l.id)), top = C.foldUp(l.id, words).levels[1][0];
    assert.equal(C.xor([top, ...words.slice(1)]), words[0]);
  }
  assert.throws(() => C.foldUp("carrier", Array(8).fill(EXAMPLES.carrier.word)), TypeError);
  assert.throws(() => C.foldUp("signal", eight.slice(0, 16)), RangeError);
  assert.deepEqual(Object.keys(C.FOLD), DEFAULTS.map((l) => l.id));
});

test("the fourth stream P1 ^ P2 ^ P3 is a check, not data: it is always a valid word in nine layouts and not in three", () => {
  const always = [];
  for (const l of DEFAULTS) {
    let ok = 0;
    for (let n = 0; n < 500; n++) {
      const form = l.forms[0] + rnd(l.forms[1] - l.forms[0] + 1), level = rnd(19);
      if (!C.problem(l.id, C.xor([0, 1, 2].map(() => randomWord(l.id, form, level))))) ok++;
    }
    if (ok === 500) always.push(l.number); else assert.ok(ok > 250 && ok < 450, `${l.id} ${ok}`);
  }
  assert.deepEqual(always, [1, 2, 3, 4, 5, 6, 7, 8, 10]);
});

test("ingest: the Kind picks the layout, an RFC 01 tile enters as an Einstein tile, the legacy tile is refused, and a zeroed word is not an error mark", () => {
  assert.equal(C.layoutOfWord(9, EXAMPLES["einstein-tile"].word), "einstein-tile");
  assert.equal(C.layoutOfWord(3, EXAMPLES["blackwell-word"].word), "blackwell-word");
  for (const id of ["signal", "address", "meaning", "memory", "carrier"]) assert.deepEqual(C.admit(1, [EXAMPLES[id].word]), [id]);
  for (const id of ["style-word", "style-link"]) assert.deepEqual(C.admit(10, [EXAMPLES[id].word]), [id]);
  for (let n = 0; n < 500; n++) { // an RFC 01 tile enters under Kind 9: same Form and South Halo, and no bit is lost
    const w = randomWord("rfc01-tile"), tile = unpack("einstein-tile", w), open = unpack("rfc01-tile", w);
    assert.deepEqual(C.admit(9, [w]), ["einstein-tile"]);
    assert.equal(C.pack("einstein-tile", tile), w);
    assert.equal(tile.form_id, open.form_id);
    assert.equal(tile.cycle_step * 32 + tile.wheel_unit * 4 + tile.structure, open.halo);
  }
  assert.throws(() => C.layoutOfWord(8, 0n), /no words/);
  assert.throws(() => C.layoutOfWord(2, 0n), /byte stream/);
  assert.match(C.problem("einstein-tile-legacy", EXAMPLES["einstein-tile-legacy"].word), /reference only/);
  assert.throws(() => C.admit(3, [EXAMPLES["blackwell-word"].word ^ 1n]), /parity/);
  assert.deepEqual(DEFAULTS.filter((l) => !l.kinds.length).map((l) => l.number), [8, 9, 10]);
  assert.deepEqual(DEFAULTS.filter((l) => !C.problem(l.id, 0n)).map((l) => l.number), [1, 2, 3, 8, 10, 11]);
});

test("the trefoil fits a Signal word within the plan's 1e-4, which 1e-6 of unit length does not survive", () => {
  let error = 0, length = 0;
  for (let n = 0; n < 20000; n++) {
    const p = C.trefoil((2 * Math.PI * n) / 20000), r = Math.hypot(...p), q = C.pointOfSignal(C.signalOfPoint(p));
    q.forEach((c, t) => { error = Math.max(error, Math.abs(c - p[t] / r)); });
    length = Math.max(length, Math.abs(Math.hypot(...q) - 1));
  }
  assert.ok(error < 6.2e-5, error);
  assert.ok(length > 1e-6 && length < 1.1e-4, length);
});

test("EBAYEDNOOB_DIR: the octants, clock and addresses agree with abrahamic_core.js", { skip: !process.env.EBAYEDNOOB_DIR && "set EBAYEDNOOB_DIR to a checkout of BioChainAI/Ebayednoob" }, () => {
  const AC = createRequire(import.meta.url)(joinPath(resolve(process.env.EBAYEDNOOB_DIR), "Pages/Abrahamic Cube/abrahamic_core.js"));
  const sector = (o) => Number(Object.entries(AC.SECTOR_V).find(([, v]) => String(v) === String(C.vertexOfOctant(o)))[0]);
  assert.equal(sector(7), 1); // the Form's octant is sector 1
  for (let o = 0; o < 8; o++) {
    assert.deepEqual(C.certificate([o]), AC.S7[sector(o) - 1]);
    assert.equal(AC.partner(sector(o)), sector(7 - o));
    assert.equal(AC.clockNormalises().perm7[sector(o) - 1], sector(C.turnDigit(C.CLOCK, o)) - 1);
  }
  const key = (g) => JSON.stringify([g.p, g.s]);
  assert.deepEqual(new Set(C.ROTATIONS.map(key)), new Set(AC.ROTATIONS.map(key)));
  for (let n = 0; n < 200; n++) {
    const w = C.sectorWordOfPath(path(rnd(19))), letters = w.map((o) => sector(o) - 1), q = C.certificate(w);
    assert.deepEqual(q, AC.wordQuat(letters));
    assert.deepEqual(AC.decodeWord(q, AC.S7, 7), letters);
  }
});
