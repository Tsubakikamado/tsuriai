// Bars that only pull: a tie in compression goes slack. The structure is solved again without the slack ones until each bar does what it says.
// It also joins the first and the second order in one call: every result of the program comes from here.
(function (root) {
  'use strict';
  const { Core, Second, Shells } = root.Core && root.Second && root.Shells ? root : { ...require('./core.js'), ...require('./second.js'), ...require('./shells.js') }, { pval } = Core;
  function solve(flat, options = {}, two = null) {
    const go = (f) => { if (f.areas && f.areas.length) return two ? (root.Stable || require('./stable.js').Stable).second(f, options, two) : Shells.solve(f, options); if (f.bars.some((b) => b.ground)) return Second.rested(Core.prepare(f, options), two); let r = Core.analyse(f, options); if (two && r.bars) { const first = r; r = Second.solve(first, two); if (!r.bars) r = { state: 'unstable', degree: first.degree, unknowns: first.unknowns }; r.before = first; } return r; };
    const ties = flat.bars.flatMap((b, i) => (b.only ? [i] : [])); if (!ties.length) return go(flat); const m = Core.prepare(flat, options), slack = new Set(); let r, kept = [], n = 0;
    for (; n < 40; n++) {
      kept = flat.bars.flatMap((_, i) => (slack.has(i) ? [] : [i])); const load = flat.nodes.map((v, i) => m.nodes[i].load.slice()), used = new Set([...kept.flatMap((i) => [flat.bars[i].a, flat.bars[i].b]), ...(flat.areas || []).flatMap((a) => a.nodes)]);
      for (const i of slack) { const b = m.bars[i], put = (j, u, v, w, k) => m.comps.forEach((c, q) => { if (c < 3) load[j][q] += k * (u * b.ex[c] + v * b.ey[c] + w * b.ez[c]); }); for (const l of b.lines) { put(b.a, 2 * l.u1 + l.u2, 2 * l.v1 + l.v2, 2 * l.w1 + l.w2, b.L / 6); put(b.b, l.u1 + 2 * l.u2, l.v1 + 2 * l.v2, l.w1 + 2 * l.w2, b.L / 6); } for (const p of b.points) { put(b.a, p.u, p.v, p.w, 1 - p.x / b.L); put(b.b, p.u, p.v, p.w, p.x / b.L); } } // its own weight still hangs from its ends
      r = go({ ...flat, nodes: flat.nodes.map((v, i) => ({ ...v, support: undefined, fx: 0, fy: 0, m: 0, load: load[i], hold: used.has(i) ? m.nodes[i].hold.slice() : m.nodes[i].hold.map(() => 1) })), bars: kept.map((i) => flat.bars[i]) }); if (!r.bars) break;
      let top = 1e-9; for (const l of r.bars) for (const p of l) top = Math.max(top, Math.abs(pval(p.N, p.from)), Math.abs(pval(p.N, p.to))); const before = slack.size, back = [], off = []; kept.forEach((i, k) => { if (!flat.bars[i].only) return; const l = r.bars[k], N = (pval(l[0].N, 0) + pval(l[l.length - 1].N, m.bars[i].L)) / 2; if (N < -1e-9 * top) off.push(i); });
      for (const i of slack) { const b = m.bars[i], move = m.comps.reduce((t, c, q) => t + (c < 3 ? (r.d[b.b][q] - r.d[b.a][q]) * b.ex[c] : 0), 0); if (move * b.EAreal / b.L > 1e-7 * top && n < 20) back.push(i); } off.forEach((i) => slack.add(i)); back.forEach((i) => slack.delete(i)); if (!off.length && !back.length && before === slack.size) break;
    }
    if (!slack.size) return r; const gone = [...slack].sort((a, b) => a - b); if (!r.bars) return { ...r, slack: gone };
    const model = { ...m, bars: m.bars.map((b, i) => (slack.has(i) ? { ...b, EA: b.EA * 1e-9, EAreal: b.EAreal * 1e-9, EI: b.EI * 1e-9, EI2: b.EI2 * 1e-9, GJ: b.GJ * 1e-9, lines: [], points: [], turns: [], e0: 0, k0: 0, g0: 0 } : b)), nodes: m.nodes }, at = new Map(kept.map((i, k) => [i, k]));
    const whole = (q) => { if (!q || !q.bars) return q; const bars = m.bars.map((b, i) => (at.has(i) ? q.bars[at.get(i)] : [{ from: 0, to: b.L, ...Object.fromEntries(m.keys.map((k) => [k, [0]])) }])); return { ...q, big: true, states: null, model, bars, shapes: m.bars.map((b, i) => (at.has(i) ? q.shapes[at.get(i)] : Core.shape(m.bars[i], [{ from: 0, to: b.L, ...Object.fromEntries(m.keys.map((k) => [k, [0]])) }].map((p) => p), q.d[b.a], q.d[b.b]))), unknowns: q.unknowns.map((u) => (u.bar === undefined ? u : { ...u, bar: kept[u.bar] })), slack: gone, ...(q.before ? { before: whole(q.before) } : {}) }; };
    return whole(r);
  }
  root.Ties = { solve };
})(typeof module === 'object' && module.exports ? module.exports : window);
