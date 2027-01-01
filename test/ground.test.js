'use strict';
const test = require('node:test'), assert = require('node:assert'), { Edit } = require('../src/edit.js'), { Core } = require('../src/core.js'), { Ties } = require('../src/ties.js'), { Footing } = require('../src/footing.js');
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e * Math.max(1e-9, Math.abs(b)), `${a} ≠ ${b}`), val = (l, k, x) => Core.pval((l.find((p) => x <= p.to + 1e-9) || l[l.length - 1])[k], x);
function beam(nodes, soil, loads = [], dim = 2) { const s = Edit.blank('G', dim); s.shear = false; s.nodes = nodes.map(([x, y, hold = [0, 0, 0, 0, 0, 0], load]) => Edit.newNode(x, y, 0, { hold, loads: load ? { 0: load } : {} })); s.bars = nodes.slice(1).map((_, i) => Edit.newBar(i, i + 1, 0, { soil, soilB: 1, loads })); return s; }
const solve = (s, k = 'c0') => Ties.solve(Edit.loaded(s, k), Edit.options(s), Edit.secondOf(s)), EI = (s) => s.sections[0].E * s.sections[0].I * 1e-2;

test('a long beam on the ground follows the formulas of Hetényi', () => {
  const s = beam([[0, 0, [1, 0, 0, 0, 0, 0]], [20, 0, undefined, [0, -100, 0, 0, 0, 0]], [40, 0]], 2000, [{ kind: 'line', c: 0, dir: 'down', q1: 60, q2: 60 }]), r = solve(s), l = (2000 / 4 / EI(s)) ** 0.25; assert.strictEqual(r.state, 'soil'); near(val(r.bars[1], 'M', 0), 100 / 4 / l, 1e-5); near(r.d[1][1], -60 / 2000 - 100 * l / 2 / 2000, 1e-6); near(val(r.bars[1], 'V', 1e-9), -50, 1e-5); near(r.soil[0].sum + r.soil[1].sum, 60 * 40 + 100); near(r.soil[0].on, 20); // the line load keeps it down everywhere
});
test('a stiff block lifts at one side and presses on a triangle', () => {
  const s = beam([[0, 0, [1, 0, 0, 0, 0, 0]], [4, 0]], 2000, [{ kind: 'point', c: 0, dir: 'down', p: 100, at: 0.125 }]), f = Edit.loaded(s, 'c0'); f.bars[0].I = 1e8; const r = Ties.solve(f, Edit.options(s)); near(r.soil[0].on, 1.5, 1e-6); near(Core.pval(r.soil[0].p[0].p, 0), 2 * 100 / 1.5, 1e-5); near(r.soil[0].sum, 100);
});
test('a pile pushed at its head, in the plane and in space', () => {
  for (const dim of [2, 3]) { const s = beam([[0, 0, [0, 1, dim === 3 ? 1 : 0, 0, dim === 3 ? 1 : 0, 0]], [0, 30, undefined, [20, 0, 0, 0, 0, 0]]], 9000, [], dim), r = solve(s), l = (9000 / 4 / EI(s)) ** 0.25; near(r.d[1][0], 2 * 20 * l / 9000, 1e-6); const x = Math.PI / 4 / l; near(Math.abs(val(r.bars[0], 'M', 30 - x)), 20 / l * Math.exp(-Math.PI / 4) * Math.SQRT1_2, 1e-5); }
});
test('axial force on a beam on the ground is counted in second order', () => {
  const s = beam([[0, 0, [1, 0, 0, 0, 0, 0]], [20, 0, undefined, [0, -100, 0, 0, 0, 0]], [40, 0, undefined, [-300, 0, 0, 0, 0, 0]]], 2000, [{ kind: 'line', c: 0, dir: 'down', q1: 80, q2: 80 }]); const a = solve(s); s.second = { lean: 0, dir: 'x', bow: 0 }; const b = Ties.solve(Edit.loaded(s, 'c0'), Edit.options(s), { lean: 0, dir: 'x', bow: 0 }), l = (2000 / 4 / EI(s)) ** 0.25, t = 300 / (4 * l * l * EI(s)), B = l * Math.sqrt(1 - t); near(val(a.bars[1], 'M', 0), 25 / l, 1e-5); near(val(b.bars[1], 'M', 0), 25 / B, 1e-5); // Hetényi, long beam with an axial thrust
});
test('pressure under a footing: even, linear and with a part that lifts', () => {
  const p = Footing.plane(2, 1, 100, 0.5, 0); near(p.top, 2 * 100 / (3 * 0.5)); near(p.part, 0.75); const q = Footing.plane(2, 3, 100, 0.1, 0.1); near(q.top, 100 / 6 * (1 + 0.3 + 0.2)); const r = Footing.plane(2, 3, 100, 0.5, 0.7), n = 600; let S = 0, X = 0; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = 2 * (i + 0.5) / n - 1, z = 3 * (j + 0.5) / n - 1.5, v = Math.max(0, r.a + r.b * x + r.c * z) * 6 / n / n; S += v; X += v * x; } near(S, 100, 1e-4); near(X, 50, 1e-4); assert.strictEqual(Footing.plane(2, 2, 10, 1.2, 0), null);
});
test('a pad of a published lecture: 1567.5 kN on 2.4 × 2.4 × 0.5 m', () => { // perimeter at 2d: 6854 mm, 560 kN, 0.188 MPa against 0.41
  const g = { q: 300, way: 'even', mu: 0.5, w: 0, c: 6.6, fck: 30, fcd: 20, fyd: 435, gc: 1.5 }, o = Footing.one({ bx: 2.4, bz: 2.4, h: 0.5 }, g, { N: 1567.5, Hx: 0, Hz: 0, Mx: 0, Mz: 0 }, [0.35, 0.35]); near(o.even, 272.1, 1e-3); near(o.vc, 0.41, 0.03); near(o.x.M, 272.135 * 2.4 * 1.025 ** 2 / 2, 1e-3); const a = 2 * 0.434, u = 4 * 0.35 + 2 * Math.PI * a; near(u, 6.854, 1e-3); near((1567.5 - o.even * (0.35 ** 2 + 4 * 0.35 * a + Math.PI * a * a)) / u / 0.434 / 1e3, 0.188, 5e-3); assert.ok(o.punch.ratio < 1 && o.ratio < 1);
});
test('the size that is found passes, and one step less does not', () => {
  const g = { q: 250, way: 'even', mu: 0.45, w: 25, c: 7, fck: 25, fcd: 16.7, fyd: 435, gc: 1.5 }, F = { N: 700, Hx: 70, Hz: 20, Mx: 30, Mz: -120 }, f = Footing.size(g, [{ F, c: [0.3, 0.3] }]); assert.ok(Footing.one(f, g, F, [0.3, 0.3]).ratio <= 1); assert.ok(Footing.one({ ...f, bx: f.bx - 0.05, bz: f.bz - 0.05 }, g, F, [0.3, 0.3]).ratio > 1);
});
test('files keep the foundations', () => { const s = Edit.EXAMPLES.feet(), t = Edit.EXAMPLES.ground(), a = Edit.fromText(Edit.toText(s)), b = Edit.fromText(Edit.toText(t)); assert.deepStrictEqual(a.ground, s.ground); assert.deepStrictEqual(a.feet, s.feet); assert.strictEqual(a.nodes.filter((n) => n.foot === 0).length, 6); assert.strictEqual(b.bars[1].soil, 40000); assert.strictEqual(b.bars[1].soilB, 1.2); Edit.removeFoot(s, 0); assert.ok(!s.feet && s.nodes.every((n) => n.foot === undefined)); });
