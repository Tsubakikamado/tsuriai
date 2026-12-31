// Loads that move: influence lines and trains. The structure is factored once and then solved for every position.
(function (root) {
  'use strict';
  const { Core } = root.Core ? root : require('./core.js'), { pval } = Core;
  // The road: the bars marked for it, or else the longest straight run of level bars. Sorted from left to right.
  function road(s) {
    const spans = s.bars.map((b, i) => { const p = s.nodes[b.a], q = s.nodes[b.b], back = p.x > q.x; return { i, x0: Math.min(p.x, q.x), x1: Math.max(p.x, q.x), y: p.y, level: Math.abs(p.y - q.y) < 1e-6, back }; }).filter((b) => b.x1 - b.x0 > 1e-6);
    let list = spans.filter((b) => s.bars[b.i].road);
    if (!list.length) { let best = 0; for (const y of new Set(spans.filter((b) => b.level).map((b) => b.y))) { const row = spans.filter((b) => b.level && Math.abs(b.y - y) < 1e-6).sort((a, b) => a.x0 - b.x0); let run = []; const close = () => { const l = run.length ? run[run.length - 1].x1 - run[0].x0 : 0; if (l > best + 1e-6) { best = l; list = run; } }; for (const b of row) { if (run.length && Math.abs(run[run.length - 1].x1 - b.x0) > 1e-6) { close(); run = []; } run.push(b); } close(); } }
    list.sort((a, b) => a.x0 - b.x0); return list.length ? { spans: list, x0: list[0].x0, x1: Math.max(...list.map((b) => b.x1)) } : null;
  }
  // vertical loads, down, on the road: [[x, kN]…]. Those outside it do nothing.
  function put(bare, way, loads) {
    const points = new Map(); for (const [x, p] of loads) { const b = way.spans.find((q) => x >= q.x0 - 1e-9 && x <= q.x1 + 1e-9); if (!b) continue; const m = bare.bars[b.i], t = Math.min(1, Math.max(0, (x - b.x0) / (b.x1 - b.x0))); if (!points.has(b.i)) points.set(b.i, []); points.get(b.i).push({ x: (b.back ? 1 - t : t) * m.L, u: -p * m.s, v: -p * m.c }); }
    return { nodes: bare.nodes, bars: bare.bars.map((b, i) => (points.has(i) ? { ...b, points: [...b.points, ...points.get(i)] } : b)) };
  }
  // keep: the loads of the structure stay, and the moving ones are added to them
  function setup(flat, options, keep) {
    const way = road(flat); if (!way) return null; const m = Core.prepare(flat, options); if (Core.forces(m).state === 'mechanism') return null;
    const bare = keep ? m : { nodes: m.nodes.map((n) => ({ ...n, load: [0, 0, 0], give: [0, 0, 0] })), bars: m.bars.map((b) => ({ ...b, lines: [], points: [], turns: [], e0: 0, k0: 0 })) }, run = Core.frame(bare); if (!run) return null;
    const reactions = (a, model) => model.nodes.map((n, i) => { const r = [-n.load[0], -n.load[1], -n.load[2]]; model.bars.forEach((b, k) => { for (const [e, o] of [[b.a, 0], [b.b, 3]]) if (e === i) { const f = a.ends[k]; r[0] += f[o] * b.c - f[o + 1] * b.s; r[1] += f[o] * b.s + f[o + 1] * b.c; r[2] += f[o + 2]; } }); return n.hold.some(Boolean) || n.spring.some(Boolean) ? r : [0, 0, 0]; });
    return { way, bare, solve(loads) { const model = put(bare, way, loads), a = run(model), bars = a.bars(); return { model, d: a.d, bars, reactions: reactions(a, model), get shapes() { return model.bars.map((b, i) => Core.shape(b, bars[i], a.d[b.a], a.d[b.b])); } }; } };
  }
  const value = (r, what) => (what.kind === 'R' ? r.reactions[what.node][what.dir] : what.kind === 'd' ? r.d[what.node][what.dir] : (() => { const x = what.at * r.model.bars[what.bar].L, p = r.bars[what.bar].find((q) => x <= q.to + 1e-9) || r.bars[what.bar][0]; return pval(p[what.kind], x); })());
  // what: { kind: 'R' | 'd', node, dir } or { kind: 'N' | 'V' | 'M', bar, at }. How much of it a load of 1 kN gives from each place.
  function influence(set, what, n = 24) {
    const out = []; for (const b of set.way.spans) { const xs = Array.from({ length: n + 1 }, (_, k) => k / n); if (what.bar === b.i) { const t = b.back ? 1 - what.at : what.at; xs.push(Math.max(0, t - 1e-7), Math.min(1, t + 1e-7)); } for (const t of xs.sort((p, q) => p - q)) { const x = b.x0 + (b.x1 - b.x0) * t; out.push({ x, v: value(set.solve([[x, 1]]), what), bar: b.i }); } } return out;
  }
  // The train goes from outside on the left until it has left on the right.
  function cross(set, axles, { steps = 240, stations = 24 } = {}) {
    const long = Math.max(...axles.map((a) => a[0])), from = set.way.x0, to = set.way.x1 + long, at = (k) => from + (to - from) * k / steps, xs = Array.from({ length: stations + 1 }, (_, k) => k / stations);
    const blank = () => set.bare.bars.map((b) => xs.map((t) => ({ x: t * b.L, hi: -Infinity, lo: Infinity }))), env = { N: blank(), V: blank(), M: blank() }, best = {}, moves = set.bare.nodes.map(() => [[-Infinity, Infinity], [-Infinity, Infinity], [-Infinity, Infinity]]), holds = moves.map((m) => m.map((x) => x.slice()));
    for (let k = 0; k <= steps; k++) { const r = set.solve(axles.map(([d, p]) => [at(k) - d, p]));
      for (const key of ['N', 'V', 'M']) r.bars.forEach((pieces, i) => { let q = 0; env[key][i].forEach((e) => { while (q + 1 < pieces.length && e.x > pieces[q].to + 1e-9) q++; const v = pval(pieces[q][key], e.x); if (v > e.hi) e.hi = v; if (v < e.lo) e.lo = v; if (!best[key] || Math.abs(v) > Math.abs(best[key].v)) best[key] = { v, bar: i, x: e.x, head: at(k) }; }); });
      r.d.forEach((d, i) => d.forEach((v, j) => { const w = v, z = r.reactions[i][j], a = moves[i][j], b = holds[i][j]; a[0] = Math.max(a[0], w); a[1] = Math.min(a[1], w); b[0] = Math.max(b[0], z); b[1] = Math.min(b[1], z); })); }
    return { env, best, moves, holds, from, to, step: (to - from) / steps };
  }
  root.Moving = { road, setup, influence, cross, value };
})(typeof module === 'object' && module.exports ? module.exports : window);
