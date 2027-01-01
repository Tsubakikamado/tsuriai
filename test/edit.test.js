const test = require('node:test'), assert = require('node:assert/strict');
const { Core } = require('../src/core.js'), { Edit } = require('../src/edit.js'), { Sections } = require('../src/sections.js');
const solve = (s, key = 'c0') => Core.analyse(Edit.loaded(s, key), Edit.options(s)), near = (a, b, t = 1e-8) => assert.ok(Math.abs(a - b) <= t * Math.max(1, Math.abs(b)), `${a} should be ${b}`);
const sheet = () => Edit.blank();
test('examples are what they say', () => {
  const want = { simple: 0, gerber: 0, threehinge: 0, truss: 0, continuous: 2, portal: 3, braced: 1, building: 18, bridge: 5, mechanism: -1, corner: 0, block: 84, tower: 5, bridge3: 130, concrete: 12, concretepre: 1, collapse: 3, pushover: 36, ground: -1, feet: 84 };
  for (const [k, f] of Object.entries(Edit.EXAMPLES)) { const m = f(); if (m.areas) { assert.equal(['slabs', 'tank', 'beams'].includes(k), true); continue; } const r = solve(m); assert.equal(r.state === 'mechanism' ? -1 : r.degree, want[k], k); if (r.gap !== undefined) assert.ok(r.gap < 1e-9, `${k} ${r.gap}`); }
});
test('templates of every size stand up', () => {
  for (let f = 1; f <= 6; f++) assert.notEqual(solve(Edit.TEMPLATES.tower.make({ f, w: 3, h: 2, p: 5 })).state, 'mechanism', `tower ${f}`); for (const k of [1, 2]) assert.equal(solve(Edit.TEMPLATES.building.make({ n: 1, k, f: 1, l: 5, w: 4, h: 3 })).state, 'hyper');
  for (let n = 2; n <= 9; n++) { assert.equal(solve(Edit.TEMPLATES.truss.make({ n, l: 2, h: 2, p: 10 })).state, 'iso', `truss ${n}`); assert.equal(solve(Edit.TEMPLATES.beam.make({ n, l: 4, q: 5 })).degree, n - 1); }
  assert.equal(solve(Edit.TEMPLATES.frame.make({ n: 1, f: 2, l: 5, h: 3 })).degree, 6);
});
test('rolled profiles match the published tables', () => {
  for (const [k, A, I] of [['IPE 80', 7.64, 80.1], ['IPE 200', 28.48, 1943], ['IPE 300', 53.81, 8356], ['IPE 600', 156, 92080], ['HEA 200', 53.83, 3692], ['HEB 200', 78.08, 5696], ['HEB 300', 149.1, 25170], ['HEB 600', 270, 171000]]) { near(Sections.PROFILES[k].A, A, 1e-3); near(Sections.PROFILES[k].I, I, 1e-3); }
  near(Sections.rectangle(30, 50).I, 312500, 1e-3); near(Sections.tube(100, 5).A, 14.92, 1e-3);
});
test('cutting a bar with every kind of load changes nothing', () => {
  const s = sheet(); s.nodes = [Edit.newNode(0, 0, 0, { hold: [1, 1, 0, 0, 0, 1] }), Edit.newNode(8, 2, 0, { hold: [1, 1, 0, 0, 0, 0] })]; s.bars = [Edit.newBar(0, 1, 0, { loads: [{ kind: 'line', c: 0, dir: 'down', q1: 4, q2: 12 }, { kind: 'point', c: 0, dir: 'across', p: 9, at: 0.7 }, { kind: 'moment', c: 0, m: 5, at: 0.2 }] })]; const a = solve(s);
  Edit.split(s, 0, 0.45); const b = solve(s); assert.equal(s.bars.length, 2); a.reactions.forEach((r, i) => r.forEach((v, k) => near(v, b.reactions[i][k])));
});
test('drawing over joints and bars joins them', () => {
  const s = sheet(); Edit.link(s, [0, 0], [6, 0]); Edit.link(s, [3, 0], [3, 4]); assert.equal(s.bars.length, 3); assert.equal(s.nodes.length, 4);
  Edit.link(s, [0, 0], [6, 0]); assert.equal(s.bars.length, 3); Edit.link(s, [1, 1], [1, 1]); assert.equal(s.nodes.length, 4); Edit.remove(s, [Edit.nodeAt(s, 3, 0)], []); assert.equal(s.nodes.length, 0);
});
test('moving a joint onto another makes them one and keeps both loads', () => { const s = sheet(); Edit.link(s, [0, 0], [4, 0]); Edit.link(s, [0, 3], [4, 3]); const i = Edit.nodeAt(s, 0, 3); s.nodes[i].loads = { 0: [1, 2, 0, 0, 0, 0] }; s.nodes[Edit.nodeAt(s, 0, 0)].loads = { 0: [1, 0, 0, 0, 0, 0] }; s.nodes[i].y = 0; const j = Edit.settle(s, i); assert.equal(s.nodes.length, 3); assert.equal(s.bars.length, 2); assert.deepEqual(s.nodes[j].loads[0], [2, 2, 0, 0, 0, 0]); });
test('a combination is the sum of its cases', () => {
  const s = Edit.EXAMPLES.building(), one = s.cases.map((_, i) => solve(s, `c${i}`)); s.combos.forEach((k, j) => { const r = solve(s, `k${j}`); r.reactions.forEach((v, n) => v.forEach((x, d) => near(x, k.f.reduce((t, f, i) => t + f * one[i].reactions[n][d], 0)))); });
});
test('self-weight weighs what the bars weigh', () => { const s = Edit.EXAMPLES.portal(); s.bars.forEach((b) => { b.loads = []; }); s.cases[0].self = 1; const r = solve(s), W = s.bars.reduce((t, b) => t + Edit.length(s, b) * Edit.weight(s.sections[b.sec]), 0); near(r.reactions.reduce((t, v) => t + v[1], 0), W); near(Edit.weight(s.sections[0]) / 9.81 * 1000, 43, 0.01); }); // an IPE 300 is about 42.2 kg/m, 43 with 78.5 kN/m³
test('the envelope holds every combination and touches one of them', () => {
  const s = Edit.EXAMPLES.building(), all = s.combos.map((_, i) => solve(s, `k${i}`)); for (const key of ['N', 'V', 'M']) { const e = Core.envelope(all, key); all.forEach((r) => r.bars.forEach((p, i) => Core.peaks(p, key).forEach((q) => { assert.ok(q.v <= Math.max(...e[i].map((x) => x.hi)) + 1e-9 && q.v >= Math.min(...e[i].map((x) => x.lo)) - 1e-9); }))); e.forEach((l, i) => near(Math.max(...l.map((x) => x.hi)), Math.max(...all.flatMap((r) => Core.peaks(r.bars[i], key).map((q) => q.v))))); }
});
test('copies carry supports, loads and hinges, and share joints', () => { const s = Edit.EXAMPLES.portal(); assert.equal(Edit.repeat(s, [0, 1, 2], [6, 0, 0], 2), 4); assert.equal(s.nodes.length, 8); assert.equal(s.nodes.filter((n) => n.hold[5]).length, 4); assert.equal(solve(s).state, 'hyper'); });
test('deleting a case keeps the others in place', () => { const s = Edit.EXAMPLES.building(), before = solve(s, 'c2'); Edit.removeCase(s, 1); const after = solve(s, 'c1'); before.reactions.forEach((r, i) => r.forEach((v, k) => near(v, after.reactions[i][k]))); assert.equal(s.combos[0].f.length, 2); assert.equal(Edit.removeSection(s, 0), false); s.sections.push(Edit.profile('IPE 80')); assert.equal(Edit.removeSection(s, 2), true); });
test('a link or a file carries the whole model and rubbish is refused', () => {
  for (const f of Object.values(Edit.EXAMPLES)) { const s = f({ dead: 'Permañente', live: '活荷重', wind: 'V', all: 'C' }), t = Edit.unpack(Edit.pack(s)); assert.equal(Edit.toText(s), Edit.toText(t)); }
  const file = (sec, nodes, bars) => btoa(JSON.stringify(['tsuriai', 4, [2, 0.5, 0, 1], [sec], [['c', 0]], [], nodes, bars, '', [], [[0, 1]]])), ok = ['a', 210, 81, 78, 12, 50, 8000, 600, 20, 20, 25, 30, 15, 1], n = (x, y, z = 0) => [x, y, z, 0, 0, 0]; assert.ok(Edit.unpack(file(ok, [n(0, 0), n(1, 0)], [[0, 1, 0, 0, 0]])));
  for (const bad of ['', 'x', btoa('[]'), file(ok, [n('<b>', 0), n(1, 0)], [[0, 1, 0, 0, 0]]), file(ok, [n(0, 0)], [[0, 7, 0, 0, 0]]), file(ok, [n(0, 0), n(1, 0, 3)], [[0, 1, 0, 0, 0]]), file(['a', 0], [], [])]) assert.equal(Edit.unpack(bad), null);
  assert.equal(Edit.unpack(file(['<img src=x onerror=1>', ...ok.slice(1)], [n(0, 0), n(1, 0)], [[0, 1, 0, 0, 0]])).sections[0].name, 'img src=x onerror=1');
});
test('files of the earlier versions open and give the same results', () => {
  const v3 = ['tsuriai', 3, 0.5, 0, [['IPE 300', 210, 78.5, 53.81, 8356, 30, 12], ['Mine', 33, 25, 1500, 312500, 50, 10]], [['G', 1], ['Q', 0]], [['K', 1.35, 1.5]], [[0, 0, 4, 0, 0], [0, 4, 0, 0, 0, [1, 12, -3, 2]], [6, 4, 0, 0, 0], [6, 0, 1, 10, 0]], [[0, 1, 0, 1], [1, 2, 0, 0, [0, 0, 0, 10, 14], [1, 1, 1, 7, 0.3], [3, 0, 0, 20, 5]], [2, 3, 1, 1, [2, 0, 0, 5, 0.5]]], 'Old', [[3, 0, 0, 500, [0, 0, -4, 0]]], [1], [[0, 90]]], s = Edit.fromText(JSON.stringify(v3)); assert.ok(s); assert.equal(s.dim, 2); assert.equal(s.shear, false); assert.equal(s.bars[1].road, true);
  const S = { E: 210, A: 53.81, I: 8356, h: 0.3, alpha: 12e-6 }, C = { E: 33, A: 1500, I: 312500, h: 0.5, alpha: 1e-5 }, own = (a, g) => ({ kind: 'line', dir: 'down', q1: 1.35 * a * g * 1e-4, q2: 1.35 * a * g * 1e-4 }), ref = Core.analyse({ nodes: [{ x: 0, y: 0, support: 'fixed' }, { x: 0, y: 4, fx: 18, fy: -4.5, m: 3 }, { x: 6, y: 4 }, { x: 6, y: 0, support: 'roller', angle: 10, spring: [0, 0, 500], give: [0, -0.0054, 0] }], bars: [{ a: 0, b: 1, ...C, loads: [own(1500, 25)] }, { a: 1, b: 2, ...S, loads: [own(53.81, 78.5), { kind: 'line', dir: 'down', q1: 13.5, q2: 18.9 }, { kind: 'point', dir: 'right', p: 10.5, at: 0.3 }, { kind: 'heat', mean: 27, diff: 6.75 }] }, { a: 2, b: 3, hingeA: true, ...C, loads: [own(1500, 25), { kind: 'moment', m: 6.75, at: 0.5 }] }] }), r = solve(s, 'k0');
  ref.reactions.forEach((v, i) => v.forEach((x, k) => assert.ok(Math.abs(x - r.reactions[i][k]) < 1e-6, `${i} ${k}: ${x} ${r.reactions[i][k]}`)));
});
test('a plane model taken to space gives the same, and comes back', () => { const s = Edit.EXAMPLES.portal(), a = solve(s), text = Edit.toText(s); Edit.toSpace(s); const b = solve(s); assert.equal(b.degree, 6); a.reactions.forEach((v, i) => { near(b.reactions[i][0], v[0]); near(b.reactions[i][1], v[1]); near(b.reactions[i][5], v[2]); }); assert.equal(Edit.toPlane(s), true); assert.equal(Edit.toText(s), text); });
test('repeating a frame along z with its joints joined makes a building', () => { const s = Edit.toSpace(Edit.EXAMPLES.portal()); assert.equal(Edit.repeat(s, [0, 1, 2], [0, 0, 4], 2, true), 6 + 4); const r = solve(s); assert.equal(r.state, 'hyper'); near(r.reactions.reduce((t, v) => t + v[1], 0), 3 * 18 * 6); });
test('unit load gives the same movement as stiffness, isostatic or not', () => {
  for (const k of ['simple', 'threehinge', 'truss', 'continuous', 'portal', 'braced', 'building', 'corner', 'tower']) { const r = solve(Edit.EXAMPLES[k]()), big = Math.max(...r.d.flat().map(Math.abs)); r.model.nodes.forEach((n, i) => { for (const d of r.model.comps.flatMap((c, q) => (c < 3 || n.rigid ? [q] : []))) assert.ok(Math.abs(Core.unitLoad(r, i, d).sum - r.d[i][d]) < 1e-9 * big, `${k} ${i} ${d}`); }); }
});
test('a live load on alternate spans: two halves that add up to the whole, and combinations with each one', () => {
  const s = Edit.blank('G'); s.sections = [Edit.profile('IPE 300')]; s.nodes = [0, 3, 6, 12, 18].map((x, i) => Edit.newNode(x, 0, 0, i === 1 ? {} : { hold: [i ? 0 : 1, 1, 0, 0, 0, 0] })); s.cases = [{ name: 'G', self: 1 }, { name: 'Q', self: 0 }]; s.bars = [0, 1, 2, 3].map((i) => Edit.newBar(i, i + 1, 0, { loads: [{ kind: 'line', c: 1, dir: 'down', q1: 10, q2: 10 }] })); s.combos = [{ name: 'x', f: [1.35, 1.5] }, { name: '', f: [1, 0] }]; const t = JSON.parse(JSON.stringify(s)); assert.equal(Edit.alternate(t, 1), true);
  assert.deepEqual(t.bars.map((b) => b.loads[0].c), [1, 1, 2, 1]); assert.deepEqual(t.cases.map((c) => c.name), ['G', 'Q 1', 'Q 2']); assert.deepEqual(t.combos.map((k) => k.f), [[1.35, 1.5, 1.5], [1.35, 1.5, 0], [1.35, 0, 1.5], [1, 0, 0]]); assert.equal(Edit.alternate(JSON.parse(JSON.stringify(t)), 2), false);
  const f = Edit.EXAMPLES.slabs(), q = f.cases.findIndex((c, i) => i && f.areas.some((a) => a.loads.some((l) => l.c === i))); assert.ok(q > 0); assert.equal(Edit.alternate(f, q), true); const n = f.cases.length - 1, mine = (c) => f.areas.filter((a) => a.loads.some((l) => l.c === c)).length; assert.ok(Math.abs(mine(q) - mine(n)) <= 2); f.areas.forEach((a, i) => f.areas.forEach((b, j) => { if (j < i && a.n.filter((x) => b.n.includes(x)).length > 1 && mine && a.loads.some((l) => l.c === n || l.c === q) && b.loads.some((l) => l.c === n || l.c === q)) assert.notEqual(a.loads.some((l) => l.c === n), b.loads.some((l) => l.c === n)); }));
});
