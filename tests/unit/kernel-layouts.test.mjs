// scripts/kernel-layouts.js: the twelve default kernel layouts that the teaching pages show. Run from the repository root:
//   node --test tests/unit/kernel-layouts.test.mjs
//
// The list is decided in BioChainAI/SHD-CCP, SHD-CCP_Kernel_Ontology/00_Ontology_Core/default_layouts.json. Set
// SHD_CCP_DIR to a checkout of it to compare this copy with that file; without it, that one test is skipped.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { crystallizeGolden } from "../../scripts/biomesh-core.js";

const ROOT = resolve(fileURLToPath(new URL("../../", import.meta.url)));
const window = {};
vm.runInNewContext(readFileSync(join(ROOT, "scripts/kernel-layouts.js"), "utf8"), { window });
const { LAYOUTS, EXAMPLES, unpack, problem } = window.KernelLayouts;
const plain = (v) => JSON.parse(JSON.stringify(v));

test("there are twelve default layouts, each with the Form ID at bits 60-63, and one legacy layout", () => {
  const defaults = LAYOUTS.filter((l) => !l.legacy);
  assert.deepEqual(plain(defaults.map((l) => l.number)), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  for (const l of defaults) assert.deepEqual(plain(l.fields[0]), { name: "form_id", lsb: 60, width: 4 }, l.id);
  assert.deepEqual(plain(LAYOUTS.filter((l) => l.legacy).map((l) => l.number)), [13]);
});

test("the fields of each layout cover all 64 bits once, from bit 63 down", () => {
  for (const l of LAYOUTS) {
    let next = 64;
    for (const f of l.fields) {
      assert.equal(f.lsb + f.width, next, `${l.id}.${f.name}`);
      next = f.lsb;
    }
    assert.equal(next, 0, l.id);
  }
});

test("every example word is valid, and a broken rule is reported", () => {
  for (const l of LAYOUTS) assert.equal(problem(l.id, EXAMPLES[l.id].word), null, l.id);
  assert.match(problem("blackwell-word", EXAMPLES["blackwell-word"].word ^ 1n), /parity/);
  assert.match(problem("signal", EXAMPLES.signal.word ^ 1n), /all even or all odd/);
  assert.match(problem("memory", EXAMPLES.memory.word & 0x0fffffffffffffffn), /Form 0/);
});

test("the Blackwell example is this Academy's own golden packet", () => {
  const word = EXAMPLES["blackwell-word"].word;
  assert.equal(word.toString(16).toUpperCase(), crystallizeGolden());
  assert.equal(unpack("blackwell-word", word).payload16, 60);
});

test("SHD_CCP_DIR: this copy agrees with default_layouts.json", { skip: !process.env.SHD_CCP_DIR && "set SHD_CCP_DIR to a checkout of BioChainAI/SHD-CCP" }, () => {
  const spec = JSON.parse(readFileSync(join(process.env.SHD_CCP_DIR, "SHD-CCP_Kernel_Ontology/00_Ontology_Core/default_layouts.json"), "utf8"));
  const all = [...spec.layouts, ...spec.legacy];
  assert.equal(all.length, LAYOUTS.length);
  all.forEach((want, i) => {
    const have = LAYOUTS[i];
    for (const key of ["number", "id", "name", "forms", "kinds"]) assert.deepEqual(plain(have[key]), want[key], `${want.id}.${key}`);
    assert.deepEqual(plain(have.fields.map((f) => [f.name, f.lsb, f.width, !!f.signed, !!f.zero])),
      want.fields.map((f) => [f.name, f.lsb, f.width, !!f.signed, !!f.zero]), `${want.id}.fields`);
  });
});
