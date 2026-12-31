// 40 random frames with their buckling factors and frequencies, for modes.py
const { Core } = require('../src/core.js'), { Modes } = require('../src/modes.js'); let seed = 5; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, pick = (l) => l[Math.floor(rnd() * l.length)], out = [];
while (out.length < 40) {
  const w = 1 + Math.floor(rnd() * 2), h = 1 + Math.floor(rnd() * 3), nodes = [], bars = [], id = (i, j) => j * (w + 1) + i, S = () => ({ E: 210, A: 30 + 60 * rnd(), I: 2000 + 8000 * rnd(), h: 0.3, alpha: 0, hingeA: false, hingeB: rnd() < 0.1 });
  for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) nodes.push({ x: i * 5 + rnd(), y: j * 3 + rnd(), support: j ? 'free' : pick(['fixed', 'pin']), fx: 0, fy: j ? -20 - 60 * rnd() : 0, spring: j && rnd() < 0.2 ? [500 * rnd(), 0, 0] : [0, 0, 0] });
  for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) { if (i < w && j) bars.push({ a: id(i, j), b: id(i + 1, j), loads: [{ kind: 'line', dir: 'down', q1: 10, q2: 10 }], ...S() }); if (j < h) bars.push({ a: id(i, j), b: id(i, j + 1), loads: [], ...S() }); }
  const s = { nodes, bars }, r = Core.analyse(s); if (!r.bars) continue; const m = r.model, own = bars.map((b) => 78.5 * b.A * 1e-4), line = bars.map((b) => (b.loads.length ? 10 : 0)), weights = nodes.map((n) => -n.fy);
  out.push({ s, N: r.bars.map((p, i) => Array.from({ length: 30 }, (_, k) => Core.pval(p[0].N, (k + 0.5) / 30 * m.bars[i].L))), own, line, weights, buckling: Modes.buckling(r, 3).values, frequency: Modes.vibration(m, own, line, weights, bars.map(() => []), 4).values });
}
console.log(JSON.stringify(out));
