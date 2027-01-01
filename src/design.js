// Finding sizes instead of checking them: the lightest steel profiles that pass, and the bars and links that concrete beams need along their length.
(function (root) {
  'use strict';
  const { Core, Edit, Sections, Steel, Concrete } = root.Core && root.Steel ? root : { ...require('./core.js'), ...require('./edit.js'), ...require('./sections.js'), ...require('./steel.js'), ...require('./concrete.js') }, { pval } = Core, PI = Math.PI;
  const at = (l, k, x) => { const p = l.find((q) => x <= q.to + 1e-9) || l[l.length - 1]; return p[k] ? pval(p[k], x) : 0; };

  // ---- steel ----
  const FAMILIES = ['IPE', 'HEA', 'HEB'], familyOf = (c) => { const m = /^(IPE|HEA|HEB) \d+$/.exec(c.name); return m ? m[1] : ''; }, listOf = (f) => Object.entries(Sections.PROFILES).filter(([n]) => (f === '*' ? true : n.startsWith(`${f} `))).sort((a, b) => a[1].A - b[1].A);
  // sag of a bar against the straight line between its ends (m)
  function sag(shape, L) { let top = 0; for (const k of ['v', 'w']) { if (!shape[0][k]) continue; const a = pval(shape[0][k], 0), b = pval(shape[shape.length - 1][k], L); for (const p of shape) for (const t of [0, 0.25, 0.5, 0.75, 1]) { const x = p.from + (p.to - p.from) * t; top = Math.max(top, Math.abs(pval(p[k], x) - a - (b - a) * x / L)); } } return top; }
  // what: [{ sec: its number, family }], opts: { use: largest use, flat: L/… for the sag or 0, lean: h/… for the drift or 0 }; solve(s) → [{ name, r }] with the loads that matter. Changes the sections of s. → { ok, turns, was, is: [names], ratio }
  function lightest(s, what, opts, solve, most = 24) {
    const { use = 1, flat = 0, lean = 0 } = opts, bars = what.map(({ sec }) => s.bars.flatMap((b, i) => (b.sec === sec ? [i] : []))), was = what.map(({ sec }) => s.sections[sec].name), lists = what.map(({ family }) => listOf(family)), low = what.map(() => 0), seen = new Set(); let turns = 0, res = null, up9 = 0;
    const put = (k, name) => { const sec = what[k].sec, old = s.sections[sec]; s.sections[sec] = { ...Edit.profile(name), fy: old.fy, ...(old.mp ? { mp: undefined } : {}) }; if (!s.sections[sec].mp) delete s.sections[sec].mp; };
    for (; turns < most; turns++) {
      res = solve(s); if (!res) { what.forEach((_, k) => { const j = lists[k].findIndex(([n]) => n === s.sections[what[k].sec].name); if (j + 1 < lists[k].length) put(k, lists[k][Math.min(lists[k].length - 1, j + 2)][0]); }); continue; } // it does not stand: everything larger
      let moved = false; const drifts = lean ? Math.max(0, ...res.flatMap(({ r }) => s.bars.map((b, i) => { const m = r.model.bars[i]; if (Math.abs(m.ex[1]) < 0.99) return 0; const [p, q] = [r.d[b.a], r.d[b.b]]; return Math.hypot(q[0] - p[0], s.dim === 3 ? q[2] - p[2] : 0) / m.L * lean; }))) : 0;
      what.forEach(({ sec }, k) => {
        if (!bars[k].length) return; const now = s.sections[sec], list = lists[k], bent = flat ? Math.max(0, ...res.flatMap(({ r }) => bars[k].map((i) => sag(r.shapes[i], r.model.bars[i].L) / r.model.bars[i].L * flat))) : 0, here = list.findIndex(([n]) => n === now.name); let pick = -1;
        for (let j = low[k]; j < list.length; j++) { const [name, p] = list[j]; if (bent && bent * now.I / p.I > 1) continue; if (drifts > 1 && p.I < now.I * Math.min(1.6, drifts) * 0.999) continue; if (lean && drifts <= 1 && drifts * now.I / p.I > 1) continue; const t = { ...s, sections: s.sections.map((c, i) => (i === sec ? { ...Edit.profile(name), fy: c.fy } : c)), bars: s.bars.map((b, i) => (b.sec === sec ? b : b)) }, l = Steel.bars({ ...t, sections: t.sections.map((c, i) => (i === sec ? c : { ...c, fy: 0 })) }, res); if (bars[k].every((i) => l[i] && l[i].ratio <= use + 1e-9)) { pick = j; break; } }
        if (pick < 0) pick = list.length - 1; if (list[pick][0] !== now.name) { if (turns > 7 && here >= 0 && pick < here) { low[k] = Math.max(low[k], here); return; } put(k, list[pick][0]); moved = true; }
      }); const id = what.map(({ sec }) => s.sections[sec].name).join(); if (!moved) break; if (seen.has(id) && turns > 3) { what.forEach((_, k) => { low[k] = Math.max(low[k], lists[k].findIndex(([n]) => n === s.sections[what[k].sec].name)); }); up9++; } seen.add(id);
    }
    res = solve(s); const l = res ? Steel.bars(s, res) : []; let ratio = res ? 0 : Infinity; what.forEach((_, k) => bars[k].forEach((i) => { if (l[i]) ratio = Math.max(ratio, l[i].ratio); })); return { ok: ratio <= use + 1e-6, turns: turns + 1, was, is: what.map(({ sec }) => s.sections[sec].name), ratio };
  }

  // ---- concrete ----
  const able = (c) => !!c.rc && c.rc.type !== 'plain' && /rect|tee|eye|box/.test(c.rc.kind) && !c.rc.rows.some((r) => r.ring), rod = (d) => PI * d * d / 400; // cm²
  // bars for an area (cm²) in a width b (cm), c from the side to the axis of the first one: the fewest that fit in a layer
  function pick(As, b, c, sizes) { if (!(As > 0)) return null; for (const few of [5, 99]) for (const d of sizes) { const n = Math.max(2, Math.ceil(As / rod(d) - 1e-6)), room = b - 2 * c, gap = (room - (n - 1) * d / 10) / (n - 1); if (n <= few && gap >= Math.max(2, d / 10) - 1e-9) return { n, d, As: n * rod(d) }; } const d = sizes[sizes.length - 1], n = Math.ceil(As / rod(d)); return { n, d, As: n * rod(d), tight: true }; }
  // results: [{ name, r, pull }]. For each beam (level, able): { at: [{ x, low, top, links (cm²/m) }], least, leastLinks, d, bw } with the areas needed (cm²); null where it does not apply
  function beams(s, results, parts = 12) {
    const built = new Map(); return s.bars.map((b, i) => {
      const c = s.sections[b.sec]; if (!able(c)) return null; const m = results[0].r.model.bars[i]; if (Math.abs(m.ex[1]) > 0.5) return null; if (!built.has(b.sec)) built.set(b.sec, Concrete.build(c.rc)); const o = built.get(b.sec), L = m.L, rc = c.rc, side = Concrete.shear(o, 0, 1), d = side ? side.d : 0.9 * o.h, bw = side ? side.bw : c.b / 100, fctm = Concrete.fctm(rc), least = Math.max(0.26 * fctm / rc.fyk, 0.0013) * bw * d * 1e4, leastLinks = 0.08 * Math.sqrt(rc.fck) / rc.fyk * bw * 1e4, out = [], xs = Array.from({ length: parts + 1 }, (_, k) => L * k / parts), arm = o.h / 2 - rc.c / 100;
      for (const x of xs) { const q = { x, low: 0, top: 0, links: 0, V: 0 }; for (const sign of [1, -1]) { let best = null; for (const { r } of results) { const N = at(r.bars[i], 'N', x), M = at(r.bars[i], 'M', x) * sign, v = M + N * arm / 2, e = 1e-9 * (r.top || 1); if (M > e && (!best || v > best.v)) best = { N: Math.abs(N) < e ? 0 : N, M, v }; } if (best) { const z = Concrete.needed(rc, best.N, sign * best.M); q[sign > 0 ? 'low' : 'top'] = z ? z.As : Infinity; } }
        for (const { r } of results) for (const e of [-1e-7, 1e-7]) { const y = Math.min(L, Math.max(0, x + e)), V = Math.abs(at(r.bars[i], 'V', y)), N = at(r.bars[i], 'N', y), v = Concrete.shear(o, N, at(r.bars[i], 'M', y)); q.V = Math.max(q.V, V); if (!v) continue; const cot = rc.stir.cot || 1, most = Concrete.shear(Concrete.build({ ...rc, stir: { ...rc.stir, d: 32, s: 1 } }), N, at(r.bars[i], 'M', y)); if (V > v.VRc) q.links = Math.max(q.links, V > most.VRm ? Infinity : V / (0.9 * v.d * rc.fyk / rc.gs * cot) * 10); } out.push(q); }
      return { at: out, least, leastLinks, d, bw, L, rc };
    });
  }
  // what to write in a table: the largest in each third
  function zones(z) { const of = (k, a, b) => Math.max(...z.at.filter((q) => q.x >= a * z.L - 1e-9 && q.x <= b * z.L + 1e-9).map((q) => q[k])); return { low: of('low', 0, 1), lowEnds: Math.max(of('low', 0, 0.1), of('low', 0.9, 1)), topA: of('top', 0, 1 / 3), topM: of('top', 1 / 3, 2 / 3), topB: of('top', 2 / 3, 1), linkA: of('links', 0, 0.25), linkM: of('links', 0.25, 0.75), linkB: of('links', 0.75, 1) }; }
  // sag with cracks and creep: the curvature of each section, between whole and cracked (EN 1992-1-1, 7.4.3), summed along the bar. Against the line between its ends
  function cracked(rc, bar, L, n = 40) {
    const o = Concrete.build(rc), k = Array.from({ length: n + 1 }, (_, j) => { const x = L * j / n, z = Concrete.bend(o, at(bar, 'N', x), at(bar, 'M', x)); return z ? z : { k: NaN, k1: NaN, part: 1, w: NaN }; }), h = L / n, twice = (f) => { const T = [0], V = [0]; for (let j = 1; j <= n; j++) { T[j] = T[j - 1] + h * (f[j - 1] + f[j]) / 2; V[j] = V[j - 1] + h * T[j - 1] + h * h * (2 * f[j - 1] + f[j]) / 6; } return V.map((v, j) => v - V[n] * j / n); }, a = twice(k.map((z) => z.k)), b = twice(k.map((z) => z.k1)), far = (l) => l.reduce((t, v) => (Math.abs(v) > Math.abs(t) ? v : t), 0); return { sag: far(a), whole: far(b), w: Math.max(...k.map((z) => z.w || 0)), cracked: k.some((z) => z.part > 0) };
  }
  root.Design = { FAMILIES, familyOf, listOf, lightest, able, beams, zones, pick, cracked, sag, rod };
})(typeof module === 'object' && module.exports ? module.exports : window);
