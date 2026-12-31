// Buckling and vibration. Each piece of bar uses its exact functions of compression or frequency, not a mesh of cubic pieces,
// and the count of Wittrick and Williams says how many critical values lie below a given one, so none is missed.
(function (root) {
  'use strict';
  const { Core } = root.Core ? root : require('./core.js'), { pval } = Core, G = 9.81;
  // a piece of bar as [k11, k14; a, a', b, b', s1, s2], with bending terms in units of EI/L³, EI/L², EI/L; and how many critical values it hides with both ends fixed
  function pressed(P, L, EI) { // P: compression, kN
    const q = P * L * L / EI; if (Math.abs(q) < 1e-7) return { a: 12 - 1.2 * q, a2: 12 - 1.2 * q, b: 6 - 0.1 * q, b2: 6 - 0.1 * q, s1: 4 - 2 * q / 15, s2: 2 + q / 30, hidden: 0 };
    const f = Math.sqrt(Math.abs(q)); let s1, s2, a, b, hidden = 0;
    if (q > 0) { const c = Math.cos(f), s = Math.sin(f), D = 2 - 2 * c - f * s; a = f ** 3 * s / D; b = f * f * (1 - c) / D; s1 = f * (s - f * c) / D; s2 = f * (f - s) / D; const u = f / 2, n = Math.floor(u / Math.PI), r = u - n * Math.PI; hidden = n + Math.max(0, n - 1) + (n >= 1 && (r >= Math.PI / 2 || Math.tan(u) > u) ? 1 : 0); } else { const k = Math.min(f, 300), c = Math.cosh(k), s = Math.sinh(k), D = 2 - 2 * c + k * s; a = k ** 3 * s / D; b = k * k * (c - 1) / D; s1 = k * (k * c - s) / D; s2 = k * (s - k) / D; }
    return { a, a2: a, b, b2: b, s1, s2, hidden };
  }
  function shaken(w, mass, L, EI, EA) { // w: rad/s, mass: t/m
    const g = L * w * Math.sqrt(mass / EA), B = L * Math.sqrt(w * Math.sqrt(mass / EI)); let e; if (g < 1e-4) e = { k: 1 - g * g / 3, k2: 1 + g * g / 6, hidden: 0 }; else e = { k: g / Math.tan(g), k2: g / Math.sin(g), hidden: Math.floor(g / Math.PI) };
    if (B < 0.05) { const m = B ** 4; return { e, a: 12 - 13 * m / 35, a2: 12 + 9 * m / 70, b: 6 - 11 * m / 210, b2: 6 + 13 * m / 420, s1: 4 - m / 105, s2: 2 + m / 140, hidden: e.hidden }; }
    const c = Math.cos(B), s = Math.sin(B), C = Math.cosh(B), S = Math.sinh(B), D = 1 - c * C, i = Math.floor(B / Math.PI); // a2, b2 carry the sign they have in the matrix
    return { e, a: B ** 3 * (s * C + c * S) / D, a2: B ** 3 * (s + S) / D, b: B * B * s * S / D, b2: B * B * (C - c) / D, s1: B * (s * C - c * S) / D, s2: B * (S - s) / D, hidden: e.hidden + i - (1 - (i % 2 ? -1 : 1) * Math.sign(D)) / 2 };
  }
  // 6 × 6 of a piece, its own axes
  function matrix(q, L, EI, EA) { const e = q.e || { k: 1, k2: 1 }, x = EA / L, k = EI / L ** 3, a = q.a * k, a2 = q.a2 * k, b = q.b * k * L, b2 = q.b2 * k * L, s1 = q.s1 * k * L * L, s2 = q.s2 * k * L * L; return [[x * e.k, 0, 0, -x * e.k2, 0, 0], [0, a, b, 0, -a2, b2], [0, b, s1, 0, -b2, s2], [-x * e.k2, 0, 0, x * e.k, 0, 0], [0, -a2, -b2, 0, a, -b], [0, b2, s2, 0, -b, s1]]; }

  // eliminates the first `n` unknowns of a symmetric matrix in place and counts its negative pivots
  function squeeze(A, n) { const N = A.length; let less = 0; for (let k = 0; k < n; k++) { let p = A[k][k]; if (p === 0) p = 1e-300; if (p < 0) less++; const r = A[k]; for (let i = k + 1; i < N; i++) { const v = A[i][k]; if (!v) continue; const f = v / p, t = A[i]; for (let j = k + 1; j < N; j++) t[j] -= f * r[j]; } } return less; }

  // bars in pieces. pieces(b, i): [{ L, EI, EA, … }] ; at(piece, value): stiffness functions
  function build(m, pieces) {
    const parts = m.bars.map((b, i) => pieces(b, i)), n = m.nodes.length, free = []; // numbering of the joints: along and across the support, turning, and one turning for each hinged end
    const id = m.nodes.map((p) => [0, 1, 2].map((d) => (p.hold[d] || (d === 2 && !p.rigid && !p.spring[2]) ? -1 : free.push(1) - 1))), hinge = m.bars.map((b) => b.hinge.map((h) => (h ? free.push(1) - 1 : -1)));
    const ends = m.bars.map((b, i) => [0, 1].flatMap((e) => { const j = e ? b.b : b.a, p = m.nodes[j], turn = b.hinge[e] ? hinge[i][e] : id[j][2]; return [[[id[j][0], p.t[0] * b.c + p.t[1] * b.s], [id[j][1], p.w[0] * b.c + p.w[1] * b.s]], [[id[j][0], -p.t[0] * b.s + p.t[1] * b.c], [id[j][1], -p.w[0] * b.s + p.w[1] * b.c]], [[turn, 1]]].map((l) => l.filter(([k, v]) => k >= 0 && v)); }));
    return { m, parts, n, size: free.length, id, ends };
  }
  const addTo = (K, ends, k) => { for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) if (k[i][j]) for (const [p, x] of ends[i]) for (const [q, y] of ends[j]) K[p][q] += x * k[i][j] * y; };
  const square = (n) => Array.from({ length: n }, () => new Float64Array(n));
  // how many critical values are below v
  function count(b, fn, extra, v) {
    const K = square(b.size); let less = 0;
    b.parts.forEach((list, i) => {
      const n = list.length; if (n === 1) { const p = list[0], q = fn(p, v); less += q.hidden; addTo(K, b.ends[i], matrix(q, p.L, p.EI, p.EA)); return; }
      const A = square((n + 1) * 3), slot = (k) => (k === 0 ? (n - 1) * 3 : k === n ? n * 3 : (k - 1) * 3); // inner joints first
      list.forEach((p, k) => { const q = fn(p, v), M = matrix(q, p.L, p.EI, p.EA), at = [0, 1, 2].map((d) => slot(k) + d).concat([0, 1, 2].map((d) => slot(k + 1) + d)); less += q.hidden; for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) A[at[r]][at[c]] += M[r][c]; if (k && p.point) for (const d of [0, 1]) A[slot(k) + d][slot(k) + d] -= extra(p.point, v); });
      const inner = (n - 1) * 3; less += squeeze(A, inner); addTo(K, b.ends[i], A.slice(inner).map((r) => Array.from(r.slice(inner))));
    });
    joints(b, K, extra, v); return less + squeeze(K, b.size);
  }
  function joints(b, K, extra, v) { b.m.nodes.forEach((p, i) => { for (const d of [0, 1, 2]) if (b.id[i][d] >= 0) { if (p.spring[d]) K[b.id[i][d]][b.id[i][d]] += p.spring[d]; if (d < 2 && b.mass) K[b.id[i][d]][b.id[i][d]] -= extra(b.mass[i], v); } }); }
  // the first few critical values, exact to about ten digits
  function values(b, fn, extra, first, how, limit) {
    const out = []; let lo = 0, hi = first; for (let k = 1; k <= how; k++) { while (count(b, fn, extra, hi) < k) { lo = hi; hi *= 2; if (hi > limit) return out; } let p = out.length ? out[out.length - 1] : lo, q = hi; if (count(b, fn, extra, p * (1 + 1e-9)) >= k) { out.push(p); continue; } for (let i = 0; i < 80 && q - p > 1e-11 * q; i++) { const c = (p + q) / 2; if (count(b, fn, extra, c) >= k) q = c; else p = c; } out.push((p + q) / 2); lo = q; } return out;
  }
  // shape of the bars at a critical value: every inner joint is kept, and the vector is found by inverse iteration
  function shape(b, fn, extra, v, pieces, order) {
    const parts = b.m.bars.map((x, i) => pieces(x, i, true)), start = []; let n = b.size; parts.forEach((l) => { start.push(n); n += (l.length - 1) * 3; }); const K = square(n), slots = parts.map((l, i) => l.map((_, k) => { const inner = (j) => [0, 1, 2].map((d) => [[start[i] + (j - 1) * 3 + d, 1]]); return [...(k ? inner(k) : b.ends[i].slice(0, 3)), ...(k + 1 < l.length ? inner(k + 1) : b.ends[i].slice(3))]; }));
    parts.forEach((l, i) => l.forEach((p, k) => { addTo(K, slots[i][k], matrix(fn(p, v), p.L, p.EI, p.EA)); if (k && p.point) for (const d of [0, 1]) { const j = slots[i][k][d][0][0]; K[j][j] -= extra(p.point, v); } })); joints(b, K, extra, v);
    const go = Core.factor(K.map((r) => Array.from(r))); let x = Array.from({ length: n }, (_, i) => Math.sin(1.7 * i + 0.6 + order * 0.9)); if (go) for (let k = 0; k < 4; k++) { const y = go(x), t = Math.max(...Array.from(y, Math.abs)); if (!(t > 0) || !Number.isFinite(t)) break; x = Array.from(y, (z) => z / t); }
    const read = (l) => l.reduce((t, [j, y]) => t + y * x[j], 0), bars = parts.map((l, i) => { let from = 0; return l.map((p, k) => { const [u0, v0, r0, u1, v1, r1] = slots[i][k].map(read), L = p.L, a = v0, c = r0, d = (3 * (v1 - v0) / L - 2 * r0 - r1) / L, e = (2 * (v0 - v1) / L + r0 + r1) / L / L, X = from; from += L; const cubic = [a - c * X + d * X * X - e * X ** 3, c - 2 * d * X + 3 * e * X * X, d - 3 * e * X, e], line = [u0 - (u1 - u0) / L * X, (u1 - u0) / L]; return { from: X, to: X + L, u: line, v: cubic }; }); });
    let big = 1e-30; bars.forEach((l) => l.forEach((p) => { for (const t of [0, 0.25, 0.5, 0.75, 1]) { const X = p.from + (p.to - p.from) * t; big = Math.max(big, Math.hypot(pval(p.u, X), pval(p.v, X))); } })); let sum = 0; bars.forEach((l) => l.forEach((p) => { sum += pval(p.v, p.to); })); const z = (sum < 0 ? -1 : 1) / big;
    return bars.map((l) => l.map((p) => ({ from: p.from, to: p.to, u: p.u.map((y) => y * z), v: p.v.map((y) => y * z) })));
  }
  const many = (m) => Math.max(2, Math.min(8, Math.floor(150 / m.bars.length)));

  // r: a solved structure. Every load is multiplied by the same factor until it buckles.
  function buckling(r, how = 3) {
    const m = r.model, n = many(m), level = (i, a, b) => { let v = 0, L = 0; for (const p of r.bars[i]) { const x = Math.max(a, p.from), y = Math.min(b, p.to); if (y > x) { for (const t of [0.5 - Math.sqrt(3) / 6, 0.5 + Math.sqrt(3) / 6]) v += pval(p.N, x + (y - x) * t) * (y - x) / 2; L += y - x; } } return L ? v / L : 0; }; // mean axial force of a stretch
    const even = r.bars.map((l) => { const v = l.flatMap((p) => [pval(p.N, p.from), pval(p.N, p.to)]); return Math.max(...v) - Math.min(...v) < 1e-9 * (1 + Math.abs(v[0])); }), pieces = (b, i, all) => { const k = all ? n : even[i] ? 1 : Math.max(8, Math.min(24, Math.floor(600 / m.bars.length))); return Array.from({ length: k }, (_, j) => ({ L: b.L / k, EI: b.EI, EA: b.EAreal, P: -level(i, b.L * j / k, b.L * (j + 1) / k) })); };
    let worst = 0; m.bars.forEach((b, i) => { worst = Math.max(worst, ...pieces(b, i).map((p) => p.P * b.L * b.L / b.EI)); }); if (!(worst > 1e-12)) return { values: [], shapes: [], exact: even.every(Boolean) };
    const b = build(m, pieces), fn = (p, v) => pressed(p.P * v, p.L, p.EI), none = () => 0, list = values(b, fn, none, 0.5 / worst, how, 5e3 / worst); return { values: list, shapes: list.map((v, k) => shape(b, fn, none, v, pieces, k)), exact: even.every(Boolean) };
  }
  // weights: kN/m on each bar and kN on each joint that move with the structure, on top of the bars' own mass (own: kN/m)
  function vibration(m, own, line, node, points, how = 4) {
    const n = many(m), pieces = (b, i, all) => { const w = (own[i] + line[i]) / G, cuts = [...new Set([0, 1, ...points[i].map((p) => p.at)])].sort((p, q) => p - q), out = []; for (let k = 0; k + 1 < cuts.length; k++) { const len = (cuts[k + 1] - cuts[k]) * b.L, q = all ? Math.max(1, Math.round(n * (cuts[k + 1] - cuts[k]))) : 1; if (len < 1e-9) continue; for (let j = 0; j < q; j++) out.push({ L: len / q, EI: b.EI, EA: b.EAreal, w: Math.max(w, 1e-9), point: j ? 0 : points[i].filter((p) => p.at === cuts[k] && p.at > 0).reduce((t, p) => t + p.p / G, 0) }); } return out; };
    const b = build(m, pieces); b.mass = node.map((p) => p / G); points.forEach((l, i) => l.forEach((p) => { if (p.at === 0) b.mass[m.bars[i].a] += p.p / G; if (p.at === 1) b.mass[m.bars[i].b] += p.p / G; }));
    const fn = (p, w) => shaken(w, p.w, p.L, p.EI, p.EA), extra = (mass, w) => mass * w * w, list = values(b, fn, extra, 0.5, how, 1e6); return { values: list.map((w) => w / 2 / Math.PI), shapes: list.map((w, k) => shape(b, fn, extra, w, pieces, k)) };
  }
  root.Modes = { buckling, vibration, pressed, shaken };
})(typeof module === 'object' && module.exports ? module.exports : window);
