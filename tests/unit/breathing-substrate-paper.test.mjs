// The numbers printed in "The Familiars Breathing Substrate" paper
// (Library/Community & Research/Independent_Learning/SHD-CCP/Breathing_Substrate_Paper.html), computed again from
// scratch. Each test names the section it backs. Run from the repository root:
//   node --test tests/unit/breathing-substrate-paper.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = resolve(fileURLToPath(new URL("../../", import.meta.url)));
const HERE = "Library/Community & Research/Independent_Learning/SHD-CCP";
const window = {};
vm.runInNewContext(readFileSync(join(ROOT, "scripts/kernel-layouts.js"), "utf8"), { window });
const { LAYOUTS, EXAMPLES, unpack, problem } = window.KernelLayouts;
const DEFAULTS = LAYOUTS.filter((l) => !l.legacy);
const paper = readFileSync(join(ROOT, HERE, "Breathing_Substrate_Paper.html"), "utf8");
const hex = (w) => w.toString(16).toUpperCase().padStart(16, "0");
const near = (a, b, eps = 5e-4) => assert.ok(Math.abs(a - b) <= eps, `${a} is not ${b}`);
const popcount = (w) => { let n = 0; for (; w; w >>= 1n) n += Number(w & 1n); return n; };

// A small seeded generator, so that every run draws the same words.
let seed = 20261229;
const rand32 = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return (t ^ (t >>> 14)) >>> 0; };
const rand64 = () => (BigInt(rand32()) << 32n) | BigInt(rand32());
const small = () => (rand32() % 41) - 20;

test("section 4: the paper prints the example word and every field of all twelve layouts", () => {
  for (const l of DEFAULTS) {
    assert.ok(paper.includes(hex(EXAMPLES[l.id].word)), `${l.id} example`);
    const row = paper.match(new RegExp(`<tr data-layout="${l.id}">([\\s\\S]*?)</tr>`));
    assert.ok(row, `${l.id} row`);
    for (const f of l.fields.slice(1)) {
      if (l.id === "memory") continue; // printed as one range
      const bits = f.width === 1 ? `${f.lsb}` : `${f.lsb}–${f.lsb + f.width - 1}`;
      assert.ok(row[1].includes(`${f.name} ${bits}`), `${l.id}: ${f.name} ${bits}`);
    }
  }
});

// Section 5: how much each layout's own rules catch.
const styleFields = 1 + 24 * 1001; // no style, or one of 24 styles with amount 0-1000, out of 2^16
let cells = 0;
for (let level = 0; level <= 18; level++) cells += 8 ** level;
const SHARE = {
  "einstein-tile": 1, "blackwell-word": 1 / 2, signal: 1 / 32, address: (4 * cells) / 2 ** 64, meaning: 1 / 4, memory: 3 / 16, carrier: 1 / 16,
  "rfc01-tile": 1, "verse-tile": 2 ** -18, "owl-codex-packet": 1, "style-word": ((15 / 16) * styleFields) / 2 ** 17, "style-link": (24 * 1001) / 2 ** 24,
};
const CAUGHT = {
  "einstein-tile": 0, "blackwell-word": 64, signal: 6, address: 52, meaning: 2, memory: 2, carrier: 4,
  "rfc01-tile": 0, "verse-tile": 18, "owl-codex-packet": 0, "style-word": 64, "style-link": 64,
};

test("section 5: share of random words that each layout accepts", () => {
  const n = 60000, hits = Object.fromEntries(DEFAULTS.map((l) => [l.id, 0]));
  for (let i = 0; i < n; i++) { const w = rand64(); for (const l of DEFAULTS) if (!problem(l.id, w)) hits[l.id]++; }
  for (const l of DEFAULTS) near(hits[l.id] / n, SHARE[l.id], 5 * Math.sqrt((SHARE[l.id] * (1 - SHARE[l.id])) / n) + 1e-4);
});

test("section 5: single flipped bits that each layout's rules catch, in its example word", () => {
  for (const l of DEFAULTS) {
    let caught = 0;
    for (let b = 0n; b < 64n; b++) if (problem(l.id, EXAMPLES[l.id].word ^ (1n << b))) caught++;
    assert.equal(caught, CAUGHT[l.id], l.id);
  }
});

