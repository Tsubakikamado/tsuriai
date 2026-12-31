const test = require('node:test'), assert = require('node:assert/strict');
const { Core } = require('../src/core.js'), { Modes } = require('../src/modes.js'), { Moving } = require('../src/moving.js'), { pval } = Core;
const S = { E: 210, G: 81, A: 53.8, I: 8356, I2: 603.8, J: 20.1, As: 21, As2: 27, h: 0.3, wide: 0.15, alpha: 12e-6 }, EI = 210 * 83.56, EI2 = 210 * 6.038, GJ = 81 * 0.201, GA = 81 * 2100, EA = 210 * 5380;
const near = (a, b, t = 1e-8, w = '') => assert.ok(Math.abs(a - b) <= t * Math.max(1e-3, Math.abs(b)), `${w} ${a} should be ${b}`), q = (v, dir = 'down') => ({ kind: 'line', dir, q1: v, q2: v }), P = (p, at, dir = 'down') => ({ kind: 'point', dir, p, at });
const flat = (nodes, bars) => ({ nodes, bars }), n2 = (x, y, support = 'free', more = {}) => ({ x, y, support, ...more }), bar = (a, b, loads = [], more = {}) => ({ a, b, loads, ...S, ...more }), run = (s, o) => { const r = Core.analyse(s, o); if (r.gap !== undefined) assert.ok(r.gap < 1e-7, `methods differ by ${r.gap}`); return r; };
const ALL = [1, 1, 1, 1, 1, 1], BALL = [1, 1, 1, 0, 0, 0], NO = [0, 0, 0, 0, 0, 0], n3 = (x, y, z, hold = NO, more = {}) => ({ x, y, z, hold, ...more }), space = (nodes, bars) => ({ dim: 3, nodes, bars });

test('Timoshenko: cantilever PL³/3EI + PL/GA, simple beam 5qL⁴/384EI + qL²/8GA', () => {
  let r = run(flat([n2(0, 0, 'fixed'), n2(1, 0, 'free', { fy: -100 })], [bar(0, 1)]), { shear: true }); near(r.d[1][1], -(100 / 3 / EI + 100 / GA)); near(r.d[1][2], -100 / 2 / EI);
  r = run(flat([n2(0, 0, 'pin'), n2(2, 0, 'roller')], [bar(0, 1, [q(50)])]), { shear: true }); near(pval(r.shapes[0][0].v, 1), -(5 * 50 * 16 / 384 / EI + 50 * 4 / 8 / GA)); near(Core.unitLoad(r, 0, 2).sum, r.d[0][2]);
});
test('Timoshenko: a settling end takes 12EI/L³(1+Φ), and a propped beam shares its load differently', () => {
  const f = 12 * EI / GA; let r = run(flat([n2(0, 0, 'fixed'), n2(1, 0, 'fixed', { give: [0, -0.01, 0] })], [bar(0, 1)]), { shear: true }); near(r.reactions[0][1], 12 * EI * 0.01 / (1 + f));
  r = run(flat([n2(0, 0, 'fixed'), n2(1, 0, 'roller')], [bar(0, 1, [q(80)])]), { shear: true }); near(r.reactions[1][1], (80 / 8 / EI + 80 / 2 / GA) / (1 / 3 / EI + 1 / GA)); // same movement from the load and from the reaction
});
test('without shear nothing changes, and slender beams barely notice it', () => { const s = flat([n2(0, 0, 'fixed'), n2(12, 0, 'fixed')], [bar(0, 1, [q(10), P(30, 0.3), { kind: 'moment', m: 8, at: 0.6 }])]), a = run(s), b = run(s, { shear: true }); assert.ok(Math.abs(a.reactions[0][2] / b.reactions[0][2] - 1) < 0.02); assert.notEqual(a.reactions[0][2], b.reactions[0][2]); });

