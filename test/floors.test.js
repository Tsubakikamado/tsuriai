const test = require('node:test'), assert = require('node:assert'), { Core } = require('../src/core.js'), { Modes } = require('../src/modes.js'), { Second } = require('../src/second.js'), { Edit } = require('../src/edit.js');
const near = (a, b, e = 1e-6, t) => assert.ok(Math.abs(a - b) <= e * Math.max(1, Math.abs(b)), `${t || ''} ${a} ≠ ${b}`);
const bar = { E: 210, G: 81, A: 53.8, I: 8360, I2: 604, J: 20, As: 25, As2: 28, alpha: 1.2e-5, h: 0.3, wide: 0.15 };
// one storey, three frames, columns of different stiffness and a push away from the middle
function storey(more = {}) {
  const n = [], b = []; for (let j = 0; j < 2; j++) for (let q = 0; q < 2; q++) for (let i = 0; i < 3; i++) n.push({ x: i * 5, y: j * 3, z: q * 6, hold: j ? [0, 0, 0, 0, 0, 0] : [1, 1, 1, 1, 1, 1], load: [j && !q && !i ? 30 : 0, 0, j && i === 2 ? 12 : 0, 0, 0, 0] });
  for (let q = 0; q < 2; q++) for (let i = 0; i < 3; i++) b.push({ a: q * 3 + i, b: q * 3 + i + 6, ...bar, I: 8360 * (1 + i), loads: [] }); for (let q = 0; q < 2; q++) for (let i = 0; i < 2; i++) b.push({ a: 6 + q * 3 + i, b: 7 + q * 3 + i, ...bar, loads: [{ kind: 'line', dir: 'down', q1: 10, q2: 14 }] }); for (let i = 0; i < 3; i++) b.push({ a: 6 + i, b: 9 + i, ...bar, loads: [{ kind: 'point', dir: 'front', p: 5, at: 0.4 }] });
  return { dim: 3, nodes: n, bars: b, floors: [3], ...more };
}
const rigid = (r, l) => { const f = r.model.floors[0], a = r.model.nodes[l[0]], t = r.d[l[0]][4]; for (const i of l) { const n = r.model.nodes[i]; near(r.d[i][0], r.d[l[0]][0] + t * (n.z - a.z), 1e-9); near(r.d[i][2], r.d[l[0]][2] - t * (n.x - a.x), 1e-9); near(r.d[i][4], t, 1e-9); } assert.ok(f); };
const statics = (r) => { const q = [0, 0, 0]; r.model.nodes.forEach((n, i) => [0, 1, 2].forEach((k) => { q[k] += n.load[k] + r.reactions[i][k]; })); r.model.bars.forEach((b) => { for (const l of b.lines) for (let k = 0; k < 3; k++) q[k] += b.L / 2 * ((l.u1 + l.u2) * b.ex[k] + (l.v1 + l.v2) * b.ey[k] + (l.w1 + l.w2) * b.ez[k]); for (const p of b.points) for (let k = 0; k < 3; k++) q[k] += p.u * b.ex[k] + p.v * b.ey[k] + p.w * b.ez[k]; }); q.forEach((v) => near(v, 0, 1e-7)); };

