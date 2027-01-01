// Isolated footings: pressures on the ground, sliding, and the concrete after EN 1992-1-1:2004. Everything the ground and the concrete resist is given by the user.
// A footing is a block centred on its joint, whose top is where the structure is held. Axes: x and z along its sides, y up. Metres and kN; fck, fcd and fyd in MPa.
(function (root) {
  'use strict';
  const { Edit } = root.Edit ? root : require('./edit.js'), PI = Math.PI, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const ready = (s) => !!s.ground && s.ground.q > 0 && !!s.feet && s.nodes.some((n) => n.foot !== undefined), armed = (g) => g.fck > 0 && g.fcd > 0 && g.fyd > 0 && g.gc > 0;

  // ground that pushes but does not pull, under a rigid rectangle: p = max(0, a + b·x + c·z), for a load V with moments (V·ex, V·ez). → { a, b, c, top, part: how much of the base is pressed }
  function plane(bx, bz, V, ex, ez) {
    const A = bx * bz, I = bx ** 3 * bz / 12, J = bz ** 3 * bx / 12; let q = [V / A, V * ex / I, V * ez / J]; if (Math.abs(ex) * 6 / bx + Math.abs(ez) * 6 / bz <= 1) { const top = q[0] + Math.abs(q[1]) * bx / 2 + Math.abs(q[2]) * bz / 2; return { a: q[0], b: q[1], c: q[2], top, part: 1 }; }
    if (Math.abs(ex) >= bx / 2 || Math.abs(ez) >= bz / 2 || !(V > 0)) return null;
    const corners = [[-bx / 2, -bz / 2], [bx / 2, -bz / 2], [bx / 2, bz / 2], [-bx / 2, bz / 2]], cut = (f) => { const o = []; corners.forEach((p, i) => { const r = corners[(i + 1) % 4], u = f(p), v = f(r); if (u >= 0) o.push(p); if ((u > 0 && v < 0) || (u < 0 && v > 0)) { const t = u / (u - v); o.push([p[0] + (r[0] - p[0]) * t, p[1] + (r[1] - p[1]) * t]); } }); return o; };
    const sums = (l) => { let S = 0, X = 0, Z = 0, XX = 0, ZZ = 0, XZ = 0; l.forEach((p, i) => { const r = l[(i + 1) % l.length], k = p[0] * r[1] - r[0] * p[1]; S += k / 2; X += k * (p[0] + r[0]) / 6; Z += k * (p[1] + r[1]) / 6; XX += k * (p[0] ** 2 + p[0] * r[0] + r[0] ** 2) / 12; ZZ += k * (p[1] ** 2 + p[1] * r[1] + r[1] ** 2) / 12; XZ += k * (p[0] * r[1] + 2 * p[0] * p[1] + 2 * r[0] * r[1] + r[0] * p[1]) / 24; }); return [[S, X, Z], [X, XX, XZ], [Z, XZ, ZZ], S]; };
    const solve3 = (M, b) => { const m = M.map((r, i) => [...r, b[i]]); for (let k = 0; k < 3; k++) { let p = k; for (let i = k + 1; i < 3; i++) if (Math.abs(m[i][k]) > Math.abs(m[p][k])) p = i; if (Math.abs(m[p][k]) < 1e-300) return null; [m[k], m[p]] = [m[p], m[k]]; for (let i = 0; i < 3; i++) if (i !== k) { const f = m[i][k] / m[k][k]; for (let j = k; j < 4; j++) m[i][j] -= f * m[k][j]; } } return m.map((r, i) => r[3] / r[i]); };
    const want = [V, V * ex, V * ez], off = (v) => { const l = cut((p) => v[0] + v[1] * p[0] + v[2] * p[1]); if (l.length < 3) return null; const M = sums(l), r = [0, 1, 2].map((i) => M[i][0] * v[0] + M[i][1] * v[1] + M[i][2] * v[2] - want[i]); return { r, M, size: Math.hypot(r[0], r[1] / bx, r[2] / bz) }; }; // each step takes the part that is pressed now as if it were all the base
    let now = off(q); if (!now) return null; for (let i = 0; i < 200 && now.size > 1e-10 * V; i++) { const d = solve3(now.M.slice(0, 3), now.r); if (!d) return null; let t = 1, next = null, v = q; for (let k = 0; k < 40; k++, t /= 2) { v = q.map((x, j) => x - t * d[j]); next = off(v); if (next && next.size < now.size) break; next = null; } if (!next) break; q = v; now = next; }
    if (now.size > 1e-6 * V) return null; return { a: q[0], b: q[1], c: q[2], top: Math.max(...corners.map((p) => q[0] + q[1] * p[0] + q[2] * p[1])), part: now.M[3] / A };
  }

  // moment (kN·m) and shear (kN) that the pressure makes at a line x = x0 on the side `way` (±1), over the whole width; off: what weighs on the base and is not felt by the concrete (kN/m²)
  function outstand(p, bx, bz, x0, way, off) {
    let M = 0, V = 0; const n = 48, m = 24, e = bx / 2 - way * x0; if (e <= 0) return { M: 0, V: 0 }; for (let i = 0; i < n; i++) { const d = e * (i + 0.5) / n, x = x0 + way * d; let q = 0; if (p.even) q = Math.max(0, Math.min(p.x1, x + e / n / 2) - Math.max(p.x0, x - e / n / 2)) / (e / n) * p.even * (p.z1 - p.z0); else for (let j = 0; j < m; j++) q += Math.max(0, p.a + p.b * x + p.c * bz * ((j + 0.5) / m - 0.5)) * bz / m; q -= off * bz; M += q * d * e / n; V += q * e / n; } return { M, V };
  }
  const bars = (M, b, d, fcd, fyd) => { if (M <= 0) return 0; const k = M / (b * d * d * fcd * 1e3); if (k > 0.48) return Infinity; const z = Math.min(0.95 * d, d / 2 * (1 + Math.sqrt(1 - 2 * k))); return M / z / (fyd * 1e3) * 1e4; }; // cm²
  // what the concrete takes without links (MPa), with the steel rho (0 when it is not known)
  const plain = (d, fck, gc, rho) => { const k = Math.min(2, 1 + Math.sqrt(0.2 / d)); return Math.max(0.18 / gc * k * (100 * Math.min(0.02, rho) * fck) ** (1 / 3), 0.035 * k ** 1.5 * Math.sqrt(fck)); };

  // one footing with the forces that the structure leaves on its top: { N (down), Hx, Hz, Mx, Mz } about the axes x and z. f: { bx, bz, h }, g: the data of the ground and the concrete, c: [side of the column along x, along z] (m)
  function one(f, g, F, c, two = false) {
    const { bx, bz, h } = f, W = (g.w || 0) * bx * bz * h, V = F.N + W, H = Math.hypot(F.Hx, F.Hz), Mz = F.Mz - F.Hx * h, Mx = F.Mx + F.Hz * h, ex = V > 0 ? -Mz / V : Infinity, ez = V > 0 ? (two ? 0 : Mx / V) : Infinity, o = { V, H, W, ex, ez, N: F.N };
    if (!(V > 0) || Math.abs(ex) >= bx / 2 || Math.abs(ez) >= bz / 2) return { ...o, falls: true, ground: Infinity, slide: V > 0 && g.mu ? H / g.mu / V : H > 0 ? Infinity : 0, ratio: Infinity };
    const bx1 = bx - 2 * Math.abs(ex), bz1 = bz - 2 * Math.abs(ez), even = V / bx1 / bz1, t = plane(bx, bz, V, ex, ez), top = t ? t.top : Infinity, line = g.way === 'line', p = line && t ? t : { even, x0: ex - bx1 / 2, x1: ex + bx1 / 2, z0: ez - bz1 / 2, z1: ez + bz1 / 2 }, turned = line && t ? { a: t.a, b: t.c, c: t.b } : { even, x0: p.z0, x1: p.z1, z0: p.x0, z1: p.x1 };
    Object.assign(o, { even, top, part: t ? t.part : 0, press: line ? top : even }); o.ground = o.press / g.q; o.slide = H < 1e-9 * V ? 0 : g.mu ? H / g.mu / V : null; o.ratio = Math.max(o.ground, o.slide || 0);
    if (!armed(g)) return o; const d = h - (g.c || 0) / 100, self = W / bx / bz; if (!(d > 0)) return o; o.d = d; const side = (q, b, l, c1) => { const a = [1, -1].map((w) => outstand(q, b, l, w * c1 / 2, w, self)), M = Math.max(0, ...a.map((x) => x.M)), up = Math.max(0, ...a.map((x) => -x.M)), v = Math.max(0, ...[1, -1].map((w) => outstand(q, b, l, w * (c1 / 2 + d), w, self).V)); return { M, up, As: bars(M, l, d, g.fcd, g.fyd) / l, v: v / l / d / 1e3 }; };
    o.x = side(p, bx, bz, c[0]); o.z = side(turned, bz, bx, c[1]); const r = g.as ? g.as / 1e4 / d : 0; o.vc = plain(d, g.fck, g.gc, r); o.shear = Math.max(o.x.v, o.z.v) / o.vc;
    // punching on the perimeters up to 2d away, 6.4.4(2): the ground under the perimeter goes straight into the column
    const [c1, c2] = c, net = (F.N > 0 ? F.N : 0) / (line ? bx * bz : bx1 * bz1), Med = Math.hypot(Mz, Mx); let worst = { ratio: 0 }; for (let i = 1; i <= 40; i++) { const a = 2 * d * i / 40, u = 2 * (c1 + c2) + 2 * PI * a, Ain = c1 * c2 + 2 * a * (c1 + c2) + PI * a * a; if (c1 / 2 + a > bx / 2 || c2 / 2 + a > bz / 2) break; const Vr = Math.max(0, F.N - net * Ain), Wp = c1 * c1 / 2 + c1 * c2 + 2 * c2 * a + 4 * a * a + PI * a * c1, beta = Vr > 0 ? 1 + 0.6 * Med * u / (Vr * Wp) : 1, v = beta * Vr / u / d / 1e3, vr = o.vc * 2 * d / a; if (v / vr > worst.ratio) worst = { ratio: v / vr, a, u, V: Vr, beta, v, vr }; } o.punch = worst;
    const nu = 0.6 * (1 - g.fck / 250), v0 = (F.N > 0 ? F.N : 0) / (2 * (c1 + c2)) / d / 1e3; o.face = v0 / (0.4 * nu * g.fcd); o.low = 100 * Math.max(0.26 * (g.fck <= 50 ? 0.3 * g.fck ** (2 / 3) : 2.12 * Math.log(1 + (g.fck + 8) / 10)) / (g.fyd * 1.15), 0.0013) * d * 100; // least steel of 9.2.1.1, cm²/m, taking γs = 1.15 to go back from fyd
    o.steel = Number.isFinite(o.x.As + o.z.As) ? 0 : Infinity; o.hog = Math.max(o.x.up, o.z.up); o.ratio = Math.max(o.ratio, o.shear, worst.ratio, o.face, o.steel); return o;
  }

  // the column that stands on a joint: its sides along x and z (m)
  function column(s, i) { let best = null; s.bars.forEach((b) => { if (b.a !== i && b.b !== i) return; const o = s.nodes[b.a === i ? b.b : b.a], n = s.nodes[i], L = Edit.length(s, b), up = (o.y - n.y) / L; if (up > 0.3 && (!best || up > best.up)) { const c = s.sections[b.sec], t = s.dim === 3 ? Math.abs(Math.sin((b.beta || 0) * PI / 180)) : 0, k = Math.sqrt(Math.max(0, 1 - t * t)); best = { up, c: [Math.max(0.05, (c.h * k + c.b * t) / 100), Math.max(0.05, (c.b * k + c.h * t) / 100)] }; } }); return best ? best.c : [0.3, 0.3]; }
  // what the support takes, as loads on the footing. r: a solved structure
  function loads(s, r, i) { const q = r.reactions[i], k = s.dim === 3 ? q : [q[0], q[1], 0, 0, 0, q[2]]; return { N: k[1], Hx: -k[0], Hz: -k[2], Mx: -k[3], Mz: -k[5] }; }
  // results: [{ name, r }]. → [{ node, foot, and the worst of each check with the name of its result }]
  function check(s, results) {
    if (!ready(s)) return []; return s.nodes.flatMap((n, i) => { if (n.foot === undefined || !s.feet[n.foot]) return []; const c = column(s, i); let all = null; const most = {}; for (const { name, r } of results) { const o = { ...one(s.feet[n.foot], s.ground, loads(s, r, i), c, s.dim === 2), name }; for (const k of ['ground', 'slide', 'shear']) if (o[k] !== undefined && o[k] !== null && (most[k] === undefined || o[k] > most[k])) most[k] = o[k]; if (o.punch) most.punch = Math.max(most.punch || 0, o.punch.ratio, o.face); if (o.x) { most.Asx = Math.max(most.Asx || 0, o.x.As); most.Asz = Math.max(most.Asz || 0, o.z.As); most.low = o.low; most.hog = Math.max(most.hog || 0, o.hog); } if (!all || o.ratio > all.ratio) all = o; } return [{ node: i, foot: n.foot, c, ...all, most }]; });
  }
  // the smallest footing, in steps of 5 cm and as deep as it needs, that takes all the results. flat: [{ F, c }]
  function size(g, cases, two, old = {}) {
    const fits = (f) => cases.every(({ F, c }) => one(f, g, F, c, two).ratio <= 1), up = (v) => Math.ceil(v * 20 - 1e-9) / 20, least = up(Math.max(0.5, ...cases.map(({ c }) => Math.max(...c) + 0.1)));
    for (let h = 0.3; h <= 3.001; h += 0.05) { const H = +h.toFixed(2), f = (b) => ({ bx: +b.toFixed(2), bz: two && old.bz ? old.bz : +b.toFixed(2), h: H }); let lo = least, hi = least; const ok = (b) => fits(f(b)); while (!ok(hi) && hi < 30) hi *= 1.25; hi = up(hi); if (hi > 31) continue; while (hi - lo > 0.0501) { const m = up((lo + hi) / 2); if (m >= hi) break; if (ok(m)) hi = m; else lo = m; } if (ok(hi)) { const ground = (b) => cases.every(({ F, c }) => { const o = one(f(b), { ...g, fck: 0 }, F, c, two); return o.ratio <= 1; }); if (hi - 0.051 > least && ground(hi - 0.05) && h < 2.5) continue; return f(hi); } } return null; // a deeper one is tried while it is the concrete, and not the ground, that asks for a larger base
  }
  root.Footing = { plane, outstand, one, check, ready, armed, size, column, loads };
})(typeof module === 'object' && module.exports ? module.exports : window);
