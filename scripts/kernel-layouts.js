/*
 * The twelve default kernel layouts, and the legacy one, for the teaching pages.
 *
 * A copy of assets/kernel-layouts.js in BioChainAI/SHD-CCP; only this comment differs. The list itself is decided there, in
 * SHD-CCP_Kernel_Ontology/00_Ontology_Core/default_layouts.json, so change that first. tests/unit/kernel-layouts.test.mjs
 * checks this copy. Words are BigInt. Bit 0 is the least significant bit.
 */
(function (root) {
    'use strict';

    // Fields are [name, lowest bit, width, flag]: 's' is signed, 'z' must be zero.
    const L = (number, id, name, forms, kinds, holds, fields, more = {}) => ({ number, id, name, forms, kinds, holds, fields: fields.map(([n, lsb, width, flag]) =>
        ({ name: n, lsb, width, ...(flag === 's' && { signed: true }), ...(flag === 'z' && { zero: true }) })), ...more });
    const FORM = ['form_id', 60, 4];
    const FACES = Array.from({ length: 12 }, (_, i) => ['face' + (12 - i), 55 - 5 * i, 5]);

    const LAYOUTS = [
        L(1, 'einstein-tile', 'Einstein tile', [0, 15], [9], 'A routed value: cycle step, gate and a 32-bit core',
            [FORM, ['cycle_step', 57, 3], ['wheel_unit', 54, 3], ['structure', 52, 2], ['gate', 44, 8], ['step_index', 40, 4], ['stream_slot', 36, 4], ['scale', 32, 4], ['core', 0, 32]]),
        L(2, 'blackwell-word', 'Blackwell word', [0, 15], [2, 3], 'A biochain packet or codex word, with its own parity bit',
            [FORM, ['parity', 59, 1], ['spin', 56, 3], ['quat32', 24, 32], ['payload16', 8, 16], ['freq', 3, 5], ['amp', 0, 3]], { even_parity: true }),
        L(3, 'signal', 'I Signal', [0, 3], [1], 'A measured value',
            [FORM, ['a_w', 45, 15, 's'], ['b_i', 30, 15, 's'], ['c_j', 15, 15, 's'], ['d_k', 0, 15, 's']]),
        L(4, 'address', 'II Address', [4, 7], [1], 'A cell in space',
            [FORM, ['level', 54, 6], ['z', 36, 18], ['y', 18, 18], ['x', 0, 18]]),
        L(5, 'meaning', 'III Meaning', [8, 11], [1], 'A concept',
            [FORM, ['ecc', 48, 12], ['q3', 32, 16], ['q2', 16, 16], ['q1', 0, 16]]),
        L(6, 'memory', 'IV Memory', [12, 14], [1], 'Twelve engine states', [FORM, ...FACES]),
        L(7, 'carrier', 'V Carrier', [15, 15], [1], 'The header of an envelope',
            [FORM, ['frame', 58, 2], ['kind', 48, 10], ['sequence', 32, 16], ['payload', 0, 32]]),
        L(8, 'rfc01-tile', 'RFC 01 tile', [0, 15], [], 'Form, South Halo and 52 open bits',
            [FORM, ['halo', 52, 8], ['payload', 0, 52]]),
        L(9, 'verse-tile', 'Verse tile', [5, 5], [], 'A scripture address',
            [FORM, ['r1', 56, 4, 'z'], ['gate', 48, 8], ['r2', 44, 4, 'z'], ['scheme', 40, 4], ['witness', 36, 4], ['scale', 32, 4, 'z'], ['r3', 30, 2, 'z'], ['rx', 20, 10], ['ry', 10, 10], ['rz', 0, 10]]),
        L(10, 'owl-codex-packet', 'Owl codex packet', [0, 15], [], 'A token as a quaternion and a scaler',
            [FORM, ['scaler', 44, 16], ['freq', 39, 5], ['spin', 36, 3], ['amp', 33, 3], ['parity', 32, 1], ['w', 24, 8], ['x', 16, 8], ['y', 8, 8], ['z', 0, 8]]),
        L(11, 'style-word', 'Style word', [0, 14], [10], 'A Blackwell word with one of the 24 styles',
            [FORM, ['parity', 59, 1], ['spin', 56, 3], ['core', 24, 32], ['style', 19, 5], ['on', 18, 1], ['amount', 8, 10], ['freq', 3, 5], ['amp', 0, 3]], { even_parity: true }),
        L(12, 'style-link', 'Style link', [15, 15], [10], 'A relation between two words, by position',
            [FORM, ['parity', 59, 1], ['reserved', 56, 3, 'z'], ['from', 40, 16], ['to', 24, 16], ['style', 19, 5], ['on', 18, 1], ['amount', 8, 10], ['back', 0, 8]], { even_parity: true }),
        L(13, 'einstein-tile-legacy', 'Legacy Einstein tile', [0, 15], [8], 'Tiles written before 2026-12-27. For reference only: never written',
            [['cycle_step', 61, 3], ['wheel_unit', 58, 3], ['structure', 56, 2], ['gate', 48, 8], ['step_index', 44, 4], ['form_id', 40, 4], ['stream_slot', 36, 4], ['scale', 32, 4], ['core', 0, 32]], { legacy: true }),
    ];
    const byId = Object.fromEntries(LAYOUTS.map(l => [l.id, l]));

    // One real word for each layout, as the reference codecs write it.
    const EXAMPLES = {
        'einstein-tile': { word: 0x3000000040490FDBn, says: 'Form 3 keeps a raw 32-bit float in the core. This one is π.' },
        'blackwell-word': { word: 0x9841D88D8B003CEAn, says: 'A biochain packet for a 60-byte chunk: payload16 is the length, 60.' },
        signal: { word: 0x1000200040008001n, says: 'The quaternion ½(1 + i + j + k). Each part is stored doubled, so all four fields are 1.' },
        address: { word: 0x40A0000400030000n, says: 'An octree cell at level 2, so only the top two bits of x, y and z are used.' },
        meaning: { word: 0x80006A0185200012n, says: 'The guide’s example word for “cat”. Its numbers are picked by hand, and the ECC field is left at 0.' },
        memory: { word: 0xC62D4941CC520C41n, says: 'Engine 1 in state 1, engine 2 in state 2, and so on up to engine 12.' },
        carrier: { word: 0xF409000000000008n, says: 'The header of an envelope: Kind 9 (Einstein tiles), first frame, 8 bytes of body.' },
        'rfc01-tile': { word: 0x038FE0F7D1DC60CCn, says: 'A golden test vector: Form 0, South Halo 0x38, and an opaque payload.' },
        'verse-tile': { word: 0x50C005100A90D2EDn, says: 'John 3:16. The last three fields are the remainders of its address modulo 881, 883 and 887.' },
        'owl-codex-packet': { word: 0x93C000002EB4A62En, says: 'The token “cat” from Owl Academy’s text_to_codex.py, with a scaler of 1.0.' },
        'style-word': { word: 0x9889CE71261658AAn, says: '“rain” CAUSES the next word, 60%.' },
        'style-link': { word: 0xF000000001165801n, says: 'Word 0 CAUSES word 1 in the segment before, 60%. Neither word changes.' },
        'einstein-tile-legacy': { word: 0x69A5412304112233n, says: 'An old tile, with its Form at bits 40–43. Layout 1 holds the same fields as 169A542304112233.' },
    };

    const STYLES = ['', 'IS', 'CAUSES', 'BECOMES', 'REQUIRES', 'AMPLIFIES', 'DISTORTS', 'SKEWS', 'CONTAINS', 'BINDS', 'LINKS', 'IS NOT', 'OPPOSES',
        'ANTI-IS', 'RESULT OF', 'WAS', 'ENABLES', 'DAMPENS', 'CLARIFIES', 'CORRECTS', 'PART OF', 'FREES', 'SEVERS', 'CONFIRMS', 'ALIGNS'];

    function unpack(id, word) {
        const out = {};
        for (const f of byId[id].fields) {
            let v = Number((word >> BigInt(f.lsb)) & ((1n << BigInt(f.width)) - 1n));
            if (f.signed && v >= 2 ** (f.width - 1)) v -= 2 ** f.width;
            out[f.name] = v;
        }
        return out;
    }

    function isEven(word) {
        let n = 0n;
        for (let w = word; w; w >>= 1n) n ^= w & 1n;
        return n === 0n;
    }

    // Why this word is not valid in this layout, or null when it is.
    function problem(id, word) {
        const l = byId[id], v = unpack(id, word), [lo, hi] = l.forms;
        if (v.form_id < lo || v.form_id > hi) return `Form ${v.form_id} is outside this layout’s ${lo === hi ? `Form ${lo}` : `Forms ${lo}–${hi}`}`;
        const dirty = l.fields.find(f => f.zero && v[f.name]);
        if (dirty) return `${dirty.name} must be 0`;
        if (l.even_parity && !isEven(word)) return 'the parity bit does not match the other 63 bits';
        if (id === 'signal' && new Set([v.a_w, v.b_i, v.c_j, v.d_k].map(n => n & 1)).size > 1) return 'the four parts must be all even or all odd';
        if (id === 'address') {
            if (v.level > 18) return 'levels above 18 are reserved';
            if ([v.x, v.y, v.z].some(n => n % 2 ** (18 - v.level))) return `x, y and z may use only their top ${v.level} bits at level ${v.level}`;
        }
        if (l.kinds.includes(10)) {
            if (v.style > 24) return `style ${v.style} is not in use`;
            if (v.on !== Number(v.style > 0)) return 'the on flag and the style disagree';
            if (v.amount > (v.style ? 1000 : 0)) return `an amount of ${v.amount} is not allowed here`;
            if (id === 'style-link' && !v.style) return 'a link needs a style';
        }
        return null;
    }

    const fieldAt = (id, bit) => byId[id].fields.find(f => bit >= f.lsb && bit < f.lsb + f.width);

    root.KernelLayouts = { LAYOUTS, byId, EXAMPLES, STYLES, unpack, problem, fieldAt };
})(typeof window === 'undefined' ? module.exports : window);
