// Second order (P-Delta): equilibrium is written on the structure once it has moved. Each stretch of bar follows the equations of a bent
// bar with axial force, summed as a power series up to the last digits, so there is no mesh to choose. The axial forces are found by repeating.
//   v' = (θ − H/GA − g0 − N·s0/GA) / (1 + N/GA),  θ' = M/EI + k0,  M' = H + N·(v' + s0),  H' = load
// H is the force across the bar as drawn, N pulls, and s0 is the slope the bar had before loading (out of plumb, or bowed).
(function (root) {
  'use strict';
  const { Core } = root.Core ? root : require('./core.js'), { pval } = Core, DEG = 11, zero = () => new Float64Array(DEG + 1);
  const shift = (p, x0) => { let o = [0]; for (let i = p.length - 1; i >= 0; i--) { const n = new Array(o.length + 1).fill(0); o.forEach((v, j) => { n[j + 1] += v; n[j] -= v * x0; }); n[0] += p[i]; o = n; } return o; }; // p(x − x0) as a polynomial in x
  const slide = (p, x0) => shift(p, -x0); // p(x + x0)
  // the four quantities along a stretch, from their values at its start, as polynomials in the distance to it
  function follow(c, v0, t0, M0, H0, on) {
    const v = zero(), t = zero(), M = zero(), Q = zero(), d = 1 / (1 + c.N / c.GA), g = 1 / c.GA; v[0] = v0; t[0] = t0; M[0] = M0; const H = [H0, on ? c.q[0] : 0, on ? c.q[1] / 2 : 0];
    for (let k = 0; k <= DEG; k++) { const h = H[k] || 0, s = on ? c.s0[k] || 0 : 0, slope = d * (t[k] - h * g - (on ? c.g0[k] || 0 : 0) - c.N * s * g); Q[k] = h + c.N * (slope + s); if (k < DEG) { v[k + 1] = slope / (k + 1); t[k + 1] = (M[k] / c.EI + (on ? c.k0[k] || 0 : 0)) / (k + 1); M[k + 1] = Q[k] / (k + 1); } } return { v, t, M, Q, H };
  }
  const slopeOf = (p) => p.slice(1).map((c, i) => c * (i + 1));
  // the same curve with the fewest terms that keep ten digits; in very slender bars, cut into many stretches, a quintic with the same ends, so that no digits are lost far from the origin
  function brief(p, h, n) {
    if (n <= 12) { const size = p.map((c, i) => Math.abs(c) * h ** i), top = Math.max(...size); let k = p.length; while (k > 2 && size[k - 1] < 1e-11 * top) k--; return p.slice(0, k); }
    const d = slopeOf(p), e = slopeOf(d), [p0, d0, s0, p1, d1, s1] = [p[0], d[0], e[0], pval(p, h), pval(d, h), pval(e, h)], A = p1 - p0 - d0 * h - s0 * h * h / 2, B = (d1 - d0 - s0 * h) * h, C = (s1 - s0) * h * h; return [p0, d0, s0 / 2, (10 * A - 4 * B + C / 2) / h ** 3, (-15 * A + 7 * B - C) / h ** 4, (6 * A - 3 * B + C / 2) / h ** 5];
  }
  const end = (f, h) => [pval(f.v, h), pval(f.t, h), pval(f.M, h), pval(f.H, h)];
  // stiffness of a stretch and the forces on its ends when they do not move: [force a, moment a, force b, moment b]
  function stretch(c) {
    const E = [end(follow(c, 1, 0, 0, 0, false), c.h), end(follow(c, 0, 1, 0, 0, false), c.h), end(follow(c, 0, 0, 1, 0, false), c.h), end(follow(c, 0, 0, 0, 1, false), c.h)], p = end(follow(c, 0, 0, 0, 0, true), c.h), D = E[2][0] * E[3][1] - E[3][0] * E[2][1];
    const start = (v0, t0, v1, t1, on) => { const x = v1 - E[0][0] * v0 - E[1][0] * t0 - on * p[0], y = t1 - E[0][1] * v0 - E[1][1] * t0 - on * p[1]; return [(E[3][1] * x - E[3][0] * y) / D, (-E[2][1] * x + E[2][0] * y) / D]; }, forces = (v0, t0, v1, t1, on) => { const [M, H] = start(v0, t0, v1, t1, on), at = (i) => E[0][i] * v0 + E[1][i] * t0 + E[2][i] * M + E[3][i] * H + on * p[i]; return [H, -M, -at(3), at(2)]; };
    const cols = [forces(1, 0, 0, 0, 0), forces(0, 1, 0, 0, 0), forces(0, 0, 1, 0, 0), forces(0, 0, 0, 1, 0)]; return { K: [0, 1, 2, 3].map((i) => cols.map((q, j) => (q[i] + cols[i][j]) / 2)), f: forces(0, 0, 0, 0, 1), start };
  }
  const less2 = (a, b, d) => (a < 0 ? 1 : 0) + (d - b * b / a < 0 ? 1 : 0); // negative pivots of [[a, b], [b, d]]
  // a bar in one plane: its stretches joined one after another, inner joints solved on the way
  function chain(parts, jumps) {
    let K = null, f = null, less = 0; const steps = []; parts.forEach((c, i) => {
      const e = stretch(c); c.e = e; if (!i) { K = e.K.map((r) => r.slice()); f = e.f.slice(); return; } const [F, C] = jumps[i], a = K[2][2] + e.K[0][0], b = K[2][3] + e.K[0][1], d = K[3][3] + e.K[1][1], D = a * d - b * b, inv = [[d / D, -b / D], [-b / D, a / D]], r = [F - f[2] - e.f[0], C - f[3] - e.f[1]]; less += less2(a, b, d);
      const L = [[K[2][0], K[2][1]], [K[3][0], K[3][1]]], R = [[e.K[0][2], e.K[0][3]], [e.K[1][2], e.K[1][3]]], mul = (X, Y) => X.map((x) => Y[0].map((_, j) => x[0] * Y[0][j] + x[1] * Y[1][j])), IL = mul(inv, L), IR = mul(inv, R), ir = [inv[0][0] * r[0] + inv[0][1] * r[1], inv[1][0] * r[0] + inv[1][1] * r[1]]; steps.push({ IL, IR, ir }); // middle = ir − IL·first − IR·last
      const N = Array.from({ length: 4 }, () => [0, 0, 0, 0]), g = [f[0], f[1], e.f[2], e.f[3]]; for (let p = 0; p < 2; p++) for (let q = 0; q < 2; q++) { N[p][q] = K[p][q] - L[0][p] * IL[0][q] - L[1][p] * IL[1][q]; N[p + 2][q + 2] = e.K[p + 2][q + 2] - R[0][p] * IR[0][q] - R[1][p] * IR[1][q]; const x = -L[0][p] * IR[0][q] - L[1][p] * IR[1][q]; N[p][q + 2] = x; N[q + 2][p] = x; } for (let p = 0; p < 2; p++) { g[p] += L[0][p] * ir[0] + L[1][p] * ir[1]; g[p + 2] += R[0][p] * ir[0] + R[1][p] * ir[1]; } K = N; f = g;
    });
    const back = (q) => { const at = Array(parts.length + 1); at[0] = [q[0], q[1]]; at[parts.length] = [q[2], q[3]]; for (let i = steps.length; i > 0; i--) { const { IL, IR, ir } = steps[i - 1], n = at[i + 1]; at[i] = [0, 1].map((k) => ir[k] - IL[k][0] * q[0] - IL[k][1] * q[1] - IR[k][0] * n[0] - IR[k][1] * n[1]); } return at; }; return { K, f, less, back };
  }

  // the bar cut where something changes and often enough for the series
  function lay(b, ps, three, slope) {
    const { L } = b, cuts = [...new Set([0, L, ...b.points.map((p) => p.x), ...b.turns.map((t) => t.x)])].sort((x, y) => x - y).filter((x, i, l) => !i || x - l[i - 1] > 1e-9 * L), mean = (x, y) => { let v = 0; for (const p of ps) { const l = Math.max(x, p.from), r = Math.min(y, p.to); if (r > l) for (const t of [0.5 - Math.sqrt(3) / 6, 0.5 + Math.sqrt(3) / 6]) v += pval(p.N, l + (r - l) * t) * (r - l) / 2; } return v / (y - x); }, ends = ps.flatMap((p) => [pval(p.N, p.from), pval(p.N, p.to)]), top = Math.max(...ends.map(Math.abs)), varies = Math.max(...ends) - Math.min(...ends) > 1e-9 * (1 + top), stiff = Math.min(b.EI, b.EI2), wave = Math.sqrt(top / stiff) * L, out = [];
    for (let i = 0; i + 1 < cuts.length; i++) { const w = cuts[i + 1] - cuts[i], n = Math.min(120, Math.max(Math.ceil(wave * w / L / 0.6), varies ? Math.ceil(12 * w / L) : 1, Math.ceil(2 * w / L))); for (let k = 0; k < n; k++) { const x = cuts[i] + w * k / n, h = w / n; out.push({ x, h, N: mean(x, x + h) }); } }
    const jump = (one, m) => out.map((c) => [b.points.reduce((t, p) => t + (Math.abs(p.x - c.x) < 1e-9 * L ? p[one] : 0), 0), b.turns.reduce((t, p) => t + (Math.abs(p.x - c.x) < 1e-9 * L ? p[m] : 0), 0)]);
    const side = (EI, GA, a, z, k0, g0, s0) => out.map((c) => { let q0 = 0, q1 = 0; for (const l of b.lines) { const g = (l[z] - l[a]) / L; q0 += l[a] + g * c.x; q1 += g; } return { h: c.h, N: c.N, EI, GA, q: [q0, q1], k0: k0 ? slide(k0, c.x) : [0], g0: g0 ? slide(g0, c.x) : [0], s0: slide(s0, c.x) }; });
    const parts = [side(b.EI, b.GA, 'v1', 'v2', b.k0, b.g0, slope[0])]; if (three) parts.push(side(b.EI2, b.GA2, 'w1', 'w2', 0, 0, slope[1])); return { out, parts, strong: chain(parts[0], jump('v', 'm')), weak: three ? chain(parts[1], jump('w', 'm2')) : null };
  }

  // r: the structure solved in first order. lean: how far out of plumb, as a slope (1/200); dir: 'x', '-x', 'z', '-z'; bow: bend of each bar in compression, as a part of its length
  function solve(r, { lean = 0, dir = 'x', bow = 0 } = {}, most = 60) {
    const m = r.model, { three } = m, way = { x: [1, 0, 0], '-x': [-1, 0, 0], z: [0, 0, 1], '-z': [0, 0, -1] }[dir] || [1, 0, 0], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const slopes = m.bars.map((b, i) => { const tilt = lean * b.ex[1], o = [[tilt * dot(way, b.ey)], [three ? tilt * dot(way, b.ez) : 0]]; if (bow && pval(r.bars[i][0].N, r.bars[i][0].to / 2) < 0) { const k = three && b.EI2 < b.EI ? 1 : 0, key = k ? 'M2' : 'M', sum = r.bars[i].reduce((t, p) => t + pval(p[key], (p.from + p.to) / 2) * (p.to - p.from), 0), e = (sum > 0 ? -1 : 1) * bow * 4; o[k] = [o[k][0] + e, -2 * e / b.L]; } return o; }); // the bow goes the way the loads already bend the bar
    let bars = r.bars, sol = null, laid = null, less = 0, n = 0, off = 1; const top = (l) => Math.max(1e-9, ...l.flatMap((q) => q.flatMap((p) => [Math.abs(pval(p.N, p.from)), Math.abs(pval(p.N, p.to))])));
    for (; n < most && off > 1e-11; n++) {
      less = 0; laid = m.bars.map((b, i) => lay(b, bars[i], three, slopes[i])); const own = laid.map((l, i) => {
        const b = m.bars[i], k = Core.element(b, three), f = Core.fixedEnds({ ...b, lines: b.lines, k0: 0, g0: 0 }, three), put = (c, ix, z) => { for (let p = 0; p < 4; p++) { f[ix[p]] = c.f[p] * z[p]; for (let q = 0; q < 4; q++) k[ix[p]][ix[q]] = c.K[p][q] * z[p] * z[q]; } less += c.less; const [h0, h1] = b.hinge, K = c.K; if (h0 && h1) less += less2(K[1][1], K[1][3], K[3][3]); else if (h0) less += K[1][1] < 0; else if (h1) less += K[3][3] < 0; }; put(l.strong, [1, 5, 7, 11], [1, 1, 1, 1]); if (three) put(l.weak, [2, 4, 8, 10], [1, -1, 1, -1]); return { k, f };
      });
      const frame = Core.frame(m, r.ghosts, { element: (b) => own[b.i].k.map((x) => x.slice()), fixed: (b) => own[b.i].f.slice(), watch: (A) => { const M = A.map((x) => x.slice()), N = M.length; for (let k = 0; k < N; k++) { let p = M[k][k]; if (!p) p = 1e-300; if (p < 0) less++; for (let i = k + 1; i < N; i++) { const q = M[i][k] / p; if (q) for (let j = k + 1; j < N; j++) M[i][j] -= q * M[k][j]; } } } });
      if (!frame || less > 0) return { state: 'unstable', n }; sol = frame(m); const next = sol.bars(), size = top(next); off = 0; next.forEach((l, i) => { const a = bars[i], x = [pval(l[0].N, 0), pval(l[l.length - 1].N, m.bars[i].L)], y = [pval(a[0].N, 0), pval(a[a.length - 1].N, m.bars[i].L)]; off = Math.max(off, Math.abs(x[0] - y[0]) / size, Math.abs(x[1] - y[1]) / size); }); if (!(off < 1e6)) return { state: 'unstable', n }; bars = next;
    }
    if (off > 1e-6) return { state: 'unstable', n };
    const pieces = m.bars.map((b, i) => {
      const e = sol.ends[i], l = laid[i], da = sol.d[b.a], db = sol.d[b.b], pick = (d, ax) => dot(three ? d : [d[0], d[1], 0], ax), turnZ = (d, ax) => (three ? dot(d.slice(3), ax) : d[2]);
      const ways = (c, ax, about, z, key) => { let q = [pick(da, ax), turnZ(da, about) * z, pick(db, ax), turnZ(db, about) * z]; const K = c.K, f = c.f, [h0, h1] = b.hinge, rest = (p, u) => -f[p] - K[p].reduce((t, k, j) => t + (u.includes(j) ? 0 : k * q[j]), 0); if (h0 && h1) { const a = rest(1, [1, 3]), d = rest(3, [1, 3]), D = K[1][1] * K[3][3] - K[1][3] ** 2; q[1] = (a * K[3][3] - d * K[1][3]) / D; q[3] = (d * K[1][1] - a * K[1][3]) / D; } else if (h0) q[1] = rest(1, [1]) / K[1][1]; else if (h1) q[3] = rest(3, [3]) / K[3][3]; return { at: c.back(q), key }; };
      const S = ways(l.strong, b.ey, b.ez, 1), W = three ? ways(l.weak, b.ez, b.ey, -1) : null, out = []; void e;
      l.out.forEach((c, k) => { const mid = c.x + c.h / 2, base = bars[i].find((p) => mid >= p.from && mid <= p.to) || bars[i][0], o = { from: c.x, to: k + 1 < l.out.length ? l.out[k + 1].x : b.L, N: base.N }, read = (g, part) => { const [v0, t0] = g.at[k], [v1, t1] = g.at[k + 1], [M, H] = part.e.start(v0, t0, v1, t1, 1), y = follow(part, v0, t0, M, H, true); const M2 = shift(brief(Array.from(y.M), c.h, l.out.length), c.x); return [M2.slice(1).map((q, j) => q * (j + 1)), M2]; }; [o.V, o.M] = read(S, l.parts[0][k]); if (three) { o.T = base.T; [o.V2, o.M2] = read(W, l.parts[1][k]); } out.push(o); }); return out;
    });
    const biggest = (l) => Math.max(...l.flatMap((q) => q.flatMap((p) => (three ? ['M', 'M2'] : ['M']).flatMap((k) => [Math.abs(pval(p[k], p.from)), Math.abs(pval(p[k], p.to)), Math.abs(pval(p[k], (p.from + p.to) / 2))])))), sway = (d) => Math.max(...d.map((v) => Math.hypot(v[0], three ? v[2] : 0))), before = biggest(r.bars), moved = r.d ? sway(r.d) : 0;
    return { state: r.state, degree: r.degree, unknowns: r.unknowns, ghosts: r.ghosts, model: m, big: true, bars: pieces, d: sol.d, shapes: m.bars.map((b, i) => Core.shape(b, pieces[i], sol.d[b.a], sol.d[b.b])), reactions: sol.reactions(), gap: off, second: { n, moment: before > 1e-9 ? biggest(pieces) / before : NaN, sway: moved > 1e-12 ? sway(sol.d) / moved : NaN, first: r.bars } };
  }
  root.Second = { solve };
})(typeof module === 'object' && module.exports ? module.exports : window);
