// Steel bars checked after EN 1993-1-1:2005: class of the section, strength at every point, and buckling of the whole bar (method 2 of its annex B).
// Dimensions come in cm as in the rest of the program and are used here in mm and N. fy (MPa) and the partial factors are the user's.
(function (root) {
  'use strict';
  const { Core, Edit } = root.Core && root.Edit ? root : { ...require('./core.js'), ...require('./edit.js') }, { pval } = Core, PI = Math.PI, IMP = { a0: 0.13, a: 0.21, b: 0.34, c: 0.49, d: 0.76 };
  const isSteel = (c) => !c.rc && c.E > 150 && c.fy > 0, ready = (s) => !!s.steel && s.steel.M0 > 0 && s.steel.M1 > 0 && s.sections.some(isSteel), able = (c) => !c.rc && c.E > 150;
  function build(c, { M0, M1, hot = false }) {
    const kind = c.form[0], fy = c.fy, A = c.A * 100, Iy = c.I * 1e4, Iz = c.I2 * 1e4, h = c.h * 10, b = c.b * 10, E = c.E * 1e3, G = c.G * 1e3, eps = Math.sqrt(235 / fy), o = { kind, fy, M0, M1, A, Iy, Iz, It: c.J * 1e4, h, b, E, G, eps, Wey: 2 * Iy / h, Wez: 2 * Iz / b, Iw: 0 };
    if (kind === 'I') {
      const tw = c.form[1] * 10, tf = c.form[2] * 10, hw = h - 2 * tf, r = Math.sqrt(Math.max(0, A - 2 * b * tf - hw * tw) / (4 - PI)); Object.assign(o, { tw, tf, hw, r, Iw: Iz * (h - tf) ** 2 / 4, Wpy: tw * h * h / 4 + (b - tw) * (h - tf) * tf + (4 - PI) / 2 * r * r * (h - 2 * tf) + (3 * PI - 10) / 3 * r ** 3, Wpz: b * b * tf / 2 + hw / 4 * tw * tw + r ** 3 * (10 / 3 - PI) + (2 - PI / 2) * tw * r * r });
      Object.assign(o, { webs: 1, cw: hw - 2 * r, cf: (b - tw - 2 * r) / 2, Avz: Math.max(A - 2 * b * tf + (tw + 2 * r) * tf, hw * tw), Avy: A - hw * tw, curves: h / b > 1.2 ? ['a', 'b'] : ['b', 'c'], lt: h / b > 2 ? 'b' : 'a' });
    } else if (kind === 'B') { const t = c.form[1] * 10, H = h - 2 * t, B = b - 2 * t; Object.assign(o, { tw: t, tf: t, hw: H, webs: 2, cw: Math.max(0, h - 3 * t), cf: Math.max(0, b - 3 * t), Wpy: (b * h * h - B * H * H) / 4, Wpz: (h * b * b - H * B * B) / 4, Avz: A * h / (b + h), Avy: A * b / (b + h), curves: hot ? ['a', 'a'] : ['c', 'c'] }); }
    else if (kind === 'O') { const t = c.form[1] * 10, d = h - 2 * t, W = (h ** 3 - d ** 3) / 6; Object.assign(o, { t, Wpy: W, Wpz: W, Avz: 2 * A / PI, Avy: 2 * A / PI, curves: hot ? ['a', 'a'] : ['c', 'c'] }); }
    else Object.assign(o, { Wpy: b * h * h / 4, Wpz: h * b * b / 4, Avz: A / 1.5, Avy: A / 1.5, curves: ['c', 'c'], lt: 'd' });
    // what is left of a slender section in even compression, EN 1993-1-5, 4.4
    const left = (c2, t, inner) => { const l = c2 / t / (28.4 * eps * Math.sqrt(inner ? 4 : 0.43)), lim = inner ? 0.673 : 0.748; return l <= lim ? 0 : (1 - (l - (inner ? 0.22 : 0.188)) / l / l) * c2 * t; };
    o.Aeff = A - (kind === 'I' ? left(o.cw, o.tw, true) + 4 * left(o.cf, o.tf, false) : kind === 'B' ? 2 * left(o.cw, o.tw, true) + 2 * left(o.cf, o.tf, true) : 0); o.thin = o.hw && o.hw / o.tw > 72 * eps; return o;
  }
  // class of the section, table 5.2. N in N (compression positive), bent: whether it bends about the strong axis
  function rank(o, N, bent, any = true) {
    const { eps: e } = o, by = (v, l) => (v <= l[0] ? 1 : v <= l[1] ? 2 : v <= l[2] ? 3 : 4); if (!any && N <= 0) return 1; if (o.kind === 'R') return 1; if (o.kind === 'O') return by(o.h / o.t, [50 * e * e, 70 * e * e, 90 * e * e]);
    const c = o.cw / o.tw, all = o.webs * o.cw * o.tw * o.fy, alpha = bent ? Math.min(1, Math.max(0, 0.5 * (1 + N / Math.max(1e-9, all)))) : N > 0 ? 1 : 0.5, psi = bent ? Math.min(1, 2 * N / (o.A * o.fy) - 1) : N > 0 ? 1 : -1, web = by(c, [alpha > 0.5 ? 396 * e / (13 * alpha - 1) : alpha > 0 ? 36 * e / alpha : Infinity, alpha > 0.5 ? 456 * e / (13 * alpha - 1) : alpha > 0 ? 41.5 * e / alpha : Infinity, psi > -1 ? 42 * e / (0.67 + 0.33 * psi) : 62 * e * (1 - psi) * Math.sqrt(-psi)]);
    return Math.max(web, by(o.cf / o.tf, o.kind === 'I' ? [9 * e, 10 * e, 14 * e] : [33 * e, 38 * e, 42 * e]));
  }
  const chi = (l, a) => { if (l <= 0.2) return 1; const f = 0.5 * (1 + a * (l - 0.2) + l * l); return Math.min(1, 1 / (f + Math.sqrt(f * f - l * l))); };
  // how much of a pair of moments is used when their powers add up to one
  const share = (y, z, a, b) => { if (z < 1e-12) return y; if (y < 1e-12) return z; if (!Number.isFinite(y + z)) return Infinity; let lo = 0, hi = y + z; for (let i = 0; i < 60; i++) { const k = (lo + hi) / 2; if ((y / k) ** a + (z / k) ** b > 1) lo = k; else hi = k; } return hi; };

  // forces at one point: kN and kN·m, tension positive
  function section(o, { N = 0, V = 0, M = 0, V2 = 0, M2 = 0 }) {
    const n0 = -N * 1e3, My = Math.abs(M) * 1e6, Mz = Math.abs(M2) * 1e6, f = o.fy / o.M0, small = 1e-6 * o.Wey * o.fy, any = My > small || Mz > small, cls = rank(o, n0, My > small, any), Npl = o.A * f, Nr = n0 > 0 && cls === 4 ? o.Aeff * f : Npl, n = Math.abs(n0) / Nr, plastic = cls < 3, Vz = o.Avz * f / Math.sqrt(3), Vy = o.Avy * f / Math.sqrt(3), v = Math.abs(V) * 1e3 / Vz, v2 = Math.abs(V2) * 1e3 / Vy, cut = (q) => (q > 0.5 ? (2 * Math.min(1, q) - 1) ** 2 : 0);
    let Ry = (plastic ? o.Wpy : o.Wey) * f, Rz = (plastic ? o.Wpz : o.Wez) * f; const ry = cut(v), rz = cut(v2); if (ry) Ry = plastic && o.kind === 'I' ? Math.min(Ry, Math.max(0, o.Wpy - ry * (o.hw * o.tw) ** 2 / 4 / o.tw) * f) : Ry * (1 - ry); if (rz) Rz *= 1 - rz; const y = My / Ry, z = Mz / Rz; let ratio;
    if (!plastic || o.kind === 'R') ratio = n + y + z; else { let ky = 1, kz = 1, a = 1, b = 1; const left = Math.max(1e-9, 1 - n); if (o.kind === 'I') { const w = Math.min(0.5, (o.A - 2 * o.b * o.tf) / o.A); ky = Math.min(1, left / (1 - 0.5 * w)); kz = n <= w ? 1 : 1 - ((n - w) / (1 - w)) ** 2; a = 2; b = Math.max(1, 5 * n); } else if (o.kind === 'B') { const w = Math.min(0.5, (o.A - 2 * o.b * o.tf) / o.A), q = Math.min(0.5, (o.A - 2 * o.h * o.tw) / o.A); ky = Math.min(1, left / (1 - 0.5 * w)); kz = Math.min(1, left / (1 - 0.5 * q)); a = b = n < 0.85 ? Math.min(6, 1.66 / (1 - 1.13 * n * n)) : 6; } else { ky = kz = Math.max(1e-9, 1 - n ** 1.7); a = b = 2; } ratio = Math.max(n, any ? share(y / ky, z / Math.max(1e-9, kz), a, b) : 0); }
    return { ratio, shear: Math.max(v, v2), cls, n, y, z, NR: Nr / 1e3, MR: Ry / 1e6, MR2: Rz / 1e6, VR: Vz / 1e3, VR2: Vy / 1e3 };
  }
  // the whole bar, with its greatest forces. l: { y, z, t: buckling lengths (mm), C1, straight: no loads between its ends }
  function member(o, N, M, M2, l) {
    const n0 = -N * 1e3, My = Math.abs(M) * 1e6, Mz = Math.abs(M2) * 1e6, small = 1e-6 * o.Wey * o.fy, cls = rank(o, n0, My > small, My > small || Mz > small), A = cls === 4 ? o.Aeff : o.A, Wy = cls < 3 ? o.Wpy : o.Wey, Wz = cls < 3 ? o.Wpz : o.Wez, slim = (I, L) => Math.sqrt(A * o.fy / (PI * PI * o.E * I / (L * L))), ly = slim(o.Iy, l.y), lz = slim(o.Iz, l.z), xy = chi(ly, IMP[o.curves[0]]), xz = chi(lz, IMP[o.curves[1]]); let xt = 1, lt = 0, Mcr = Infinity;
    if (o.lt && My > small && l.t > 0) { Mcr = l.C1 * PI * PI * o.E * o.Iz / l.t ** 2 * Math.sqrt(o.Iw / o.Iz + l.t ** 2 * o.G * o.It / (PI * PI * o.E * o.Iz)); lt = Math.sqrt(Wy * o.fy / Mcr); xt = chi(lt, IMP[o.lt]); }
    const f = o.fy / o.M1, Nc = Math.max(0, n0), ny = Nc / (xy * A * f), nz = Nc / (xz * A * f), my = My / (xt * Wy * f), mz = Mz / (Wz * f), Cm = l.straight ? 0.9 : 1; let kyy, kzz, kyz, kzy; // 0.9 is the value for frames that sway; 1 is above any other of table B.3
    if (cls < 3) { kyy = Cm * (1 + Math.min(0.8, Math.max(0, ly - 0.2)) * ny); kzz = o.kind === 'I' ? Cm * (1 + Math.min(1.4, Math.max(0, 2 * lz - 0.6)) * nz) : Cm * (1 + Math.min(0.8, Math.max(0, lz - 0.2)) * nz); kyz = 0.6 * kzz; if (o.lt) { const q = nz / (Cm - 0.25); kzy = lz < 0.4 ? Math.min(0.6 + lz, 1 - 0.1 * lz * q) : Math.max(1 - 0.1 * lz * q, 1 - 0.1 * q); kzy = Math.max(0, kzy); } else kzy = 0.6 * kyy; }
    else { kyy = Cm * (1 + 0.6 * Math.min(1, ly) * ny); kzz = Cm * (1 + 0.6 * Math.min(1, lz) * nz); kyz = kzz; if (o.lt) { const q = nz / (Cm - 0.25); kzy = Math.max(0, Math.max(1 - 0.05 * lz * q, 1 - 0.05 * q)); } else kzy = 0.8 * kyy; }
    const one = ny + kyy * my + kyz * mz, two = nz + kzy * my + kzz * mz, only = my + mz, ratio = Nc > 1e-6 * A * f ? Math.max(one, two, my) : only; // with tension it only counts what the bending does
    return { ratio, cls, xy, xz, xt, ly, lz, lt, Mcr: Mcr / 1e6, NbR: Math.min(xy, xz) * A * f / 1e3, MbR: xt * Wy * f / 1e6, way: xz < xy ? 'z' : 'y' };
  }
  const at = (l, k, x) => { const p = l.find((q) => x <= q.to + 1e-9) || l[l.length - 1]; return p[k] ? pval(p[k], x) : 0; };
  // results: [{ name, r }]. → for each bar null or { ratio, sec, shear, mem }, each with where, which and with what forces
  function bars(s, results) {
    if (!ready(s)) return s.bars.map(() => null); const made = s.sections.map((c) => (isSteel(c) ? build(c, s.steel) : null));
    return s.bars.map((b, i) => {
      const o = made[b.sec]; if (!o) return null; const L = Edit.length(s, b) * 1e3, [ky, kz, kt, C1] = b.col || [1, 1, 1, 1], l = { y: ky * L, z: kz * L, t: kt * L, C1 }; let sec = { ratio: -1 }, shear = { ratio: -1 }, mem = { ratio: -1 };
      for (const { name, r } of results) {
        const p = r.bars[i], tiny = (r.top || 1) * 1e-9, z = (v) => (Math.abs(v) < tiny ? 0 : v), m = r.model.bars[i], xs = new Set([0, L / 1e3]); for (const k of s.dim === 3 ? ['N', 'V', 'M', 'V2', 'M2'] : ['N', 'V', 'M']) for (const q of Core.peaks(p, k)) xs.add(q.x); let Nc = Infinity, My = 0, Mz = 0;
        for (const x of xs) for (const e of [-1e-7, 1e-7]) { const y = Math.min(L / 1e3, Math.max(0, x + e)), f = { N: z(at(p, 'N', y)), V: z(at(p, 'V', y)), M: z(at(p, 'M', y)), V2: z(at(p, 'V2', y)), M2: z(at(p, 'M2', y)) }, c = section(o, f); if (c.ratio > sec.ratio + 1e-9) sec = { ...f, name, x, ...c }; if (c.shear > shear.ratio + 1e-9) shear = { ...f, name, x, ratio: c.shear, VR: c.VR, VR2: c.VR2 }; Nc = Math.min(Nc, f.N); My = Math.max(My, Math.abs(f.M)); Mz = Math.max(Mz, Math.abs(f.M2)); }
        const q = member(o, Nc, My, Mz, { ...l, straight: !m.lines.length && !m.points.length && !m.turns.length }); if (q.ratio > mem.ratio + 1e-9) mem = { ...q, name, N: Nc, M: My, M2: Mz };
      }
      return { steel: true, sec, shear, mem, thin: o.thin, ratio: Math.max(sec.ratio, shear.ratio, mem.ratio) };
    });
  }
  root.Steel = { build, rank, section, member, bars, ready, able, isSteel, chi };
})(typeof module === 'object' && module.exports ? module.exports : window);