test('space: a bent cantilever bends, twists and moves as the formulas say', () => { // along x, then along z, with a load at the tip
  const r = run(space([n3(0, 0, 0, ALL), n3(3, 0, 0), n3(3, 0, 2, NO, { load: [0, -10, 0, 0, 0, 0] })], [bar(0, 1), bar(1, 2)])); assert.equal(r.degree, 0); near(r.d[2][1], -10 * (27 / 3 / EI + 8 / 3 / EI + 3 * 4 / GJ)); near(Math.abs(pval(r.bars[0][0].T, 1)), 20); near(r.reactions[0][1], 10); near(Core.unitLoad(r, 2, 1).sum, r.d[2][1]);
});
test('space: weak bending with a load from the side, and a section turned 90°', () => {
  let r = run(space([n3(0, 0, 0, ALL), n3(4, 0, 0, NO, { load: [0, 0, 5, 0, 0, 0] })], [bar(0, 1)])); near(r.d[1][2], 5 * 64 / 3 / EI2); r = run(space([n3(0, 0, 0, ALL), n3(4, 0, 0, NO, { load: [0, -5, 0, 0, 0, 0] })], [bar(0, 1, [], { beta: 90 })])); near(r.d[1][1], -5 * 64 / 3 / EI2);
});
test('space: a plane frame gives the same as in the plane', () => {
  const N = [[0, 0, 1], [0, 4, 0], [6, 4, 0], [6, 0, 1]], B = [[0, 1, [q(5, 'right')]], [1, 2, [q(18), P(9, 0.4), { kind: 'moment', m: 7, at: 0.7 }]], [3, 2, []]]; for (const shear of [false, true]) { const a = run(flat(N.map(([x, y, f]) => n2(x, y, f ? 'fixed' : 'free')), B.map(([i, j, l]) => bar(i, j, l))), { shear }), b = run(space(N.map(([x, y, f]) => n3(x, y, 0, f ? ALL : NO)), B.map(([i, j, l]) => bar(i, j, l))), { shear }); assert.equal(a.degree, 3); assert.equal(b.degree, 6); a.reactions.forEach((v, i) => { near(b.reactions[i][0], v[0], 1e-8); near(b.reactions[i][1], v[1]); near(b.reactions[i][5], v[2]); near(b.reactions[i][2], 0); }); a.bars.forEach((p, i) => p.forEach((o, k) => { near(pval(b.bars[i][k].M, o.from), pval(o.M, o.from), 1e-7); near(pval(b.bars[i][k].N, o.from), pval(o.N, o.from), 1e-7); })); }
});
test('space: a tripod of ball joints is determinate; a bar on two ball supports may spin and nobody minds', () => {
  let r = run(space([n3(0, 0, 0, BALL), n3(3, 0, 0, BALL), n3(0, 0, 3, BALL), n3(1, 4, 1, NO, { hinge: true, load: [3, -20, 1, 0, 0, 0] })], [bar(0, 3), bar(1, 3), bar(2, 3)])); assert.equal(r.state, 'iso'); near(r.reactions.reduce((a, v) => a + v[1], 0), 20);
  r = run(space([n3(0, 0, 0, BALL), n3(6, 0, 0, BALL)], [bar(0, 1, [q(10)])])); assert.equal(r.state, 'hyper'); near(pval(r.bars[0][0].M, 3), 45); assert.equal(Core.analyse(space([n3(0, 0, 0, BALL), n3(6, 0, 0, BALL)], [bar(0, 1, [{ kind: 'moment', axis: 'x', m: 5, at: 0.5 }])])).state, 'mechanism');
  assert.equal(Core.analyse(space([n3(0, 0, 0, ALL), n3(0, 4, 0, NO, { hinge: true }), n3(4, 4, 0)], [bar(0, 1), bar(1, 2)])).state, 'mechanism');
});
test('space: 160 random frames, both methods agree, everything balances and unit loads give the movements', () => {
  let seed = 21; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, pick = (l) => l[Math.floor(rnd() * l.length)]; let done = 0;
  for (let t = 0; t < 160; t++) {
    const w = 1 + Math.floor(rnd() * 2), d = Math.floor(rnd() * 2), h = 1 + (rnd() < 0.3 ? 1 : 0), nodes = [], bars = [], id = (i, j, k) => (j * (d + 1) + k) * (w + 1) + i, six = (f) => Array.from({ length: 6 }, f);
    for (let j = 0; j <= h; j++) for (let k = 0; k <= d; k++) for (let i = 0; i <= w; i++) nodes.push(n3(i * 4 + rnd(), j * 3 + rnd(), k * 4 + rnd(), j ? NO : pick([ALL, ALL, BALL, [1, 1, 1, 1, 1, 0], [0, 1, 1, 1, 0, 1]]), { angle: pick([0, 0, 25]), load: six(() => (j ? 10 * rnd() - 5 : 0)), spring: rnd() < 0.2 ? six(() => 1e3 * rnd()) : NO, give: rnd() < 0.2 ? six((_, q) => (q < 3 ? 0.01 : 0.001) * rnd()) : NO }));
    const loads = () => pick([[], [q(8 * rnd(), pick(['down', 'right', 'front', 'across', 'side', 'snow']))], [P(9 * rnd(), rnd(), pick(['down', 'front', 'side']))], [{ kind: 'moment', axis: pick(['x', 'y', 'z']), m: 5 * rnd(), at: rnd() }], [{ kind: 'heat', mean: 20, diff: 8 }]]), put = (a, b) => bars.push(bar(a, b, loads(), { beta: pick([0, 0, 90, 30]), hingeA: rnd() < 0.05, hingeB: rnd() < 0.05, I: 3000 + 6000 * rnd() }));
    for (let j = 0; j <= h; j++) for (let k = 0; k <= d; k++) for (let i = 0; i <= w; i++) { if (j && i < w) put(id(i, j, k), id(i + 1, j, k)); if (j && k < d) put(id(i, j, k), id(i, j, k + 1)); if (j < h) put(id(i, j, k), id(i, j + 1, k)); }
    const shear = rnd() < 0.5, r = Core.analyse(space(nodes, bars), { shear }); if (!r.bars) continue; done++; assert.ok(r.gap < 1e-7, `${t}: ${r.gap}`); const i = nodes.length - 1, big = Math.max(...r.d.flat().map(Math.abs)); if (t % 4 === 0) for (let k = 0; k < 6; k++) if (k < 3 || r.model.nodes[i].rigid) assert.ok(Math.abs(Core.unitLoad(r, i, k).sum - r.d[i][k]) < 1e-8 * big, `${t} unit ${k}`);
    const F = [0, 0, 0], T = [0, 0, 0], add = (p, f, m = [0, 0, 0]) => { for (let k = 0; k < 3; k++) F[k] += f[k]; T[0] += p[1] * f[2] - p[2] * f[1] + m[0]; T[1] += p[2] * f[0] - p[0] * f[2] + m[1]; T[2] += p[0] * f[1] - p[1] * f[0] + m[2]; };
    r.model.nodes.forEach((n, j) => { const p = [n.x, n.y, n.z]; add(p, n.load.slice(0, 3), n.load.slice(3)); add(p, r.reactions[j].slice(0, 3), r.reactions[j].slice(3)); }); for (const b of r.model.bars) { const n = r.model.nodes[b.a], at = (x) => [n.x + b.ex[0] * x, n.y + b.ex[1] * x, n.z + b.ex[2] * x], g = (u, v, z) => [0, 1, 2].map((k) => u * b.ex[k] + v * b.ey[k] + z * b.ez[k]); for (const p of b.points) add(at(p.x), g(p.u, p.v, p.w)); for (const l of b.lines) { add(at(b.L / 3), g(l.u1, l.v1, l.w1).map((x) => x * b.L / 2)); add(at(2 * b.L / 3), g(l.u2, l.v2, l.w2).map((x) => x * b.L / 2)); } for (const l of b.turns) add([0, 0, 0], [0, 0, 0], g(l.t, -l.m2, l.m)); } assert.ok(Math.max(...F.map(Math.abs), ...T.map((x) => Math.abs(x) / 10)) < 1e-6, `${t}: ${F} ${T}`);
  } assert.ok(done > 130, `${done}`);
});
test('space: a column buckles about its weak axis, and shear lowers the load as Engesser says', () => {
  const s = space([n3(0, 0, 0, ALL), n3(0, 5, 0, NO, { load: [0, -1, 0, 0, 0, 0] })], [bar(0, 1)]), E1 = Math.PI ** 2 * EI2 / 100, E2 = Math.PI ** 2 * EI / 100, v = Modes.buckling(run(s)).values; near(v[0], E1, 1e-7); near(v[1], Math.min(E2, 9 * E1), 1e-7);
  const t = Modes.buckling(run(flat([n2(0, 0, 'pin'), n2(0, 1.5, 'roller', { angle: 90, fy: -1 })], [bar(0, 1)]), { shear: true })).values, e = Math.PI ** 2 * EI / 2.25; near(t[0], e / (1 + e / GA), 1e-7);
});
test('Timoshenko beam frequencies: the exact quadratic of a simple beam', () => {
  const L = 2, m0 = 0.42 / 9.81, EA0 = 210e6 * 1e2 * 1e-4 * 1e6, m = Core.prepare(flat([n2(0, 0, 'pin'), n2(L, 0, 'roller')], [bar(0, 1, [], { A: 1e6 })]), { shear: true }), v = Modes.vibration(m, [0.42], [0], [0, 0], [[]], 3).values; const b = m.bars[0]; [1, 2, 3].forEach((n) => { const k = n * Math.PI / L, r2 = b.EI / b.EAreal, a4 = m0 * r2 / b.GA, a2 = 1 + k * k * (r2 + b.EI / b.GA), a0 = b.EI * k ** 4 / m0, w2 = (a2 - Math.sqrt(a2 * a2 - 4 * a4 * a0)) / 2 / a4; near(v[n - 1] * 2 * Math.PI, Math.sqrt(a4 * a0 < 1e-7 ? a0 / a2 * (1 + a4 * a0 / a2 / a2) : w2), 1e-5, `mode ${n}`); });
});
test('space: a train on a bridge along z weighs what it weighs', () => { const N = [n3(0, 0, 0, ALL), n3(0, 5, 0), n3(0, 5, 10), n3(0, 0, 10, ALL)], f = space(N, [bar(0, 1), bar(1, 2), bar(3, 2)]), set = Moving.setup(f, {}); assert.equal(set.way.axis, 1); const r = set.solve([[3, 50], [7, 50]]); near(r.reactions.reduce((a, v) => a + v[1], 0), 100); near(r.reactions[0][1], 50, 1e-7); });