test("section 5: a word cannot name its own layout", () => {
  const readings = DEFAULTS.map((l) => DEFAULTS.filter((m) => !problem(m.id, EXAMPLES[l.id].word)).length);
  assert.equal(Math.min(...readings), 4);
  assert.equal(Math.max(...readings), 6);
});

test("section 5: the envelope catches every single flip, and repairs it in a Blackwell body", () => {
  const xor = (ws) => ws.reduce((a, b) => a ^ b, 0n);
  const seal = (kind, body) => { const h = (0xfn << 60n) | (1n << 58n) | (BigInt(kind) << 48n) | BigInt(8 * body.length); return [h, ...body, xor([h, ...body])]; };
  const tiles = seal(9, [EXAMPLES["einstein-tile"].word, 0x169a542304112233n]);
  const words = seal(3, [EXAMPLES["blackwell-word"].word, 0x9889ce71261658aan]);
  for (const env of [tiles, words]) {
    assert.equal(xor(env), 0n);
    for (let i = 0; i < env.length; i++) for (let b = 0n; b < 64n; b++) {
      const bad = env.slice(); bad[i] ^= 1n << b;
      const syndrome = xor(bad);
      assert.notEqual(syndrome, 0n);
      if (env !== words || i === 0 || i === env.length - 1) continue;
      const odd = bad.map((w, j) => (j > 0 && j < bad.length - 1 && popcount(w) % 2 ? j : -1)).filter((j) => j > 0);
      assert.deepEqual(odd, [i]);
      bad[i] ^= syndrome;
      assert.deepEqual(bad, env);
    }
  }
});

// Section 6: the 72-node toroid. Node (u, v): column u of 12, row v of 6, placed at x = u + v/2. After six rows x has moved
// three columns, so row 6 joins row 0 three columns along.
const COLS = 12, ROWS = 6, mod = (a, n) => ((a % n) + n) % n;
const id = (u, v) => { const k = Math.floor(v / ROWS); return mod(v, ROWS) * COLS + mod(u + 3 * k, COLS); };

test("section 6: the hexagonal wrap closes, and u-v mod 3 is a true three-stream colouring", () => {
  const edges = new Set(), tri = new Set();
  const key = (...a) => a.sort((x, y) => x - y).join(",");
  for (let v = 0; v < ROWS; v++) for (let u = 0; u < COLS; u++) {
    const a = id(u, v);
    for (const [du, dv] of [[1, 0], [0, 1], [-1, 1]]) edges.add(key(a, id(u + du, v + dv)));
    tri.add(key(a, id(u + 1, v), id(u, v + 1)));
    tri.add(key(a, id(u, v + 1), id(u - 1, v + 1)));
  }
  assert.equal(edges.size, 216);
  assert.equal(tri.size, 144);
  assert.equal(72 - edges.size + tri.size, 0);
  // The six neighbours are +-(1, 0), +-(0, 1) and +-(1, -1), so u - v changes by 1 or 2 along every edge.
  const stream = (n) => mod((n % COLS) - Math.floor(n / COLS), 3);
  const degree = new Array(72).fill(0), count = [0, 0, 0];
  for (const e of edges) for (const n of e.split(",")) degree[n]++;
  for (let n = 0; n < 72; n++) count[stream(n)]++;
  assert.ok(degree.every((d) => d === 6));
  assert.deepEqual(count, [24, 24, 24]);
  const clash = (c) => [...edges].filter((e) => { const [a, b] = e.split(",").map(Number); return c(a) === c(b); }).length;
  assert.equal(clash(stream), 0);
  assert.equal(clash((n) => n % 3), 72); // node number mod 3, as the 72-node animation colours them
});

test("section 6: six columns by twelve rows closes with no shift and keeps the three streams", () => {
  const stream = (u, v) => mod(u - v, 3);
  for (let u = 0; u < 6; u++) for (let v = 0; v < 12; v++) for (const [du, dv] of [[1, 0], [0, 1], [-1, 1]]) {
    let [x, y] = [u + du, v + dv];
    if (y === 12) { y = 0; x += 6; } // twelve rows lean six columns: a whole turn
    assert.notEqual(stream(mod(x, 6), y), stream(u, v));
  }
});

