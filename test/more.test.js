const test = require('node:test'), assert = require('node:assert/strict');
const { Core } = require('../src/core.js'), { Moving } = require('../src/moving.js'), { Modes } = require('../src/modes.js');
const S = { E: 210, A: 53.8, I: 8356, h: 0.3, alpha: 12e-6 }, EI = 210 * 83.56, EA = 210 * 5380, node = (x, y, support = 'free', more = {}) => ({ x, y, support, ...more }), bar = (a, b, loads = [], more = {}) => ({ a, b, loads, ...S, ...more });
const near = (a, b, t = 1e-8, w = '') => assert.ok(Math.abs(a - b) <= t * Math.max(1e-3, Math.abs(b)), `${w} ${a} should be ${b}`), run = (nodes, bars, o) => { const r = Core.analyse({ nodes, bars }, o); if (r.gap !== undefined) assert.ok(r.gap < 1e-6, `methods differ by ${r.gap}`); return r; }, q = (v, dir = 'down') => ({ kind: 'line', dir, q1: v, q2: v }), heat = (mean, diff) => ({ kind: 'heat', mean, diff });
const M = (r, i, x) => Core.pval(r.bars[i].find((p) => x <= p.to + 1e-9).M, x);

test('settlement: 6EIΔ/L² in a fixed beam, 3EIΔ/L² in two spans', () => {
  let r = run([node(0, 0, 'fixed'), node(5, 0, 'fixed', { give: [0, -0.01, 0] })], [bar(0, 1)]); near(M(r, 0, 0), -6 * EI * 0.01 / 25); near(r.d[1][1], -0.01);
  r = run([node(0, 0, 'pin'), node(5, 0, 'roller', { give: [0, -0.01, 0] }), node(10, 0, 'roller')], [bar(0, 1), bar(1, 2)]); near(M(r, 0, 5), 3 * EI * 0.01 / 25);
  r = run([node(0, 0, 'fixed', { give: [0, 0, 0.002] }), node(5, 0, 'roller')], [bar(0, 1)]); near(M(r, 0, 0), -3 * EI * 0.002 / 5);
});
test('heat: nothing in a free beam, EAαT and EIαΔT/h when held', () => {
  let r = run([node(0, 0, 'pin'), node(5, 0, 'roller')], [bar(0, 1, [heat(30, 20)])]); near(M(r, 0, 2.5), 0); near(r.d[1][0], 12e-6 * 30 * 5); near(Core.pval(r.shapes[0][0].v, 2.5), -12e-6 * 20 / 0.3 * 25 / 8);
  r = run([node(0, 0, 'fixed'), node(5, 0, 'fixed')], [bar(0, 1, [heat(30, 20)])]); near(r.bars[0][0].N[0], -EA * 12e-6 * 30); near(M(r, 0, 2), -EI * 12e-6 * 20 / 0.3);
});
test('springs: a beam on a spring at midspan, and a beam held only by springs', () => {
  const k = 2000, L = 8, r = run([node(0, 0, 'pin'), node(4, 0, 'free', { spring: [0, k, 0] }), node(8, 0, 'roller')], [bar(0, 1, [q(10)]), bar(1, 2, [q(10)])]), v = 5 * 10 * L ** 4 / 384 / EI, R = v / (1 / k + L ** 3 / 48 / EI); near(r.reactions[1][1], R); near(r.d[1][1], -R / k);
  const t = run([node(0, 0, 'free', { spring: [100, 500, 0] }), node(6, 0, 'free', { spring: [0, 500, 0] })], [bar(0, 1, [q(10)])]); assert.equal(t.state, 'iso'); near(t.d[0][1], -30 / 500); near(run([node(0, 0, 'pin', { spring: [0, 0, 1e4] }), node(5, 0, 'pin', { spring: [0, 0, 1e4] })], [bar(0, 1, [q(10)])]).reactions[0][2], 10 * 125 / 24 / EI / (1 / 1e4 + 5 / 2 / EI));
});
test('unit load still gives every movement with springs, settlement and heat', () => {
  const r = run([node(0, 0, 'fixed', { give: [0.002, -0.01, 0.001] }), node(0, 4, 'free', { fx: 12 }), node(6, 4, 'free', { spring: [0, 800, 0] }), node(6, 0, 'pin', { give: [0, -0.02, 0], spring: [0, 0, 3000] })], [bar(0, 1, [heat(10, -15)]), bar(1, 2, [q(10), heat(25, 0)]), bar(2, 3)]); assert.equal(r.degree, 4);
  r.d.forEach((d, i) => d.forEach((v, k) => { assert.ok(Math.abs(Core.unitLoad(r, i, k).sum - v) < 1e-10, `${i} ${k}`); }));
});
test('300 random frames with everything on: both methods agree', () => {
  let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, pick = (l) => l[Math.floor(rnd() * l.length)]; let done = 0;
  for (let t = 0; t < 300; t++) { const w = 1 + Math.floor(rnd() * 3), h = 1 + Math.floor(rnd() * 2), nodes = [], bars = [], id = (i, j) => j * (w + 1) + i; for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) nodes.push(node(i * 4 + rnd(), j * 3 + rnd(), j ? 'free' : pick(['fixed', 'pin', 'roller', 'guide']), { angle: pick([0, 0, 25]), hinge: rnd() < 0.1, fx: 5 * rnd(), spring: rnd() < 0.3 ? [1e3 * rnd(), 1e4 * rnd(), 0] : [0, 0, 0], give: rnd() < 0.4 ? [0.01 * rnd(), -0.02 * rnd(), 0.001 * rnd()] : [0, 0, 0] }));
    const loads = () => pick([[], [q(10 * rnd())], [heat(40 * rnd(), 20 * rnd())], [q(5), heat(-10, 5)]]); for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) { if (i < w && j) bars.push(bar(id(i, j), id(i + 1, j), loads())); if (j < h) bars.push(bar(id(i, j), id(i, j + 1), loads(), { hingeA: rnd() < 0.1 })); } const r = Core.analyse({ nodes, bars }); if (!r.bars) continue; done++; assert.ok(r.gap < 1e-7, `${t}: ${r.gap}`); } assert.ok(done > 200);
});
test('stress: N/A ± M·h/2I', () => { const r = run([node(0, 0, 'pin'), node(6, 0, 'roller', { fx: 100 })], [bar(0, 1, [q(10)])]), [a, b] = Core.stress(100, 45, r.model.bars[0]); near(a, 100 / 53.8 * 10 + 45 * 15 / 8356 * 1e3, 1e-9); near(b, 100 / 53.8 * 10 - 45 * 15 / 8356 * 1e3, 1e-9); });

