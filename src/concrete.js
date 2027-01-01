// Concrete sections: plain, reinforced and prestressed. Any shape with a vertical axis of symmetry, bending both ways.
// Plane sections, no slip, and the stress laws of EN 1992-1-1:2004. The integrals are exact: the shape is a polygon and it is cut where a law changes.
// Units in a spec: cm, mm (bars), MPa. Inside: metres and kN. Signs as in core.js: tension is positive and M is positive when it stretches the lower face.
(function (root) {
  'use strict';
  const S = root.Sections || require('./sections.js').Sections, KINDS = ['rect', 'tee', 'eye', 'box', 'round', 'ring', 'levels'], TYPES = ['plain', 'rebar', 'pre'], PI = Math.PI;
  const SIZES = { rect: { b: 30, h: 50 }, tee: { b: 80, h: 60, bw: 25, tf: 12 }, eye: { b: 50, h: 100, bw: 16, tf: 14, b2: 50, tb: 18 }, box: { b: 200, h: 120, bw: 25, tf: 22, tb: 18 }, round: { h: 60 }, ring: { h: 80, t: 15 }, levels: { list: [[0, 40], [20, 40], [35, 15], [70, 15], [80, 60], [90, 60]] } };
  const span = (z) => z.h || z.list[z.list.length - 1][0];
  // a new spec, with bars that suit its size
  function fresh(kind = 'rect', type = 'rebar') {
    const size = JSON.parse(JSON.stringify(SIZES[kind])), h = span(size), o = { kind, type, size, fck: type === 'pre' ? 40 : type === 'plain' ? 25 : 30, gc: 1.5, acc: type === 'plain' ? 0.8 : 1, act: type === 'plain' ? 0.8 : 1, g: 25, phi: 0, soft: 1, fyk: 500, gs: 1.15, Es: 200, eud: 0, c: 5, net: true, rows: [], tendons: [], fpk: 1640, gp: 1.15, Ep: 195, stir: { d: 0, legs: 2, s: 20, cot: 1 } };
    if (type !== 'plain') { o.stir.d = 8; o.rows = /round|ring/.test(kind) ? [{ n: 8, d: 20, ring: true, y: 5 }] : [{ n: 4, d: 20, y: 5 }, { n: 2, d: 12, y: h - 5 }]; } if (type === 'pre') { if (!o.rows[0].ring) o.rows[0].d = 12; o.tendons = [{ n: 6, A: 140, y: Math.max(8, Math.round(h * 0.12)), s: 1100 }]; } return o;
  }

  // ---- shape: loops of [z, y] in metres, from the lowest point; holes are told by even and odd ----
  const circle = (r, cy, n = 96) => { const k = Math.sqrt(2 * PI / n / Math.sin(2 * PI / n)); return Array.from({ length: n }, (_, i) => [r * k * Math.cos(2 * PI * (i + 0.5) / n), cy + r * k * Math.sin(2 * PI * (i + 0.5) / n)]); }; // a polygon with the area of the circle
  function loops({ kind, size: z }) {
    const m = (v) => v / 100, levels = (l) => [...l.map(([y, b]) => [m(b) / 2, m(y)]), ...l.slice().reverse().map(([y, b]) => [-m(b) / 2, m(y)])]; if (kind === 'rect') return [levels([[0, z.b], [z.h, z.b]])]; if (kind === 'tee') return [levels([[0, z.bw], [z.h - z.tf, z.bw], [z.h - z.tf, z.b], [z.h, z.b]])];
    if (kind === 'eye') return [levels([[0, z.b2], [z.tb, z.b2], [z.tb, z.bw], [z.h - z.tf, z.bw], [z.h - z.tf, z.b], [z.h, z.b]])]; if (kind === 'box') return [levels([[0, z.b], [z.h, z.b]]), levels([[z.tb, z.b - 2 * z.bw], [z.h - z.tf, z.b - 2 * z.bw]])];
    if (kind === 'round') return [circle(m(z.h) / 2, m(z.h) / 2)]; if (kind === 'ring') return [circle(m(z.h) / 2, m(z.h) / 2), circle(m(z.h) / 2 - m(z.t), m(z.h) / 2)]; return [levels(z.list)];
  }
  // widths of the section at a height (cm): [from, to] pairs
  function chords(shape, v, dir = 1) { const u = []; for (const l of shape) for (let i = 0; i < l.length; i++) { const p = l[i], q = l[(i + 1) % l.length], a = p[dir], b = q[dir]; if ((a <= v) !== (b <= v)) u.push(p[1 - dir] + (q[1 - dir] - p[1 - dir]) * (v - a) / (b - a)); } u.sort((a, b) => a - b); return u.reduce((o, x, i) => (i % 2 ? (o[o.length - 1].push(x), o) : [...o, [x]]), []).filter((p) => p.length === 2); }
  function moments(shape) { // area, height of the centroid and both inertias about it
    let A = 0, Q = 0, I = 0, I2 = 0; shape.forEach((l, k) => { let a = 0, q = 0, i = 0, j = 0; for (let n = 0; n < l.length; n++) { const [x0, y0] = l[n], [x1, y1] = l[(n + 1) % l.length], c = x0 * y1 - x1 * y0; a += c / 2; q += c * (y0 + y1) / 6; i += c * (y0 * y0 + y0 * y1 + y1 * y1) / 12; j += c * (x0 * x0 + x0 * x1 + x1 * x1) / 12; } const s = Math.sign(a) * (k ? -1 : 1); A += s * a; Q += s * q; I += s * i; I2 += s * j; }); const y = Q / A; return { A, y, I: I - A * y * y, I2 };
  }
  const keep = (v) => +v.toPrecision(6);
  // what the frame needs, in the units of the section list: cm², cm⁴, GPa
  function forFrame(spec) {
    const { kind, size: z } = spec, shape = loops(spec), m = moments(shape), E = modulus(spec), strip = (b, h) => { const [a, c] = b < h ? [b, h] : [h, b]; return c * a ** 3 * (1 / 3 - 0.21 * a / c * (1 - a ** 4 / 12 / c ** 4)); }; let J, As, As2; const A = m.A * 1e4, h = span(z), b = Math.max(...shape[0].map((p) => p[0])) * 200;
    if (kind === 'rect') { J = strip(z.b, z.h); As = As2 = A * 5 / 6; } else if (kind === 'tee') { J = strip(z.b, z.tf) + strip(z.bw, z.h - z.tf); As = z.bw * z.h * 5 / 6; As2 = z.b * z.tf * 5 / 6; } else if (kind === 'eye') { J = strip(z.b, z.tf) + strip(z.b2, z.tb) + strip(z.bw, z.h - z.tf - z.tb); As = z.bw * z.h * 0.9; As2 = (z.b * z.tf + z.b2 * z.tb) * 5 / 6; }
    else if (kind === 'box') { const H = z.h - (z.tf + z.tb) / 2, B = z.b - z.bw; J = 4 * (H * B) ** 2 / (B / z.tf + B / z.tb + 2 * H / z.bw); As = 2 * z.bw * z.h * 0.9; As2 = (z.tf + z.tb) * z.b * 0.9; } else if (kind === 'round') { J = 2 * m.I * 1e8; As = As2 = 0.9 * A; } else if (kind === 'ring') { const t = S.tube(z.h * 10, z.t * 10); J = 2 * m.I * 1e8; As = As2 = t.As; } else { let w = Infinity; for (let i = 1; i < 40; i++) w = Math.min(w, chords(shape, h / 100 * i / 40).reduce((a, [p, q]) => a + q - p, 0) * 100); J = z.list.slice(1).reduce((a, [y, x], i) => a + (y > z.list[i][0] ? strip((x + z.list[i][1]) / 2, y - z.list[i][0]) : 0), 0); As = w * h * 5 / 6; As2 = A * 5 / 6; }
    return { E: keep(E), G: keep(E / 2.4), g: spec.g, t: 10, A: keep(A), I: keep(m.I * 1e8 * spec.soft), I2: keep(m.I2 * 1e8 * spec.soft), J: keep(J * spec.soft), As: keep(As), As2: keep(As2), h, b: keep(b), form: ['C'] };
  }

  // ---- materials of EN 1992-1-1:2004, table 3.1 ----
  const fcm = (c) => c.fck + 8, modulus = (c) => 22 * (fcm(c) / 10) ** 0.3, fctm = (c) => (c.fck <= 50 ? 0.3 * c.fck ** (2 / 3) : 2.12 * Math.log(1 + fcm(c) / 10));
  const design = (c) => ({ fcd: c.acc * c.fck / c.gc, fyd: c.fyk / c.gs, fpd: c.fpk / c.gp, fctd: c.act * 0.7 * fctm(c) / c.gc });
  const limits = (f) => (f <= 50 ? { e2: 0.002, eu: 0.0035, n: 2 } : { e2: (2 + 0.085 * (f - 50) ** 0.53) / 1e3, eu: (2.6 + 35 * ((90 - f) / 100) ** 4) / 1e3, n: 1.4 + 23.4 * ((90 - f) / 100) ** 4 });
  // laws: { cuts: strains where the formula changes, at(strain) → kN/m² }
  const ultimate = (c) => { const { e2, n } = limits(c.fck), f = design(c).fcd * 1e3; return { cuts: [0, -e2], at: (e) => (e >= 0 ? 0 : e <= -e2 ? -f : -f * (1 - (1 + e / e2) ** n)) }; };
  const elastic = (c, tension) => { const E = modulus(c) * 1e6 / (1 + c.phi); return { cuts: [0], at: (e) => (e > 0 && !tension ? 0 : E * e) }; };
  // 3.1.5, for the real behaviour. f: MPa, E: GPa; creep stretches the strains; tension: whether it holds up to fctm
  const sargin = (c, f, E0, creep, tension) => { const E = E0 * 1e6, g = 1 + creep, e1 = Math.min(0.7 * fcm(c) ** 0.31, 2.8) / 1e3, eu = (c.fck <= 50 ? 3.5 : 2.8 + 27 * ((98 - fcm(c)) / 100) ** 4) / 1e3, k = 1.05 * E * e1 / (f * 1e3), et = tension ? fctm(c) * 1e3 / E : 0; return { eu: eu * g, cuts: [0, et, -e1 * g, -eu * g], at: (e) => { if (e >= 0) return e <= et ? E * e : 0; const q = -e / e1 / g; if (-e > eu * g * (1 + 1e-12)) return 0; return -f * 1e3 * (k * q - q * q) / (1 + (k - 2) * q); } }; };
  const mean = (c) => sargin(c, fcm(c), modulus(c), 0, true);
  const bar = (f, E) => (e) => Math.max(-f, Math.min(f, E * e)); // MPa, GPa·1000

  // ---- the section ready to be asked ----
  function build(spec, { pull = 1, shift = 0 } = {}) { // pull: how much of the prestress is there; shift: tendons raised (m)
    const raw = loops(spec), m = moments(raw), h = span(spec.size) / 100, shape = raw.map((l) => l.map(([z, y]) => [z, y - m.y])), bars = [], c = spec.c / 100;
    const seats = (n, y, off) => { if (n < 1) return []; const ch = chords(raw, Math.min(h * 0.999, Math.max(h * 0.001, y))); if (!ch.length) return Array(n).fill(0); const a = ch[0][0], b = ch[ch.length - 1][1]; if (ch.length > 1) return Array.from({ length: n }, (_, i) => { const [p, q] = ch[i % 2 ? ch.length - 1 : 0]; return n % 2 && i === n - 1 ? 0 : (p + q) / 2; }); const r = Math.max(0, (b - a) / 2 - off); return n === 1 ? [0] : Array.from({ length: n }, (_, i) => -r + 2 * r * i / (n - 1)); };
    if (spec.type !== 'plain') for (const [row, r] of spec.rows.entries()) { const A = PI * r.d ** 2 / 4e6; if (r.ring) { const R = Math.max(0.01, h / 2 - r.y / 100); for (let i = 0; i < r.n; i++) { const a = 2 * PI * i / r.n - PI / 2; bars.push({ A, d: r.d, y: h / 2 + R * Math.sin(a) - m.y, z: R * Math.cos(a), e0: 0, row }); } } else seats(r.n, r.y / 100, c).forEach((z) => bars.push({ A, d: r.d, y: r.y / 100 - m.y, z, e0: 0, row })); }
    const o = { spec, h, m, shape, bars, yb: -m.y, yt: h - m.y, cache: new Map() }; let P = 0, Mp = 0; if (spec.type === 'pre' && pull) for (const [row, t] of spec.tendons.entries()) { const y = t.y / 100 + shift, F = t.n * t.A * t.s * 1e-3 * pull; P += F; Mp += F * (y - m.y); seats(t.n, y, c + 0.02).forEach((z) => bars.push({ A: t.A / 1e6, y: y - m.y, z, s: t.s * pull, on: true, e0: 0, row })); }
    o.P = P; o.Mp = Mp; if (P) { const own = plane(o, elastic({ ...spec, phi: 0 }, true), (b) => (b.on ? () => b.s : (e) => spec.Es * 1e3 * e), 0, 0, 0, true); if (own) for (const b of bars) if (b.on) b.e0 = b.s / (spec.Ep * 1e3) - (own.e - own.k * b.y - own.k2 * b.z); } return o; // the strain a tendon has when the concrete next to it has none
  }

  const G5 = [[-0.9061798459386640, 0.2369268850561891], [-0.5384693101056831, 0.4786286704993665], [0, 0.5688888888888889], [0.5384693101056831, 0.4786286704993665], [0.9061798459386640, 0.2369268850561891]];
  // the shape in slices across a direction: between two corners the width is a line and its first moment a parabola
  function slices(o, c, s) {
    const key = `${c.toFixed(9)},${s.toFixed(9)}`; let list = o.cache.get(key); if (list) return list; const turned = o.shape.map((l) => l.map(([z, y]) => [-s * y + c * z, c * y + s * z])), v = [...new Set(turned.flat().map((p) => +p[1].toFixed(12)))].sort((a, b) => a - b); list = [];
    for (let i = 0; i + 1 < v.length; i++) { const a = v[i], b = v[i + 1]; if (b - a < 1e-9) continue; const at = (t) => { const ch = chords(turned, a + (b - a) * t); return ch.reduce((q, [p, r]) => [q[0] + r - p, q[1] + (r * r - p * p) / 2], [0, 0]); }, [w1, q1] = at(0.25), [, q2] = at(0.5), [w3, q3] = at(0.75); list.push({ a, b, w0: 1.5 * w1 - 0.5 * w3, w1: 1.5 * w3 - 0.5 * w1, q: [q1, q2, q3] }); }
    list.lo = v[0]; list.hi = v[v.length - 1]; if (o.cache.size > 400) o.cache.clear(); o.cache.set(key, list); return list;
  }
  // N, M, M2 of the strain e − k·y − k2·z. steel(bar) gives the law of each bar, in MPa
  function forces(o, law, steel, e, k, k2) {
    const K = Math.hypot(k, k2), c = K > 1e-12 ? k / K : 1, s = K > 1e-12 ? k2 / K : 0, list = slices(o, c, s); let N = 0, V = 0, U = 0; const cuts = K > 1e-12 ? law.cuts.map((x) => (e - x) / K).sort((a, b) => a - b) : [];
    for (const { a, b, w0, w1, q } of list) { let from = a; const L = b - a, ends = cuts.filter((v) => v > a + 1e-12 && v < b - 1e-12); ends.push(b); for (const to of ends) { const mid = (from + to) / 2, half = (to - from) / 2; for (const [x, g] of G5) { const v = mid + half * x, f = law.at(e - K * v) * g * half; if (!f) continue; const t = (v - a) / L, w = w0 + (w1 - w0) * t, r = 4 * t - 2; N += f * w; V += f * w * v; U += f * (q[1] + (q[2] - q[0]) / 2 * r + (q[0] - 2 * q[1] + q[2]) / 2 * r * r); } from = to; } }
    let M = -(c * V - s * U), M2 = -(s * V + c * U); for (const b of o.bars) { const x = e - k * b.y - k2 * b.z, F = b.A * (steel(b)(x + b.e0) * 1e3 - (o.spec.net ? law.at(x) : 0)); N += F; M -= F * b.y; M2 -= F * b.z; } return { N, M, M2 };
  }
  // the strain plane that balances N, M and M2 (Newton); null if there is none
  function plane(o, law, steel, N, M, M2, flat = false) {
    const E = modulus(o.spec) * 1e6 / (1 + o.spec.phi), { A, I, I2 } = o.m, three = !flat && Math.abs(M2) > 1e-9 * (Math.abs(M) + 1), size = [E * A * 1e-3, E * I * 1e-3 / o.h, E * I2 * 1e-3 / o.h], want = [N, M, M2]; let x = [N / E / A, M / E / I, three ? M2 / E / I2 : 0]; const n = three ? 3 : 2, get = (p) => { const f = forces(o, law, steel, ...p); return [f.N, f.M, f.M2]; }, miss = (f) => Math.max(...f.slice(0, n).map((v, i) => Math.abs(v - want[i]) / size[i])); let f = get(x), r = miss(f);
    for (let t = 0; t < 80 && r > 1e-12; t++) { const J = []; for (let j = 0; j < n; j++) { const d = (j ? 1e-9 / o.h : 1e-9) * (x[j] > 0 ? -1 : 1), y = x.slice(); y[j] += d; const g = get(y); for (let i = 0; i < n; i++) (J[i] = J[i] || [])[j] = (g[i] - f[i]) / d; } const step = solve(J, want.slice(0, n).map((v, i) => v - f[i])); if (!step) return null; let q = 1, y, g, z; for (;;) { y = x.map((v, i) => v + (step[i] || 0) * q); g = get(y); z = miss(g); if (z < r || q < 1e-4) break; q /= 2; } if (q < 1e-4 && z >= r) break; x = y; f = g; r = z; }
    return r < 1e-7 ? { e: x[0], k: x[1], k2: x[2] } : null;
  }
  function solve(A, b) { const n = b.length, M = A.map((r, i) => [...r, b[i]]), g = M.map((r) => Math.max(...r.slice(0, n).map(Math.abs))); for (let k = 0; k < n; k++) { let p = k; for (let i = k + 1; i < n; i++) if (Math.abs(M[i][k]) / g[i] > Math.abs(M[p][k]) / g[p]) p = i; if (!(Math.abs(M[p][k]) > 1e-9 * g[p])) return null; [M[p], M[k]] = [M[k], M[p]]; [g[p], g[k]] = [g[k], g[p]]; for (let i = 0; i < n; i++) if (i !== k) { const f = M[i][k] / M[k][k]; for (let j = k; j <= n; j++) M[i][j] -= f * M[k][j]; } } return M.map((r, i) => r[n] / r[i]); }

  // ---- failure ----
  const steels = (c) => { const { fyd, fpd } = design(c), a = bar(fyd, c.Es * 1e3), b = bar(fpd, c.Ep * 1e3); return (x) => (x.on ? b : a); };
  // strains at failure with the neutral axis at depth x; (c, s) points to the side in compression
  function collapse(o, x, c, s, law = ultimate(o.spec), { e2, eu } = limits(o.spec.fck)) {
    const l = slices(o, c, s), H = l.hi - l.lo, t = (1 - e2 / eu) * H; let K, e; if (x <= H) { K = x > 0 ? eu / x : Infinity; if (o.spec.eud && o.bars.length) { const deep = l.hi - Math.min(...o.bars.map((b) => c * b.y + s * b.z)), top = o.spec.eud / 1e3; if (x < deep) K = Math.min(K, top / (deep - x)); } e = K * (l.hi - x); } else { K = e2 / (x - t); e = -e2 + K * (l.hi - t); }
    const f = forces(o, law, steels(o.spec), e, K * c, K * s); return { ...f, x, e, k: K * c, k2: K * s, H };
  }
  function pull(o) { const g = steels(o.spec); let N = 0, M = 0, M2 = 0; for (const b of o.bars) { const F = b.A * g(b)(1) * 1e3; N += F; M -= F * b.y; M2 -= F * b.z; } return { N, M, M2 }; } // everything in tension
  const press = (o) => collapse(o, 1e7 * o.h, 1, 0);
  // failure with a given N, looking in one direction
  function failing(o, N, c, s) {
    const T = pull(o), at = (q) => collapse(o, (slices(o, c, s).hi - slices(o, c, s).lo) * q / (1 - q), c, s); if (N > T.N * (1 + 1e-9) + 1e-9) return null; let a = 1e-7, b = 1 - 1e-7, fa = at(a), fb = at(b); if (N >= fa.N) return fa.N - N > -1e-6 * (1 + Math.abs(N)) || !o.spec.eud ? { ...fa, ...T } : fa; if (N < fb.N) return null;
    for (let i = 0; i < 60 && b - a > 1e-13; i++) { let q = i % 3 === 2 ? (a + b) / 2 : a + (b - a) * (fa.N - N) / (fa.N - fb.N || 1); if (!(q > a && q < b)) q = (a + b) / 2; const f = at(q); if (Math.abs(f.N - N) < 1e-9 * (1 + Math.abs(N) + Math.abs(fb.N))) return f; if (f.N > N) { a = q; fa = f; } else { b = q; fb = f; } } return at((a + b) / 2);
  }
  // Plain concrete may also count on its tensile strength
  const plain = (o, N, side) => { if (o.spec.type !== 'plain') return 0; const { fctd, fcd } = design(o.spec), { A, I } = o.m, low = side > 0 ? -o.yb : o.yt, high = o.h - low; return Math.max(0, Math.min((fctd * 1e3 - N / A) * I / low, (fcd * 1e3 + N / A) * I / high)); };
  // how close N, M, M2 are to failure, keeping N. ratio 1: at the limit
  function check(o, N, M, M2 = 0) {
    const T = pull(o), C = o.press || (o.press = press(o)), only = N > 0 ? N / T.N : N / C.N, both = Math.hypot(M, M2), tiny = 1e-6 * Math.abs(C.N) * o.h; if (o.spec.type === 'plain' && N > 0) { const f = plain(o, N, M < 0 ? -1 : 1); return { ratio: f > 0 ? Math.max(N / o.m.A / 1e3 / design(o.spec).fctd, both / f) : Infinity, MR: f, NR: design(o.spec).fctd * 1e3 * o.m.A }; }
    const N1 = N > 0 ? T.N : C.N; if (!(only <= 1)) return { ratio: only, MR: 0, NR: N1 }; if (both < tiny && !o.P) return { ratio: only || 0, MR: 0, NR: N1 };
    if (Math.abs(M2) < 1e-7 * both || both < tiny) { const side = M < 0 ? -1 : 1, f = failing(o, N, side, 0); if (!f) return { ratio: Infinity, MR: 0, NR: N1 }; const MR = Math.max(f.M * side, plain(o, N, side)); if (o.P && both < Math.abs(o.Mp)) { const back = failing(o, N, -side, 0); if (back && back.M * side > Math.abs(M)) return { ratio: Infinity, MR: 0, NR: N1, fail: back }; } return { ratio: Math.max(only, MR > tiny ? both / MR : both < tiny ? 0 : Infinity), MR: MR * side, NR: N1, fail: f }; }
    const aim = Math.atan2(M2, M), off = (t) => { const f = failing(o, N, Math.cos(t), Math.sin(t)); if (!f) return null; let d = Math.atan2(f.M2, f.M) - aim; d -= 2 * PI * Math.round(d / 2 / PI); return { t, f, d }; }; let a = off(aim - 1.5), b = off(aim + 1.5); if (!a || !b) return { ratio: Infinity, MR: 0, NR: N1 }; let m = a;
    for (let i = 0; i < 40; i++) { let t = i % 3 === 2 || !(a.d < 0 && b.d > 0) ? (a.t + b.t) / 2 : a.t + (b.t - a.t) * a.d / (a.d - b.d); m = off(t); if (Math.abs(m.d) < 1e-6 || b.t - a.t < 1e-9) break; if (m.d < 0) a = m; else b = m; }
    const MR = Math.hypot(m.f.M, m.f.M2); return { ratio: Math.max(only, both / MR), MR, NR: N1, fail: m.f };
  }
  // the N–M diagram for bending in one plane: right side and left side
  function interaction(o, n = 70) { const out = []; for (const side of [1, -1]) { const l = [{ ...pull(o), x: 0 }]; for (let i = 1; i < n; i++) { const q = i / n; l.push(collapse(o, o.h * (q < 0.75 ? q / 0.75 * 1 : 1 + 6 * ((q - 0.75) / 0.25) ** 2 / (1.02 - (q - 0.75) / 0.25)), side, 0)); } l.push(press(o)); if (o.spec.type === 'plain') { const low = design(o.spec).fctd * 1e3 * o.m.A; l.forEach((p) => { p.M = side * Math.max(side * p.M, plain(o, p.N, side)); }); l.unshift(...[1, 0.75, 0.5, 0.25].map((q) => ({ N: low * q, M: side * plain(o, low * q, side) }))); } out.push(l.map((p) => ({ N: p.N, M: p.M }))); } return out; }

  // ---- service ----
  function service(o, N, M, M2 = 0) { // stresses in MPa, whole or cracked
    const c = o.spec, st = (b) => (e) => (b.on ? c.Ep : c.Es) * 1e3 * e, ends = (p, law) => { const l = slices(o, 1, 0), all = o.shape[0].map(([z, y]) => p.e - p.k * y - p.k2 * z); return { ...p, cmax: law.at(Math.min(...all, l ? Infinity : 0)) / 1e3, tmax: law.at(Math.max(...all)) / 1e3, bars: o.bars.map((b) => st(b)(p.e - p.k * b.y - p.k2 * b.z + b.e0)) }; };
    const w = plane(o, elastic(c, true), st, N, M, M2); if (!w) return null; const whole = ends(w, elastic(c, true)); if (whole.tmax <= fctm(c)) return { ...whole, cracked: false }; const p = plane(o, elastic(c, false), st, N, M, M2); return p ? { ...ends(p, elastic(c, false)), cracked: true } : { cracked: true, none: true };
  }
  // curvature between whole and cracked, 7.4.3, and width of the cracks, 7.3.4. long: under loads that stay
  function bend(o, N, M, long = true) {
    const c = o.spec, st = (b) => (e) => (b.on ? c.Ep : c.Es) * 1e3 * e, w = plane(o, elastic(c, true), st, N, M, 0); if (!w) return null; const out = { k1: w.k, k: w.k, part: 0, w: 0 }, side = M < 0 ? -1 : 1, all = o.shape[0].map(([, y]) => w.e - w.k * y), tens = elastic(c, true).at(Math.max(...all)) / 1e3, f = fctm(c); if (!(tens > f) || c.type === 'plain') return out; const p = plane(o, elastic(c, false), st, N, M, 0); if (!p) return out;
    const Mcr = crack(o, N, side), b = long ? 0.5 : 1; out.part = Math.max(0, 1 - b * (Math.min(1, Math.abs(Mcr / M)) || 0) ** 2); if (!(Mcr * side > 0)) out.part = 1; out.k2 = p.k; out.k = out.part * p.k + (1 - out.part) * w.k;
    const s = o.bars.map((x) => ({ x, s: st(x)(p.e - p.k * x.y + x.e0), e: p.e - p.k * x.y })).filter((q) => q.e > 0 && !q.x.on); if (!s.length) return out; const far = s.reduce((a, q) => (q.e > a.e ? q : a)), low = side > 0 ? o.yb : o.yt, edge = Math.abs(low - far.x.y), zero = Math.abs(p.k) > 1e-15 ? p.e / p.k : Infinity, tall = Math.min(o.h, Math.abs(low - zero)), d = o.h - edge, he = Math.min(2.5 * (o.h - d), N > 0 && tall >= o.h ? o.h / 2 : tall / 3, o.h / 2), near = s.filter((q) => Math.abs(low - q.x.y) <= he + 1e-9), use = near.length ? near : [far], As = use.reduce((t, q) => t + q.x.A, 0), n = 24; let Ac = 0; for (let i = 0; i < n; i++) Ac += chords(o.shape, low + side * he * (i + 0.5) / n).reduce((t, [u, v]) => t + v - u, 0) * he / n;
    const rho = As / Ac, a = c.Es / modulus(c), kt = long ? 0.4 : 0.6, str = Math.max((far.s - kt * f / rho * (1 + a * rho)) / (c.Es * 1e3), 0.6 * far.s / (c.Es * 1e3)), phi = use.reduce((t, q) => t + q.x.d ** 2, 0) / use.reduce((t, q) => t + q.x.d, 0), cover = Math.max(0, edge * 1e3 - phi / 2), other = Math.max(0, p.e - p.k * (low + side * o.h)), face = p.e - p.k * low, k2 = (face + other) / 2 / face; out.sr = 3.4 * cover + 0.425 * 0.8 * k2 * phi / rho; out.strain = str; out.sigma = far.s; out.rho = rho; out.w = out.sr * str; return out;
  }
  function crack(o, N, side) { const c = o.spec, st = (b) => (e) => (b.on ? c.Ep : c.Es) * 1e3 * e, law = elastic({ ...c, phi: 0 }, true), y = side > 0 ? o.yb : o.yt, f = (M) => { const p = plane(o, law, st, N, M, 0); return p ? law.at(p.e - p.k * y) / 1e3 : NaN; }, a = f(0), b = f(side); return (fctm(c) - a) / (b - a) * side; } // moment that cracks it: stresses are linear in M
  function homogenised(o) { const c = o.spec, E = modulus(c); let A = o.m.A, Q = 0; const n = (b) => (b.on ? c.Ep : c.Es) / E - (c.net ? 1 : 0); for (const b of o.bars) { A += n(b) * b.A; Q += n(b) * b.A * b.y; } const y = Q / A; let I = o.m.I + o.m.A * y * y; for (const b of o.bars) I += n(b) * b.A * (b.y - y) ** 2; return { A, y: y + o.m.y, I }; }
  // moment and curvature with the mean strengths, until the concrete crushes
  function curve(o, N, side = 1, n = 60) {
    const c = o.spec, law = mean(c), f = bar(c.fyk, c.Es * 1e3), fp = bar(c.fpk, c.Ep * 1e3), st = (b) => (b.on ? fp : f), edge = side > 0 ? o.yt : -o.yb, at = (k) => { let a = k * edge - law.eu, b = 0.2 + a; if (forces(o, law, st, a, k * side, 0).N > N) return null; for (let i = 0; i < 70; i++) { const m = (a + b) / 2, r = forces(o, law, st, m, k * side, 0).N; if (r > N) b = m; else a = m; } const g = forces(o, law, st, a, k * side, 0); return Math.abs(g.N - N) > 1e-3 * (1 + Math.abs(N)) + 1 ? null : { k: k * side, M: g.M, top: a - k * edge, e: a, steel: o.bars.length ? Math.max(...o.bars.filter((b) => !b.on).map((b) => a - k * side * b.y + b.e0), -1) : -1 }; };
    let lo = 1e-6, hi = 1e-4; const crushed = (p) => !p || p.top < -law.eu; while (hi < 5 && !crushed(at(hi))) { lo = hi; hi *= 2; } for (let i = 0; i < 40; i++) { const m = Math.sqrt(lo * hi); if (crushed(at(m))) hi = m; else lo = m; }
    const u = plane(o, elastic({ ...c, phi: 0 }, true), (b) => (e) => (b.on ? c.Ep : c.Es) * 1e3 * e, N, 0, 0), k0 = u ? u.k * side : 0, pts = []; const kc = crack(o, N, side), p = plane(o, elastic({ ...c, phi: 0 }, true), (b) => (e) => (b.on ? c.Ep : c.Es) * 1e3 * e, N, kc, 0), k1 = p ? p.k * side : 0; for (let i = 0; i <= 8; i++) { const q = at(k0 + (Math.min(k1 * 0.999, lo) - k0) * i / 8); if (q) pts.push(q); } for (let i = 0; i <= n; i++) { const k = k1 * 1.001 + (lo - k1 * 1.001) * (i / n) ** 1.6; if (k > k0 && k1 < lo) { const q = at(k); if (q) pts.push(q); } }
    const ey = c.fyk / c.Es / 1e3, i = pts.findIndex((q) => q.steel >= ey); let yielded = null; if (i > 0) { const a = pts[i - 1], b = pts[i], t = (ey - a.steel) / (b.steel - a.steel); yielded = { k: a.k + (b.k - a.k) * t, M: a.M + (b.M - a.M) * t }; } return { pts, cracked: { M: kc, k: k1 * side }, yielded, last: pts[pts.length - 1] };
  }

  // A slender column by the model column of 5.8.6: strains with design values, deflection l0²·κ/10. What is left for the first-order moment is the
  // difference between what the section gives and what N asks for because the column has moved; its highest point is the strength.
  function slender(o, N, l0, side = 1, n = 80) {
    if (!(N < 0) || !(l0 > 0)) return null; const c = o.spec, D = design(c), law = sargin(c, D.fcd, modulus(c) / 1.2, c.phi, false), sa = bar(D.fyd, c.Es * 1e3), sp = bar(D.fpd, c.Ep * 1e3), st = (b) => (b.on ? sp : sa), edge = side > 0 ? o.yt : -o.yb, P = -N, A = o.m.A;
    const at = (k) => { let a = k * edge - law.eu, b = 0.05 + a; if (forces(o, law, st, a, k * side, 0).N > N) return null; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (forces(o, law, st, m, k * side, 0).N > N) b = m; else a = m; } return forces(o, law, st, a, k * side, 0).M * side; };
    const lambda = l0 / Math.sqrt(o.m.I / A), nu = P / (A * D.fcd * 1e3), limit = 20 * 0.7 * 1.1 * 0.7 / Math.sqrt(nu); if (at(1e-7) === null) return { lambda, limit, nu, pts: [], M1: 0 }; let lo = 1e-7, hi = 1e-3; while (hi < 5 && at(hi) !== null) { lo = hi; hi *= 2; } for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (at(m) === null) hi = m; else lo = m; }
    const pts = []; for (let i = 0; i <= n; i++) { const k = lo * (i / n) ** 1.3, M = at(k); if (M !== null) pts.push({ k, M, M2: P * k * l0 * l0 / 10 }); } let i = 0; pts.forEach((p, j) => { if (p.M - p.M2 > pts[i].M - pts[i].M2) i = j; }); let a = pts[Math.max(0, i - 1)].k, b = pts[Math.min(pts.length - 1, i + 1)].k; const f = (k) => at(k) - P * k * l0 * l0 / 10; for (let q = 0; q < 40; q++) { const x = a + (b - a) * 0.382, y = a + (b - a) * 0.618; if (f(x) > f(y)) b = y; else a = x; } const k = (a + b) / 2, M = at(k); return { lambda, limit, nu, pts, k, M1: Math.max(0, M - P * k * l0 * l0 / 10), M, M2: P * k * l0 * l0 / 10, ei: l0 / 400, section: Math.max(...pts.map((p) => p.M)) };
  }
  // slenderness of a bar as part of a structure, both ways, with its own length, and the limit under which second order may be left out
  function slim(o, N, L, both) { if (!(N < 0)) return null; const { A, I, I2 } = o.m; return { lambda: L / Math.sqrt((both ? Math.min(I, I2) : I) / A), limit: 10.78 / Math.sqrt(-N / (A * design(o.spec).fcd * 1e3)) }; }

  // ---- shear in the plane of the depth: 6.2.2, 6.2.3 and, for plain concrete, 12.6.3 ----
  function shear(o, N, M) {
    const c = o.spec, { fcd, fctd } = design(c); if (/round|ring/.test(c.kind)) return null; const A = o.m.A * 1e6, scp = Math.max(0, (o.P - N) * 1e3 / A), side = M < 0 || (M === 0 && o.Mp > 0) ? -1 : 1;
    if (c.type === 'plain') { const lim = fcd - 2 * Math.sqrt(fctd * (fctd + fcd)), f = Math.sqrt(Math.max(0, fctd * fctd + scp * fctd - (scp > lim ? ((scp - lim) / 2) ** 2 : 0))); return { VR: f * A / 1.5e3, how: 'plain' }; }
    let w = Infinity; for (let i = 6; i < 34; i++) w = Math.min(w, chords(o.shape, o.yb + o.h * i / 40).reduce((a, [p, q]) => a + q - p, 0)); const bw = w * 1e3, low = o.bars.filter((b) => b.y * side < 0), As = low.reduce((a, b) => a + b.A * 1e6, 0), d = (low.length ? (side > 0 ? o.yt : -o.yb) - low.reduce((a, b) => a + b.A * 1e6 * b.y * side, 0) / As : 0.9 * o.h) * 1e3, z = 0.9 * d, t = c.stir;
    const k = Math.min(2, 1 + Math.sqrt(200 / d)), rho = Math.min(0.02, As / bw / d), s1 = Math.min(scp, 0.2 * fcd), VRc = Math.max(0.18 / c.gc * k * (100 * rho * c.fck) ** (1 / 3) + 0.15 * s1, 0.035 * k ** 1.5 * Math.sqrt(c.fck) + 0.15 * s1) * bw * d / 1e3; if (!t.d) return { VR: VRc, VRc, how: 'none', d: d / 1e3, bw: bw / 1e3 };
    const Asw = t.legs * PI * t.d ** 2 / 4, aw = scp <= 0 ? 1 : scp <= 0.25 * fcd ? 1 + scp / fcd : scp <= 0.5 * fcd ? 1.25 : Math.max(0, 2.5 * (1 - scp / fcd)), VRs = Asw / (t.s * 10) * z * c.fyk / c.gs * t.cot / 1e3, VRm = aw * bw * z * 0.6 * (1 - c.fck / 250) * fcd / (t.cot + 1 / t.cot) / 1e3; return { VR: Math.min(VRs, VRm), VRc, VRs, VRm, how: 'links', d: d / 1e3, bw: bw / 1e3 };
  }
  // steel to add in the lowest row (or in the highest, if M is negative) for the section to stand N and M, cm²; null if steel alone is not enough
  function needed(spec, N, M, opts) {
    if (spec.type === 'plain') return null; const h = span(spec.size), rows = spec.rows.filter((r) => !r.ring), y = rows.length ? (M < 0 ? Math.max(...rows.map((r) => r.y)) : Math.min(...rows.map((r) => r.y))) : M < 0 ? h - spec.c : spec.c, ring = spec.rows.find((r) => r.ring), n = 8, others = ring ? spec.rows.filter((r) => r !== ring) : spec.rows.filter((r) => r.ring || Math.abs(r.y - y) > 1e-9);
    const wide = (cm2) => { const d = Math.sqrt(cm2 * 100 / (ring ? ring.n : n) * 4 / PI); return build({ ...spec, rows: [...others, ...(cm2 > 0 ? [ring ? { ...ring, d } : { n, d, y }] : [])] }, opts); }, ok = (cm2) => check(wide(cm2), N, M).ratio <= 1; if (ok(0)) return { As: 0, y }; let a = 0, b = 1; const most = loops(spec) && moments(loops(spec)).A * 1e4 * 0.12; while (!ok(b)) { a = b; b *= 1.6; if (b > most) return null; } for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (ok(m)) b = m; else a = m; } return { As: b, y };
  }

  // ---- from files and links: everything is checked ----
  function clean(o) {
    const num = (v, lo, hi) => { if (typeof v !== 'number' || !(v >= lo && v <= hi)) throw new Error('bad'); return v; }, pick = (v, l) => { if (!l.includes(v)) throw new Error('bad'); return v; }, list = (l, n, f) => { if (!Array.isArray(l) || l.length > n) throw new Error('bad'); return l.map(f); }, kind = pick(o.kind, KINDS), type = pick(o.type, TYPES), z = {}; if (kind === 'levels') { z.list = list(o.size.list, 24, (p) => [num(p[0], 0, 2000), num(p[1], 0.1, 5000)]); if (z.list.length < 2 || z.list[0][0] !== 0 || z.list.some((p, i) => i && p[0] < z.list[i - 1][0]) || !(span(z) > 1)) throw new Error('bad'); } else for (const k of Object.keys(SIZES[kind])) z[k] = num(o.size[k], 0.5, 5000);
    if ((kind === 'tee' && !(z.tf < z.h && z.bw <= z.b)) || (kind === 'eye' && !(z.tf + z.tb < z.h && z.bw <= Math.min(z.b, z.b2))) || (kind === 'box' && !(z.tf + z.tb < z.h && 2 * z.bw < z.b)) || (kind === 'ring' && !(2 * z.t < z.h))) throw new Error('bad'); const h = span(z);
    return { kind, type, size: z, fck: num(o.fck, 8, 90), gc: num(o.gc, 0.5, 5), acc: num(o.acc, 0.1, 2), act: num(o.act, 0, 2), g: num(o.g, 0, 100), phi: num(o.phi, 0, 10), soft: num(o.soft, 0.01, 1), fyk: num(o.fyk, 50, 2000), gs: num(o.gs, 0.5, 5), Es: num(o.Es, 1, 500), eud: num(o.eud, 0, 1000), c: num(o.c, 0, 500), net: !!o.net, rows: list(o.rows, 30, (r) => ({ n: Math.round(num(r.n, 0, 200)), d: num(r.d, 1, 100), ...(r.ring ? { ring: true } : {}), y: num(r.y, 0, r.ring ? h / 2 : h) })), tendons: list(o.tendons, 30, (t) => ({ n: Math.round(num(t.n, 0, 200)), A: num(t.A, 1, 1e5), y: num(t.y, 0, h), s: num(t.s, 0, 3000) })), fpk: num(o.fpk, 100, 3000), gp: num(o.gp, 0.5, 5), Ep: num(o.Ep, 1, 500), stir: { d: num(o.stir.d, 0, 50), legs: Math.round(num(o.stir.legs, 1, 40)), s: num(o.stir.s, 1, 500), cot: num(o.stir.cot, 0.5, 3) } };
  }
  const force = (spec) => (spec.type === 'pre' ? spec.tendons.reduce((a, t) => a + t.n * t.A * t.s * 1e-3, 0) : 0); // kN
  root.Concrete = { KINDS, TYPES, SIZES, fresh, loops, chords, moments, forFrame, modulus, fctm, design, limits, build, forces, collapse, pull, failing, check, interaction, service, bend, crack, homogenised, curve, shear, slender, slim, needed, clean, force, span };
})(typeof module === 'object' && module.exports ? module.exports : window);