test("section 6: shape of the wrap, and why it is never exactly golden", () => {
  const phi = (1 + Math.sqrt(5)) / 2;
  const length2 = (a, b) => a * a + a * b + b * b; // squared length in the hexagonal lattice, always an integer
  const ratios = new Set();
  // Every rectangular wrap with 72 nodes: perpendicular lattice vectors p, q whose cell holds |det| = 72 nodes.
  for (let a = 0; a <= 90; a++) for (let b = 0; b <= 90; b++) {
    const n = length2(a, b);
    if (!n || (72 * 72 * 3) / 4 / n > 90 * 90) continue;
    // i·sqrt(3) times (a, b), divided by its content, spans the perpendicular lattice direction.
    let c = -(a + 2 * b), d = 2 * a + b;
    const gcd = (x, y) => (y ? gcd(y, x % y) : Math.abs(x)), g = gcd(c, d);
    c /= g; d /= g;
    const det = Math.abs(a * d - b * c);
    if (72 % det) continue;
    const k = 72 / det, m = length2(k * c, k * d);
    ratios.add((Math.max(n, m) / Math.min(n, m)).toFixed(9));
  }
  const best = [...ratios].map((r) => Math.sqrt(r)).sort((x, y) => Math.abs(Math.log(x / phi)) - Math.abs(Math.log(y / phi)))[0];
  near(best, Math.sqrt(3), 1e-6); // six columns by twelve rows
  near(best / phi, 1.0705);
  near(12 / (6 * (Math.sqrt(3) / 2)), 2.3094); // twelve columns by six rows
  near(2.3094 / phi, 1.4273);
});

test("section 7: densities of the two rest shapes of the breath, and the zeta value", () => {
  near(Math.PI / 4, 0.7854);
  near(Math.PI / Math.sqrt(12), 0.9069);
  near(1 - Math.sqrt(3) / 2, 0.134);
  near((Math.PI ** 2) / 6, 1.6449);
  assert.ok((Math.PI ** 2) / 6 > 1);
});

test("section 7: the three-state pump, in exact twentieths", () => {
  // K = stay 9/20, forward 10/20, back 1/20; the uniform law is stationary because every column sums to 20/20.
  const stay = 9, fwd = 10, back = 1;
  assert.equal(stay + fwd + back, 20);
  assert.equal((fwd - back) * 20, 3 * 60); // J = (1/3)(fwd - back)/20 = 9/60 = 3/20
  near(3 / ((fwd - back) / 20), 6.667, 1e-3); // steps per full breath
});

// Section 8: exact geometry.
const sub = (p, q) => p.map((x, i) => x - q[i]);
const dot = (p, q) => p.reduce((s, x, i) => s + x * q[i], 0);
const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x];
const point = () => [small(), small(), small()];

test("section 8: A = 16 area^2, and it is zero exactly for points on a line", () => {
  const A = (p, q, r) => { const [x, y, z] = [sub(q, r), sub(p, r), sub(p, q)].map((d) => dot(d, d)); return (x + y + z) ** 2 - 2 * (x * x + y * y + z * z); };
  for (let i = 0; i < 2000; i++) {
    const p = point(), q = point(), r = point(), n = cross(sub(q, p), sub(r, p));
    assert.equal(A(p, q, r), 4 * dot(n, n));
    const d = point(), s = small();
    assert.equal(A(p, p.map((x, k) => x + d[k]), p.map((x, k) => x + s * d[k])), 0);
  }
});

test("section 8: one rational step turns a onto b when their quadrances are equal, unless b = -a", () => {
  const mul = ([a, b, c, d], [w, x, y, z]) => [a * w - b * x - c * y - d * z, a * x + b * w + c * z - d * y, a * y - b * z + c * w + d * x, a * z + b * y - c * x + d * w];
  let done = 0;
  for (let i = 0; i < 4000; i++) {
    const a = point(), b = [a[2], -a[0], a[1]]; // same quadrance as a
    const q = [dot(a, a) + dot(a, b), ...cross(a, b)], n = dot(q, q);
    if (!n) continue;
    const out = mul(mul(q, [0, ...a]), [q[0], -q[1], -q[2], -q[3]]);
    assert.deepEqual(out.map((x) => x + 0), [0, ...b.map((x) => n * x)].map((x) => x + 0));
    done++;
  }
  assert.ok(done > 3900);
  const a = [1, 2, 2], b = [-1, -2, -2];
  assert.equal(dot(a, a) + dot(a, b), 0);
  assert.deepEqual(cross(a, b).map((x) => x + 0), [0, 0, 0]);
});

