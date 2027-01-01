// Looks for the mistakes that are easy to draw and hard to see: joints that almost touch, bars that pass over a joint or over each other without being joined, bars drawn twice, loads that are missing.
(function (root) {
  'use strict';
  const { Edit, Shells } = root.Edit ? root : { ...require('./edit.js'), ...require('./shells.js') };
  const at = (n) => [n.x, n.y, n.z], less = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], size = (a) => Math.hypot(...a);
  // closest points of two stretches: how far along each (0…1), and the distance
  function meet(p, q, a, b) { const u = less(q, p), v = less(b, a), w = less(p, a), A = dot(u, u), B = dot(u, v), C = dot(v, v), D = dot(u, w), E = dot(v, w), d = A * C - B * B; if (d < 1e-9 * A * C) return null; const s = (B * E - C * D) / d, t = (A * E - B * D) / d; return { s, t, d: size(w.map((x, i) => x + u[i] * s - v[i] * t)) }; }

  // s: a model → [{ kind, nodes, bars, areas, cases }]. near: what counts as almost touching (m)
  function look(s, near = 0.05) {
    const P = s.nodes.map(at), out = [], add = (kind, o) => out.push({ kind, nodes: [], bars: [], areas: [], cases: [], ...o }), L = s.bars.map((b) => size(less(P[b.b], P[b.a]))), box = s.bars.map((b) => [0, 1, 2].map((k) => [Math.min(P[b.a][k], P[b.b][k]) - near, Math.max(P[b.a][k], P[b.b][k]) + near])), apart = (x, y) => x.some((r, k) => r[1] < y[k][0] || y[k][1] < r[0]);
    const order = P.map((_, i) => i).sort((i, j) => P[i][0] - P[j][0]), twins = new Set(); for (let a = 0; a < order.length; a++) for (let b = a + 1; b < order.length && P[order[b]][0] - P[order[a]][0] <= near; b++) { const i = Math.min(order[a], order[b]), j = Math.max(order[a], order[b]); if (size(less(P[i], P[j])) <= near) { twins.add(`${i}-${j}`); add('near', { nodes: [i, j], gap: size(less(P[i], P[j])) }); } }
    const seen = new Map(); s.bars.forEach((b, i) => { const k = [Math.min(b.a, b.b), Math.max(b.a, b.b)].join(); if (seen.has(k)) add('twice', { bars: [seen.get(k), i] }); else seen.set(k, i); });
    s.bars.forEach((b, i) => { const p = P[b.a], u = less(P[b.b], p), l2 = dot(u, u); P.forEach((x, n) => { if (n === b.a || n === b.b || x.some((v, k) => v < box[i][k][0] || v > box[i][k][1])) return; const w = less(x, p), t = dot(w, u) / l2; if (t * L[i] > near && (1 - t) * L[i] > near && size(w.map((v, k) => v - u[k] * t)) <= near) add('through', { bars: [i], nodes: [n], t }); }); });
    for (let i = 0; i < s.bars.length; i++) for (let j = i + 1; j < s.bars.length; j++) { const a = s.bars[i], b = s.bars[j]; if (a.a === b.a || a.a === b.b || a.b === b.a || a.b === b.b || apart(box[i], box[j])) continue; const m = meet(P[a.a], P[a.b], P[b.a], P[b.b]); if (m && m.d <= near && [m.s * L[i], (1 - m.s) * L[i], m.t * L[j], (1 - m.t) * L[j]].every((v) => v > near)) add('cross', { bars: [i, j], t: m.s, t2: m.t }); }
    const used = new Set([...s.bars.flatMap((b) => [b.a, b.b]), ...(s.areas || []).flatMap((a) => a.n)]), alone = P.flatMap((_, i) => (used.has(i) ? [] : [i])); if (alone.length) add('alone', { nodes: alone });
    const stub = s.bars.flatMap((b, i) => (L[i] < 2 * s.sections[b.sec].h / 100 ? [i] : [])); if (stub.length) add('stub', { bars: stub });
    const filled = new Set([...s.bars.flatMap((b) => b.loads.map((l) => l.c)), ...s.nodes.flatMap((n) => [...Object.keys(n.loads), ...Object.keys(n.give)].map(Number)), ...(s.areas || []).flatMap((a) => (a.loads || []).map((l) => l.c))]), own = s.cases.flatMap((c, i) => (c.self ? [i] : [])), bare = s.cases.flatMap((c, i) => (!c.self && !c.quake && !filled.has(i) ? [i] : [])); if (bare.length && bare.length < s.cases.length) add('bare', { cases: bare }); if (!own.length) add('weightless', {}); if (own.length > 1) add('weights', { cases: own });
    const idle = s.combos.length ? s.cases.flatMap((c, i) => (s.combos.every((k) => !k.f[i]) && (c.self || c.quake || filled.has(i)) ? [i] : [])) : []; if (idle.length) add('idle', { cases: idle });
    const rough = (s.areas || []).flatMap((a, i) => { const Q = Edit.cornersOf(s, a), side = Math.min(...Q.map((p, k) => size(less(Q[(k + 1) % Q.length], p)))); return a.size > side / 3.99 ? [i] : []; }); if (rough.length) add('rough', { areas: rough }); void Shells; return out;
  }

  // one joint takes the place of another: bars, panels, loads and supports
  function merge(s, keep, gone) {
    const a = s.nodes[keep], b = s.nodes[gone]; a.hold = a.hold.map((v, i) => (v || b.hold[i] ? 1 : 0)); a.spring = a.spring.map((v, i) => v + b.spring[i]); for (const k of ['loads', 'give']) for (const [c, l] of Object.entries(b[k])) a[k][c] = a[k][c] ? a[k][c].map((v, i) => v + l[i]) : l.slice(); if (a.foot === undefined && b.foot !== undefined) a.foot = b.foot;
    const to = (i) => (i === gone ? keep : i); s.bars.forEach((r) => { r.a = to(r.a); r.b = to(r.b); }); (s.areas || []).forEach((r) => { r.n = r.n.map(to); }); s.bars = s.bars.filter((r) => r.a !== r.b);
  }
  // puts right everything of one kind
  const FIXES = ['near', 'twice', 'cross', 'through', 'alone'];
  function fix(s, kind) {
    if (kind === 'alone') { Edit.clean(s); return; } for (let k = 0; k < 2000; k++) { const q = look(s).find((o) => o.kind === kind); if (!q) break; if (kind === 'near') merge(s, ...q.nodes); else if (kind === 'twice') s.bars.splice(q.bars[1], 1); else if (kind === 'through') { const n = Edit.split(s, q.bars[0], q.t); merge(s, q.nodes[0], n); } else { const n = Edit.split(s, q.bars[0], q.t), m = Edit.split(s, q.bars[1], q.t2); merge(s, n, m); } Edit.clean(s); }
  }
  root.Review = { look, fix, merge, FIXES };
})(typeof module === 'object' && module.exports ? module.exports : window);
