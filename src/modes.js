// Buckling and vibration, in the plane and in space. Each piece of bar uses its exact functions of compression or frequency,
// not a mesh of cubic pieces, and the count of Wittrick and Williams says how many critical values lie below a given one, so none is missed.
(function (root) {
  'use strict';
  const { Core } = root.Core ? root : require('./core.js'), { pval } = Core, G = 9.81;
  // Bending of a piece in one plane, in units of EI/L³, EI/L² and EI/L, and how many critical values it hides with both ends fixed.
  function pressed(P, L, EI) { // P: compression, kN
    const q = P * L * L / EI; if (Math.abs(q) < 1e-7) return { a: 12 - 1.2 * q, a2: 12 - 1.2 * q, b: 6 - 0.1 * q, b2: 6 - 0.1 * q, s1: 4 - 2 * q / 15, s2: 2 + q / 30, hidden: 0 };
    const f = Math.sqrt(Math.abs(q)); let s1, s2, a, b, hidden = 0;
    if (q > 0) { const c = Math.cos(f), s = Math.sin(f), D = 2 - 2 * c - f * s; a = f ** 3 * s / D; b = f * f * (1 - c) / D; s1 = f * (s - f * c) / D; s2 = f * (f - s) / D; const u = f / 2, n = Math.floor(u / Math.PI), r = u - n * Math.PI; hidden = n + Math.max(0, n - 1) + (n >= 1 && (r >= Math.PI / 2 || Math.tan(u) > u) ? 1 : 0); } else { const k = Math.min(f, 300), c = Math.cosh(k), s = Math.sinh(k), D = 2 - 2 * c + k * s; a = k ** 3 * s / D; b = k * k * (c - 1) / D; s1 = k * (k * c - s) / D; s2 = k * (s - k) / D; }
    return { a, a2: a, b, b2: b, s1, s2, hidden };
  }
  function shaken(w, mass, L, EI) { // w: rad/s, mass: t/m
    const B = L * Math.sqrt(w * Math.sqrt(mass / EI)); if (B < 0.05) { const m = B ** 4; return { a: 12 - 13 * m / 35, a2: 12 + 9 * m / 70, b: 6 - 11 * m / 210, b2: 6 + 13 * m / 420, s1: 4 - m / 105, s2: 2 + m / 140, hidden: 0 }; }
    const c = Math.cos(B), s = Math.sin(B), C = Math.cosh(B), S = Math.sinh(B), D = 1 - c * C, i = Math.floor(B / Math.PI); return { a: B ** 3 * (s * C + c * S) / D, a2: B ** 3 * (s + S) / D, b: B * B * s * S / D, b2: B * B * (C - c) / D, s1: B * (s * C - c * S) / D, s2: B * (S - s) / D, hidden: i - (1 - (i % 2 ? -1 : 1) * Math.sign(D)) / 2 };
  }
  // With shear deformation (Timoshenko) the same comes from the exponential of the equations of the bar:
  // v' = (θ − H/GA) / (1 − P/GA), θ' = M/EI, M' = H − P v' − (rotary inertia) θ, H' = mass ω² v
  const times = (A, B) => { const C = new Float64Array(16); for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { const x = A[i * 4 + k]; if (x) for (let j = 0; j < 4; j++) C[i * 4 + j] += x * B[k * 4 + j]; } return C; };
  function sheared(P, mu, r, L, EI, GA) { // mu = mass ω² L⁴/EI, r = mass ω² L²/EA
    const p = P * L * L / EI, g = EI / (GA * L * L), d = 1 / (1 - P / GA), A = Float64Array.from([0, d, 0, -g * d, 0, 0, 1, 0, 0, -p * d - r, 0, 1 + p * g * d, mu, 0, 0, 0]); let n = 0, big = Math.max(...A.map(Math.abs)); while (big > 0.25) { big /= 2; n++; } const S = A.map((x) => x / 2 ** n);
    let E = Float64Array.from([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), T = E; for (let k = 1; k < 13; k++) { T = times(T, S).map((x) => x / k); E = E.map((x, i) => x + T[i]); } for (let k = 0; k < n; k++) E = times(E, E);
    const [e02, e03, e12, e13] = [E[2], E[3], E[6], E[7]], D = e02 * e13 - e03 * e12, inv = (x, y) => [(e13 * x - e03 * y) / D, (-e12 * x + e02 * y) / D], end = (v0, t0, v1, t1) => { const [m, h] = inv(v1 - E[0] * v0 - E[1] * t0, t1 - E[4] * v0 - E[5] * t0); return [h, -m]; }; // force and moment at a
    const k1 = end(1, 0, 0, 0), k2 = end(0, 1, 0, 0), k3 = end(0, 0, 1, 0), k4 = end(0, 0, 0, 1), first = 1 / (1 / 500.5 + g / 9.87 + (r && mu ? r / mu / 9.87 : 0)); return { a: k1[0], b: k2[0], a2: -k3[0], b2: k4[0], s1: k2[1], s2: k4[1], hidden: (p > 0 && p > 39.4 / (1 + 39.4 * g) ? 1 : 0) + (mu > first ? 1 : 0) };
  }
  const plane = (P, w, mass = 0, L, EI, GA, EA) => (GA < Infinity ? sheared(P, mass * w * w * L ** 4 / EI, mass * w * w * L * L / EA, L, EI, GA) : w ? shaken(w, mass, L, EI) : pressed(P, L, EI));
  // stiffness of a piece, own axes, only the movements in use; returns [matrix, hidden]
  function piece(p, P, w, own) {
    const { L, EI, EI2, GJ, EA } = p, K = square(own.length * 2), n = own.length, at = (d, e) => own.indexOf(d) + e * n, add = (i, j, v) => { K[i][j] += v; if (i !== j) K[j][i] += v; }; let hidden = 0;
    const g = w ? L * w * Math.sqrt(p.w / EA) : 0, x = EA / L, k = g < 1e-4 ? 1 - g * g / 3 : g / Math.tan(g), k2 = g < 1e-4 ? 1 + g * g / 6 : g / Math.sin(g); hidden += Math.floor(g / Math.PI); add(at(0, 0), at(0, 0), x * k); add(at(0, 1), at(0, 1), x * k); add(at(0, 0), at(0, 1), -x * k2);
    const bend = (E, GA, v, r, z) => { const q = plane(P, w, p.w, L, E, GA, EA), a = E / L ** 3, b = E / L ** 2 * z, c = E / L, [v0, r0, v1, r1] = [at(v, 0), at(r, 0), at(v, 1), at(r, 1)]; hidden += q.hidden; add(v0, v0, q.a * a); add(v1, v1, q.a * a); add(v0, v1, -q.a2 * a); add(v0, r0, q.b * b); add(v1, r1, -q.b * b); add(v0, r1, q.b2 * b); add(v1, r0, -q.b2 * b); add(r0, r0, q.s1 * c); add(r1, r1, q.s1 * c); add(r0, r1, q.s2 * c); };
    bend(EI, p.GA, 1, 5, 1); if (n > 3) { bend(EI2, p.GA2, 2, 4, -1); const t = GJ / L; add(at(3, 0), at(3, 0), t); add(at(3, 1), at(3, 1), t); add(at(3, 0), at(3, 1), -t); } return [K, hidden];
  }
  const square = (n) => Array.from({ length: n }, () => new Float64Array(n));
  // eliminates the first `n` unknowns of a symmetric matrix in place and counts its negative pivots
  function squeeze(A, n) { const N = A.length; let less = 0; for (let k = 0; k < n; k++) { let p = A[k][k]; if (p === 0) p = 1e-300; if (p < 0) less++; const r = A[k]; for (let i = k + 1; i < N; i++) { const v = A[i][k]; if (!v) continue; const f = v / p, t = A[i]; for (let j = k + 1; j < N; j++) t[j] -= f * r[j]; } } return less; }

  function build(m, pieces, ghosts = []) {
    const { comps, three } = m, own = comps, turning = three ? [3, 4, 5] : [5], parts = m.bars.map((b, i) => pieces(b, i)); let size = 0; // numbering of the joints: movements along the axes of the support, and the turns of each hinged end apart
    const tied = Core.tiedIn(m), id = m.nodes.map((p, i) => comps.map((c, k) => (p.hold[k] || tied.has(i * 6 + k) || (c > 2 && !p.rigid && !p.spring[k]) ? [] : [[size++, 1]]))); (m.floors || []).forEach((f) => { const at = f.free.map(() => size++); for (const t of f.ties) if (t.k < 3 || m.nodes[t.i].rigid || m.nodes[t.i].spring[t.k]) id[t.i][t.k] = at.flatMap((a, j) => { const v = f.move(t, f.free[j]); return Math.abs(v) > 1e-14 ? [[a, v]] : []; }); }); // id: the unknowns behind each movement of a joint, several in a rigid floor
    const hinge = m.bars.map((b) => b.hinge.map((h) => (h ? turning.map((d) => (d === 3 ? -1 : size++)) : null)));
    const ends = m.bars.map((b, i) => [0, 1].flatMap((e) => { const j = e ? b.b : b.a, p = m.nodes[j], ax = [b.ex, b.ey, b.ez]; return own.map((d) => { if (d > 2 && hinge[i][e]) { const k = hinge[i][e][turning.indexOf(d)]; return k < 0 ? [] : [[k, 1]]; } const l = []; comps.forEach((c, k) => { if (c > 2 !== d > 2 || !id[j][k].length) return; const u = ax[d % 3], v = p.e[c % 3], x = u[0] * v[0] + u[1] * v[1] + u[2] * v[2]; if (Math.abs(x) > 1e-14) for (const [n, y] of id[j][k]) l.push([n, x * y]); }); return l; }); }));
    parts.forEach((l, i) => { if (three && (m.bars[i].hinge[0] || m.bars[i].hinge[1])) l.forEach((p) => { p.GJ = 0; }); }); return { m, own, parts, size, id, ends, ghosts: ghosts.map((g) => { const l = []; m.nodes.forEach((p, i) => comps.forEach((c, k) => { if (!id[i][k].length) return; const e = p.e[c % 3]; let x = 0; comps.forEach((c2, q) => { if (c2 > 2 === c > 2) x += g.move[i][q] * e[c2 % 3]; }); if (Math.abs(x) > 1e-12) for (const [n, y] of id[i][k]) l.push([n, x * y]); })); const s = Math.hypot(...l.map((v) => v[1])); return l.map(([k, x]) => [k, x / s]); }) };
  }
  const addTo = (K, ends, k) => { const n = ends.length; for (let i = 0; i < n; i++) if (ends[i].length) for (let j = 0; j < n; j++) if (k[i][j]) for (const [p, x] of ends[i]) for (const [q, y] of ends[j]) K[p][q] += x * k[i][j] * y; };
  const moving = (own) => own.flatMap((d, k) => (d < 3 ? [k] : []));
  // how many critical values are below v
  function count(b, fn, extra, v) {
    const K = square(b.size), nc = b.own.length, free = moving(b.own); let less = 0;
    b.parts.forEach((list, i) => {
      const n = list.length, known = new Map(), get = (p) => { const k = `${p.L},${p.P},${p.w}`; if (!known.has(k)) known.set(k, fn(p, v, b.own)); return known.get(k); }; if (n === 1) { const [M, h] = get(list[0]); less += h; addTo(K, b.ends[i], M); return; }
      const A = square((n + 1) * nc), slot = (k) => (k === 0 ? (n - 1) * nc : k === n ? n * nc : (k - 1) * nc); // inner joints first
      list.forEach((p, k) => { const [M, h] = get(p), s = [slot(k), slot(k + 1)]; less += h; for (let r = 0; r < 2 * nc; r++) for (let c = 0; c < 2 * nc; c++) A[s[r < nc ? 0 : 1] + r % nc][s[c < nc ? 0 : 1] + c % nc] += M[r][c]; if (p.GJ === 0 && k && nc > 3) A[slot(k) + 3][slot(k) + 3] += 1; if (k && p.point) for (const d of free) A[slot(k) + d][slot(k) + d] -= extra(p.point, v); });
      const inner = (n - 1) * nc; less += squeeze(A, inner); addTo(K, b.ends[i], A.slice(inner).map((r) => r.slice(inner)));
    });
    joints(b, K, extra, v); return less + squeeze(K, b.size);
  }
  function joints(b, K, extra, v) { b.m.nodes.forEach((p, i) => b.own.forEach((d, k) => { const v2 = (p.spring[k] || 0) - (d < 3 && b.mass ? extra(b.mass[i], v) : 0); if (v2) for (const [j, x] of b.id[i][k]) for (const [q, y] of b.id[i][k]) K[j][q] += v2 * x * y; })); let top = 1; for (let i = 0; i < b.size; i++) top = Math.max(top, Math.abs(K[i][i])); for (const g of b.ghosts) for (const [p, x] of g) for (const [q, y] of g) K[p][q] += top * 1e-3 * x * y; }
  // the first few critical values
  function values(b, fn, extra, first, how, limit) {
    const out = []; let lo = 0, hi = first; for (let k = 1; k <= how; k++) { while (count(b, fn, extra, hi) < k) { lo = hi; hi *= 2; if (hi > limit) return out; } let p = out.length ? out[out.length - 1] : lo, q = hi; if (count(b, fn, extra, p * (1 + 1e-9)) >= k) { out.push(p); continue; } for (let i = 0; i < 80 && q - p > 1e-11 * q; i++) { const c = (p + q) / 2; if (count(b, fn, extra, c) >= k) q = c; else p = c; } out.push((p + q) / 2); lo = q; } return out;
  }
  // shape of the bars at a critical value: every inner joint is kept, and the vector is found by inverse iteration
  function shape(b, fn, extra, v, pieces, order) {
    const nc = b.own.length, free = moving(b.own), parts = b.m.bars.map((x, i) => { const l = pieces(x, i, true); if (nc > 3 && (x.hinge[0] || x.hinge[1])) l.forEach((p) => { p.GJ = 0; }); return l; }), start = []; let n = b.size; parts.forEach((l) => { start.push(n); n += (l.length - 1) * nc; }); const K = square(n), slots = parts.map((l, i) => l.map((_, k) => { const inner = (j) => b.own.map((_, d) => [[start[i] + (j - 1) * nc + d, 1]]); return [...(k ? inner(k) : b.ends[i].slice(0, nc)), ...(k + 1 < l.length ? inner(k + 1) : b.ends[i].slice(nc))]; }));
    parts.forEach((l, i) => l.forEach((p, k) => { addTo(K, slots[i][k], fn(p, v, b.own)[0]); if (k && p.GJ === 0 && nc > 3) { const j = slots[i][k][3][0][0]; K[j][j] += 1; } if (k && p.point) for (const d of free) { const j = slots[i][k][d][0][0]; K[j][j] -= extra(p.point, v); } })); joints(b, K, extra, v);
    const go = Core.factor(K); let x = Array.from({ length: n }, (_, i) => Math.sin(1.7 * i + 0.6 + order * 0.9)); if (go) for (let k = 0; k < 4; k++) { const y = go(x), t = Math.max(...Array.from(y, Math.abs)); if (!(t > 0) || !Number.isFinite(t)) break; x = Array.from(y, (z) => z / t); }
    const read = (l) => l.reduce((t, [j, y]) => t + y * x[j], 0), cubic = (v0, r0, v1, r1, L, X) => { const d = (3 * (v1 - v0) / L - 2 * r0 - r1) / L, e = (2 * (v0 - v1) / L + r0 + r1) / L / L; return [v0 - r0 * X + d * X * X - e * X ** 3, r0 - 2 * d * X + 3 * e * X * X, d - 3 * e * X, e]; };
    const bars = parts.map((l, i) => { let from = 0; return l.map((p, k) => { const q = slots[i][k].map(read), L = p.L, X = from, g = (d, e) => q[b.own.indexOf(d) + e * nc]; from += L; const o = { from: X, to: X + L, u: [g(0, 0) - (g(0, 1) - g(0, 0)) / L * X, (g(0, 1) - g(0, 0)) / L], v: cubic(g(1, 0), g(5, 0), g(1, 1), g(5, 1), L, X) }; if (nc > 3) o.w = cubic(g(2, 0), -g(4, 0), g(2, 1), -g(4, 1), L, X); return o; }); });
    let big = 1e-30, sum = 0; bars.forEach((l) => l.forEach((p) => { for (const t of [0, 0.25, 0.5, 0.75, 1]) { const X = p.from + (p.to - p.from) * t; big = Math.max(big, Math.hypot(pval(p.u, X), pval(p.v, X), p.w ? pval(p.w, X) : 0)); } sum += pval(p.v, p.to); })); const z = (sum < 0 ? -1 : 1) / big, by = (y) => y * z;
    return bars.map((l) => l.map((p) => ({ from: p.from, to: p.to, u: p.u.map(by), v: p.v.map(by), ...(p.w ? { w: p.w.map(by) } : {}) })));
  }
  const many = (m) => Math.max(m.bars.length > 90 ? 1 : 2, Math.min(8, Math.floor(150 / m.bars.length))), stuff = (b) => ({ EI: b.EI, EA: b.EAreal, EI2: b.EI2, GJ: b.GJ, GA: b.GA, GA2: b.GA2 }), soft = (m) => m.bars.some((b) => b.GA < Infinity);

  // r: a solved structure. Every load is multiplied by the same factor until it buckles.
  function buckling(r, how = 3) {
    const m = r.model, n = many(m), level = (i, a, b) => { let v = 0, L = 0; for (const p of r.bars[i]) { const x = Math.max(a, p.from), y = Math.min(b, p.to); if (y > x) { for (const t of [0.5 - Math.sqrt(3) / 6, 0.5 + Math.sqrt(3) / 6]) v += pval(p.N, x + (y - x) * t) * (y - x) / 2; L += y - x; } } return L ? v / L : 0; }; // mean axial force of a stretch
    const even = r.bars.map((l) => { const v = l.flatMap((p) => [pval(p.N, p.from), pval(p.N, p.to)]); return Math.max(...v) - Math.min(...v) < 1e-9 * (1 + Math.abs(v[0])); }), least = soft(m) ? 4 : 1, pieces = (b, i, all) => { const k = all ? n : even[i] ? least : Math.max(8, Math.min(24, Math.floor(600 / m.bars.length))); return Array.from({ length: k }, (_, j) => ({ ...stuff(b), L: b.L / k, P: even[i] ? -level(i, 0, b.L) : -level(i, b.L * j / k, b.L * (j + 1) / k) })); };
    let worst = 0; m.bars.forEach((b, i) => { worst = Math.max(worst, ...pieces(b, i).map((p) => p.P * b.L * b.L / Math.min(b.EI, b.EI2))); }); if (!(worst > 1e-12)) return { values: [], shapes: [], exact: even.every(Boolean) };
    const b = build(m, pieces, r.ghosts), fn = (p, v, own) => piece(p, p.P * v, 0, own), none = () => 0, list = values(b, fn, none, 0.5 / worst, how, 5e3 / worst); return { values: list, shapes: list.map((v, k) => shape(b, fn, none, v, pieces, k)), exact: even.every(Boolean) };
  }
  // weights: kN/m on each bar and kN on each joint that move with the structure, on top of the bars' own mass (own: kN/m)
  function vibration(m, own, line, node, points, how = 4, ghosts = []) {
    const n = many(m), least = soft(m) ? 4 : 1, pieces = (b, i, all) => { const w = (own[i] + line[i]) / G, cuts = [...new Set([0, 1, ...points[i].map((p) => p.at)])].sort((p, q) => p - q), out = []; for (let k = 0; k + 1 < cuts.length; k++) { const len = (cuts[k + 1] - cuts[k]) * b.L, q = all ? Math.max(1, Math.round(n * (cuts[k + 1] - cuts[k]))) : least; if (len < 1e-9) continue; for (let j = 0; j < q; j++) out.push({ ...stuff(b), L: len / q, w: Math.max(w, 1e-9), point: j ? 0 : points[i].filter((p) => p.at === cuts[k] && p.at > 0).reduce((t, p) => t + p.p / G, 0) }); } return out; };
    const b = build(m, pieces, ghosts); b.mass = node.map((p) => p / G); points.forEach((l, i) => l.forEach((p) => { if (p.at === 0) b.mass[m.bars[i].a] += p.p / G; if (p.at === 1) b.mass[m.bars[i].b] += p.p / G; }));
    const fn = (p, w, o) => piece(p, 0, w, o), extra = (mass, w) => mass * w * w, list = values(b, fn, extra, 0.5, how, 1e6); return { values: list.map((w) => w / 2 / Math.PI), shapes: list.map((w, k) => shape(b, fn, extra, w, pieces, k)) };
  }
  root.Modes = { buckling, vibration };
})(typeof module === 'object' && module.exports ? module.exports : window);
