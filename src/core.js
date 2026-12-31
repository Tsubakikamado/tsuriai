// Plane bar structures, solved exactly and in two ways that share no equations:
//   forces()    the force method, with the unit loads of virtual work, as it is done by hand
//   stiffness() the direct stiffness method, as programs do it
// Units: metres and kN. Loads and forces are positive to the right and up, moments anticlockwise.
// Inside a bar: N pulls, M positive when the side below (to the right when going from a to b) is stretched.
(function (root) {
  'use strict';

  // ---- polynomials: [c0, c1, c2…] in x, the distance from end a ----
  const pval = (p, x) => { let v = 0; for (let i = p.length - 1; i >= 0; i--) v = v * x + p[i]; return v; };
  const padd = (a, b, k = 1) => Array.from({ length: Math.max(a.length, b.length) }, (_, i) => (a[i] || 0) + k * (b[i] || 0));
  const pmul = (a, b) => { const o = new Array(a.length + b.length - 1).fill(0); a.forEach((x, i) => b.forEach((y, j) => { o[i + j] += x * y; })); return o; };
  const pint = (p) => [0, ...p.map((c, i) => c / (i + 1))];
  const area = (p, a, b) => { const q = pint(p); return pval(q, b) - pval(q, a); };
  // where a polynomial of degree 1 or 2 is zero, strictly between a and b
  function zeros(p, a, b) {
    const [c = 0, m = 0, k = 0] = p, size = Math.max(Math.abs(c), Math.abs(m * b), Math.abs(k * b * b), 1e-300);
    let r = [];
    if (Math.abs(k * b * b) > 1e-11 * size) { const d = m * m - 4 * k * c; if (d >= 0) { const s = Math.sqrt(d), q = -(m + (m < 0 ? -s : s)) / 2; r = q === 0 ? [0] : [q / k, c / q]; } } else if (Math.abs(m * b) > 1e-11 * size) r = [-c / m];
    const e = (b - a) * 1e-9; return r.filter((x) => x > a + e && x < b - e).sort((x, y) => x - y);
  }

  // ---- linear systems, small and dense ----
  function solve(A, B) { // B: list of right-hand sides
    const n = A.length, M = A.map((r) => Float64Array.from(r)), X = B.map((b) => Float64Array.from(b));
    for (let k = 0; k < n; k++) {
      let p = k; for (let i = k + 1; i < n; i++) if (Math.abs(M[i][k]) > Math.abs(M[p][k])) p = i;
      if (!(Math.abs(M[p][k]) > 0)) return null;
      if (p !== k) { [M[p], M[k]] = [M[k], M[p]]; for (const x of X) [x[p], x[k]] = [x[k], x[p]]; }
      for (let i = k + 1; i < n; i++) { const f = M[i][k] / M[k][k]; if (f) { for (let j = k; j < n; j++) M[i][j] -= f * M[k][j]; for (const x of X) x[i] -= f * x[k]; } }
    }
    for (const x of X) for (let i = n - 1; i >= 0; i--) { let s = x[i]; for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j]; x[i] = s / M[i][i]; }
    return X;
  }
  // once more on what is left over, which brings the error down to the last digits
  function solveWell(A, B) {
    const X = solve(A, B); if (!X) return null;
    const left = B.map((b, k) => b.map((v, i) => { let s = v; for (let j = 0; j < A.length; j++) s -= A[i][j] * X[k][j]; return s; }));
    const D = solve(A, left); D.forEach((d, k) => d.forEach((v, i) => { X[k][i] += v; })); return X;
  }

  const SUPPORTS = { free: [0, 0, 0], roller: [0, 1, 0], pin: [1, 1, 0], guide: [0, 1, 1], fixed: [1, 1, 1], rollx: [1, 0, 0], guidex: [1, 0, 1], turn: [0, 0, 1] }; // along, across, turning: every way of holding a joint
  const RAD = Math.PI / 180;

  // Puts the drawing into numbers. s: { nodes: [{ x, y, support, angle, hinge, fx, fy, m }], bars: [{ a, b, hingeA, hingeB, E, A, I, loads }] }
  // loads of a bar: { kind: 'line', dir, q1, q2 } | { kind: 'point', dir, p, at } | { kind: 'moment', m, at }; dir: down, right, across, snow; at: 0…1
  // stiffAxis: leave out the shortening of the bars that bend, as is usual by hand
  function prepare(s, { stiffAxis = false } = {}) {
    if (stiffAxis && (s.nodes.some((n) => n.give && n.give.some(Boolean)) || s.bars.some((b) => b.loads.some((l) => l.kind === 'heat')))) stiffAxis = false; // stretching is what these are about
    const nodes = s.nodes.map((n, i) => { const [t, w, r] = SUPPORTS[n.support] || SUPPORTS.free, a = (n.angle || 0) * RAD; return { i, x: n.x, y: n.y, hold: [t, w, r], spring: (n.spring || [0, 0, 0]).map((k, d) => ([t, w, r][d] ? 0 : k)), give: (n.give || [0, 0, 0]).map((v, d) => ([t, w, r][d] ? v : 0)), t: [Math.cos(a), Math.sin(a)], w: [-Math.sin(a), Math.cos(a)], load: [n.fx || 0, n.fy || 0, n.m || 0], rigid: false }; });
    const bars = s.bars.map((b, i) => {
      const p = nodes[b.a], q = nodes[b.b], dx = q.x - p.x, dy = q.y - p.y, L = Math.hypot(dx, dy), c = dx / L, k = dy / L;
      const hinge = [!!(b.hingeA || s.nodes[b.a].hinge), !!(b.hingeB || s.nodes[b.b].hinge)];
      if (!hinge[0]) p.rigid = true; if (!hinge[1]) q.rigid = true;
      const lines = [], points = [], turns = []; let e0 = 0, k0 = 0; // e0, k0: stretch and curvature the bar would take on its own when heated
      const local = (dir, v) => (dir === 'across' ? [0, -v] : dir === 'right' ? [v * c, -v * k] : [-v * k, -v * c]); // down: (0, −v) seen from the bar
      for (const l of b.loads || []) {
        if (l.kind === 'heat') { e0 += b.alpha * l.mean; k0 += b.alpha * l.diff / b.h; } else if (l.kind === 'moment') turns.push({ x: l.at * L, m: l.m });
        else if (l.kind === 'point') { const [u, v] = local(l.dir, l.p); points.push({ x: l.at * L, u, v }); }
        else { const f = l.dir === 'snow' ? Math.abs(c) : 1, [u1, v1] = local(l.dir, l.q1 * f), [u2, v2] = local(l.dir, l.q2 * f); lines.push({ u1, u2, v1, v2 }); }
      }
      const EI = b.E * b.I * 1e-2, EA = b.E * b.A * 1e2; // GPa·cm⁴ → kN·m², GPa·cm² → kN
      const onlyPulls = hinge[0] && hinge[1];
      return { i, e0, k0, E: b.E * 1e3, h: b.h || 0, a: b.a, b: b.b, L, c, s: k, hinge, lines, points, turns, EI, EA: stiffAxis && !onlyPulls ? EA * 1e5 : EA, EAreal: EA, onlyPulls };
    });
    for (const n of nodes) n.turns = n.rigid || !!n.hold[2] || n.spring[2] > 0 || n.load[2] !== 0; // a joint where every bar is hinged has no rotation of its own
    return { nodes, bars };
  }

  // N, V and M along a bar resting on two simple supports with its loads, piece by piece.
  function resting(bar) {
    const { L, lines, points, turns } = bar, cuts = [...new Set([0, L, ...points.map((p) => p.x), ...turns.map((t) => t.x)])].sort((a, b) => a - b).filter((x, i, l) => !i || x - l[i - 1] > 1e-9 * L);
    let R = 0, u = [0], w = [0];
    for (const q of lines) { R -= L * (2 * q.v1 + q.v2) / 6; w = padd(w, [q.v1, (q.v2 - q.v1) / L]); u = padd(u, [q.u1, (q.u2 - q.u1) / L]); }
    for (const p of points) R -= p.v * (L - p.x) / L;
    for (const t of turns) R += t.m / L;
    const V0 = padd([R], pint(w)), pu = pint(u), end = pval(pu, L), pieces = [];
    for (let i = 0; i + 1 < cuts.length; i++) {
      const mid = (cuts[i] + cuts[i + 1]) / 2; let V = V0, M = pint(V0), N = padd([end], pu, -1);
      for (const p of points) { if (p.x < mid) { V = padd(V, [p.v]); M = padd(M, [-p.v * p.x, p.v]); } else N = padd(N, [p.u]); }
      for (const t of turns) if (t.x < mid) M = padd(M, [-t.m]);
      pieces.push({ from: cuts[i], to: cuts[i + 1], N, V, M });
    }
    return pieces;
  }
  // adds the effect of N at end b and of the moments at both ends
  const withEnds = (pieces, L, N, Ma, Mb) => pieces.map((p) => ({ from: p.from, to: p.to, N: padd(p.N, [N]), V: padd(p.V, [(Mb - Ma) / L]), M: padd(p.M, [Ma, (Mb - Ma) / L]) }));

  // ---- equilibrium: one row per force balance, one column per unknown ----
  function balance(m) {
    const row = []; let rows = 0;
    for (const n of m.nodes) { row.push([rows, rows + 1, n.turns ? rows + 2 : -1]); rows += n.turns ? 3 : 2; }
    const span = Math.max(1e-9, ...m.bars.map((b) => b.L)), unknowns = [], size = [];
    for (const n of m.nodes) { size.push(1, 1); if (n.turns) size.push(1 / span); }
    const column = (what) => { const v = new Array(rows).fill(0); unknowns.push({ ...what, v }); return v; }, put = (v, n, fx, fy, mz) => { v[row[n][0]] += fx; v[row[n][1]] += fy; if (mz) v[row[n][2]] += mz; };
    for (const b of m.bars) {
      let v = column({ kind: 'N', bar: b.i }); put(v, b.a, b.c, b.s, 0); put(v, b.b, -b.c, -b.s, 0);
      const y = 1 / b.L;
      if (!b.hinge[0]) { v = column({ kind: 'M', bar: b.i, end: 0 }); put(v, b.a, -b.s * y, b.c * y, 1); put(v, b.b, b.s * y, -b.c * y, 0); }
      if (!b.hinge[1]) { v = column({ kind: 'M', bar: b.i, end: 1 }); put(v, b.a, b.s * y, -b.c * y, 0); put(v, b.b, -b.s * y, b.c * y, -1); }
    }
    for (const n of m.nodes) { if (n.hold[0]) put(column({ kind: 'R', node: n.i, dir: 0 }), n.i, n.t[0], n.t[1], 0); if (n.hold[1]) put(column({ kind: 'R', node: n.i, dir: 1 }), n.i, n.w[0], n.w[1], 0); if (n.hold[2]) put(column({ kind: 'R', node: n.i, dir: 2 }), n.i, 0, 0, 1); for (const d of [0, 1, 2]) if (n.spring[d]) put(column({ kind: 'S', node: n.i, dir: d }), n.i, d === 0 ? n.t[0] : d === 1 ? n.w[0] : 0, d === 0 ? n.t[1] : d === 1 ? n.w[1] : 0, d === 2 ? 1 : 0); }
    // what the loads put on the joints
    const load = new Array(rows).fill(0), rest = m.bars.map(resting);
    m.nodes.forEach((n, i) => put(load, i, n.load[0], n.load[1], n.turns ? n.load[2] : 0));
    m.bars.forEach((b, i) => { const p = rest[i], z = p[p.length - 1], Na = pval(p[0].N, 0), Va = pval(p[0].V, 0), Nb = pval(z.N, b.L), Vb = pval(z.V, b.L); put(load, b.a, Na * b.c + Va * b.s, Na * b.s - Va * b.c, 0); put(load, b.b, -Nb * b.c - Vb * b.s, -Nb * b.s + Vb * b.c, 0); });
    return { rows, row, unknowns, load, rest, size };
  }

  // Which unknowns are enough to hold the structure, and which are too many. `extra`: names the user would rather remove.
  const nameOf = (u) => (u.kind === 'R' || u.kind === 'S' ? `${u.kind}${u.node}.${u.dir}` : u.kind === 'N' ? `N${u.bar}` : `M${u.bar}.${u.end}`);
  function choose(m, eq, extra = []) {
    const { nodes } = m, cx = (Math.min(...nodes.map((n) => n.x)) + Math.max(...nodes.map((n) => n.x))) / 2;
    const rank = (u) => { const k = extra.indexOf(nameOf(u)); if (k >= 0) return 1e6 + k; if (u.kind === 'N') return u.bar * 1e-3; if (u.kind === 'M') return 1 + u.bar * 1e-3 + u.end * 1e-4; if (u.kind === 'S') return 200 + u.node * 1e-3 + u.dir * 1e-4; const n = nodes[u.node]; return 100 - 10 * (n.hold[0] + n.hold[1] + n.hold[2]) - Math.abs(n.x - cx) * 1e-3 + (n.x > cx + 1e-9 ? 1e-4 : 0) + u.dir * 1e-6 + 1; };
    const order = eq.unknowns.map((u, i) => [rank(u), i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[1]), basis = [], keep = [], spare = [];
    const clean = (v) => { for (let k = 0; k < 2; k++) for (const q of basis) { let d = 0; for (let i = 0; i < v.length; i++) d += q[i] * v[i]; for (let i = 0; i < v.length; i++) v[i] -= d * q[i]; } };
    for (const j of order) {
      const v = eq.unknowns[j].v.map((x, i) => x * eq.size[i]), l0 = Math.hypot(...v); clean(v); const l = Math.hypot(...v);
      if (l > 1e-7 * l0) { basis.push(v.map((x) => x / l)); keep.push(j); } else spare.push(j);
    }
    spare.sort((a, b) => a - b);
    let motion = null; const loose = eq.rows - keep.length;
    if (loose > 0) { // a way of moving that stretches and bends nothing: along the loads if they push that way
      const tries = [eq.load.map((x, i) => x * eq.size[i]), ...eq.load.map((_, k) => eq.load.map((__, i) => (i === k ? 1 : 0)))];
      for (const t of tries) { const l0 = Math.hypot(...t); if (!l0) continue; clean(t); const l = Math.hypot(...t); if (l > 1e-6 * l0) { motion = t.map((x, i) => x / l * eq.size[i]); break; } }
      motion = m.nodes.map((n, i) => { const [a, b, c] = eq.row[i]; return [motion[a], motion[b], c < 0 ? 0 : motion[c]]; });
    }
    return { keep, spare, loose, motion };
  }

  // Work of two sets of forces over the bars: ∫ M·M'/EI + ∫ N·N'/EA. Also says how much each bar gives.
  const straight = (p, q, a, b) => { const l = b - a, p0 = p[0] || 0, q0 = q[0] || 0, p1 = p[1] || 0, q1 = q[1] || 0, pa = p0 + p1 * a, pb = p0 + p1 * b, qa = q0 + q1 * a, qb = q0 + q1 * b; return l / 6 * (2 * pa * qa + 2 * pb * qb + pa * qb + pb * qa); };
  const cross = (p, q, a, b) => (p.length < 3 && q.length < 3 ? straight(p, q, a, b) : area(pmul(p, q), a, b));
  function work(m, one, two) {
    let sum = 0; const each = m.bars.map((b, i) => { let bend = 0, pull = 0; two[i].forEach((q, k) => { const p = one[i].length === 1 ? one[i][0] : one[i][k]; bend += cross(p.M, q.M, q.from, q.to); pull += cross(p.N, q.N, q.from, q.to); }); bend /= b.EI; pull /= b.EA; sum += bend + pull; return { bend, pull }; });
    return { sum, each };
  }

  // The rest of the virtual work of a unit state against a real one: springs, heated bars and settled supports.
  function others(m, list, unit, unitBars, real) {
    let springs = 0, give = 0, heat = 0; list.forEach((u, j) => { if (!unit[j]) return; if (u.kind === 'S') springs += real ? unit[j] * real[j] / m.nodes[u.node].spring[u.dir] : 0; else if (u.kind === 'R') give -= unit[j] * m.nodes[u.node].give[u.dir]; });
    const each = m.bars.map((b, i) => { if (!b.e0 && !b.k0) return 0; const v = unitBars[i].reduce((a, p) => a + b.e0 * area(p.N, p.from, p.to) + b.k0 * area(p.M, p.from, p.to), 0); heat += v; return v; }); return { springs, give, heat, heatEach: each };
  }

  function forces(m, extra) {
    if (!m.bars.length) return { state: 'empty' };
    const eq = balance(m), pick = choose(m, eq, extra), list = eq.unknowns;
    if (pick.loose) return { state: 'mechanism', loose: pick.loose, motion: pick.motion, spare: pick.spare.length };
    const A = eq.load.map((_, i) => pick.keep.map((j) => list[j].v[i] * eq.size[i])), sides = [eq.load.map((x, i) => -x * eq.size[i]), ...pick.spare.map((j) => list[j].v.map((x, i) => -x * eq.size[i]))];
    const sol = solveWell(A, sides);
    const full = sol.map((x, k) => { const v = new Array(list.length).fill(0); pick.keep.forEach((j, i) => { v[j] = x[i]; }); if (k) v[pick.spare[k - 1]] = 1; return v; });
    const along = (v, loaded) => { const N = {}, M = {}; list.forEach((u, j) => { if (u.kind === 'N') N[u.bar] = v[j]; if (u.kind === 'M') M[`${u.bar}.${u.end}`] = v[j]; }); return m.bars.map((b, i) => withEnds(loaded ? eq.rest[i] : eq.rest[i].map((p) => ({ from: p.from, to: p.to, N: [0], V: [0], M: [0] })), b.L, N[i], M[`${i}.0`] || 0, M[`${i}.1`] || 0)); };
    const states = full.map((v, k) => ({ values: v, bars: along(v, !k) })), h = pick.spare.length;
    const delta = [], first = [];
    for (let i = 0; i < h; i++) {
      const w = work(m, states[i + 1].bars, states[0].bars), o = others(m, list, full[i + 1], states[i + 1].bars, full[0]); first.push({ ...w, ...o, sum: w.sum + o.springs + o.give + o.heat }); delta.push([]);
      for (let j = 0; j < h; j++) { if (j < i) { delta[i].push(delta[j][i]); continue; } const v = work(m, states[i + 1].bars, states[j + 1].bars); let springs = 0; list.forEach((u, q) => { if (u.kind === 'S' && full[i + 1][q]) springs += full[i + 1][q] * full[j + 1][q] / m.nodes[u.node].spring[u.dir]; }); delta[i].push({ ...v, springs, sum: v.sum + springs }); }
    }
    const scale = delta.map((r, i) => 1 / Math.sqrt(r[i].sum)), X = h ? solveWell(delta.map((r, i) => r.map((d, j) => d.sum * scale[i] * scale[j])), [first.map((d, i) => -d.sum * scale[i])])[0].map((x, i) => x * scale[i]) : [];
    const values = full[0].map((v, j) => v + Array.from(X).reduce((s, x, i) => s + x * full[i + 1][j], 0));
    return { state: h ? 'hyper' : 'iso', degree: h, unknowns: list, keep: pick.keep, spare: pick.spare, states, delta, first, X: Array.from(X), values, bars: along(values, true) };
  }

  // ---- the other way: 6 × 6 stiffness matrices and fixed-end forces from their formulas ----
  function factor(A) { // LU with row changes
    const n = A.length, M = A.map((r) => Float64Array.from(r)), order = Array.from({ length: n }, (_, i) => i);
    for (let k = 0; k < n; k++) { let p = k; for (let i = k + 1; i < n; i++) if (Math.abs(M[i][k]) > Math.abs(M[p][k])) p = i; if (!(Math.abs(M[p][k]) > 0)) return null; if (p !== k) { [M[p], M[k]] = [M[k], M[p]]; [order[p], order[k]] = [order[k], order[p]]; } const top = M[k]; for (let i = k + 1; i < n; i++) { const r = M[i]; if (!r[k]) continue; const f = r[k] /= top[k]; for (let j = k + 1; j < n; j++) r[j] -= f * top[j]; } }
    const once = (b) => { const x = new Float64Array(n); for (let i = 0; i < n; i++) { let v = b[order[i]]; for (let j = 0; j < i; j++) v -= M[i][j] * x[j]; x[i] = v; } for (let i = n - 1; i >= 0; i--) { let v = x[i]; for (let j = i + 1; j < n; j++) v -= M[i][j] * x[j]; x[i] = v / M[i][i]; } return x; };
    return (b) => { const x = once(b), left = b.map((v, i) => { let r = v; const a = A[i]; for (let j = 0; j < n; j++) r -= a[j] * x[j]; return r; }), d = once(left); for (let i = 0; i < n; i++) x[i] += d[i]; return x; };
  }
  function fixedEnds(b) { // what the joints do on the bar when they do not move
    const { L, EI, EAreal } = b, f = [0, 0, 0, 0, 0, 0];
    for (const q of b.lines) { f[0] -= L * (2 * q.u1 + q.u2) / 6; f[3] -= L * (q.u1 + 2 * q.u2) / 6; f[1] -= L * (7 * q.v1 + 3 * q.v2) / 20; f[4] -= L * (3 * q.v1 + 7 * q.v2) / 20; f[2] -= L * L * (3 * q.v1 + 2 * q.v2) / 60; f[5] += L * L * (2 * q.v1 + 3 * q.v2) / 60; }
    for (const p of b.points) { const x = p.x, y = L - x; f[0] -= p.u * y / L; f[3] -= p.u * x / L; f[1] -= p.v * y * y * (3 * x + y) / L ** 3; f[4] -= p.v * x * x * (x + 3 * y) / L ** 3; f[2] -= p.v * x * y * y / L ** 2; f[5] += p.v * x * x * y / L ** 2; }
    for (const t of b.turns) { const x = t.x, y = L - x, v = 6 * t.m * x * y / L ** 3; f[1] += v; f[4] -= v; f[2] += t.m * y * (2 * x - y) / L ** 2; f[5] += t.m * x * (2 * y - x) / L ** 2; }
    if (b.e0) { f[0] += EAreal * b.e0; f[3] -= EAreal * b.e0; } if (b.k0) { f[2] += EI * b.k0; f[5] -= EI * b.k0; } return f;
  }
  function frame(m) {
    const n = m.nodes.length * 3, K = Array.from({ length: n }, () => new Float64Array(n)), parts = m.bars.map((b) => {
      const { L, c, s, EI, EA } = b, a = EA / L, k1 = 12 * EI / L ** 3, k2 = 6 * EI / L ** 2, k3 = 4 * EI / L, k4 = 2 * EI / L, k = [[a, 0, 0, -a, 0, 0], [0, k1, k2, 0, -k1, k2], [0, k2, k3, 0, -k2, k4], [-a, 0, 0, a, 0, 0], [0, -k1, -k2, 0, k1, -k2], [0, k2, k4, 0, -k2, k3]], cuts = [];
      for (const [on, j] of [[b.hinge[0], 2], [b.hinge[1], 5]]) if (on) { const pivot = k[j][j], row = k[j].slice(); if (Math.abs(pivot) > 1e-9 * k3) { const col = row.map((_, i) => k[i][j] / pivot); cuts.push([j, col]); for (let i = 0; i < 6; i++) for (let q = 0; q < 6; q++) k[i][q] -= col[i] * row[q]; } for (let i = 0; i < 6; i++) k[j][i] = k[i][j] = 0; }
      const T = [[c, s, 0, 0, 0, 0], [-s, c, 0, 0, 0, 0], [0, 0, 1, 0, 0, 0], [0, 0, 0, c, s, 0], [0, 0, 0, -s, c, 0], [0, 0, 0, 0, 0, 1]], at = [b.a * 3, b.a * 3 + 1, b.a * 3 + 2, b.b * 3, b.b * 3 + 1, b.b * 3 + 2];
      for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { let v = 0; for (let p = 0; p < 6; p++) if (T[p][i]) for (let q = 0; q < 6; q++) v += T[p][i] * k[p][q] * T[q][j]; K[at[i]][at[j]] += v; }
      const release = (f) => { for (const [j, col] of cuts) { const fj = f[j]; for (let i = 0; i < 6; i++) f[i] -= col[i] * fj; } if (b.hinge[0]) f[2] = 0; if (b.hinge[1]) f[5] = 0; return f; }; return { k, T, at, release };
    });
    m.nodes.forEach((p, i) => { for (const [d, e] of [[0, p.t], [1, p.w]]) if (p.spring[d]) for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) K[i * 3 + a][i * 3 + b] += p.spring[d] * e[a] * e[b]; if (p.spring[2]) K[i * 3 + 2][i * 3 + 2] += p.spring[2]; });
    // free movements of each joint, along its own support
    const free = []; m.nodes.forEach((p, i) => { if (!p.hold[0]) free.push([[i * 3, p.t[0]], [i * 3 + 1, p.t[1]]]); if (!p.hold[1]) free.push([[i * 3, p.w[0]], [i * 3 + 1, p.w[1]]]); if (!p.hold[2] && (p.rigid || p.spring[2])) free.push([[i * 3 + 2, 1]]); });
    const A = free.map((u) => free.map((v) => u.reduce((s, [i, x]) => s + v.reduce((t, [j, y]) => t + x * K[i][j] * y, 0), 0))), g = A.map((r, i) => 1 / Math.sqrt(Math.abs(r[i]) || 1)), lu = free.length ? factor(A.map((r, i) => r.map((v, j) => v * g[i] * g[j]))) : () => []; if (!lu) return null;
    // m: the same structure, maybe with other loads
    return (m2) => {
      const F = new Float64Array(n), own = parts.map((e, i) => { const f = e.release(fixedEnds(m2.bars[i])); for (let r = 0; r < 6; r++) for (let q = 0; q < 6; q++) if (f[q]) F[e.at[r]] -= e.T[q][r] * f[q]; return f; }), d = new Float64Array(n);
      m2.nodes.forEach((p, i) => { F[i * 3] += p.load[0]; F[i * 3 + 1] += p.load[1]; F[i * 3 + 2] += p.load[2]; d[i * 3] = p.give[0] * p.t[0] + p.give[1] * p.w[0]; d[i * 3 + 1] = p.give[0] * p.t[1] + p.give[1] * p.w[1]; d[i * 3 + 2] = p.give[2]; });
      const known = d.some(Boolean), B = free.map((u, r) => g[r] * u.reduce((s, [i, x]) => s + x * (F[i] - (known ? K[i].reduce((t, k, j) => t + k * d[j], 0) : 0)), 0)), x = lu(B); free.forEach((u, i) => u.forEach(([j, y]) => { d[j] += y * x[i] * g[i]; }));
      const ends = parts.map(({ k, T, at }, i) => { const v = T.map((r) => r.reduce((s, y, j) => s + y * d[at[j]], 0)); return k.map((r, q) => own[i][q] + r.reduce((s, y, j) => s + y * v[j], 0)); }); // joints on the bar, its own axes
      return { d: m2.nodes.map((_, i) => [d[i * 3], d[i * 3 + 1], d[i * 3 + 2]]), ends, bars: () => m2.bars.map((b, i) => withEnds(resting(b), b.L, ends[i][3], -ends[i][2], ends[i][5])) };
    };
  }
  const stiffness = (m) => { const f = frame(m); return f && f(m); };

  // Movement of every point of a bar, from what its ends move and from N and M. Pieces of { u, v }: along and across.
  function shape(bar, pieces, da, db) {
    const { c, s, L, EI, EA, e0, k0 } = bar, ua = da[0] * c + da[1] * s, va = -da[0] * s + da[1] * c, vb = -db[0] * s + db[1] * c, out = []; let u = ua, v = 0, t = 0;
    for (const p of pieces) { const turn = pint(padd(p.M.map((x) => x / EI), [k0])), T = padd(turn, [t - pval(turn, p.from)]), y = pint(T), Y = padd(y, [v - pval(y, p.from)]), z = pint(padd(p.N.map((x) => x / EA), [e0])), U = padd(z, [u - pval(z, p.from)]); out.push({ from: p.from, to: p.to, u: U, v: Y }); u = pval(U, p.to); v = pval(Y, p.to); t = pval(T, p.to); }
    const lean = (vb - va - v) / L; return out.map((p) => ({ ...p, v: padd(p.v, [va, lean]) }));
  }

  // Movement of a joint by virtual work: a unit load there, on the structure without its redundants, against the real forces.
  function unitLoad(r, node, dir) {
    const m = { bars: r.model.bars.map((b) => ({ ...b, lines: [], points: [], turns: [], e0: 0, k0: 0 })), nodes: r.model.nodes.map((n, i) => ({ ...n, give: [0, 0, 0], load: [0, 1, 2].map((d) => (i === node && d === dir ? 1 : 0)) })) };
    const z = forces(m, r.spare.map((j) => nameOf(r.unknowns[j]))).states[0], w = work(m, z.bars, r.bars), o = others(r.model, r.unknowns, z.values, z.bars, r.values);
    return { bars: z.bars, ...o, sum: w.sum + o.springs + o.give + o.heat, each: w.each };
  }

  // The whole answer, with how far apart the two ways are.
  function analyse(s, options = {}) {
    const m = prepare(s, options), f = forces(m, options.remove);
    if (f.state === 'empty' || f.state === 'mechanism') return { ...f, model: m };
    const k = stiffness(m); if (!k) return { ...f, model: m, gap: NaN };
    let size = Math.max(1e-9, ...m.bars.map((b) => 1e-3 * (Math.abs(b.EAreal * b.e0) + Math.abs(b.EI * b.k0) / b.L + b.EI / b.L ** 3 * [b.a, b.b].reduce((t, j) => t + m.nodes[j].give.reduce((x, v) => x + Math.abs(v), 0), 0)))), gap = 0; // imposed movements may leave no forces at all: compare with what they could cause
    m.bars.forEach((b, i) => { const p = f.bars[i], z = p[p.length - 1], e = k.ends[i], mine = [-pval(p[0].N, 0), pval(p[0].V, 0), -pval(p[0].M, 0) / b.L, pval(z.N, b.L), -pval(z.V, b.L), pval(z.M, b.L) / b.L], other = [e[0], e[1], e[2] / b.L, e[3], e[4], e[5] / b.L]; mine.forEach((v, j) => { size = Math.max(size, Math.abs(v)); gap = Math.max(gap, Math.abs(v - other[j])); }); });
    const reactions = m.nodes.map(() => [0, 0, 0]); f.unknowns.forEach((u, j) => { if (u.kind !== 'R' && u.kind !== 'S') return; const n = m.nodes[u.node], r = reactions[u.node], v = f.values[j]; if (u.dir === 2) r[2] += v; else { const e = u.dir ? n.w : n.t; r[0] += v * e[0]; r[1] += v * e[1]; } });
    return { ...f, model: m, d: k.d, shapes: m.bars.map((b, i) => shape(b, f.bars[i], k.d[b.a], k.d[b.b])), reactions, gap: gap / size };
  }

  // Values worth writing next to a diagram: both ends, jumps and highest points. key: N, V or M
  function peaks(pieces, key) {
    const out = [], add = (x, v) => { const l = out[out.length - 1]; if (!l || Math.abs(l.x - x) > 1e-9 || Math.abs(l.v - v) > 1e-7 * (1 + Math.abs(v))) out.push({ x, v }); };
    for (const p of pieces) { add(p.from, pval(p[key], p.from)); const slope = p[key].slice(1).map((c, i) => c * (i + 1)); for (const x of zeros(slope.length ? slope : [0], p.from, p.to)) add(x, pval(p[key], x)); add(p.to, pval(p[key], p.to)); }
    return out;
  }

  // Largest normal stress in a section, MPa: pulled and pushed faces, elastic, symmetric section of depth h (m)
  const stress = (N, M, b) => { const a = N / b.EAreal * b.E, w = Math.abs(M) * b.h / 2 / b.EI * b.E; return [a + w, a - w]; };

  // Highest and lowest values of several answers for the same structure, bar by bar. Every peak of each one is among the points.
  function envelope(list, key, n = 40) {
    return list[0].bars.map((_, i) => { const L = list[0].model.bars[i].L, xs = new Set(); for (let k = 0; k <= n; k++) xs.add(L * k / n); for (const r of list) for (const p of peaks(r.bars[i], key)) xs.add(p.x); for (const r of list) for (const p of r.bars[i]) { xs.add(p.from); xs.add(p.to); }
      const out = []; for (const x of [...xs].sort((a, b) => a - b)) { let hi = -Infinity, lo = Infinity; for (const r of list) for (const p of r.bars[i]) if (x >= p.from - 1e-12 && x <= p.to + 1e-12) { const v = pval(p[key], x); hi = Math.max(hi, v); lo = Math.min(lo, v); } out.push({ x, hi, lo }); } return out; });
  }

  root.Core = { shape, stress, frame, withEnds, factor, analyse, prepare, forces, stiffness, peaks, envelope, unitLoad, resting, pval, zeros, nameOf, SUPPORTS };
})(typeof module === 'object' && module.exports ? module.exports : window);
