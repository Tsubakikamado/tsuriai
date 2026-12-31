const test = require('node:test'), assert = require('node:assert/strict');
const { Core } = require('../src/core.js'), { Edit } = require('../src/edit.js'), { Sections } = require('../src/sections.js');
const solve = (s, key = 'c0') => Core.analyse(Edit.loaded(s, key), { stiffAxis: s.stiff }), near = (a, b, t = 1e-8) => assert.ok(Math.abs(a - b) <= t * Math.max(1, Math.abs(b)), `${a} should be ${b}`);
const sheet = () => Edit.blank();
test('examples are what they say', () => {
  const want = { simple: 0, gerber: 0, threehinge: 0, truss: 0, continuous: 2, portal: 3, braced: 1, building: 18, bridge: 5, mechanism: -1 };
  for (const [k, f] of Object.entries(Edit.EXAMPLES)) { const r = solve(f()); assert.equal(r.state === 'mechanism' ? -1 : r.degree, want[k], k); if (r.gap !== undefined) assert.ok(r.gap < 1e-9, `${k} ${r.gap}`); }
});
test('templates of every size stand up', () => {
  for (let n = 2; n <= 9; n++) { assert.equal(solve(Edit.TEMPLATES.truss.make({ n, l: 2, h: 2, p: 10 })).state, 'iso', `truss ${n}`); assert.equal(solve(Edit.TEMPLATES.beam.make({ n, l: 4, q: 5 })).degree, n - 1); }
  assert.equal(solve(Edit.TEMPLATES.frame.make({ n: 1, f: 2, l: 5, h: 3 })).degree, 6);
});
test('rolled profiles match the published tables', () => {
  for (const [k, A, I] of [['IPE 80', 7.64, 80.1], ['IPE 200', 28.48, 1943], ['IPE 300', 53.81, 8356], ['IPE 600', 156, 92080], ['HEA 200', 53.83, 3692], ['HEB 200', 78.08, 5696], ['HEB 300', 149.1, 25170], ['HEB 600', 270, 171000]]) { near(Sections.PROFILES[k].A, A, 1e-3); near(Sections.PROFILES[k].I, I, 1e-3); }
  near(Sections.rectangle(30, 50).I, 312500, 1e-3); near(Sections.tube(100, 5).A, 14.92, 1e-3);
});
test('cutting a bar with every kind of load changes nothing', () => {
  const s = sheet(); s.nodes = [Edit.newNode(0, 0, { support: 'fixed' }), Edit.newNode(8, 2, { support: 'pin' })]; s.bars = [Edit.newBar(0, 1, 0, { loads: [{ kind: 'line', c: 0, dir: 'down', q1: 4, q2: 12 }, { kind: 'point', c: 0, dir: 'across', p: 9, at: 0.7 }, { kind: 'moment', c: 0, m: 5, at: 0.2 }] })]; const a = solve(s);
  Edit.split(s, 0, 0.45); const b = solve(s); assert.equal(s.bars.length, 2); a.reactions.forEach((r, i) => r.forEach((v, k) => near(v, b.reactions[i][k])));
});
test('drawing over joints and bars joins them', () => {
  const s = sheet(); Edit.link(s, [0, 0], [6, 0]); Edit.link(s, [3, 0], [3, 4]); assert.equal(s.bars.length, 3); assert.equal(s.nodes.length, 4);
  Edit.link(s, [0, 0], [6, 0]); assert.equal(s.bars.length, 3); Edit.link(s, [1, 1], [1, 1]); assert.equal(s.nodes.length, 4); Edit.remove(s, [Edit.nodeAt(s, 3, 0)], []); assert.equal(s.nodes.length, 0);
});
test('moving a joint onto another makes them one and keeps both loads', () => { const s = sheet(); Edit.link(s, [0, 0], [4, 0]); Edit.link(s, [0, 3], [4, 3]); const i = Edit.nodeAt(s, 0, 3); s.nodes[i].loads = { 0: [1, 2, 0] }; s.nodes[Edit.nodeAt(s, 0, 0)].loads = { 0: [1, 0, 0] }; s.nodes[i].y = 0; const j = Edit.settle(s, i); assert.equal(s.nodes.length, 3); assert.equal(s.bars.length, 2); assert.deepEqual(s.nodes[j].loads[0], [2, 2, 0]); });
test('a combination is the sum of its cases', () => {
  const s = Edit.EXAMPLES.building(), one = s.cases.map((_, i) => solve(s, `c${i}`)); s.combos.forEach((k, j) => { const r = solve(s, `k${j}`); r.reactions.forEach((v, n) => v.forEach((x, d) => near(x, k.f.reduce((t, f, i) => t + f * one[i].reactions[n][d], 0)))); });
});
test('self-weight weighs what the bars weigh', () => { const s = Edit.EXAMPLES.portal(); s.bars.forEach((b) => { b.loads = []; }); s.cases[0].self = 1; const r = solve(s), W = s.bars.reduce((t, b) => t + Edit.length(s, b) * Edit.weight(s.sections[b.sec]), 0); near(r.reactions.reduce((t, v) => t + v[1], 0), W); near(Edit.weight(s.sections[0]) / 9.81 * 1000, 43, 0.01); }); // an IPE 300 is about 42.2 kg/m, 43 with 78.5 kN/m³
test('the envelope holds every combination and touches one of them', () => {
  const s = Edit.EXAMPLES.building(), all = s.combos.map((_, i) => solve(s, `k${i}`)); for (const key of ['N', 'V', 'M']) { const e = Core.envelope(all, key); all.forEach((r) => r.bars.forEach((p, i) => Core.peaks(p, key).forEach((q) => { assert.ok(q.v <= Math.max(...e[i].map((x) => x.hi)) + 1e-9 && q.v >= Math.min(...e[i].map((x) => x.lo)) - 1e-9); }))); e.forEach((l, i) => near(Math.max(...l.map((x) => x.hi)), Math.max(...all.flatMap((r) => Core.peaks(r.bars[i], key).map((q) => q.v))))); }
});
test('copies carry supports, loads and hinges, and share joints', () => { const s = Edit.EXAMPLES.portal(); assert.equal(Edit.repeat(s, [0, 1, 2], 6, 0, 2), 4); assert.equal(s.nodes.length, 8); assert.equal(s.nodes.filter((n) => n.support === 'fixed').length, 4); assert.equal(solve(s).state, 'hyper'); });
test('deleting a case keeps the others in place', () => { const s = Edit.EXAMPLES.building(), before = solve(s, 'c2'); Edit.removeCase(s, 1); const after = solve(s, 'c1'); before.reactions.forEach((r, i) => r.forEach((v, k) => near(v, after.reactions[i][k]))); assert.equal(s.combos[0].f.length, 2); assert.equal(Edit.removeSection(s, 0), false); s.sections.push(Edit.profile('IPE 80')); assert.equal(Edit.removeSection(s, 2), true); });
test('a link or a file carries the whole model and rubbish is refused', () => {
  for (const f of Object.values(Edit.EXAMPLES)) { const s = f({ dead: 'Permañente', live: '活荷重', wind: 'V', all: 'C' }), t = Edit.unpack(Edit.pack(s)); assert.equal(Edit.toText(s), Edit.toText(t)); }
  for (const bad of ['', 'x', btoa('[]'), btoa('["tsuriai",3,0.5,0,[["a",1,1,1,1,1,1]],[["c",0]],[],[["<b>",0,0,0,0]],[]]'), btoa('["tsuriai",3,0.5,0,[["a",1,1,1,1,1,1]],[["c",0]],[],[[0,0,0,0,0]],[[0,7,0,0]]]')]) assert.equal(Edit.unpack(bad), null);
  assert.equal(Edit.fromText('["tsuriai",3,0.5,0,[["<img src=x onerror=1>",1,1,1,1,1,1]],[["c",0]],[],[],[]]').sections[0].name, 'img src=x onerror=1');
});
test('unit load gives the same movement as stiffness, isostatic or not', () => {
  for (const k of ['simple', 'threehinge', 'truss', 'continuous', 'portal', 'braced', 'building']) { const r = solve(Edit.EXAMPLES[k]()), big = Math.max(...r.d.flat().map(Math.abs)); r.model.nodes.forEach((n, i) => { for (const d of n.rigid ? [0, 1, 2] : [0, 1]) assert.ok(Math.abs(Core.unitLoad(r, i, d).sum - r.d[i][d]) < 1e-9 * big, `${k} ${i} ${d}`); }); }
});
