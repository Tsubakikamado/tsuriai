// 14 random space frames with their buckling factors and frequencies, for space_modes.py
const { Core } = require('../src/core.js'), { Modes } = require('../src/modes.js'); let seed = 9; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, pick = (l) => l[Math.floor(rnd() * l.length)], out = [], NO = [0, 0, 0, 0, 0, 0];
while (out.length < 14) {
  const w = 1, d = Math.floor(rnd() * 2), h = 1 + Math.floor(rnd() * 2), nodes = [], bars = [], id = (i, j, k) => (j * (d + 1) + k) * (w + 1) + i, S = () => ({ E: 210, G: 81, A: 30 + 60 * rnd(), I: 2000 + 8000 * rnd(), I2: 500 + 900 * rnd(), J: 20 + 80 * rnd(), h: 0.3, alpha: 0, beta: pick([0, 90, 30]) });
  for (let j = 0; j <= h; j++) for (let k = 0; k <= d; k++) for (let i = 0; i <= w; i++) nodes.push({ x: i * 5 + rnd(), y: j * 3 + rnd(), z: k * 4 + rnd(), hold: j ? NO : [1, 1, 1, 1, 1, 1], load: [0, j ? -20 - 60 * rnd() : 0, 0, 0, 0, 0] });
  const put = (a, b, l) => bars.push({ a, b, loads: l ? [{ kind: 'line', dir: 'down', q1: 10, q2: 10 }] : [], ...S() }); for (let j = 0; j <= h; j++) for (let k = 0; k <= d; k++) for (let i = 0; i <= w; i++) { if (j && i < w) put(id(i, j, k), id(i + 1, j, k), 1); if (j && k < d) put(id(i, j, k), id(i, j, k + 1), 1); if (j < h) put(id(i, j, k), id(i, j + 1, k)); }
  const s = { dim: 3, nodes, bars }, r = Core.analyse(s); if (!r.bars) continue; const own = bars.map((b) => 78.5 * b.A * 1e-4), line = bars.map((b) => (b.loads.length ? 10 : 0)), weights = nodes.map((n) => -n.load[1]);
  out.push({ s, axes: r.model.bars.map((b) => [b.ex, b.ey, b.ez]), N: r.bars.map((p, i) => Array.from({ length: 12 }, (_, k) => Core.pval(p[0].N, (k + 0.5) / 12 * r.model.bars[i].L))), own, line, weights, buckling: Modes.buckling(r, 3).values, frequency: Modes.vibration(r.model, own, line, weights, bars.map(() => []), 4).values });
}
console.log(JSON.stringify(out));
