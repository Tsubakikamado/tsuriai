'use strict';
const test = require('node:test'), assert = require('node:assert'), { Edit } = require('../src/edit.js');
const G = { kind: 'G', up: 1.35, low: 0.8 }, Q = { kind: 'Q', up: 1.5, p0: 0.7, p1: 0.5, p2: 0.3 }, W = { kind: 'Q', up: 1.4, p0: 0.6, p1: 0.2, p2: 0 }, has = (l, t, ...f) => l.some((m) => m.t === t && m.f.every((v, i) => Math.abs(v - f[i]) < 1e-9));
test('ultimate: each variable leads in turn, alone and with the rest, with both values of the permanent load', () => {
  const l = Edit.mixtures([G, Q, W], ['u']); assert.strictEqual(l.length, 10); for (const g of [1.35, 0.8]) for (const [q, w] of [[0, 0], [1.5, 0], [0, 1.4], [1.5, 0.84], [1.05, 1.4]]) assert.ok(has(l, 'u', g, q, w), `${g} ${q} ${w}`);
  assert.strictEqual(Edit.mixtures([{ kind: 'G', up: 1.35 }, Q, W], ['u']).length, 5);
});
test('service: characteristic, frequent and quasi-permanent, without repeating any', () => {
  const c = Edit.mixtures([G, Q, W], ['c']), f = Edit.mixtures([G, Q, W], ['f']), q = Edit.mixtures([G, Q, W], ['q']); assert.ok(has(c, 'c', 1, 1, 0.6) && has(c, 'c', 1, 0.7, 1) && c.length === 5); assert.ok(has(f, 'f', 1, 0.5, 0) && has(f, 'f', 1, 0.3, 0.2)); assert.strictEqual(q.length, 2); assert.ok(has(q, 'q', 1, 0.3, 0) && has(q, 'q', 1, 0, 0));
  assert.strictEqual(Edit.mixtures([G, { kind: '' }], ['q'])[0].f[1], 0);
});
test('a combination without a name and one out of the envelope come back from a file', () => { const s = Edit.EXAMPLES.building(); s.combos = [{ name: '', f: [1, 2, 0] }, { name: 'Mía', f: [1, 0, -1], out: true }]; assert.deepStrictEqual(Edit.unpack(Edit.pack(s)).combos, s.combos); });