test('influence lines of a simple beam are straight and of the right size', () => {
  const f = { nodes: [node(0, 0, 'pin'), node(10, 0, 'roller')], bars: [bar(0, 1)] }, set = Moving.setup(f, {}); let l = Moving.influence(set, { kind: 'M', bar: 0, at: 0.4 }); near(Math.max(...l.map((p) => p.v)), 0.4 * 0.6 * 10, 1e-5); l = Moving.influence(set, { kind: 'R', node: 0, dir: 1 }); for (const p of l) near(p.v, 1 - p.x / 10, 1e-7); l = Moving.influence(set, { kind: 'V', bar: 0, at: 0.4 }); near(Math.max(...l.map((p) => p.v)), 0.6, 1e-5); near(Math.min(...l.map((p) => p.v)), -0.4, 1e-5);
});
test('influence line of the middle support of two spans', () => { const f = { nodes: [node(0, 0, 'pin'), node(6, 0, 'roller'), node(12, 0, 'roller')], bars: [bar(0, 1), bar(2, 1)] }, l = Moving.influence(Moving.setup(f, {}), { kind: 'R', node: 1, dir: 1 }); for (const p of l) { const t = (p.x <= 6 ? p.x : 12 - p.x) / 6; near(p.v, (3 * t - t ** 3) / 2, 1e-7); } }); // the second bar is drawn backwards on purpose
test('two equal axles on a simple beam: the largest moment has a formula', () => { const f = { nodes: [node(0, 0, 'pin'), node(20, 0, 'roller')], bars: [bar(0, 1)] }, P = 100, a = 4, L = 20, c = Moving.cross(Moving.setup(f, {}), [[0, P], [a, P]], { steps: 960, stations: 200 }); near(c.best.M.v, P * (L - a / 2) ** 2 / 2 / L, 1e-4); near(c.holds[0][1][0], P * (2 - a / L), 1e-9); });
test('a train at one place is the same as those loads drawn by hand', () => { const nodes = [node(0, 0, 'fixed'), node(0, 5), node(8, 5), node(16, 6), node(8, 0, 'pin'), node(16, 0, 'fixed')], bars = [bar(0, 1), bar(1, 2, [], { road: true }), bar(2, 3, [], { road: true }), bar(4, 2), bar(5, 3)], set = Moving.setup({ nodes, bars }, {}), r = set.solve([[3, 50], [11, 70], [40, 90]]), b = JSON.parse(JSON.stringify(bars)); b[1].loads.push({ kind: 'point', dir: 'down', p: 50, at: 3 / 8 }); b[2].loads.push({ kind: 'point', dir: 'down', p: 70, at: 3 / 8 }); const t = run(nodes, b); t.reactions.forEach((v, i) => v.forEach((x, k) => assert.ok(Math.abs(x - r.reactions[i][k]) < 1e-8))); near(Core.pval(r.bars[1][1].M, 5), M(t, 1, 5)); });

