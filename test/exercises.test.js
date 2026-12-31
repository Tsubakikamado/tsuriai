'use strict';
const test = require('node:test'), assert = require('node:assert'), near = (a, b, t = 1e-5) => assert.ok(Math.abs(a - b) <= t * Math.max(1, Math.abs(b)), `${a} ${b}`);
test('the numbers written in the solved exercises are the ones of the engine and of the formulas', async () => {
  const { solve } = await import('../scripts/exercises.mjs'), { Core } = globalThis, peak = (r, i, k) => Core.peaks(r.bars[i], k).map((p) => p.v);
  { const { r } = solve('portal'), k = 4 / 6 + 2, m = 20 * 36 / 6 / k; near(r.reactions[0][1], 60); near(r.reactions[0][0], 16.875); near(Math.abs(r.reactions[0][2]), 22.5); near(m, 45); near(Math.min(...peak(r, 1, 'M')), -m); near(Math.max(...peak(r, 1, 'M')), 45); assert.strictEqual(r.degree, 3); }
  { const { r } = solve('beam'), top = Core.peaks(r.bars[0], 'M').reduce((a, p) => (p.v > a.v ? p : a)); near(r.reactions[0][1], 22.5); near(r.reactions[1][1], 75); near(Math.min(...peak(r, 0, 'M')), -45); near(top.v, 25.3125); near(top.x, 2.25); near(Math.max(...peak(r, 0, 'V').map(Math.abs)), 37.5); assert.strictEqual(r.degree, 1); }
  { const { r } = solve('truss'); near(peak(r, 0, 'N')[0], -50); near(peak(r, 2, 'N')[0], 40); near(r.reactions[0][1], 30); near(r.d[1][1], -0.002); assert.strictEqual(r.degree, 0); }
});
