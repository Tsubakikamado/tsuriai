const test = require('node:test'), assert = require('node:assert/strict');
const { Core } = require('../src/core.js');
const { pval } = Core, S = { E: 210, A: 53.8, I: 8356 };
const near = (a, b, tol = 1e-9, what = '') => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${what} ${a} should be ${b}`);
const node = (x, y, support = 'free', more = {}) => ({ x, y, support, ...more }), bar = (a, b, loads = [], more = {}) => ({ a, b, loads, ...S, ...more });
const q = (v, dir = 'down', v2 = v) => ({ kind: 'line', dir, q1: v, q2: v2 }), P = (p, at, dir = 'down') => ({ kind: 'point', dir, p, at });
const M = (r, i, x) => { const p = r.bars[i].find((s) => x <= s.to + 1e-12); return pval(p.M, x); };
const run = (nodes, bars, o) => { const r = Core.analyse({ nodes, bars }, o); if (r.gap !== undefined) assert.ok(r.gap < 1e-6, `the two methods differ by ${r.gap}`); return r; };

test('simple beam: qL²/8, qL/2 and 5qL⁴/384EI', () => {
  const r = run([node(0, 0, 'pin'), node(6, 0, 'roller')], [bar(0, 1, [q(10)])]);
  assert.equal(r.state, 'iso'); near(M(r, 0, 3), 45); near(r.reactions[0][1], 30); near(r.reactions[1][1], 30);
  near(pval(r.shapes[0][0].v, 3), -5 * 10 * 6 ** 4 / 384 / (210 * 8356e-2 * 1)); assert.deepEqual(Core.peaks(r.bars[0], 'M').map((p) => Math.round(p.v * 1e6) / 1e6), [0, 45, 0]);
});
test('point load and couple on a simple beam', () => {
  let r = run([node(0, 0, 'pin'), node(5, 0, 'roller')], [bar(0, 1, [P(20, 0.4)])]); near(M(r, 0, 2), 20 * 2 * 3 / 5);
  r = run([node(0, 0, 'pin'), node(5, 0, 'roller')], [bar(0, 1, [{ kind: 'moment', m: 12, at: 0.4 }])]); near(r.reactions[0][1], 12 / 5); near(r.reactions[1][1], -12 / 5); near(pval(r.bars[0][0].M, 2), 24 / 5); near(pval(r.bars[0][1].M, 2), 24 / 5 - 12);
});
test('cantilever with a triangular load: q0L²/6 and q0L⁴/30EI', () => {
  const r = run([node(0, 0, 'fixed'), node(4, 0)], [bar(0, 1, [q(9, 'down', 0)])]); near(M(r, 0, 0), -9 * 16 / 6); near(r.d[1][1], -9 * 4 ** 4 / 30 / (210 * 83.56));
});
test('propped cantilever and fixed beam: −qL²/8, −qL²/12, qL²/24', () => {
  let r = run([node(0, 0, 'fixed'), node(6, 0, 'roller')], [bar(0, 1, [q(10)])]); assert.equal(r.degree, 1); near(M(r, 0, 0), -45); near(r.X[0], 3 * 10 * 6 / 8);
  r = run([node(0, 0, 'fixed'), node(6, 0, 'fixed')], [bar(0, 1, [q(10)])]); assert.equal(r.degree, 3); near(M(r, 0, 0), -30); near(M(r, 0, 3), 15);
});
test('two and three equal spans: −qL²/8 and −qL²/10', () => {
  let r = run([node(0, 0, 'pin'), node(5, 0, 'roller'), node(10, 0, 'roller')], [bar(0, 1, [q(8)]), bar(1, 2, [q(8)])]); assert.equal(r.degree, 1); near(M(r, 0, 5), -25); assert.equal(Core.nameOf(r.unknowns[r.spare[0]]), 'R1.1');
  r = run([node(0, 0, 'pin'), node(5, 0, 'roller'), node(10, 0, 'roller'), node(15, 0, 'roller')], [bar(0, 1, [q(8)]), bar(1, 2, [q(8)]), bar(2, 3, [q(8)])]); assert.equal(r.degree, 2); near(M(r, 1, 0), -20); near(M(r, 1, 5), -20);
});
test('portal frames against the formulas of Kleinlogel, without shortening of the bars', () => {
  const h = 4, l = 6, k = h / l; // same section everywhere
  let r = run([node(0, 0, 'pin'), node(0, h), node(l, h), node(l, 0, 'pin')], [bar(0, 1), bar(1, 2, [q(10)]), bar(2, 3)], { stiffAxis: true });
  near(r.reactions[0][0], 10 * l * l / (4 * h * (2 * k + 3)), 1e-5, 'pinned, thrust'); near(M(r, 1, 0), -10 * l * l / (4 * (2 * k + 3)), 1e-5);
  r = run([node(0, 0, 'fixed'), node(0, h), node(l, h), node(l, 0, 'fixed')], [bar(0, 1), bar(1, 2, [q(10)]), bar(2, 3)], { stiffAxis: true });
  assert.equal(r.degree, 3); near(M(r, 1, 0), -10 * l * l / (6 * (k + 2)), 1e-5, 'fixed, corner'); near(Math.abs(M(r, 0, 0)), 10 * l * l / (12 * (k + 2)), 1e-5, 'fixed, foot');
  r = run([node(0, 0, 'fixed'), node(0, h, 'free', { fx: 12 }), node(l, h), node(l, 0, 'fixed')], [bar(0, 1), bar(1, 2), bar(2, 3)], { stiffAxis: true });
  near(Math.abs(M(r, 0, 0)), 12 * h / 2 * (3 * k + 1) / (6 * k + 1), 1e-5, 'sway, foot'); near(Math.abs(M(r, 1, 0)), 12 * h / 2 * 3 * k / (6 * k + 1), 1e-5, 'sway, corner');
});
test('truss: joints by hand, and one bar too many', () => {
  const H = { hinge: true }; let r = run([node(0, 0, 'pin', H), node(4, 0, 'roller', H), node(2, 2, 'free', { ...H, fy: -10 })], [bar(0, 1), bar(1, 2), bar(0, 2)]);
  assert.equal(r.state, 'iso'); near(pval(r.bars[0][0].N, 0), 5); near(pval(r.bars[1][0].N, 0), -5 * Math.SQRT2);
  r = run([node(0, 0, 'pin', H), node(3, 0, 'roller', H), node(3, 3, 'free', H), node(0, 3, 'free', { ...H, fx: 10 })], [bar(0, 1), bar(1, 2), bar(2, 3), bar(3, 0), bar(0, 2), bar(1, 3)]); assert.equal(r.degree, 1);
});
test('three-hinged frame is isostatic', () => {
  const r = run([node(0, 0, 'pin'), node(0, 4), node(4, 4, 'free', { hinge: true }), node(8, 4), node(8, 0, 'pin')], [bar(0, 1), bar(1, 2, [q(10)]), bar(2, 3, [q(10)]), bar(3, 4)]);
  assert.equal(r.state, 'iso'); near(r.reactions[0][0], 10 * 64 / 8 / 4); near(M(r, 1, 4), 0); near(M(r, 1, 0), -80);
});
test('load on a slope: snow counts by the metre of plan, weight by the metre of bar', () => {
  const n = [node(0, 0, 'pin'), node(4, 3, 'roller')]; near(M(run(n, [bar(0, 1, [q(6, 'snow')])]), 0, 2.5), 6 * 16 / 8); near(M(run(n, [bar(0, 1, [q(6)])]), 0, 2.5), 6 * 5 * 4 / 8);
});
test('support on a slope pushes across it', () => {
  const r = run([node(0, 0, 'pin'), node(4, 0, 'roller', { angle: 30 })], [bar(0, 1, [q(10)])]); near(r.reactions[1][1], 20); near(r.reactions[1][0], -20 * Math.tan(Math.PI / 6));
});
test('recognises mechanisms and how they move', () => {
  const H = { hinge: true }; let r = Core.analyse({ nodes: [node(0, 0, 'pin', H), node(3, 0, 'pin', H), node(3, 3, 'free', H), node(0, 3, 'free', { ...H, fx: 1 })], bars: [bar(0, 3), bar(3, 2), bar(2, 1)] });
  assert.equal(r.state, 'mechanism'); assert.equal(r.loose, 1); near(r.motion[2][0], r.motion[3][0]); assert.ok(r.motion[3][0] > 0); near(r.motion[3][1], 0);
  r = Core.analyse({ nodes: [node(0, 0, 'roller'), node(5, 0, 'roller')], bars: [bar(0, 1)] }); assert.equal(r.loose, 1);
  // three supports in a row of forces that all meet: enough in number, badly placed
  r = Core.analyse({ nodes: [node(0, 0, 'roller', { angle: 90 }), node(5, 0, 'pin')].map((n, i) => (i ? n : { ...n, angle: 90 })), bars: [bar(0, 1)] }); assert.equal(r.state, 'mechanism');
});
test('any choice of redundants gives the same forces', () => {
  const nodes = [node(0, 0, 'fixed'), node(0, 4), node(6, 4), node(6, 0, 'pin')], bars = [bar(0, 1, [q(3, 'right')]), bar(1, 2, [q(10)]), bar(2, 3)], r = run(nodes, bars); assert.equal(r.degree, 2);
  for (const remove of [['R0.2', 'R3.0'], ['M1.0', 'M1.1'], ['M0.1', 'R0.2'], ['R0.0', 'R0.1']]) { const t = run(nodes, bars, { remove }); assert.deepEqual(t.spare.map((j) => Core.nameOf(t.unknowns[j])).sort(), remove.slice().sort()); near(M(t, 1, 0), M(r, 1, 0), 1e-8); near(M(t, 0, 0), M(r, 0, 0), 1e-8); }
});
test('900 random structures: both methods agree and everything balances', () => {
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, pick = (l) => l[Math.floor(rnd() * l.length)], seen = { iso: 0, hyper: 0, mechanism: 0 };
  for (let t = 0; t < 900; t++) {
    const w = 1 + Math.floor(rnd() * 3), h = 1 + Math.floor(rnd() * 2), nodes = [], bars = [], id = (i, j) => j * (w + 1) + i;
    for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) nodes.push(node(i * 4 + rnd(), j * 3 + rnd(), j ? 'free' : pick(['fixed', 'pin', 'roller', 'free', 'guide']), { angle: pick([0, 0, 20, 90]), hinge: rnd() < 0.15, fx: rnd() < 0.3 ? 10 * rnd() : 0, fy: -10 * rnd() }));
    const loads = () => (rnd() < 0.5 ? [pick([q(10 * rnd(), pick(['down', 'right', 'across', 'snow']), 10 * rnd()), P(20 * rnd(), rnd(), pick(['down', 'right', 'across'])), { kind: 'moment', m: 10 * rnd(), at: rnd() }])] : []), extra = () => ({ hingeA: rnd() < 0.1, hingeB: rnd() < 0.1, I: 2000 + 9000 * rnd() });
    for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) { if (i < w && (j || rnd() < 0.3)) bars.push(bar(id(i, j), id(i + 1, j), loads(), extra())); if (j < h) bars.push(bar(id(i, j), id(i, j + 1), loads(), extra())); if (i < w && j < h && rnd() < 0.3) bars.push(bar(id(i, j), id(i + 1, j + 1), loads(), extra())); }
    const used = new Set(bars.flatMap((b) => [b.a, b.b])), map = new Map(); [...used].sort((a, b) => a - b).forEach((n, i) => map.set(n, i));
    const r = Core.analyse({ nodes: nodes.filter((_, i) => used.has(i)), bars: bars.map((b) => ({ ...b, a: map.get(b.a), b: map.get(b.b) })) }); seen[r.state]++;
    if (r.state === 'mechanism') continue;
    assert.ok(r.gap < 1e-7, `case ${t}: ${r.gap}`);
    let X = 0, Y = 0, Z = 0, big = 1; const push = (x, y, fx, fy, m = 0) => { X += fx; Y += fy; Z += x * fy - y * fx + m; big = Math.max(big, Math.abs(fx), Math.abs(fy), Math.abs(m)); };
    r.model.nodes.forEach((n, i) => { push(n.x, n.y, ...n.load); push(n.x, n.y, ...r.reactions[i]); });
    for (const b of r.model.bars) { const a = r.model.nodes[b.a], at = (x, u, v, m) => push(a.x + b.c * x, a.y + b.s * x, u * b.c - v * b.s, u * b.s + v * b.c, m); for (const p of b.points) at(p.x, p.u, p.v); for (const p of b.turns) at(p.x, 0, 0, p.m); for (const l of b.lines) { at(b.L / 3, l.u1 * b.L / 2, l.v1 * b.L / 2); at(2 * b.L / 3, l.u2 * b.L / 2, l.v2 * b.L / 2); } }
    assert.ok(Math.max(Math.abs(X), Math.abs(Y), Math.abs(Z) / 10) < 1e-7 * big, `case ${t}: ${X}, ${Y}, ${Z}`);
  }
  assert.ok(seen.iso > 20 && seen.hyper > 100 && seen.mechanism > 20, JSON.stringify(seen));
});