test('a rigid floor moves as one body, and both methods agree', () => {
  for (const shear of [false, true]) { const r = Core.analyse(storey(), { shear }); assert.equal(r.state, 'hyper'); assert.ok(r.gap < 1e-8, String(r.gap)); rigid(r, [6, 7, 8, 9, 10, 11]); statics(r); const free = Core.analyse(storey({ floors: [] }), { shear }); assert.ok(Math.abs(free.d[6][0] - free.d[9][0]) > 1e-5); assert.equal(r.degree - free.degree, 6 * 3 - 3); }
});
test('it is what very stiff bars would do', () => {
  const s = storey({ floors: [] }), hard = { ...bar, E: 210e4, G: 81e4, I2: 1e7, A: 5e3, I: 1e-3, J: 1e-3, As: 0, As2: 0, loads: [] }; for (let i = 6; i < 12; i++) for (let j = i + 1; j < 12; j++) s.bars.push({ a: i, b: j, ...hard }); const m = Core.prepare(s), k = Core.stiffness(m, []), r = Core.analyse(storey()); r.d.forEach((v, i) => v.forEach((x, c) => near(k.d[i][c] * 1e3, x * 1e3, 2e-3)));
});
test('floors held, on springs, or moved by their supports', () => {
  const s = storey(); s.nodes[6].hold = [1, 0, 0, 0, 0, 0]; s.nodes[11].hold = [1, 0, 1, 0, 0, 0]; s.nodes[8].spring = [0, 0, 900, 0, 0, 0]; let r = Core.analyse(s); assert.ok(r.gap < 1e-8, String(r.gap)); rigid(r, [6, 7, 8, 9, 10, 11]); statics(r); const m = Core.prepare(s), k = Core.stiffness(m, r.ghosts), re = k.reactions(); r.reactions.forEach((v, i) => v.forEach((x, c) => near(re[i][c], x, 1e-6, `${i}.${c}`)));
  s.nodes[6].give = [0.004, 0, 0, 0, 0, 0]; r = Core.analyse(s); assert.ok(r.gap < 1e-8, String(r.gap)); near(r.d[6][0], 0.004, 1e-9); near(r.d[11][0], 0, 1e-9);
  s.nodes[6].give = undefined; s.nodes[7].hold = [1, 0, 0, 0, 0, 0]; r = Core.analyse(s); assert.ok(r.gap < 1e-8, String(r.gap)); statics(r); // one support more than the floor needs
});
test('in the plane the beams of a floor do not shorten', () => {
  const s = { nodes: [{ x: 0, y: 0, support: 'fixed' }, { x: 6, y: 0, support: 'pin' }, { x: 0, y: 4, fx: 20 }, { x: 6, y: 4 }], bars: [[0, 2], [1, 3], [2, 3]].map(([a, b], i) => ({ a, b, ...bar, loads: i === 2 ? [{ kind: 'line', dir: 'down', q1: 15, q2: 15 }] : [] })), floors: [4] }, r = Core.analyse(s); assert.ok(r.gap < 1e-9); near(r.d[2][0], r.d[3][0], 1e-12); const stiff = { ...s, floors: [] }; stiff.bars = s.bars.map((b, i) => (i === 2 ? { ...b, A: b.A * 1e6 } : b)); near(r.d[2][0], Core.analyse(stiff).d[2][0], 1e-6);
});
test('a floor joins frames that have nothing else in common', () => {
  const s = { nodes: [0, 5].flatMap((x) => [{ x, y: 0, support: 'fixed' }, { x, y: 3, fx: x ? 0 : 10 }]), bars: [[0, 1], [2, 3]].map(([a, b], i) => ({ a, b, ...bar, I: i ? 3 * bar.I : bar.I, loads: [] })), floors: [3] }, r = Core.analyse(s, {}); assert.equal(r.degree, 1); near(-r.reactions[0][0], 2.5, 1e-9); near(-r.reactions[2][0], 7.5, 1e-9); assert.equal(Core.nameOf(r.unknowns[r.spare[0]])[0], 'D');
});
test('vibration, buckling and second order see the floor', () => {
  const s = { nodes: [0, 5].flatMap((x) => [{ x, y: 0, support: 'fixed' }, { x, y: 3, fx: x ? 0 : 10, fy: -100 }]), bars: [[0, 1], [2, 3]].map(([a, b], i) => ({ a, b, ...bar, As: 0, I: i ? 3 * bar.I : bar.I, loads: [] })), floors: [3] }, r = Core.analyse(s), z = [0, 0], f = Modes.vibration(r.model, z, z, [0, 400, 0, 200], [[], []], 1, r.ghosts).values[0], EI = 210e3 * bar.I * 1e-5, k = 3 * 4 * EI / 27; near(f, Math.sqrt(k / (600 / 9.81)) / 2 / Math.PI, 1e-3);
  const b = Modes.buckling(r, 1).values[0], apart = Modes.buckling(Core.analyse({ ...s, floors: [] }), 1).values[0]; assert.ok(b > apart * 1.5 && b < apart * 3); const two = Second.solve(r), near1 = Second.solve(r).d; near(near1[1][0], near1[3][0], 1e-10); assert.ok(two.second.sway > 1);
  near(two.d[1][0] / r.d[1][0], 1 / (1 - 1 / b), 0.02);
});
test('a storey in space turns and shifts with the frequency of three springs', () => {
  const s = storey(), r = Core.analyse(s, {}), zero = s.bars.map(() => 0), one = Modes.vibration(r.model, zero, zero, s.nodes.map((n) => (n.y ? 300 : 0)), s.bars.map(() => []), 3, r.ghosts).values, hard = storey({ floors: [] }); for (let i = 6; i < 12; i++) for (let j = i + 1; j < 12; j++) hard.bars.push({ a: i, b: j, ...bar, E: 210e4, G: 81e4, I2: 1e7, A: 5e3, I: 1e-3, J: 1e-3, As: 0, As2: 0, loads: [] }); const m = Core.prepare(hard), z2 = hard.bars.map(() => 0), two = Modes.vibration(m, z2, z2, hard.nodes.map((n) => (n.y ? 300 : 0)), hard.bars.map(() => []), 3).values; one.forEach((v, i) => near(two[i], v, 3e-3)); void Edit;
});
