// Plastic hinges: some loads stay and others grow until the structure turns into a mechanism. Between one hinge and the next everything is straight, so each step is solved exactly.
// A section yields on one of its flat faces: n·N + m·M + w·M2 = 1. The hinge then turns across that face, with no give in the force it can take unless the user wants some.
// Hinges may form at any point of a bar: the bar keeps its two ends and its stiffness loses what the hinge lets go, K − KG (GᵀKG + H)⁻¹ GᵀK.
(function (root) {
  'use strict';
  const { Core, Edit, Steel, Concrete, Quake } = root.Core && root.Quake ? root : { ...require('./core.js'), ...require('./edit.js'), ...require('./steel.js'), ...require('./concrete.js'), ...require('./quake.js') }, { pval } = Core, MOST = 720;
  const dot12 = (a, b) => { let t = 0; for (let i = 0; i < 12; i++) t += a[i] * b[i]; return t; };

  // ---- what a section resists, as flat faces ----
  const face = (n, m, w = 0) => ({ n, m, w });
  function hull(points) { // corners of the convex hull, in turn
    const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = (l) => { const h = []; for (const q of l) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); } h.pop(); return h; };
    return [...half(p), ...half(p.slice().reverse())];
  }
  function thin(l, most) { // leaves the corners that matter: always inside the whole curve
    const q = l.slice(); while (q.length > most) { let k = 0, low = Infinity; q.forEach((p, i) => { const a = q[(i + q.length - 1) % q.length], b = q[(i + 1) % q.length], s = Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])); if (s < low) { low = s; k = i; } }); q.splice(k, 1); } return q;
  }
  // c: section, three: in space. → { faces, M, M2, N (kN, kN·m) } or null if it never yields
  function strength(c, three) {
    if (c.mp) { const l = [face(0, 1 / c.mp), face(0, -1 / c.mp)]; return { faces: l, M: c.mp, M2: 0, N: 0 }; }
    if (Steel.isSteel(c)) {
      const o = Steel.build(c, { M0: 1, M1: 1, hot: false }), f = o.fy, N = o.A * f / 1e3, M = o.Wpy * f / 1e6, M2 = o.Wpz * f / 1e6, r = o.kind === 'I' || o.kind === 'B' ? 1 - 0.5 * Math.min(0.5, (o.A - 2 * o.b * o.tf) / o.A) : 1, faces = [], signs = [1, -1];
      const sides = !three ? [[1, 0]] : o.kind === 'R' ? [[1, 1]] : (() => { const at = o.kind === 'I' ? [[1, 0], [0.9, 0.19], [0.7, 0.51], [0.4, 0.84], [0, 1]] : [0, 1, 2, 3, 4].map((k) => [Math.cos(k * Math.PI / 8), Math.sin(k * Math.PI / 8)]); return at.slice(1).map((q, k) => { const p = at[k], d = p[0] * q[1] - q[0] * p[1]; return [(q[1] - p[1]) / d, (p[0] - q[0]) / d]; }); })();
      for (const [a, b] of sides) for (const s of signs) for (const t of three ? signs : [1]) { const m = s * a / M, w = t * b / M2; if (r < 1) faces.push(face(0, m, w)); for (const u of signs) faces.push(face(u / N, r * m, r * w)); }
      return { faces, M, M2, N };
    }
    if (c.rc) {
      const o = Concrete.build(c.rc), [a, b] = Concrete.interaction(o, 90), pts = [...a, ...b].filter((p) => Number.isFinite(p.N + p.M)).map((p) => [p.N, p.M]); if (pts.length < 3) return null; const ring = thin(hull(pts), 18), f0 = Concrete.failing(o, 0, 1, 0), g0 = Concrete.failing(o, 0, -1, 0), h0 = three ? Concrete.failing(o, 0, 0, 1) : null, M = f0 ? Math.max(1e-6, f0.M) : 0, Mm = g0 ? Math.max(1e-6, -g0.M) : 0, M2 = h0 ? Math.abs(h0.M2) : 0, faces = []; if (!(M > 0 && Mm > 0)) return null;
      const cx = ring.reduce((t, p) => t + p[0], 0) / ring.length, cy = ring.reduce((t, p) => t + p[1], 0) / ring.length, out = ring.every((p, i) => { const q = ring[(i + 1) % ring.length], A = q[1] - p[1], B = p[0] - q[0], C = A * p[0] + B * p[1]; if (!(C > 1e-9 * (Math.abs(A) * Math.abs(cx) + Math.abs(B) * Math.abs(cy) + 1e-12))) return false; const n = A / C, m = B / C; if (!three || !M2 || Math.abs(m) < 1e-12) faces.push(face(n, m)); else for (const t of [1, -1]) faces.push(face(n, m, t * Math.abs(m) * (m > 0 ? M : Mm) / M2)); return true; }); if (!out) return null; // the axis has to be inside, or the section fails with no load at all
      return { faces, M, Mm, M2, N: -Math.min(...ring.map((p) => p[0])), T: Math.max(...ring.map((p) => p[0])) };
    }
    return null;
  }
  const ready = (s) => s.sections.some((c, i) => s.bars.some((b) => b.sec === i) && (c.mp || Steel.isSteel(c) || c.rc));

  // ---- the structure, hinge by hinge ----
  // o: { stay, grow: structures as the solver takes them, one: [sway of each joint to follow, or its number], dir, far (m), hard, sway: count N on the moved structure, brace: struts buckle }
  function run(s, o) {
    const opts = Edit.options(s), A = Core.prepare(o.stay, { ...opts, stiffAxis: false }), B = Core.prepare(o.grow, { ...opts, stiffAxis: false }), { three, comps, nc } = A, n = A.nodes.length * nc; if (n > MOST) return { state: 'big', most: MOST / nc };
    const hard = Math.max(1e-8, o.hard || 0), kinds = s.sections.map((c) => strength(c, three)), loose = A.bars.map((b) => b.hinge), still = (m) => ({ ...m, bars: m.bars.map((b) => ({ ...b, hinge: [false, false] })) }), loads = [still(A), still(B)], rest = loads.map((m) => m.bars.map((b) => Core.resting(b, three)));
    const c = comps.indexOf(o.dir), K = A.bars.map((b) => Core.element(b, three)), F0 = loads.map((m) => m.bars.map((b) => Core.fixedEnds(b, three)));
    const bars = A.bars.map((b, i) => { // for each bar: its faces, the points where it may yield and what is always released
      const k = kinds[s.bars[i].sec], faces = k ? k.faces.slice() : [], marks = new Set([0, b.L]), lined = loads.some((m) => m.bars[i].lines.length); for (const m of loads) { for (const p of m.bars[i].points) marks.add(p.x); for (const t of m.bars[i].turns) { marks.add(t.x - 1e-7 * b.L); marks.add(t.x + 1e-7 * b.L); } } if (lined) for (let q = 1; q < 16; q++) marks.add(b.L * q / 16);
      const tie = b.only ? 1e-3 : 0; if (tie) faces.push(face(-1 / tie, 0)); else if (o.brace && loose[i][0] && loose[i][1] && k && Steel.isSteel(s.sections[s.bars[i].sec])) { const z = Steel.build(s.sections[s.bars[i].sec], { M0: 1, M1: 1 }), q = Steel.member(z, -1e-3, 0, 0, { y: b.L * 1e3, z: b.L * 1e3, t: 0, C1: 1 }); faces.push(face(-1 / (q.NbR), 0)); }
      const free = []; [0, 1].forEach((e) => { if (!loose[i][e]) return; free.push({ x: e ? b.L : 0, f: face(0, 1), free: true }); if (three) free.push({ x: e ? b.L : 0, f: face(0, 0, 1), free: true }); }); if (three && (loose[i][0] || loose[i][1])) free.push({ x: 0, f: { n: 0, m: 0, w: 0, t: 1 }, free: true });
      return { b, L: b.L, faces, xs: [...marks].filter((x) => x >= 0 && x <= b.L).sort((p, q) => p - q), free, lined, hinges: [] };
    });
    const G = (h, L) => { const g = new Float64Array(12), { n: N, m, w, t = 0 } = h.f, y = L - h.x; g[6] = N; g[7] = m * y; g[11] = m; g[8] = w * y; g[10] = -w; g[9] = t; return g; }, R = (h, L) => { const r = new Float64Array(12), { n: N, m, w, t = 0 } = h.f, x = h.x / L; r[6] = N; r[5] = -m * (1 - x); r[11] = m * x; r[4] = w * (1 - x); r[10] = -w * x; r[9] = t; return r; };
    const piece = (l, x) => l.find((p) => x <= p.to) || l[l.length - 1], inner = (l, f, x) => { const p = piece(l, x); return f.n * pval(p.N, x) + f.m * pval(p.M, x) + (three ? f.w * pval(p.M2, x) + (f.t || 0) * pval(p.T, x) : 0); };
    let N0 = null; // axial forces of the loads that stay, for the sway
    // a bar without what its hinges let go. which: 0 the loads that stay, 1 those that grow
    function soften(i, which) {
      const q = bars[i], k = K[i], on = [...q.free, ...q.hinges.filter((h) => h.on)], f0 = F0[which][i]; if (!on.length) return { k, f: Float64Array.from(f0) };
      const g = on.map((h) => G(h, q.L)), r = on.map((h) => R(h, q.L)), kg = g.map((v) => { const u = new Float64Array(12); for (let a = 0; a < 12; a++) u[a] = dot12(k[a], v); return u; }), b = q.b, size = on.map((h) => (h.free ? 0 : hard * (6 * b.EI / q.L * h.f.m ** 2 + (three ? 6 * b.EI2 / q.L * h.f.w ** 2 : 0) + b.EAreal / q.L * h.f.n ** 2)));
      const S = g.map((v, a) => kg.map((u, c2) => dot12(v, u) + (a === c2 ? size[a] : 0))), scale = S.map((v, a) => 1 / Math.sqrt(Math.max(1e-300, v[a]))), M = S.map((v, a) => v.map((x, c2) => x * scale[a] * scale[c2] + (a === c2 ? 1e-13 : 0))), lu = Core.factor(M); const inv = (v) => { const x = lu(v.map((y, a) => y * scale[a])); return Array.from(x, (y, a) => y * scale[a]); };
      const push = on.map((h, a) => dot12(r[a], f0) + inner(rest[which][i], h.f, h.x)), t0 = inv(push), K2 = k.map((row) => Float64Array.from(row)), W = Array.from({ length: 12 }, (_, j) => inv(kg.map((u) => u[j]))); for (let a = 0; a < 12; a++) for (let j = 0; j < 12; j++) { let v = 0; for (let m = 0; m < on.length; m++) v += kg[m][a] * W[j][m]; K2[a][j] -= v; } const f = Float64Array.from(f0); for (let a = 0; a < 12; a++) for (let m = 0; m < on.length; m++) f[a] -= kg[m][a] * t0[m];
      return { k: K2, f, on, turn: (u) => t0.map((v, m) => { let x = v; for (let j = 0; j < 12; j++) x += W[j][m] * u[j]; return x; }) };
    }
    const own = (b, d) => { const u = new Float64Array(12); [b.a, b.b].forEach((j, e) => { const v = d[j], t = three ? v.slice(0, 3) : [v[0], v[1], 0], r = three ? v.slice(3) : [0, 0, v[2]]; [b.ex, b.ey, b.ez].forEach((a, k) => { u[6 * e + k] = a[0] * t[0] + a[1] * t[1] + a[2] * t[2]; u[6 * e + 3 + k] = a[0] * r[0] + a[1] * r[1] + a[2] * r[2]; }); }); return u; };
    function rate(which) { // how everything moves when the loads grow by one
      const soft = bars.map((_, i) => soften(i, which)), sway = o.sway && N0; const go = Core.frame(loads[which], o.ghosts || [], { element: (b) => { const k = soft[b.i].k.map((r) => Float64Array.from(r)); if (sway) { const v = N0[b.i] / b.L; for (const a of three ? [1, 2] : [1]) { k[a][a] += v; k[a + 6][a + 6] += v; k[a][a + 6] -= v; k[a + 6][a] -= v; } } return k; }, fixed: (b) => Float64Array.from(soft[b.i].f) }); if (!go) return null; const z = go(loads[which]);
      const f = bars.map((q, i) => { const u = own(q.b, z.d), v = Float64Array.from(soft[i].f); for (let a = 0; a < 12; a++) v[a] += dot12(soft[i].k[a], u); return v; }), turn = bars.map((q, i) => (soft[i].on ? soft[i].turn(own(q.b, z.d)) : [])); return { d: z.d, f, turn, on: soft.map((x) => x.on || []), react: z.reactions() };
    }
    const now = { part: [0, 0], d: A.nodes.map(() => comps.map(() => 0)), f: bars.map(() => new Float64Array(12)), react: A.nodes.map(() => comps.map(() => 0)) }, value = (i, f, x) => { const q = bars[i], e = now.f[i], t = x / q.L; let v = f.n * e[6] + f.m * (-e[5] * (1 - t) + e[11] * t) + f.w * (e[4] * (1 - t) - e[10] * t); for (const w of [0, 1]) if (now.part[w]) v += now.part[w] * inner(rest[w][i], f, x); return v; }, speed = (i, f, x, z, w) => { const q = bars[i], e = z.f[i], t = x / q.L; return f.n * e[6] + f.m * (-e[5] * (1 - t) + e[11] * t) + f.w * (e[4] * (1 - t) - e[10] * t) + inner(rest[w][i], f, x); };
    const joint = o.node, moved = (d) => d[joint][c], steps = [], order = [], photo = (why, h) => steps.push({ why, load: now.part[1], stay: now.part[0], far: moved(now.d), push: -now.react.reduce((t, r) => t + r[c], 0), d: now.d.map((v) => v.slice()), f: now.f.map((v) => Float64Array.from(v)), turns: bars.map((q) => q.hinges.map((x) => x.turn)), on: bars.map((q) => q.hinges.map((x) => x.on)), hinge: h }); photo('start');
    let count = 0, first = null, state = 'ok';
    const most = (d) => Math.max(...d.map((v) => Math.max(...v.map((x, k) => (comps[k] < 3 ? Math.abs(x) : 0)))));
    for (const w of [0, 1]) {
      if (w) { N0 = now.f.map((e, i) => { const q = bars[i]; return e[6] + now.part[0] * (inner(rest[0][i], face(1, 0), 0) + inner(rest[0][i], face(1, 0), q.L)) / 2; }); } const empty = !loads[w].nodes.some((p) => p.load.some(Boolean)) && !loads[w].bars.some((b) => b.lines.length || b.points.length || b.turns.length || b.e0 || b.k0) && !(w === 0 && loads[0].nodes.some((p) => p.give.some(Boolean))); if (empty) { if (w) return { state: 'nothing' }; continue; }
      let quiet = 0, soft0 = 0, base = null, sign = 1;
      for (;;) {
        if (++count > 900) { state = 'long'; break; } const z = rate(w); if (!z) { state = 'fall'; break; } let d9 = most(z.d); bars.forEach((q, i) => z.on[i].forEach((h, k) => { if (!h.free) d9 = Math.max(d9, Math.abs(z.turn[i][k]) * Math.max(Math.abs(h.f.m), Math.abs(h.f.w)) * q.L / 4); })); if (!base) base = Math.max(1e-12, most(z.d), ...bars.map((q, i) => q.L ** 2 / q.b.EI * Math.max(...q.xs.map((x) => Math.abs(speed(i, face(0, 1), x, z, w)))) / 24)); const wild = d9 > 1e5 * base;
        const go = w ? moved(z.d) : 1; if (w && !first) first = { rate: moved(z.d), push: -z.react.reduce((t, r) => t + r[c], 0) }; if (w) sign = o.sway && go * (first.rate || 1) < 0 && !wild ? -1 : 1; // with the sway counted, the load has to come down after the peak
        // hinges that would turn back close
        let back = null; bars.forEach((q, i) => z.on[i].forEach((h, k) => { if (h.free) return; const v = sign * z.turn[i][k]; if (v < 0 && (!back || v * h.size < back.v)) back = { h, v: v * h.size }; })); const scale = Math.max(1e-300, ...bars.flatMap((q, i) => z.on[i].map((h, k) => (h.free ? 0 : Math.abs(z.turn[i][k]) * h.size)))); if (back && -back.v > 1e-7 * scale && quiet < 60) { back.h.on = false; back.h.wait = back.h.turn; quiet++; continue; }
        if (wild && w && !soft0) { soft0 = 1; photo('mechanism'); }
        if (wild && !w) { state = 'stay'; break; }
        // the next hinge
        let next = { t: Infinity }; bars.forEach((q, i) => { for (const f of q.faces) { const look = (x) => { const old = q.hinges.find((h) => h.f === f && Math.abs(h.x - x) < 1e-6 * q.L); if (old && old.on) return Infinity; const close = q.hinges.some((h) => h.f.m * f.m >= 0 && h.on && Math.abs(h.x - x) < 0.13 * q.L && Math.abs(h.x - x) > 1e-6 * q.L), v = speed(i, f, x, z, w) * sign; if (!(v > 1e-9 * Math.max(1e-12, rough(i, f, z, w)))) return Infinity; const room = (close ? 1.02 : 1) + (old ? old.size2 * old.turn : 0) - value(i, f, x); return Math.max(0, room) / v; }; let b9 = { t: Infinity }; q.xs.forEach((x, k) => { const t = look(x); if (t < b9.t) b9 = { t, x, k }; }); if (b9.t < Infinity && q.lined && b9.x > 0 && b9.x < q.L && b9.t <= next.t * 1.5 + 1e-9) { let lo = q.xs[b9.k - 1], hi = q.xs[b9.k + 1]; for (let r = 0; r < 44; r++) { const p = lo + (hi - lo) * 0.382, u = lo + (hi - lo) * 0.618; if (look(p) < look(u)) hi = u; else lo = p; } const x = (lo + hi) / 2, t = look(x); if (t <= b9.t) b9 = { t, x }; } if (b9.t < next.t) next = { t: b9.t, x: b9.x, f, i }; } });
        let limit = Infinity, end = ''; if (!w) { limit = 1 - now.part[0]; end = 'stay'; } else { const gone = Math.abs(moved(now.d) - steps0()), g2 = Math.abs(go); if (g2 > 0) limit = Math.max(0, o.far - gone) / g2; end = 'far'; if (wild && g2 < 1e-3 * d9) { state = 'local'; lean2(z, o.far / 4 / d9); photo('local'); break; } if (sign < 0) { const z0 = now.part[1]; if (z0 < limit) { limit = z0; end = 'empty'; } } }
        const t = Math.min(next.t, limit); if (!(t < Infinity)) { state = 'endless'; break; } lean2(z, t, w, sign); if (next.t > limit) { photo(end); if (w) state = end; break; }
        if (t > 1e-9 * (Math.abs(now.part[w]) + 1e-9)) quiet = 0; else if (++quiet > 200) { state = 'stuck'; break; }
        const q = bars[next.i]; let h = q.hinges.find((p) => p.f === next.f && Math.abs(p.x - next.x) < 1e-6 * q.L); if (!h) { const b = q.b; h = { f: next.f, x: next.x, i: next.i, turn: 0, size: Math.max(Math.abs(next.f.m), Math.abs(next.f.w), Math.abs(next.f.n) * 0.1), size2: hard * (6 * b.EI / q.L * next.f.m ** 2 + (three ? 6 * b.EI2 / q.L * next.f.w ** 2 : 0) + b.EAreal / q.L * next.f.n ** 2) }; q.hinges.push(h); order.push(h); h.n = order.length; } h.on = true; photo('hinge', h);
      } if (state !== 'ok') break;
    }
    function steps0() { const l = steps.find((x) => x.why === 'stay'); return l ? l.far : 0; }
    function rough(i, f, z, w) { const q = bars[i]; let v = 0; for (const x of [0, q.L]) v = Math.max(v, Math.abs(speed(i, f, x, z, w))); return v; }
    function lean2(z, t, w = 1, sg = 1) { const k = t * sg; now.part[w] += k; z.d.forEach((v, j) => v.forEach((x, q) => { now.d[j][q] += k * x; })); z.f.forEach((v, i) => { const e = now.f[i]; for (let a = 0; a < 12; a++) e[a] += k * v[a]; }); z.react.forEach((v, j) => v.forEach((x, q) => { now.react[j][q] += k * x; })); bars.forEach((q, i) => z.on[i].forEach((h, a) => { if (!h.free) h.turn += k * z.turn[i][a]; else h.turn = (h.turn || 0) + k * z.turn[i][a]; })); }
    return { state, steps, order, bars, model: A, rest, first, kinds, c, top: Math.max(...steps.map((x) => x.load)), three };
  }

  // the structure at a point of the curve, t: 0 … steps − 1. → what a solved structure has: forces, movements and shapes, and the hinges that are open
  function at(z, t) {
    const k = Math.min(z.steps.length - 2, Math.max(0, Math.floor(t))), u = Math.min(1, Math.max(0, t - k)), a = z.steps[k], b = z.steps[k + 1] || a, mix = (x, y) => x + (y - x) * u, d = a.d.map((v, i) => v.map((x, j) => mix(x, b.d[i][j]))), part = [mix(a.stay, b.stay), mix(a.load, b.load)], three = z.three, hinges = [];
    const pieces = [], shapes = []; z.bars.forEach((q, i) => {
      const e = Float64Array.from(a.f[i], (x, j) => mix(x, b.f[i][j])), cuts = new Set(); for (const r of z.rest) for (const p of r[i]) { cuts.add(p.from); cuts.add(p.to); } const turns = q.hinges.map((h, j) => ({ h, v: mix(a.turns[i][j] || 0, b.turns[i][j] || 0) })).filter((x) => Math.abs(x.v) * x.h.size > 1e-12); for (const { h } of turns) cuts.add(h.x); const l = [...cuts].sort((x, y) => x - y).filter((x, j, w) => !j || x - w[j - 1] > 1e-9 * q.L), pick = (r, x) => r.find((p) => x <= p.to + 1e-12) || r[r.length - 1], keys = three ? ['N', 'V', 'M', 'T', 'V2', 'M2'] : ['N', 'V', 'M'];
      const own = l.slice(1).map((to, j) => { const from = l[j], mid = (from + to) / 2, p = { from, to }; for (const key of keys) { let v = [0]; z.rest.forEach((r, w) => { if (part[w]) v = Core.padd(v, pick(r[i], mid)[key], part[w]); }); p[key] = v; } return p; }), P = Core.withEnds(own, q.L, e[6], -e[5], e[11], e[9], e[4], -e[10]); pieces.push(P);
      const sum = new Map(); for (const { h, v } of turns) { const id = h.x.toFixed(7), o = sum.get(id) || { i, x: h.x, n: Infinity, m: 0, w: 0, u: 0 }; o.m += h.f.m * v; o.w += h.f.w * v; o.u += h.f.n * v; o.n = Math.min(o.n, h.n); sum.set(id, o); } const kinks = [...sum.values()]; hinges.push(...kinks);
      const B = z.model.bars[i], db = d[B.b].slice(); const pushB = (axis, v) => { for (let c = 0; c < (three ? 3 : 2); c++) db[c] -= axis[c] * v; }; for (const o of kinks) { pushB(B.ey, o.m * (q.L - o.x)); if (three) pushB(B.ez, o.w * (q.L - o.x)); } // the kinks are taken out, the bar is bent as always, and they are put back
      const y = Core.shape(B, P, d[B.a], db); for (const g of y) for (const o of kinks) if (g.from > o.x - 1e-9 * q.L) { g.v = Core.padd(g.v, [-o.x * o.m, o.m]); if (g.w) g.w = Core.padd(g.w, [-o.x * o.w, o.w]); g.u = Core.padd(g.u, [o.u]); } shapes.push(y);
    });
    return { d, bars: pieces, shapes, hinges, load: part[1], stay: part[0], far: mix(a.far, b.far), push: mix(a.push, b.push), model: z.model };
  }

  // ---- what an earthquake asks for, by the N2 method (EN 1998-1, annex B) ----
  // curve: [[movement (m), base shear (kN)]] from the loads that stay; mass: [t] and way: [movement] of each joint in the direction of the push, one at the joint that is followed; spectrum(T) elastic, in g; TC
  function target(curve, mass, way, spectrum, TC) {
    const g = 9.81, m = mass.reduce((t, v, i) => t + v * way[i], 0), G = m / mass.reduce((t, v, i) => t + v * way[i] ** 2, 0), c = curve.map(([d, F]) => [d / G, F / G]).filter((p, i, l) => !i || p[0] > l[i - 1][0] + 1e-12); if (!(m > 0) || c.length < 2) return null;
    const solve = (dm) => { let E = 0, F = 0; for (let i = 1; i < c.length; i++) { const [a, p] = c[i - 1], [b, q] = c[i]; if (a >= dm) break; const e = Math.min(b, dm), v = p + (q - p) * (e - a) / (b - a); E += (p + v) / 2 * (e - a); F = Math.max(F, p, v); } const dy = Math.max(1e-9, 2 * (dm - E / F)), T = 2 * Math.PI * Math.sqrt(m * dy / F), S = spectrum(T) * g, de = S * (T / 2 / Math.PI) ** 2, q = S * m / F; return { F, dy, T, S, q, d: q <= 1 || T >= TC ? de : Math.max(de, Math.min(3 * de, de / q * (1 + (q - 1) * TC / T))) }; };
    let dm = c[c.length - 1][0], r = solve(dm); for (let i = 0; i < 40; i++) { const next = Math.min(c[c.length - 1][0], r.d); if (Math.abs(next - dm) < 1e-7 * dm) break; dm = (dm + next) / 2; r = solve(dm); } // the corner of the curve is looked for at the movement that is reached
    return { ...r, G, m, far: r.d * G, reached: r.d <= c[c.length - 1][0] * (1 + 1e-9), line: [[0, 0], [r.dy * G, r.F * G], [Math.max(r.d, r.dy) * G, r.F * G]] };
  }
  root.Push = { strength, ready, run, at, target, hull, thin, MOST };
})(typeof module === 'object' && module.exports ? module.exports : window);