test("section 9: Strassen's seven products give the same answer as the usual eight", () => {
  for (let i = 0; i < 2000; i++) {
    const [a, b, c, d, e, f, g, h] = Array.from({ length: 8 }, small);
    const m = [(a + d) * (e + h), (c + d) * e, a * (f - h), d * (g - e), (a + b) * h, (c - a) * (e + f), (b - d) * (g + h)];
    assert.equal(m.length, 7);
    assert.deepEqual([m[0] + m[3] - m[4] + m[6], m[2] + m[4], m[1] + m[3], m[0] - m[1] + m[2] + m[5]].map((x) => x + 0),
      [a * e + b * g, a * f + b * h, c * e + d * g, c * f + d * h].map((x) => x + 0));
  }
});

test("section 9: scaling a length by phi is integer addition on quadrances a + b·phi", () => {
  const phi = (1 + Math.sqrt(5)) / 2;
  for (let i = 0; i < 200; i++) { const a = small(), b = small(); near((a + b * phi) * phi * phi, a + b + (a + 2 * b) * phi, 1e-9); }
});

test("section 10: Derrick's second derivative in three dimensions is negative", () => {
  // E(s) = s^(2-D) E2 + s^(-D) E0, stationary at s = 1 when E0 = (2-D) E2 / D.
  const D = 3, E2 = 1, E0 = ((2 - D) * E2) / D;
  assert.equal((2 - D) * E2 - D * E0, 0);
  near((2 - D) * (1 - D) * E2 + D * (D + 1) * E0, -2 * E2, 1e-12);
});

test("section 11: a (72,64) code on the toroid repairs any one node and detects any two", () => {
  const ones = (x) => popcount(BigInt(x));
  const w3 = [], w5 = [];
  for (let x = 1; x < 256; x++) { if (ones(x) === 3) w3.push(x); }
  for (let i = 0; i < 8; i++) { const base = 0b11111; w5.push(((base << i) | (base >> (8 - i))) & 255); }
  assert.equal(w3.length, 56);
  assert.equal(new Set(w5).size, 8);
  const core = (n) => [n & 3, (n >> 2) & 3, n >> 4].every((c) => c === 1 || c === 2);
  let i3 = 0, i5 = 0;
  const column = Array.from({ length: 72 }, (_, n) => (n >= 64 ? 1 << (n - 64) : core(n) ? w5[i5++] : w3[i3++]));
  assert.deepEqual([i3, i5], [56, 8]);
  for (let row = 0; row < 8; row++) assert.equal(column.slice(0, 64).filter((c) => (c >> row) & 1).length, 26);
  const syndrome = (nodes) => nodes.reduce((s, on, n) => (on ? s ^ column[n] : s), 0);
  const store = (word) => { const d = Array.from({ length: 64 }, (_, n) => Number((word >> BigInt(n)) & 1n)); const s = syndrome([...d, ...new Array(8).fill(0)]); return [...d, ...Array.from({ length: 8 }, (_, r) => (s >> r) & 1)]; };
  for (const l of DEFAULTS) {
    const nodes = store(EXAMPLES[l.id].word);
    assert.equal(syndrome(nodes), 0);
    let pairs = 0;
    for (let a = 0; a < 72; a++) {
      const one = nodes.slice(); one[a] ^= 1;
      assert.equal(column.indexOf(syndrome(one)), a);
      for (let b = a + 1; b < 72; b++) { one[b] ^= 1; const s = syndrome(one); assert.ok(s && ones(s) % 2 === 0); one[b] ^= 1; pairs++; }
    }
    assert.equal(pairs, 2556);
  }
});

// Section 12: the worked breath.
test("section 12: the worked example's words", () => {
  const w = EXAMPLES["einstein-tile"].word;
  const f = unpack("einstein-tile", w);
  assert.deepEqual([f.form_id, f.core], [3, 0x40490fdb]);
  const step = (n) => w | (BigInt(n) << 57n);
  assert.equal(unpack("einstein-tile", step(2)).cycle_step, 2);
  const header = (0xfn << 60n) | (1n << 58n) | (9n << 48n) | 8n;
  assert.equal(header, EXAMPLES.carrier.word);
  for (const x of [w, step(1), step(2), header, header ^ step(2)]) assert.ok(paper.includes(hex(x)), hex(x));
});
