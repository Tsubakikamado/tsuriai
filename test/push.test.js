'use strict';
const test = require('node:test'), assert = require('node:assert'), { Edit } = require('../src/edit.js'), { Push } = require('../src/push.js'), { Core } = require('../src/core.js'), { Quake } = require('../src/quake.js');
const near = (a, b, e = 1e-5) => assert.ok(Math.abs(a - b) <= e * Math.max(1e-9, Math.abs(b)), `${a} ≠ ${b}`), F = [1, 1, 0, 0, 0, 1], P = [1, 1, 0, 0, 0, 0];
function make(nodes, bars, dim = 2, mp = 100) { const s = Edit.blank('G', dim); s.sections[0].mp = mp; s.shear = false; s.nodes = nodes.map(([x, y, h = [0, 0, 0, 0, 0, 0], load]) => Edit.newNode(x, y, 0, { hold: h, loads: load ? { 0: load } : {} })); s.bars = bars.map(([a, b, l = []]) => Edit.newBar(a, b, 0, { loads: l })); return s; }
const go = (s, node, o = {}) => Push.run(s, { stay: Edit.loadedBy(s, s.cases.map(() => 0)), grow: Edit.loaded(s, 'c0'), node, dir: 0, far: 0.5, ...o }), line = (q) => ({ kind: 'line', c: 0, dir: 'down', q1: q, q2: q }), point = (p, at) => ({ kind: 'point', c: 0, dir: 'down', p, at });

test('beams fall at the loads of the books', () => {
  near(go(make([[0, 0, F], [6, 0, F]], [[0, 1, [line(1)]]]), 0).top, 16 * 100 / 36); near(go(make([[0, 0, F], [6, 0, P]], [[0, 1, [line(1)]]]), 0).top, (6 + 4 * Math.SQRT2) * 100 / 36); // the hinge in the span finds its own place
  near(go(make([[0, 0, F], [6, 0, F]], [[0, 1, [point(1, 1 / 3)]]]), 0).top, 150); near(go(make([[0, 0, P], [6, 0, P]], [[0, 1, [line(1)]]]), 0).top, 8 * 100 / 36);
});
test('a portal frame falls in the way that asks for the smallest load', () => {
  for (const dim of [2, 3]) { const F2 = dim === 3 ? [1, 1, 1, 1, 1, 1] : F, f = (H, V) => go(make([[0, 0, F2], [0, 4, undefined, [H, 0, 0, 0, 0, 0]], [8, 4], [8, 0, F2]], [[0, 1], [1, 2, V ? [point(V, 0.5)] : []], [2, 3]], dim), 1).top; near(f(1, 1), 75); near(f(1, 0.2), 100); near(f(0.1, 1), 100); }
});
test('once it is a mechanism the load stays, or comes down if the loads that stay are counted on the moved structure', () => {
  const s = make([[0, 0, F], [0, 5, undefined, [1, 0, 0, 0, 0, 0]]], [[0, 1]]); s.cases.push({ name: 'N', self: 0 }); s.nodes[1].loads[1] = [0, -200, 0, 0, 0, 0]; const stay = Edit.loaded(s, 'c1'), a = go(s, 1, { stay }), b = go(s, 1, { stay, sway: true }); near(a.top, 20); near(a.steps[a.steps.length - 1].load, 20); for (const x of b.steps.filter((x) => x.why !== 'start').slice(1)) assert.ok(Math.abs(x.load - 20 + 200 * x.far / 5) < 1e-3); assert.ok(Math.abs(b.steps[b.steps.length - 1].load) < 1e-3);
});
test('the forces never pass what the sections resist, and the joints stay in balance', () => {
  const s = Edit.EXAMPLES.pushover(), stay = Edit.loaded(s, 'k0'), m = Core.prepare(stay, Edit.options(s)), w = Quake.weights(m), W = w.reduce((a, b) => a + b, 0), grow = Edit.loadedBy(s, s.cases.map(() => 0)); grow.nodes = grow.nodes.map((n, i) => ({ ...n, load: n.load.map((v, k) => (k ? v : w[i] / W)) })); const top = s.nodes.reduce((b, n, i) => (n.y > s.nodes[b].y ? i : b), 0), z = Push.run(s, { stay, grow, node: top, dir: 0, far: 0.6 }); assert.ok(z.order.length > 10); assert.strictEqual(z.state, 'far');
  for (const t of [3.4, 9, z.steps.length - 1]) { const f = Push.at(z, t); z.bars.forEach((b, i) => { for (const g of b.faces) for (const p of f.bars[i]) for (const x of [p.from, p.to]) assert.ok(g.n * Core.pval(p.N, x) + g.m * Core.pval(p.M, x) < 1 + 1e-5); }); near(f.push, f.load, 1e-6); }
  const f = Push.at(z, 7.5); z.model.bars.forEach((b, i) => { const l = f.shapes[i], e = l[l.length - 1], own = [b.ex, b.ey].map((a) => a[0] * f.d[b.b][0] + a[1] * f.d[b.b][1]); assert.ok(Math.abs(Core.pval(e.v, b.L) - own[1]) < 1e-9); }); // with their kinks, the bars still end at their joints
});
test('a strong push on steel and on concrete counts the axial force', () => {
  const s = Edit.EXAMPLES.concrete(), k = Push.strength(s.sections[1], false); assert.ok(k.M > 0 && k.N > 0); const at = (N) => Math.min(...k.faces.filter((f) => f.m > 1e-12).map((f) => (1 - f.n * N) / f.m)); assert.ok(at(-400) > at(0) && at(-0.95 * k.N) < at(0)); const p = Edit.EXAMPLES.pushover(), i = Push.strength(p.sections[0], false), M = (N) => Math.min(...i.faces.filter((f) => f.m > 0).map((f) => (1 - f.n * N) / f.m)); near(M(0), i.M); assert.ok(M(-0.5 * i.N) < 0.7 * i.M);
});
test('a stiff building and a soft one: what the earthquake asks for', () => {
  const sp = (T) => (T <= 0.5 ? 0.75 : 0.75 * 0.5 / T), K = 20000, one = (Fy) => Push.target([[0, 0], [Fy / K, Fy], [1, Fy]], [100], [1], sp, 0.5), e = Push.target([[0, 0], [1, K]], [100], [1], sp, 0.5), T = 2 * Math.PI * Math.sqrt(100 / K); near(e.T, T, 1e-3); near(e.far, sp(T) * 9.81 * (T / 2 / Math.PI) ** 2, 1e-3);
  const h = one(300); near(h.T, T, 1e-3); const qu = sp(T) * 9.81 * 100 / 300, want = e.far / qu * (1 + (qu - 1) * 0.5 / T); near(h.far, want, 2e-3); // stiffer than the corner of the spectrum: it moves more than if it did not yield
});
test('a file keeps what was asked of the pushover', () => { const s = Edit.EXAMPLES.pushover(); s.sections[0].mp = 55; const o = Edit.unpack ? Edit.unpack(Edit.pack(s)) : Edit.fromText(Edit.toText(s)); assert.deepStrictEqual(o.push, s.push); assert.strictEqual(o.sections[0].mp, 55); Edit.removeCase(s, 0); assert.strictEqual(s.push.quake, s.cases.findIndex((c) => c.quake)); });
