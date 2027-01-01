// Writes /tmp/push.json with several frames pushed until they fall, for compare/push.py, which looks for the same loads with a linear program.
global.window = global; const fs = require('node:fs'), R = '../src/', { Edit } = require(`${R}edit.js`), { Push } = require(`${R}push.js`), { Core } = require(`${R}core.js`), { Quake } = require(`${R}quake.js`), out = [];
for (const name of ['block', 'concrete', 'building', 'tower']) {
  const s = Edit.EXAMPLES[name](); s.sections.forEach((c) => { if (!c.rc && c.E > 150) c.fy = 275; }); delete s.second; const stay = Edit.loaded(s, 'c0'), top = s.nodes.reduce((b, n, i) => (n.y > s.nodes[b].y + 1e-9 ? i : b), 0), w = Quake.weights(Core.prepare(stay, Edit.options(s))), W = w.reduce((a, b) => a + b, 0), grow = Edit.loadedBy(s, s.cases.map(() => 0)); grow.nodes = grow.nodes.map((n, i) => ({ ...n, load: n.load.map((v, k) => (k ? v : w[i] / W)) }));
  const z = Push.run(s, { stay, grow, node: top, dir: 0, far: 0.3 * Math.max(...s.nodes.map((n) => n.y)) }), m = z.model, g = Core.prepare(grow, { ...Edit.options(s), stiffAxis: false });
  out.push({ name, dim: s.dim, top: z.top, nodes: m.nodes.map((n, i) => ({ hold: n.hold, load: n.load, more: g.nodes[i].load })), bars: z.bars.map((b, i) => ({ a: b.b.a, b: b.b.b, L: b.L, ex: b.b.ex, ey: b.b.ey, ez: b.b.ez, lines: m.bars[i].lines, points: m.bars[i].points, hinge: m.bars[i].hinge, faces: b.faces.map((f) => [f.n, f.m, f.w]) })) });
}
fs.writeFileSync('/tmp/push.json', JSON.stringify(out));
