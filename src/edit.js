// Changes to the drawing. Everything works on plain data: { nodes, bars, step, stiff }.
(function (root) {
  'use strict';
  const Core = root.Core || require('./core.js').Core;
  const SECTIONS = { // E in GPa, A in cm², I in cm⁴ (strong axis)
    'IPE 200': [210, 28.5, 1943], 'IPE 300': [210, 53.8, 8356], 'IPE 400': [210, 84.5, 23130], 'HEB 200': [210, 78.1, 5696], 'HEB 300': [210, 149.1, 25170], '30 × 30 cm, C30/37': [33, 900, 67500], '30 × 50 cm, C30/37': [33, 1500, 312500],
  };
  const DIRS = ['down', 'right', 'across', 'snow'], TINY = 1e-6;
  const newBar = (a, b, section = 'IPE 300', more = {}) => { const [E, A, I] = SECTIONS[section]; return { a, b, hingeA: false, hingeB: false, E, A, I, loads: [], ...more }; };
  const newNode = (x, y, more = {}) => ({ x, y, support: 'free', angle: 0, hinge: false, fx: 0, fy: 0, m: 0, ...more });
  const length = (s, b) => Math.hypot(s.nodes[b.b].x - s.nodes[b.a].x, s.nodes[b.b].y - s.nodes[b.a].y);
  const nodeAt = (s, x, y) => s.nodes.findIndex((n) => Math.hypot(n.x - x, n.y - y) < TINY);

  // cuts a bar at t (0…1), sharing out its loads, and returns the new joint
  function split(s, i, t) {
    const b = s.bars[i], p = s.nodes[b.a], q = s.nodes[b.b], tidy = (v) => Math.round(v * 1e9) / 1e9;
    if (t <= TINY) return b.a; if (t >= 1 - TINY) return b.b;
    const n = s.nodes.push(newNode(tidy(p.x + (q.x - p.x) * t), tidy(p.y + (q.y - p.y) * t))) - 1, one = [], two = [];
    for (const l of b.loads) {
      if (l.kind === 'line') { const mid = l.q1 + (l.q2 - l.q1) * t; one.push({ ...l, q2: mid }); two.push({ ...l, q1: mid }); } else if (l.at <= t) one.push({ ...l, at: l.at / t }); else two.push({ ...l, at: (l.at - t) / (1 - t) });
    }
    s.bars.push({ ...b, a: n, hingeA: false, loads: two }); s.bars[i] = { ...b, b: n, hingeB: false, loads: one }; return n;
  }
  // the joint at a point, making one (and cutting the bar it falls on) if needed
  function joint(s, x, y) {
    const n = nodeAt(s, x, y); if (n >= 0) return n;
    for (let i = 0; i < s.bars.length; i++) { const b = s.bars[i], p = s.nodes[b.a], q = s.nodes[b.b], L = length(s, b), t = ((x - p.x) * (q.x - p.x) + (y - p.y) * (q.y - p.y)) / L / L; if (t > 0 && t < 1 && Math.hypot(p.x + (q.x - p.x) * t - x, p.y + (q.y - p.y) * t - y) < 1e-4) return split(s, i, t); }
    return s.nodes.push(newNode(x, y)) - 1;
  }
  const linked = (s, a, b) => s.bars.some((r) => (r.a === a && r.b === b) || (r.a === b && r.b === a));
  // joins two points; joints that lie on the way are joined too
  function link(s, from, to, like) {
    const a = joint(s, ...from), b = joint(s, ...to); if (a === b) { clean(s); return false; }
    const p = s.nodes[a], q = s.nodes[b], L2 = (q.x - p.x) ** 2 + (q.y - p.y) ** 2, on = s.nodes.map((n, i) => ({ i, t: ((n.x - p.x) * (q.x - p.x) + (n.y - p.y) * (q.y - p.y)) / L2, d: Math.abs((n.x - p.x) * (q.y - p.y) - (n.y - p.y) * (q.x - p.x)) / Math.sqrt(L2) })).filter((o) => o.d < 1e-4 && o.t > -TINY && o.t < 1 + TINY).sort((u, v) => u.t - v.t);
    let made = false; for (let k = 0; k + 1 < on.length; k++) if (!linked(s, on[k].i, on[k + 1].i)) { s.bars.push(newBar(on[k].i, on[k + 1].i, undefined, like ? { E: like.E, A: like.A, I: like.I } : {})); made = true; }
    return made;
  }
  // forgets joints that hold no bar
  function clean(s) {
    const used = new Set(s.bars.flatMap((b) => [b.a, b.b])), map = []; let k = 0;
    s.nodes = s.nodes.filter((_, i) => { map[i] = used.has(i) ? k++ : -1; return used.has(i); }); s.bars.forEach((b) => { b.a = map[b.a]; b.b = map[b.b]; }); return map;
  }
  function removeNode(s, i) { s.bars = s.bars.filter((b) => b.a !== i && b.b !== i); clean(s); }
  function removeBar(s, i) { s.bars.splice(i, 1); clean(s); }
  // after moving joint i: if it sits on another one they become the same
  function settle(s, i) {
    const n = s.nodes[i], j = s.nodes.findIndex((o, k) => k !== i && Math.hypot(o.x - n.x, o.y - n.y) < TINY); if (j < 0) return i;
    for (const b of s.bars) { if (b.a === i) b.a = j; if (b.b === i) b.b = j; }
    if (s.nodes[j].support === 'free') { s.nodes[j].support = n.support; s.nodes[j].angle = n.angle; } for (const k of ['fx', 'fy', 'm']) s.nodes[j][k] += n[k];
    const seen = new Set(); s.bars = s.bars.filter((b) => { const k = [b.a, b.b].sort().join(); if (b.a === b.b || seen.has(k)) return false; seen.add(k); return true; });
    return clean(s)[j];
  }

  // ---- to and from a link: numbers only, and everything checked on the way in ----
  const bend = (t) => t.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), SUP = ['free', 'roller', 'pin', 'guide', 'fixed'], KIND = ['line', 'point', 'moment'];
  function pack(s) {
    const r = (v) => +(+v).toFixed(6);
    return bend(btoa(JSON.stringify([1, r(s.step), s.stiff ? 1 : 0, s.nodes.map((n) => [r(n.x), r(n.y), SUP.indexOf(n.support), r(n.angle), n.hinge ? 1 : 0, r(n.fx), r(n.fy), r(n.m)]), s.bars.map((b) => [b.a, b.b, (b.hingeA ? 1 : 0) + (b.hingeB ? 2 : 0), b.E, b.A, b.I, b.loads.map((l) => (l.kind === 'line' ? [0, DIRS.indexOf(l.dir), r(l.q1), r(l.q2)] : l.kind === 'point' ? [1, DIRS.indexOf(l.dir), r(l.p), +l.at.toFixed(9)] : [2, 0, r(l.m), +l.at.toFixed(9)]))])])));
  }
  function unpack(text) {
    try {
      const num = (v, lo = -1e6, hi = 1e6) => { if (typeof v !== 'number' || !(v >= lo && v <= hi)) throw 0; return v; }, whole = (v, n) => { if (!Number.isInteger(v) || v < 0 || v >= n) throw 0; return v; };
      const [version, step, stiff, nodes, bars] = JSON.parse(atob(text.replace(/-/g, '+').replace(/_/g, '/'))); if (version !== 1 || nodes.length > 200 || bars.length > 300) return null;
      const s = { step: num(step, 0.05, 10), stiff: !!stiff, nodes: nodes.map((n) => newNode(num(n[0]), num(n[1]), { support: SUP[whole(n[2], 5)], angle: num(n[3], -360, 360), hinge: !!n[4], fx: num(n[5]), fy: num(n[6]), m: num(n[7]) })) };
      s.bars = bars.map((b) => ({ a: whole(b[0], nodes.length), b: whole(b[1], nodes.length), hingeA: !!(b[2] & 1), hingeB: !!(b[2] & 2), E: num(b[3], 1e-3), A: num(b[4], 1e-3), I: num(b[5], 1e-3, 1e9), loads: b[6].slice(0, 20).map((l) => { const kind = KIND[whole(l[0], 3)], dir = DIRS[whole(l[1], 4)]; return kind === 'line' ? { kind, dir, q1: num(l[2]), q2: num(l[3]) } : kind === 'point' ? { kind, dir, p: num(l[2]), at: num(l[3], 0, 1) } : { kind, m: num(l[2]), at: num(l[3], 0, 1) }; }) }));
      if (s.bars.some((b) => length(s, b) < 1e-3)) return null; clean(s); return s;
    } catch { return null; }
  }

  // ---- examples ----
  const down = (q, q2 = q, dir = 'down') => ({ kind: 'line', dir, q1: q, q2 }), force = (p, at, dir = 'down') => ({ kind: 'point', dir, p, at });
  const make = (nodes, bars, stiff = false) => ({ step: 0.5, stiff, nodes: nodes.map(([x, y, support = 'free', more]) => newNode(x, y, { support, ...more })), bars: bars.map(([a, b, loads = [], section = 'IPE 300', more]) => newBar(a, b, section, { loads, ...more })) });
  const H = { hinge: true };
  const EXAMPLES = {
    simple: () => make([[0, 0, 'pin'], [6, 0, 'roller']], [[0, 1, [down(10), force(20, 1 / 3)]]]),
    gerber: () => make([[0, 0, 'pin'], [5, 0, 'roller'], [6.5, 0, 'free', H], [10.5, 0, 'roller']], [[0, 1, [down(12)]], [1, 2, [down(12)]], [2, 3, [down(12), force(15, 0.5)]]]),
    threehinge: () => make([[0, 0, 'pin'], [0, 4], [4, 5, 'free', H], [8, 4], [8, 0, 'pin']], [[0, 1, [down(4, 4, 'right')]], [1, 2, [down(10, 10, 'snow')]], [2, 3, [down(10, 10, 'snow')]], [3, 4]]),
    truss: () => { const n = [], b = []; for (let i = 0; i <= 4; i++) n.push([i * 3, 0, i === 0 ? 'pin' : i === 4 ? 'roller' : 'free', { ...H, fy: i % 4 ? -20 : 0 }]); for (let i = 0; i < 4; i++) n.push([i * 3 + 1.5, 2.5, 'free', H]); for (let i = 0; i < 4; i++) { b.push([i, i + 1, [], 'IPE 200'], [i, 5 + i, [], 'IPE 200'], [5 + i, i + 1, [], 'IPE 200']); if (i < 3) b.push([5 + i, 6 + i, [], 'IPE 200']); } return make(n, b); },
    continuous: () => make([[0, 0, 'pin'], [5, 0, 'roller'], [11, 0, 'roller'], [16, 0, 'roller']], [[0, 1, [down(12)]], [1, 2, [down(12)], 'IPE 300'], [2, 3, [down(12)]]]),
    portal: () => make([[0, 0, 'fixed'], [0, 4], [6, 4], [6, 0, 'fixed']], [[0, 1, [down(5, 5, 'right')], 'HEB 200'], [1, 2, [down(18)]], [2, 3, [], 'HEB 200']]),
    braced: () => make([[0, 0, 'pin', H], [4, 0, 'pin', H], [4, 3, 'free', H], [0, 3, 'free', { ...H, fx: 30 }]], [[0, 3, [], 'HEB 200'], [3, 2, [], 'IPE 200'], [2, 1, [], 'HEB 200'], [0, 2, [], 'IPE 200'], [3, 1, [], 'IPE 200']]),
    building: () => make([[0, 0, 'fixed'], [5, 0, 'fixed'], [0, 3], [5, 3], [0, 6], [5, 6]], [[0, 2, [down(4, 4, 'right')], 'HEB 200'], [1, 3, [], 'HEB 200'], [2, 3, [down(20)]], [2, 4, [down(4, 4, 'right')], 'HEB 200'], [3, 5, [], 'HEB 200'], [4, 5, [down(12)]]]),
    mechanism: () => make([[0, 0, 'pin'], [0, 4, 'free', { ...H, fx: 10 }], [6, 4, 'free', H], [6, 0, 'pin']], [[0, 1, [], 'HEB 200'], [1, 2, [down(10)]], [2, 3, [], 'HEB 200']]),
  };
  root.Edit = { SECTIONS, DIRS, EXAMPLES, newBar, newNode, split, joint, link, clean, removeNode, removeBar, settle, length, nodeAt, pack, unpack };
})(typeof module === 'object' && module.exports ? module.exports : window);
