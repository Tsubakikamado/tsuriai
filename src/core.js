// Bar structures in the plane or in space, solved exactly and in two ways that share no equations:
//   forces()    the force method, with the unit loads of virtual work, as it is done by hand
//   stiffness() the direct stiffness method, as programs do it
// Units: metres and kN. Y is up. In the plane, loads and forces are positive to the right and up, moments anticlockwise.
// Inside a bar: x runs from a to b, y is the strong direction of the section and z = x × y.
//   N pulls; V and M bend it in the x-y plane, M positive when the face at −y is stretched; V2 and M2 do the same in x-z; T twists it.
(function (root) {
  'use strict';

  // ---- polynomials: [c0, c1, c2…] in x, the distance from end a ----
  const pval = (p, x) => { let v = 0; for (let i = p.length - 1; i >= 0; i--) v = v * x + p[i]; return v; };
  const padd = (a, b, k = 1) => { const n = Math.max(a.length, b.length), o = new Array(n); for (let i = 0; i < n; i++) o[i] = (a[i] || 0) + k * (b[i] || 0); return o; };
  const pmul = (a, b) => { const o = new Array(a.length + b.length - 1).fill(0); a.forEach((x, i) => b.forEach((y, j) => { o[i + j] += x * y; })); return o; };
  const pint = (p) => [0, ...p.map((c, i) => c / (i + 1))];
  const area = (p, a, b) => { const q = pint(p); return pval(q, b) - pval(q, a); };
  // where a polynomial of degree 1 or 2 is zero, strictly between a and b
  function zeros(p, a, b) {
    if (p.length > 3 && p.slice(3).some(Boolean)) { // higher degrees, from second order: look for changes of sign between the zeros of the derivative
      const e = (b - a) * 1e-9, turns = [a, ...zeros(p.slice(1).map((c, i) => c * (i + 1)), a, b), b], out = []; for (let i = 0; i + 1 < turns.length; i++) { let l = turns[i], r = turns[i + 1], fl = pval(p, l); if (fl * pval(p, r) >= 0) continue; for (let k = 0; k < 60 && r - l > 1e-13 * b; k++) { const q = (l + r) / 2, f = pval(p, q); if (f * fl > 0) { l = q; fl = f; } else r = q; } const x = (l + r) / 2; if (x > a + e && x < b - e) out.push(x); } return out;
    }
    const [c = 0, m = 0, k = 0] = p, size = Math.max(Math.abs(c), Math.abs(m * b), Math.abs(k * b * b), 1e-300);
    let r = [];
    if (Math.abs(k * b * b) > 1e-11 * size) { const d = m * m - 4 * k * c; if (d >= 0) { const s = Math.sqrt(d), q = -(m + (m < 0 ? -s : s)) / 2; r = q === 0 ? [0] : [q / k, c / q]; } } else if (Math.abs(m * b) > 1e-11 * size) r = [-c / m];
    const e = (b - a) * 1e-9; return r.filter((x) => x > a + e && x < b - e).sort((x, y) => x - y);
  }

  // ---- linear systems, dense ----
  function factor(A, weak) { // LU with row changes; weak: smallest pivot allowed against the largest
    const n = A.length, M = A.map((r) => Float64Array.from(r)), order = Array.from({ length: n }, (_, i) => i); let top = 0;
    for (let k = 0; k < n; k++) { let p = k; for (let i = k + 1; i < n; i++) if (Math.abs(M[i][k]) > Math.abs(M[p][k])) p = i; const v = Math.abs(M[p][k]); top = Math.max(top, v); if (!(v > (weak ? weak * top : 0))) return null; if (p !== k) { [M[p], M[k]] = [M[k], M[p]]; [order[p], order[k]] = [order[k], order[p]]; } const r0 = M[k]; for (let i = k + 1; i < n; i++) { const r = M[i]; if (!r[k]) continue; const f = r[k] /= r0[k]; for (let j = k + 1; j < n; j++) r[j] -= f * r0[j]; } }
    const once = (b) => { const x = new Float64Array(n); for (let i = 0; i < n; i++) { let v = b[order[i]]; const r = M[i]; for (let j = 0; j < i; j++) v -= r[j] * x[j]; x[i] = v; } for (let i = n - 1; i >= 0; i--) { let v = x[i]; const r = M[i]; for (let j = i + 1; j < n; j++) v -= r[j] * x[j]; x[i] = v / r[i]; } return x; };
    return (b) => { const x = once(b), left = new Float64Array(n); for (let i = 0; i < n; i++) { let r = b[i]; const a = A[i]; for (let j = 0; j < n; j++) r -= a[j] * x[j]; left[i] = r; } const d = once(left); for (let i = 0; i < n; i++) x[i] += d[i]; return x; }; // once more on what is left over: it brings the error down to the last digits
  }

  // ---- space ----
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], RAD = Math.PI / 180, UP = [0, 1, 0];
  // own axes of a bar. In space y points up (or away from X in a column) and turns by `beta` degrees around the bar
  function axes(p, q, beta = 0, plane = false) {
    const d = [q.x - p.x, q.y - p.y, (q.z || 0) - (p.z || 0)], L = Math.hypot(...d), x = d.map((v) => v / L); let z = [0, 0, 1]; if (!plane && Math.hypot(x[0], x[2]) > 1e-9) { z = cross(x, UP); const l = Math.hypot(...z); z = z.map((v) => v / l); } let y = cross(z, x);
    if (beta) { const c = Math.cos(beta * RAD), s = Math.sin(beta * RAD), y2 = y.map((v, i) => c * v + s * z[i]); z = z.map((v, i) => c * v - s * y[i]); y = y2; } return { L, x, y, z };
  }

  const SUPPORTS = { free: [0, 0, 0], roller: [0, 1, 0], pin: [1, 1, 0], guide: [0, 1, 1], fixed: [1, 1, 1], rollx: [1, 0, 0], guidex: [1, 0, 1], turn: [0, 0, 1] }; // plane: along, across, turning
  const PLANE = [0, 1, 5], SPACE = [0, 1, 2, 3, 4, 5], KEYS2 = ['N', 'V', 'M'], KEYS3 = ['N', 'V', 'M', 'T', 'V2', 'M2']; // movements of a joint: x, y, z and the turns around them

  // Puts the drawing into numbers. s: { dim, nodes: [{ x, y, z, hold, angle, hinge, load, spring, give }], bars: [{ a, b, hingeA, hingeB, beta, E, A, I, …, loads }] }
  // hold, load, spring and give have one number for each movement: 3 in the plane, 6 in space. In the plane `support` may give the name instead of `hold`, and fx, fy, m the load.
  // loads of a bar: { kind: 'line', dir, q1, q2 } | { kind: 'point', dir, p, at } | { kind: 'moment', axis, m, at } | { kind: 'heat', mean, diff } | { kind: 'pre', n, m }; at: 0…1
  // 'pre' is a prestressing tendon: n (kN, negative) and m (kN·m, a polynomial in x) are what it does to the section on its own. The answer holds what the structure adds to that.
  // stiffAxis: leave out the shortening of the bars that bend. shear: count the shear deformation (Timoshenko)
  function prepare(s, { stiffAxis = false, shear = false } = {}) {
    const three = s.dim === 3, comps = three ? SPACE : PLANE, nc = comps.length; if (stiffAxis && (s.nodes.some((n) => n.give && n.give.some(Boolean)) || s.bars.some((b) => b.loads.some((l) => /heat|pre/.test(l.kind))))) stiffAxis = false; // stretching is what these are about
    const nodes = s.nodes.map((n, i) => { const hold = (n.hold || SUPPORTS[n.support] || SUPPORTS.free).map((v) => (v ? 1 : 0)), a = (n.angle || 0) * RAD, e = [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]]; return { i, x: n.x, y: n.y, z: n.z || 0, hold, spring: hold.map((h, d) => (h ? 0 : (n.spring && n.spring[d]) || 0)), give: hold.map((h, d) => (h ? (n.give && n.give[d]) || 0 : 0)), t: [e[0][0], e[0][1]], w: [e[1][0], e[1][1]], e, load: n.load ? n.load.slice() : three ? comps.map(() => 0) : [n.fx || 0, n.fy || 0, n.m || 0], rigid: false }; });
    const bars = s.bars.map((b, i) => {
      const p = nodes[b.a], q = nodes[b.b], { L, x, y, z } = axes(p, q, three ? b.beta : 0, !three), hinge = [!!(b.hingeA || s.nodes[b.a].hinge), !!(b.hingeB || s.nodes[b.b].hinge)]; if (!hinge[0]) p.rigid = true; if (!hinge[1]) q.rigid = true;
      const lines = [], points = [], turns = []; let e0 = 0, k0 = 0, slope = 0; // e0, k0: stretch and curvature (a polynomial, or 0) the bar would take on its own when heated or prestressed; g0: the same with the shear strain of a sloping tendon
      const way = { down: [0, -1, 0], snow: [0, -1, 0], right: [1, 0, 0], front: [0, 0, 1], across: y.map((v) => -v), side: z }, own = (g, k) => [k * dot(g, x), k * dot(g, y), k * dot(g, z)], round = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
      for (const l of b.loads || []) {
        if (l.kind === 'heat') { e0 += b.alpha * l.mean; if (l.diff) k0 = padd(k0 || [0], [b.alpha * l.diff / b.h]); } else if (l.kind === 'pre') { e0 += l.n / (b.E * b.A * 1e2); k0 = padd(k0 || [0], l.m, 1 / (b.E * b.I * 1e-2)); slope = padd(slope || [0], l.m.slice(1).map((v, j) => v * (j + 1))); } else if (l.kind === 'moment') { const g = round[l.axis || 'z']; turns.push({ x: l.at * L, m: l.m * dot(g, z), m2: -l.m * dot(g, y), t: l.m * dot(g, x) }); }
        else if (l.kind === 'point') { const [u, v, w] = own(way[l.dir], l.p); points.push({ x: l.at * L, u, v, w }); }
        else { const f = l.dir === 'snow' ? Math.hypot(x[0], x[2]) : 1, [u1, v1, w1] = own(way[l.dir], l.q1 * f), [u2, v2, w2] = own(way[l.dir], l.q2 * f); lines.push({ u1, u2, v1, v2, w1, w2 }); }
      }
      const EA = b.E * b.A * 1e2, onlyPulls = hinge[0] && hinge[1], G = b.G || b.E / 2.6; // GPa·cm² → kN, GPa·cm⁴ → kN·m²
      const up3 = Math.abs(x[1]), bed = b.ground > 0 ? { ground: b.ground, ...(three && up3 > 0.5 ? { ground2: b.ground } : {}), ...(!three && up3 > 0.5 ? { ground2: b.ground } : {}) } : {}; return { i, ...bed, ...(b.only ? { only: true } : {}), ...(b.drop ? { drop: b.drop, ...(b.ring ? { ring: b.ring } : {}) } : {}), a: b.a, b: b.b, L, c: x[0], s: x[1], ex: x, ey: y, ez: z, hinge, lines, points, turns, e0, k0, g0: slope && shear && b.As ? slope.map((v) => v / (G * b.As * 1e2)) : 0, E: b.E * 1e3, h: b.h || 0, wide: b.wide || 0, EI: b.E * b.I * 1e-2, EI2: three ? b.E * (b.I2 || b.I) * 1e-2 : Infinity, GJ: three ? G * (b.J || b.I * 1e-3) * 1e-2 : Infinity, GA: shear && b.As ? G * b.As * 1e2 : Infinity, GA2: shear && b.As2 ? G * b.As2 * 1e2 : Infinity, EA: stiffAxis && !onlyPulls ? EA * 1e5 : EA, EAreal: EA, onlyPulls };
    });
    for (const n of nodes) n.turns = n.rigid || comps.some((c, k) => c > 2 && (n.hold[k] || n.spring[k] > 0 || n.load[k])); // a joint where every bar is hinged has no rotation of its own
    return { nodes, bars, three, comps, nc, keys: three ? KEYS3 : KEYS2, floors: (s.floors || []).map((y) => floor(nodes, y, three)).filter(Boolean) };
  }

  // A rigid floor: all the joints at one level move across like a single body (two shifts and a turn about the vertical; in the plane, one shift).
  // Its movement is q = [x, z, turn · reach]; a joint of it moves row·q in each of its tied directions `ties`. Joints on sloping supports stay out.
  function floor(nodes, y, three) {
    const on = nodes.filter((n) => Math.abs(n.y - y) < 1e-6 && !(Math.abs(n.e[0][1]) > 1e-12 && (n.hold.some(Boolean) || n.spring.some(Boolean)))); if (on.length < 2) return null;
    const mean = (k) => on.reduce((t, n) => t + n[k], 0) / on.length, cx = mean('x'), cz = mean('z'), reach = three ? Math.max(1e-6, ...on.map((n) => Math.hypot(n.x - cx, n.z - cz))) : 1, size = three ? 3 : 1, dot3 = (a, b) => a.reduce((t, v, i) => t + v * b[i], 0);
    const ties = on.flatMap((n) => (three ? [{ i: n.i, k: 0, row: [1, 0, (n.z - cz) / reach] }, { i: n.i, k: 2, row: [0, 1, -(n.x - cx) / reach] }, { i: n.i, k: 4, row: [0, 0, 1 / reach] }] : [{ i: n.i, k: 0, row: [1] }]));
    const basis = []; for (const t of ties) if (nodes[t.i].hold[t.k]) { const l0 = Math.hypot(...t.row), v = t.row.slice(); for (let r = 0; r < 2; r++) for (const e of basis) { const d = dot3(v, e); v.forEach((_, i) => { v[i] -= d * e[i]; }); } const l = Math.hypot(...v); if (l > 1e-9 * l0) { t.grip = basis.length; basis.push(v.map((x) => x / l)); } else t.own = true; } // own: a support the floor no longer needs; it only takes what its joint brings
    const grips = ties.filter((t) => t.grip !== undefined), free = []; for (let j = 0; j < size && basis.length + free.length < size; j++) { const v = Array.from({ length: size }, (_, i) => (i === j ? 1 : 0)); for (let r = 0; r < 2; r++) for (const e of [...basis, ...free]) { const d = dot3(v, e); v.forEach((_, i) => { v[i] -= d * e[i]; }); } const l = Math.hypot(...v); if (l > 1e-6) free.push(v.map((x) => x / l)); }
    // where the supports leave the floor when they are moved, and what they take of a push on it
    const settled = (nodes) => { const q = new Array(size).fill(0); grips.forEach((t, j) => { const c = (nodes[t.i].give[t.k] - dot3(t.row, q)) / dot3(t.row, basis[j]); basis[j].forEach((v, i) => { q[i] += c * v; }); }); return q; };
    const taken = (push) => { const out = [], left = push.slice(); for (let j = grips.length - 1; j >= 0; j--) { const v = dot3(left, basis[j]) / dot3(grips[j].row, basis[j]); out[j] = v; grips[j].row.forEach((x, i) => { left[i] -= v * x; }); } return out; };
    return { y, nodes: on.map((n) => n.i), ties, grips, free, size, reach, settled, taken, x: cx, z: cz, move: (t, q) => dot3(t.row, q) };
  }
  const tiedIn = (m) => { const o = new Set(); (m.floors || []).forEach((f) => f.ties.forEach((t) => o.add(t.i * 6 + t.k))); return o; };

  // The forces along a bar resting on two simple supports with its loads, piece by piece.
  function resting(bar, three = false) {
    const { L, lines, points, turns } = bar, cuts = [...new Set([0, L, ...points.map((p) => p.x), ...turns.map((t) => t.x)])].sort((a, b) => a - b).filter((x, i, l) => !i || x - l[i - 1] > 1e-9 * L);
    const bend = (a, b, one, m) => { let R = 0, w = [0]; for (const q of lines) { R -= L * (2 * q[a] + q[b]) / 6; w = padd(w, [q[a], (q[b] - q[a]) / L]); } for (const p of points) R -= p[one] * (L - p.x) / L; for (const t of turns) R += t[m] / L; const V0 = padd([R], pint(w)); return (mid) => { let V = V0, M = pint(V0); for (const p of points) if (p.x < mid) { V = padd(V, [p[one]]); M = padd(M, [-p[one] * p.x, p[one]]); } for (const t of turns) if (t.x < mid) M = padd(M, [-t[m]]); return [V, M]; }; };
    const strong = bend('v1', 'v2', 'v', 'm'), weak = three && bend('w1', 'w2', 'w', 'm2'); let u = [0]; for (const q of lines) u = padd(u, [q.u1, (q.u2 - q.u1) / L]); const pu = pint(u), end = pval(pu, L), pieces = [];
    for (let i = 0; i + 1 < cuts.length; i++) { const mid = (cuts[i] + cuts[i + 1]) / 2, [V, M] = strong(mid); let N = padd([end], pu, -1); for (const p of points) if (p.x > mid) N = padd(N, [p.u]); const o = { from: cuts[i], to: cuts[i + 1], N, V, M }; if (three) { [o.V2, o.M2] = weak(mid); o.T = [turns.reduce((s, t) => s + (t.x > mid ? t.t : 0) - (bar.hinge[0] ? t.t : 0), 0)]; } pieces.push(o); }
    return pieces;
  }
  const still = (p, three) => (three ? { from: p.from, to: p.to, N: [0], V: [0], M: [0], T: [0], V2: [0], M2: [0] } : { from: p.from, to: p.to, N: [0], V: [0], M: [0] });
  // adds the effect of N and T at end b and of the moments at both ends
  const withEnds = (pieces, L, N, Ma, Mb, T = 0, Pa = 0, Pb = 0) => pieces.map((p) => { const o = { from: p.from, to: p.to, N: padd(p.N, [N]), V: padd(p.V, [(Mb - Ma) / L]), M: padd(p.M, [Ma, (Mb - Ma) / L]) }; if (p.T) { o.T = padd(p.T, [T]); o.V2 = padd(p.V2, [(Pb - Pa) / L]); o.M2 = padd(p.M2, [Pa, (Pb - Pa) / L]); } return o; });

  // ---- equilibrium: one row per force balance, one column per unknown ----
  function balance(m) {
    const row = [], { comps, three } = m; let rows = 0; for (const n of m.nodes) row.push(comps.map((c) => (c < 3 || n.turns ? rows++ : -1)));
    const span = Math.max(1e-9, ...m.bars.map((b) => b.L)), unknowns = [], size = [], decks = (m.floors || []).map((f) => { const at = rows; rows += f.size; return at; }); (m.floors || []).forEach((f, j) => { for (let i = 0; i < f.size; i++) size[decks[j] + i] = 1; }); m.nodes.forEach((n, i) => comps.forEach((c, k) => { if (row[i][k] >= 0) size[row[i][k]] = c < 3 ? 1 : 1 / span; }));
    const column = (what) => { const v = new Float64Array(rows); unknowns.push({ ...what, v }); return v; }, put = (v, n, F, f, Q, q) => comps.forEach((c, k) => { const x = c < 3 ? (F ? F[c] * f : 0) : Q ? Q[c - 3] * q : 0; if (x) v[row[n][k]] += x; });
    for (const b of m.bars) {
      let v = column({ kind: 'N', bar: b.i }); put(v, b.a, b.ex, 1); put(v, b.b, b.ex, -1); const y = 1 / b.L;
      const ends = (kind, across, about) => { if (!b.hinge[0]) { v = column({ kind, bar: b.i, end: 0 }); put(v, b.a, across, y, about, 1); put(v, b.b, across, -y); } if (!b.hinge[1]) { v = column({ kind, bar: b.i, end: 1 }); put(v, b.a, across, -y); put(v, b.b, across, y, about, -1); } };
      ends('M', b.ey, b.ez); if (three) { ends('P', b.ez, b.ey.map((q) => -q)); if (!b.hinge[0] && !b.hinge[1]) { v = column({ kind: 'T', bar: b.i }); put(v, b.a, null, 0, b.ex, 1); put(v, b.b, null, 0, b.ex, -1); } }
    }
    for (const kind of ['R', 'S']) for (const n of m.nodes) comps.forEach((c, k) => { if (kind === 'R' ? n.hold[k] : n.spring[k]) put(column({ kind, node: n.i, dir: k }), n.i, c < 3 ? n.e[c] : null, 1, c > 2 ? n.e[c - 3] : null, 1); });
    // what a rigid floor and each of its joints do to one another: forces inside the floor, which does not deform and so takes no work
    (m.floors || []).forEach((f, j) => { for (const t of f.ties) { if (t.own || row[t.i][t.k] < 0) continue; const v = column({ kind: 'D', node: t.i, dir: t.k, floor: j }); v[row[t.i][t.k]] = 1; t.row.forEach((x, i) => { v[decks[j] + i] = -x; }); } });
    // what the loads put on the joints
    const load = new Float64Array(rows), rest = m.bars.map((b) => resting(b, three)); let spun = false; m.nodes.forEach((n, i) => comps.forEach((c, k) => { if (n.load[k]) load[row[i][k]] += n.load[k]; }));
    m.bars.forEach((b, i) => { const p = rest[i], z = p[p.length - 1], at = (q, k, x) => pval(q[k], x); put(load, b.a, b.ex, at(p[0], 'N', 0)); put(load, b.a, b.ey, -at(p[0], 'V', 0)); put(load, b.b, b.ex, -at(z, 'N', b.L)); put(load, b.b, b.ey, at(z, 'V', b.L)); if (three) { put(load, b.a, b.ez, -at(p[0], 'V2', 0)); put(load, b.b, b.ez, at(z, 'V2', b.L)); const t = at(p[0], 'T', 0), e = at(z, 'T', b.L); if (b.hinge[0] && b.hinge[1]) { if (Math.abs(e) > 1e-12) spun = true; } else { if (t) put(load, b.a, null, 0, b.ex, t); if (e) put(load, b.b, null, 0, b.ex, -e); } } }); // a bar hinged at both ends cannot take a twist
    return { rows, row, unknowns, load, rest, size, spun };
  }

  // Which unknowns are enough to hold the structure, and which are too many. `extra`: names the user would rather remove.
  const nameOf = (u) => (u.kind === 'R' || u.kind === 'S' || u.kind === 'D' ? `${u.kind}${u.node}.${u.dir}` : u.kind === 'N' || u.kind === 'T' ? `${u.kind}${u.bar}` : `${u.kind}${u.bar}.${u.end}`);
  function choose(m, eq, extra = []) {
    const { nodes, comps } = m, cx = (Math.min(...nodes.map((n) => n.x)) + Math.max(...nodes.map((n) => n.x))) / 2, n = eq.rows, order2 = { N: 0, M: 1, P: 2, T: 3 };
    const rank = (u) => { const k = extra.indexOf(nameOf(u)); if (k >= 0) return 1e6 + k; if (u.bar !== undefined) return order2[u.kind] + u.bar * 1e-4 + (u.end || 0) * 1e-5; if (u.kind === 'D') return 300 + u.node * 1e-3 + u.dir * 1e-4; if (u.kind === 'S') return 200 + u.node * 1e-3 + u.dir * 1e-4; const q = nodes[u.node]; return 100 - 10 * q.hold.reduce((a, b) => a + b, 0) - Math.abs(q.x - cx) * 1e-3 + (q.x > cx + 1e-9 ? 1e-4 : 0) + q.z * 1e-7 + u.dir * 1e-6 + 1; };
    const order = eq.unknowns.map((u, i) => [rank(u), i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[1]), basis = [], keep = [], spare = [];
    const clean = (v) => { for (let k = 0; k < 2; k++) for (const q of basis) { let d = 0; for (let i = 0; i < n; i++) d += q[i] * v[i]; if (d) for (let i = 0; i < n; i++) v[i] -= d * q[i]; } }, size = (v) => { let s = 0; for (let i = 0; i < n; i++) s += v[i] * v[i]; return Math.sqrt(s); };
    let left = order; // several rounds: first only the unknowns that are clearly independent of the ones already in, so that the chosen structure stands firmly
    for (const least of m.three ? [0.35, 0.12, 0.03, 1e-3, 1e-7] : [0.02, 1e-7]) { const later = []; for (const j of left) { if (basis.length === n) { later.push(j); continue; } const v = eq.unknowns[j].v.map((x, i) => x * eq.size[i]), l0 = size(v); clean(v); const l = size(v); if (l > least * l0) { basis.push(v.map((x) => x / l)); keep.push(j); } else later.push(j); } left = later; if (basis.length === n) break; }
    spare.push(...left);
    spare.sort((a, b) => a - b); let motion = null, ghosts = []; const loose = n - keep.length;
    if (loose > 0) { // ways of moving that stretch and bend nothing: along the loads if they push that way
      const push = eq.load.map((x, i) => x * eq.size[i]), l0 = size(push), first = push.slice(); clean(first); const pushed = l0 > 0 && size(first) > 1e-6 * l0, seed = pushed ? [first] : [], held = basis.slice();
      const found = []; for (const t of [...seed, ...Array.from({ length: n }, (_, k) => Float64Array.from({ length: n }, (_, i) => (i === k ? 1 : 0)))]) { if (found.length === loose) break; const v = Float64Array.from(t); clean(v); const l = size(v); if (l < 1e-5) continue; const w = v.map((x) => x / l); basis.push(w); found.push(w); } basis.length = held.length;
      const moves = found.map((v) => nodes.map((_, i) => comps.map((c, k) => (eq.row[i][k] < 0 ? 0 : v[eq.row[i][k]] * eq.size[eq.row[i][k]])))), shifts = moves.map((q) => Math.max(...q.map((d) => Math.max(...d.map((v, k) => (comps[k] < 3 ? Math.abs(v) : 0))))));
      if (!pushed && shifts.every((v) => v < 1e-9)) ghosts = found.map((v, k) => ({ v, move: moves[k] })); // bars that only spin about themselves, with nothing turning them: harmless
      else motion = moves[pushed ? 0 : shifts.indexOf(Math.max(...shifts))];
    }
    return { keep, spare, loose: ghosts.length ? 0 : loose, motion, ghosts };
  }

  // Work of two sets of forces over the bars, and what each bar gives: bending, the other bending, twist, shear and stretching.
  const straight = (p, q, a, b) => { const l = b - a, p0 = p[0] || 0, q0 = q[0] || 0, p1 = p[1] || 0, q1 = q[1] || 0, pa = p0 + p1 * a, pb = p0 + p1 * b, qa = q0 + q1 * a, qb = q0 + q1 * b; return l / 6 * (2 * pa * qa + 2 * pb * qb + pa * qb + pb * qa); };
  const over = (p, q, a, b) => (p.length < 3 && q.length < 3 ? straight(p, q, a, b) : area(pmul(p, q), a, b)), nothing = (l) => l.empty || (l.empty === undefined && (l.empty = l.every((p) => ['N', 'V', 'M', 'T', 'V2', 'M2'].every((k) => !p[k] || p[k].every((x) => Math.abs(x) < 1e-13)))));
  function work(m, one, two) {
    let sum = 0; const each = m.bars.map((b, i) => {
      const o = { bend: 0, pull: 0, bend2: 0, twist: 0, shear: 0 }; if (nothing(one[i]) || nothing(two[i])) return o;
      two[i].forEach((q, k) => { const p = one[i].length === 1 ? one[i][0] : one[i][k], x = q.from, y = q.to; o.bend += over(p.M, q.M, x, y); o.pull += over(p.N, q.N, x, y); if (b.GA < Infinity) o.shear += over(p.V, q.V, x, y) / b.GA; if (p.T) { o.bend2 += over(p.M2, q.M2, x, y); o.twist += over(p.T, q.T, x, y); if (b.GA2 < Infinity) o.shear += over(p.V2, q.V2, x, y) / b.GA2; } });
      o.bend /= b.EI; o.pull /= b.EA; o.bend2 /= b.EI2; o.twist /= b.GJ; sum += o.bend + o.pull + o.bend2 + o.twist + o.shear; return o; });
    return { sum, each };
  }
  // The rest of the virtual work of a unit state against a real one: springs, heated bars and settled supports.
  function others(m, list, unit, unitBars, real) {
    let springs = 0, give = 0, heat = 0; list.forEach((u, j) => { if (!unit[j]) return; if (u.kind === 'S') springs += real ? unit[j] * real[j] / m.nodes[u.node].spring[u.dir] : 0; else if (u.kind === 'R') give -= unit[j] * m.nodes[u.node].give[u.dir]; });
    m.bars.forEach((b, i) => { if (b.e0 || b.k0) heat += unitBars[i].reduce((a, p) => a + b.e0 * area(p.N, p.from, p.to) + (b.k0 ? area(pmul(p.M, b.k0), p.from, p.to) : 0) + (b.g0 ? area(pmul(p.V, b.g0), p.from, p.to) : 0), 0); }); return { springs, give, heat };
  }

  function forces(m, extra, light) {
    if (!m.bars.length) return { state: 'empty' };
    const eq = balance(m); if (eq.spun) return { state: 'mechanism', loose: 1, motion: null }; const list = eq.unknowns, cost = list.length * eq.rows ** 2; if (light && cost > 1.2e8) return { state: 'big', unknowns: list, degree: list.length - eq.rows };
    const pick = choose(m, eq, extra); if (pick.loose) return { state: 'mechanism', loose: pick.loose, motion: pick.motion, spare: pick.spare.length };
    const h = pick.spare.length; if (light && h * h * m.bars.length * (m.three ? 3 : 1) > 1.6e7) return { state: 'big', unknowns: list, degree: h, ghosts: pick.ghosts };
    const A = Array.from({ length: eq.rows }, (_, i) => Float64Array.from([...pick.keep.map((j) => list[j].v[i] * eq.size[i]), ...pick.ghosts.map((g) => g.v[i])])), go = factor(A), sides = [eq.load.map((x, i) => -x * eq.size[i]), ...pick.spare.map((j) => list[j].v.map((x, i) => -x * eq.size[i]))];
    const full = sides.map((b, k) => { const x = go(b), v = new Array(list.length).fill(0); pick.keep.forEach((j, i) => { v[j] = x[i]; }); if (k) v[pick.spare[k - 1]] = 1; return v; });
    const slot = m.bars.map(() => ({ M: [-1, -1], P: [-1, -1], N: -1, T: -1 })); list.forEach((u, j) => { if (u.bar === undefined) return; if (u.end === undefined) slot[u.bar][u.kind] = j; else slot[u.bar][u.kind][u.end] = j; });
    const along = (v, loaded) => { const g = (j) => (j < 0 ? 0 : v[j]); return m.bars.map((b, i) => { const q = slot[i]; return withEnds(loaded ? eq.rest[i] : eq.rest[i].map((p) => still(p, m.three)), b.L, g(q.N), g(q.M[0]), g(q.M[1]), g(q.T), g(q.P[0]), g(q.P[1])); }); };
    const states = full.map((v, k) => ({ values: v, bars: along(v, !k) })), delta = [], first = [];
    for (let i = 0; i < h; i++) {
      const w = work(m, states[i + 1].bars, states[0].bars), o = others(m, list, full[i + 1], states[i + 1].bars, full[0]); first.push({ ...w, ...o, sum: w.sum + o.springs + o.give + o.heat }); delta.push([]);
      for (let j = 0; j < h; j++) { if (j < i) { delta[i].push(delta[j][i]); continue; } const v = work(m, states[i + 1].bars, states[j + 1].bars); let springs = 0; list.forEach((u, q) => { if (u.kind === 'S' && full[i + 1][q]) springs += full[i + 1][q] * full[j + 1][q] / m.nodes[u.node].spring[u.dir]; }); delta[i].push({ ...v, springs, sum: v.sum + springs }); }
    }
    const scale = delta.map((r, i) => 1 / Math.sqrt(r[i].sum)), X = h ? Array.from(factor(delta.map((r, i) => r.map((d, j) => d.sum * scale[i] * scale[j])))(first.map((d, i) => -d.sum * scale[i]))).map((x, i) => x * scale[i]) : [];
    const values = full[0].map((v, j) => v + X.reduce((s, x, i) => s + x * full[i + 1][j], 0));
    return { state: h ? 'hyper' : 'iso', degree: h, unknowns: list, keep: pick.keep, spare: pick.spare, ghosts: pick.ghosts, states, delta, first, X, values, bars: along(values, true) };
  }

  // ---- the other way: stiffness matrices and fixed-end forces from their formulas ----
  // bending in one plane: joints on a bar that cannot move, [force a, moment a, force b, moment b], and its stiffness; f = 12EI/GAL² brings in the shear
  function held(L, f, lines, points, turns, a, b, one, m) {
    let Fa = 0, Ma = 0, Fb = 0, Mb = 0, couple = 0; for (const l of lines) { const p = l[a], q = l[b]; Fa -= L * (7 * p + 3 * q) / 20; Fb -= L * (3 * p + 7 * q) / 20; Ma -= L * L * (3 * p + 2 * q) / 60; Mb += L * L * (2 * p + 3 * q) / 60; }
    for (const p of points) { const x = p.x, y = L - x, v = p[one]; Fa -= v * y * y * (3 * x + y) / L ** 3; Fb -= v * x * x * (x + 3 * y) / L ** 3; Ma -= v * x * y * y / L ** 2; Mb += v * x * x * y / L ** 2; }
    for (const t of turns) { const x = t.x, y = L - x, v = 6 * t[m] * x * y / L ** 3; Fa += v; Fb -= v; Ma += t[m] * y * (2 * x - y) / L ** 2; Mb += t[m] * x * (2 * y - x) / L ** 2; couple += t[m]; }
    if (f) { const sum = Ma + Mb, now = (sum - couple * f) / (1 + f), d = (now - sum) / 2; Ma += d; Mb += d; Fa += 2 * d / L; Fb -= 2 * d / L; } return [Fa, Ma, Fb, Mb];
  }
  const lean = (EI, GA, L) => (GA < Infinity ? 12 * EI / (GA * L * L) : 0);
  function fixedEnds(b, three) { // twelve forces: x, y, z and the moments about them, at a and at b, in the axes of the bar
    const { L, EI, EAreal } = b, f = new Float64Array(12); for (const q of b.lines) { f[0] -= L * (2 * q.u1 + q.u2) / 6; f[6] -= L * (q.u1 + 2 * q.u2) / 6; } for (const p of b.points) { f[0] -= p.u * (L - p.x) / L; f[6] -= p.u * p.x / L; }
    const s = held(L, lean(EI, b.GA, L), b.lines, b.points, b.turns, 'v1', 'v2', 'v', 'm'); f[1] = s[0]; f[5] = s[1]; f[7] = s[2]; f[11] = s[3]; if (b.e0) { f[0] += EAreal * b.e0; f[6] -= EAreal * b.e0; } if (b.k0) { const flat = area(b.k0, 0, L) / L, tilt = 12 * (area(pmul(b.k0, [-L / 2, 1]), 0, L) + (b.g0 ? area(b.g0, 0, L) : 0)) / L ** 3 / (1 + lean(EI, b.GA, L)); f[1] -= EI * tilt; f[5] += EI * (flat - tilt * L / 2); f[7] += EI * tilt; f[11] -= EI * (flat + tilt * L / 2); } // only the even and the leaning part of a curvature push on ends that cannot move
    if (three) { const w = held(L, lean(b.EI2, b.GA2, L), b.lines, b.points, b.turns, 'w1', 'w2', 'w', 'm2'); f[2] = w[0]; f[4] = -w[1]; f[8] = w[2]; f[10] = -w[3]; for (const t of b.turns) { f[3] -= t.t * (L - t.x) / L; f[9] -= t.t * t.x / L; } } return f;
  }
  const hooks = {}; // ground: stiffness of a bar on elastic ground, set by second.js
  function element(b, three) {
    if (b.ground && hooks.ground) return hooks.ground(b, three); const { L, EI, EA } = b, k = Array.from({ length: 12 }, () => new Float64Array(12)), pair = (i, j, v) => { k[i][i] += v; k[j][j] += v; k[i][j] -= v; k[j][i] -= v; }; pair(0, 6, EA / L);
    const bend = (E, f, v, r, z) => { const g = E / (1 + f), a = 12 * g / L ** 3, c = 6 * g / L ** 2 * z, n = (4 + f) * g / L, o = (2 - f) * g / L, w = v + 6, q = r + 6; const add = (i, j, x) => { k[i][j] += x; if (i !== j) k[j][i] += x; }; add(v, v, a); add(w, w, a); add(v, w, -a); add(v, r, c); add(v, q, c); add(w, r, -c); add(w, q, -c); add(r, r, n); add(q, q, n); add(r, q, o); };
    bend(EI, lean(EI, b.GA, L), 1, 5, 1); if (three) { bend(b.EI2, lean(b.EI2, b.GA2, L), 2, 4, -1); pair(3, 9, b.GJ / L); } return k;
  }
  const spread = (b, comps) => (k, r) => { const c = comps[k]; return r < 3 === c < 3 ? [b.ex, b.ey, b.ez][r % 3][c % 3] : 0; }; // share of global movement k in the bar's own movement r
  // how: other formulas for the bars, for second order: { element(bar), fixed(bar) }
  // A big structure has few numbers in each row of its matrix: then only those are kept, and sparse.js solves it
  const LARGE = 360;
  function frame(m, ghosts = [], how = { element: (b) => element(b, m.three), fixed: (b) => fixedEnds(b, m.three) }) {
    const { comps, nc, three } = m, n = m.nodes.length * nc, thin = !!hooks.sparse && n > LARGE && !ghosts.length, K = Array.from({ length: n }, () => (thin ? new Map() : new Float64Array(n))), put = thin ? (i, j, v) => { if (v) K[i].set(j, (K[i].get(j) || 0) + v); } : (i, j, v) => { K[i][j] += v; }, R = [0, 1, 2, 3, 4, 5], parts = m.bars.map((b) => {
      const k = how.element(b), cuts = [], loose = three ? [3, 4, 5] : [5]; [0, 1].forEach((e) => { if (b.hinge[e]) for (const d of loose) { const j = d + 6 * e, pivot = k[j][j], ref = (d === 3 ? b.GJ : d === 4 ? b.EI2 : b.EI) / b.L; if (Math.abs(pivot) > 1e-9 * ref) { const row = k[j].slice(), col = row.map((_, i) => k[i][j] / pivot); cuts.push([j, col]); for (let i = 0; i < 12; i++) for (let q = 0; q < 12; q++) k[i][q] -= col[i] * row[q]; } for (let i = 0; i < 12; i++) k[j][i] = k[i][j] = 0; } });
      const to = spread(b, comps), T = R.map((r) => comps.map((_, q) => to(q, r))), at = [b.a * nc, b.b * nc]; // T: own movements of an end from those of its joint
      for (let p = 0; p < 2; p++) for (let q = 0; q < 2; q++) for (let i = 0; i < nc; i++) for (let j = 0; j < nc; j++) { let v = 0; for (let r = 0; r < 6; r++) if (T[r][i]) for (let c = 0; c < 6; c++) if (T[c][j]) v += T[r][i] * k[p * 6 + r][q * 6 + c] * T[c][j]; put(at[p] + i, at[q] + j, v); }
      const release = (f) => { for (const [j, col] of cuts) { const fj = f[j]; for (let i = 0; i < 12; i++) f[i] -= col[i] * fj; } [0, 1].forEach((e) => { if (b.hinge[e]) for (const d of loose) f[d + 6 * e] = 0; }); return f; }; return { k, T, at, release };
    });
    const dirs = m.nodes.map((p, i) => comps.map((c, k) => { const e = p.e[c % 3], l = []; comps.forEach((c2, q) => { if (c2 < 3 === c < 3 && e[c2 % 3]) l.push([i * nc + q, e[c2 % 3]]); }); return l; })); // each movement of a joint, along its own support
    let top = 0; if (!thin) for (let i = 0; i < n; i++) top = Math.max(top, K[i][i]); m.nodes.forEach((p, i) => comps.forEach((_, k) => { if (p.spring[k]) for (const [a, x] of dirs[i][k]) for (const [b, y] of dirs[i][k]) put(a, b, p.spring[k] * x * y); })); for (const g of ghosts) { const v = g.move.flat(), l = Math.hypot(...v); for (let i = 0; i < n; i++) if (v[i]) for (let j = 0; j < n; j++) if (v[j]) K[i][j] += top * 1e-3 * v[i] * v[j] / l / l; }
    const floors = m.floors || [], tied = tiedIn(m), free = []; for (const f of floors) for (const q of f.free) free.push(f.ties.flatMap((t) => { const v = f.move(t, q); return v ? [[t.i * nc + t.k, v]] : []; })); m.nodes.forEach((p, i) => comps.forEach((c, k) => { if (!p.hold[k] && !tied.has(i * 6 + k) && (c < 3 || p.rigid || p.spring[k])) free.push(dirs[i][k]); }));
    if (thin) { const spread2 = Array.from({ length: n }, () => []), I = [], J = [], V = []; free.forEach((l, u) => { for (const [i, x] of l) spread2[i].push([u, x]); }); K.forEach((row, i) => { for (const [j, v] of row) for (const [u, x] of spread2[i]) for (const [w, y] of spread2[j]) if (u <= w) { I.push(u); J.push(w); V.push(x * v * y); } }); for (let u = 0; u < free.length; u++) { I.push(u); J.push(u); V.push(0); }
      const wide = floors.reduce((t, f) => t + f.free.length, 0), mine = m.nodes.map(() => []), near = m.nodes.map(() => []); free.forEach((l, u) => { if (u >= wide) mine[Math.floor(l[0][0] / nc)].push(u); }); for (const b of m.bars) { near[b.a].push(b.b); near[b.b].push(b.a); } const order = hooks.sparse.dissect(m.nodes.map((p) => [p.x, p.y, p.z]), near).flatMap((i) => mine[i]); for (let u = 0; u < wide; u++) order.push(u);
      const lu = hooks.sparse.factor(free.length, I, J, V, I.length, order); if (lu.loose) return null; if (how.fewer) how.fewer(lu.less); return answers(lu, free.map(() => 1)); }
    const A = free.map((u) => { const r = new Float64Array(free.length); free.forEach((v, q) => { let s = 0; for (const [i, x] of u) for (const [j, y] of v) s += x * K[i][j] * y; r[q] = s; }); return r; }), g = A.map((r, i) => 1 / Math.sqrt(Math.abs(r[i]) || 1)), lu = free.length ? factor(A.map((r, i) => r.map((v, j) => v * g[i] * g[j])), 1e-13) : () => []; if (!lu) return null; if (how.watch) how.watch(A); return answers(lu, g);
    function answers(lu, g) {
    // m2: the same structure, maybe with other loads
    const go = (m2) => {
      const F = new Float64Array(n), own = parts.map((e, i) => { const f = e.release(how.fixed(m2.bars[i])); for (let p = 0; p < 2; p++) for (let r = 0; r < 6; r++) { const v = f[p * 6 + r]; if (v) for (let q = 0; q < nc; q++) F[e.at[p] + q] -= e.T[r][q] * v; } return f; }), d = new Float64Array(n);
      m2.nodes.forEach((p, i) => comps.forEach((_, k) => { F[i * nc + k] += p.load[k]; if (p.give[k] && !tied.has(i * 6 + k)) for (const [j, x] of dirs[i][k]) d[j] += p.give[k] * x; })); (m2.floors || []).forEach((f) => { if (!f.grips.some((t) => m2.nodes[t.i].give[t.k])) return; const q = f.settled(m2.nodes); f.ties.forEach((t) => { d[t.i * nc + t.k] += f.move(t, q); }); });
      const known = d.some(Boolean), B = Float64Array.from(free, (u, r) => g[r] * u.reduce((s, [i, x]) => { let v = F[i]; if (known) if (thin) { for (const [j, k] of K[i]) v -= k * d[j]; } else for (let j = 0; j < n; j++) if (d[j]) v -= K[i][j] * d[j]; return s + x * v; }, 0)), x = lu(B); free.forEach((u, i) => u.forEach(([j, y]) => { d[j] += y * x[i] * g[i]; }));
      const ends = parts.map(({ k, T, at }, i) => { const v = new Float64Array(12); for (let p = 0; p < 2; p++) for (let r = 0; r < 6; r++) for (let q = 0; q < nc; q++) v[p * 6 + r] += T[r][q] * d[at[p] + q]; return own[i].map((f, q) => { let s = f; const r = k[q]; for (let j = 0; j < 12; j++) s += r[j] * v[j]; return s; }); }); // joints on the bar, its own axes
      return { d: m2.nodes.map((_, i) => Array.from(d.subarray(i * nc, i * nc + nc))), ends, bars: () => m2.bars.map((b, i) => { const e = ends[i]; return withEnds(resting(b, three), b.L, e[6], -e[5], e[11], e[9], e[4], -e[10]); }),
        reactions: () => {
          const held = m2.nodes.map((p) => p.hold.some(Boolean) || p.spring.some(Boolean)), r = m2.nodes.map((p) => p.load.map((v) => -v)); m2.bars.forEach((b, i) => { [b.a, b.b].forEach((j, p) => { for (let q = 0; q < nc; q++) for (let c = 0; c < 6; c++) r[j][q] += parts[i].T[c][q] * ends[i][p * 6 + c]; }); });
          for (const f of m2.floors || []) { // the floor passes forces from joint to joint: what is left over is what its supports take
            const push = new Array(f.size).fill(0); for (const t of f.ties) { if (t.own) continue; const s = m2.nodes[t.i].spring[t.k], v = s ? -s * d[t.i * nc + t.k] : 0; t.row.forEach((x, i) => { push[i] += x * (r[t.i][t.k] - v); }); r[t.i][t.k] = v; } f.taken(push).forEach((v, j) => { r[f.grips[j].i][f.grips[j].k] = v; });
          } return r.map((v, i) => (held[i] ? v : comps.map(() => 0))); } };
    };
    go.free = free; go.solve = (B) => { const x = lu(Float64Array.from(B, (v, i) => v * g[i])); return Float64Array.from(x, (v, i) => v * g[i]); }; return go; }
  }
  const stiffness = (m, ghosts) => { const f = frame(m, ghosts); return f && f(m); };

  // Movement of every point of a bar, from what its ends move and from its forces. Pieces of { u, v, w }: along and across.
  function shape(bar, pieces, da, db, three = da.length === 6) {
    const { ex, ey, ez, L, EI, EA, e0, k0, g0 } = bar, own = (d, e) => d[0] * e[0] + d[1] * e[1] + (three ? d[2] * e[2] : 0), out = []; let u = own(da, ex); for (const p of pieces) { const z = pint(padd(p.N.map((x) => x / EA), [e0])), U = padd(z, [u - pval(z, p.from)]); out.push({ from: p.from, to: p.to, u: U }); u = pval(U, p.to); }
    const bend = (M, V, stiff, GA, k, a, b, key, g) => { let v = 0, t = 0; const list = []; for (const p of pieces) { const turn = pint(padd(p[M].map((x) => x / stiff), k || [0])), T = padd(turn, [t - pval(turn, p.from)]), y = pint(padd(GA < Infinity ? padd(T, p[V], -1 / GA) : T, g || [0], -1)), Y = padd(y, [v - pval(y, p.from)]); list.push(Y); v = pval(Y, p.to); t = pval(T, p.to); } const tilt = (b - a - v) / L; out.forEach((o, i) => { o[key] = padd(list[i], [a, tilt]); }); };
    bend('M', 'V', EI, bar.GA, k0, own(da, ey), own(db, ey), 'v', g0); if (three) bend('M2', 'V2', bar.EI2, bar.GA2, 0, own(da, ez), own(db, ez), 'w'); return out;
  }

  // Movement of a joint by virtual work: a unit load there, on the structure without its redundants, against the real forces.
  function unitLoad(r, node, dir) {
    const m = { ...r.model, bars: r.model.bars.map((b) => ({ ...b, lines: [], points: [], turns: [], e0: 0, k0: 0, g0: 0 })), nodes: r.model.nodes.map((n, i) => ({ ...n, give: n.give.map(() => 0), load: n.load.map((_, d) => (i === node && d === dir ? 1 : 0)) })) };
    const z = forces(m, r.spare.map((j) => nameOf(r.unknowns[j]))); if (!z.states) return null; const o1 = z.states[0], w = work(m, o1.bars, r.bars), o = others(r.model, r.unknowns, o1.values, o1.bars, r.values); return { bars: o1.bars, ...o, sum: w.sum + o.springs + o.give + o.heat, each: w.each };
  }

  // The whole answer, with how far apart the two ways are. Very large structures are only solved by stiffness: state is then known but `spare` is not.
  function analyse(s, options = {}) {
    const m = prepare(s, options), f = forces(m, options.remove, true); if (f.state === 'empty' || f.state === 'mechanism') return { ...f, model: m };
    const k = stiffness(m, f.ghosts), big = f.state === 'big'; if (!k) return big ? { state: 'mechanism', loose: 1, motion: null, model: m } : { ...f, model: m, gap: NaN }; if (big) { const bars = k.bars(); return { state: f.degree ? 'hyper' : 'iso', big: true, degree: f.degree, unknowns: f.unknowns, model: m, bars, d: k.d, shapes: m.bars.map((b, i) => shape(b, bars[i], k.d[b.a], k.d[b.b])), reactions: k.reactions(), gap: 0 }; }
    let size = Math.max(1e-9, ...m.bars.map((b) => 1e-3 * (Math.abs(b.EAreal * b.e0) + (b.k0 ? b.EI * Math.max(...[0, 0.5, 1].map((t) => Math.abs(pval(b.k0, t * b.L)))) : 0) / b.L + b.EI / b.L ** 3 * [b.a, b.b].reduce((t, j) => t + m.nodes[j].give.reduce((x, v) => x + Math.abs(v), 0), 0)))), gap = 0; // imposed movements may leave no forces at all: compare with what they could cause
    m.bars.forEach((b, i) => { const p = f.bars[i], z = p[p.length - 1], e = k.ends[i], at = (q, key, x) => (q[key] ? pval(q[key], x) : 0), l = 1 / b.L, mine = [-at(p[0], 'N', 0), at(p[0], 'V', 0), at(p[0], 'V2', 0), -at(p[0], 'T', 0) * l, at(p[0], 'M2', 0) * l, -at(p[0], 'M', 0) * l, at(z, 'N', b.L), -at(z, 'V', b.L), -at(z, 'V2', b.L), at(z, 'T', b.L) * l, -at(z, 'M2', b.L) * l, at(z, 'M', b.L) * l]; mine.forEach((v, j) => { const o = j % 6 > 2 ? e[j] * l : e[j]; size = Math.max(size, Math.abs(v)); gap = Math.max(gap, Math.abs(v - o)); }); });
    const reactions = m.nodes.map(() => m.comps.map(() => 0)); f.unknowns.forEach((u, j) => { if (u.kind !== 'R' && u.kind !== 'S') return; const e = m.nodes[u.node].e[m.comps[u.dir] % 3], turn = m.comps[u.dir] > 2; m.comps.forEach((c, k2) => { if (c > 2 === turn) reactions[u.node][k2] += f.values[j] * e[c % 3]; }); });
    return { ...f, model: m, d: k.d, shapes: m.bars.map((b, i) => shape(b, f.bars[i], k.d[b.a], k.d[b.b])), reactions, gap: gap / size };
  }

  // Values worth writing next to a diagram: both ends, jumps and highest points.
  function peaks(pieces, key) {
    const out = [], add = (x, v) => { const l = out[out.length - 1]; if (!l || Math.abs(l.x - x) > 1e-9 || Math.abs(l.v - v) > 1e-7 * (1 + Math.abs(v))) out.push({ x, v }); };
    for (const p of pieces) { if (!p[key]) continue; add(p.from, pval(p[key], p.from)); const slope = p[key].slice(1).map((c, i) => c * (i + 1)); for (const x of zeros(slope.length ? slope : [0], p.from, p.to)) add(x, pval(p[key], x)); add(p.to, pval(p[key], p.to)); }
    return out;
  }
  // Largest normal stress in a section, MPa: elastic, symmetric section of depth h and width wide (m). The two bendings add up at a corner.
  const stress = (N, M, b, M2 = 0) => { const a = N / b.EAreal * b.E, w = Math.abs(M) * b.h / 2 / b.EI * b.E + (M2 ? Math.abs(M2) * b.wide / 2 / b.EI2 * b.E : 0); return [a + w, a - w]; };

  // Highest and lowest values of several answers for the same structure, bar by bar. Every peak of each one is among the points.
  function envelope(list, key, n = 40) {
    return list[0].bars.map((_, i) => { const L = list[0].model.bars[i].L, xs = new Set(); for (let k = 0; k <= n; k++) xs.add(L * k / n); for (const r of list) { for (const p of peaks(r.bars[i], key)) xs.add(p.x); for (const p of r.bars[i]) { xs.add(p.from); xs.add(p.to); } }
      const out = []; for (const x of [...xs].sort((a, b) => a - b)) { let hi = -Infinity, lo = Infinity; for (const r of list) for (const p of r.bars[i]) if (x >= p.from - 1e-12 && x <= p.to + 1e-12) { const v = pval(p[key], x); hi = Math.max(hi, v); lo = Math.min(lo, v); } out.push({ x, hi, lo }); } return out; });
  }

  root.Core = { hooks, tiedIn, element, fixedEnds, padd, pint, shape, stress, frame, withEnds, factor, analyse, prepare, forces, stiffness, peaks, envelope, unitLoad, resting, pval, zeros, nameOf, axes, SUPPORTS };
})(typeof module === 'object' && module.exports ? module.exports : window);
