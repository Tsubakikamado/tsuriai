// Checks the concrete bars of a solved structure, section by section.
(function (root) {
  'use strict';
  const { Core, Concrete, Edit } = root.Core && root.Edit ? root : { ...require('./core.js'), ...require('./concrete.js'), ...require('./edit.js') }, { pval } = Core;
  const at = (pieces, key, x) => { const p = pieces.find((q) => x <= q.to + 1e-9) || pieces[pieces.length - 1]; return p[key] ? pval(p[key], x) : 0; };
  // the places of a bar where something can be at its worst
  function places(pieces, L, keys, curved) { const l = [0, L]; for (const k of keys) for (const p of Core.peaks(pieces, k)) l.push(p.x); if (curved) for (let i = 1; i < 10; i++) l.push(L * i / 10); return [...new Set(l.map((x) => +Math.min(L, Math.max(0, x)).toFixed(6)))].sort((a, b) => a - b); }
  // results: [{ name, r (solved), pull }]. → for each bar null or { bend, shear, ratio }, each with where and with which forces
  function bars(s, results) {
    const store = new Map(), ready = (i, pull, shift) => { const k = `${i},${pull},${Math.round(shift * 1e4)}`; if (!store.has(k)) store.set(k, Concrete.build(s.sections[i].rc, { pull, shift: Math.round(shift * 1e4) / 1e4 })); return store.get(k); };
    return s.bars.map((b, i) => {
      const rc = s.sections[b.sec].rc; if (!rc) return null; const L = Edit.length(s, b), curved = rc.type === 'pre' && b.tendon && b.tendon.some(Boolean), up = Edit.rise(b.tendon, L); let bend = { ratio: -1 }, shear = { ratio: -1 }, thin = null;
      for (const { name, r, pull } of results) {
        const p = r.bars[i], own = rc.type === 'pre' && pull ? Edit.tendon(rc, b, L, pull) : null, slope = own ? own.m.slice(1).map((v, j) => v * (j + 1)) : [0], ps = places(p, L, s.dim === 3 ? ['N', 'V', 'M', 'M2'] : ['N', 'V', 'M'], curved), tiny = (r.top || 1) * 1e-9, z = (v) => (Math.abs(v) < tiny ? 0 : v);
        for (const x of ps) for (const side of p.length > 1 && p.some((q) => q.from > 1e-9 && Math.abs(q.from - x) < 1e-9) ? [-1, 1] : [0]) {
          const y = x + side * 1e-7, o = ready(b.sec, rc.type === 'pre' ? pull : 0, curved ? pval(up, x) : 0), f = { name, x, N: z(at(p, 'N', y)), M: z(at(p, 'M', y)), M2: z(at(p, 'M2', y)), V: z(at(p, 'V', y)) + pval(slope, x), T: z(at(p, 'T', y)), pull: rc.type === 'pre' ? pull : 0, shift: curved ? pval(up, x) : 0 }, c = Concrete.check(o, f.N, f.M, f.M2); if (c.ratio > bend.ratio + 1e-9) bend = { ...f, ratio: c.ratio, MR: c.MR, NR: c.NR };
          const t = Concrete.slim(o, f.N, L, s.dim === 3); if (t && (!thin || t.lambda / t.limit > thin.lambda / thin.limit)) thin = t; const v = Concrete.shear(o, f.N, f.M); if (v) { const q = Math.abs(f.V) / v.VR; if (q > shear.ratio + 1e-9) shear = { ...f, ratio: q, ...v }; }
        }
      }
      return { thin, bend, shear: shear.ratio < 0 ? null : shear, ratio: Math.max(bend.ratio, shear.ratio) };
    });
  }
  root.Checks = { bars };
})(typeof module === 'object' && module.exports ? module.exports : window);