const strut = (a, b, more = {}, L = 5) => Modes.buckling(run([node(0, 0, a), node(0, L, b, { fy: -1, angle: b === 'guide' || b === 'roller' ? 90 : 0, ...more })], [bar(0, 1)])).values;
test('Euler struts, exact: free, pinned, propped and fixed', () => {
  const E = Math.PI ** 2 * EI / 25, close = (v, w) => near(v, w, 1e-7); close(strut('fixed', 'free')[0], E / 4); close(strut('fixed', 'free')[1], 9 * E / 4); const p = strut('pin', 'roller'); close(p[0], E); close(p[1], 4 * E); close(p[2], 9 * E); close(strut('fixed', 'roller')[0], 4.493409457909064 ** 2 * EI / 25); const f = strut('fixed', 'guide'); close(f[0], 4 * E); close(f[1], 8.986818915818128 ** 2 * EI / 25); close(f[2], 16 * E);
});
test('a column under its own weight: 7.8373 EI/L²', () => { const r = run([node(0, 0, 'fixed'), node(0, 10)], [bar(0, 1, [q(1)])]); near(Modes.buckling(r, 1).values[0] * 10, 7.8373 * EI / 100, 1e-3); });
test('nothing buckles in tension', () => { assert.equal(strut('pin', 'roller', { fy: 1 }).length, 0); });
const beam = (a, b, n = 1, L = 6) => { const nodes = Array.from({ length: n + 1 }, (_, i) => node(i * L / n, 0, i ? (i === n ? b : 'free') : a)), m = Core.prepare({ nodes, bars: Array.from({ length: n }, (_, i) => bar(i, i + 1, [], { A: 1e6 })) }), z = m.bars.map(() => 0); return Modes.vibration(m, z.map(() => 0.42), z, m.nodes.map(() => 0), z.map(() => [])).values.map((f) => Math.sqrt(2 * Math.PI * f * Math.sqrt(0.42 / 9.81 / EI)) * L); };
test('frequencies of beams, exact however they are cut', () => {
  for (const n of [1, 3]) { const p = beam('pin', 'roller', n); [1, 2, 3].forEach((k) => near(p[k - 1], k * Math.PI, 1e-8)); const f = beam('fixed', 'fixed', n); [4.730040744862704, 7.853204624095838, 10.995607838001671].forEach((v, k) => near(f[k], v, 1e-8)); near(beam('fixed', 'free', n)[0], 1.875104068711961, 1e-8); near(beam('fixed', 'roller', n)[0], 3.926602312047919, 1e-8); }
});
test('a mass at midspan of a light beam: k = 48EI/L³', () => { const m = Core.prepare({ nodes: [node(0, 0, 'pin'), node(6, 0, 'roller')], bars: [bar(0, 1)] }), f = Modes.vibration(m, [1e-7], [0], [0, 0], [[{ at: 0.5, p: 50 }]], 1).values[0]; near(f, Math.sqrt(48 * EI / 216 / (50 / 9.81)) / 2 / Math.PI, 1e-6); });
test('every way of holding a joint has a name, and each holds what it says', () => {
  const { Edit } = require('../src/edit.js'); for (let k = 0; k < 8; k++) { const h = [k & 1, k >> 1 & 1, k >> 2 & 1], n = Edit.supportFor(h); assert.deepEqual(Core.SUPPORTS[n], h); const r = run([node(0, 0, 'fixed'), node(5, 0, n, { fx: 3, fy: -7, m: 2 })], [bar(0, 1, [q(4)])]); assert.equal(r.degree, h[0] + h[1] + h[2]); h.forEach((v, d) => { if (v) assert.ok(Math.abs(r.d[1][d]) < 1e-12); else assert.ok(Math.abs(r.reactions[1][d]) < 1e-9); }); }
});
