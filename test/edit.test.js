const test = require('node:test'), assert = require('node:assert/strict');
const { Core } = require('../src/core.js'), { Edit } = require('../src/edit.js');
const solve = (s) => Core.analyse(s, { stiffAxis: s.stiff });
test('examples are what they say', () => {
  const want = { simple: 0, gerber: 0, threehinge: 0, truss: 0, continuous: 2, portal: 3, braced: 1, building: 6, mechanism: -1 };
  for (const [k, f] of Object.entries(Edit.EXAMPLES)) { const r = solve(f()); assert.equal(r.state === 'mechanism' ? -1 : r.degree, want[k], k); if (r.gap !== undefined) assert.ok(r.gap < 1e-9, `${k} ${r.gap}`); }
});
test('cutting a bar with every kind of load changes nothing', () => {
  const s = { nodes: [Edit.newNode(0, 0, { support: 'fixed' }), Edit.newNode(8, 2, { support: 'pin' })], bars: [Edit.newBar(0, 1, 'IPE 300', { loads: [{ kind: 'line', dir: 'down', q1: 4, q2: 12 }, { kind: 'point', dir: 'across', p: 9, at: 0.7 }, { kind: 'moment', m: 5, at: 0.2 }] })] }, a = solve(s);
  Edit.split(s, 0, 0.45); const b = solve(s); assert.equal(s.bars.length, 2); a.reactions.forEach((r, i) => r.forEach((v, k) => assert.ok(Math.abs(v - b.reactions[i][k]) < 1e-8)));
});
test('drawing over joints and bars joins them', () => {
  const s = { nodes: [], bars: [] }; Edit.link(s, [0, 0], [6, 0]); Edit.link(s, [3, 0], [3, 4]); assert.equal(s.bars.length, 3); assert.equal(s.nodes.length, 4);
  Edit.link(s, [0, 0], [6, 0]); assert.equal(s.bars.length, 3); Edit.link(s, [1, 1], [1, 1]); assert.equal(s.nodes.length, 4); Edit.removeNode(s, Edit.nodeAt(s, 3, 0)); assert.equal(s.nodes.length, 0);
});
test('moving a joint onto another makes them one', () => { const s = { nodes: [], bars: [] }; Edit.link(s, [0, 0], [4, 0]); Edit.link(s, [0, 3], [4, 3]); const i = Edit.nodeAt(s, 0, 3); s.nodes[i].y = 0; Edit.settle(s, i); assert.equal(s.nodes.length, 3); assert.equal(s.bars.length, 2); });
test('a link carries the whole structure and rubbish is refused', () => {
  for (const f of Object.values(Edit.EXAMPLES)) { const s = f(), t = Edit.unpack(Edit.pack(s)), a = solve(s), b = solve(t); assert.equal(a.state, b.state); if (a.reactions) a.reactions.forEach((r, i) => r.forEach((v, k) => assert.ok(Math.abs(v - b.reactions[i][k]) < 1e-4))); }
  for (const bad of ['', 'x', btoa('[1,0.5,0,[["<b>",0,0,0,0,0,0,0]],[]]'), btoa('[1,0.5,0,[[0,0,0,0,0,0,0,0]],[[0,7,0,1,1,1,[]]]]')]) assert.equal(Edit.unpack(bad), null);
});
test('unit load gives the same movement as stiffness, isostatic or not', () => {
  for (const k of ['simple', 'threehinge', 'truss', 'continuous', 'portal', 'braced', 'building']) { const r = solve(Edit.EXAMPLES[k]()), big = Math.max(...r.d.flat().map(Math.abs)); r.model.nodes.forEach((n, i) => { for (const d of n.rigid ? [0, 1, 2] : [0, 1]) assert.ok(Math.abs(Core.unitLoad(r, i, d).sum - r.d[i][d]) < 1e-9 * big, `${k} ${i} ${d}`); }); }
});
