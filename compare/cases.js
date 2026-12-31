// 120 random frames solved here, for compare.py
const { Core } = require('../src/core.js'); let seed = 99; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, pick = (l) => l[Math.floor(rnd() * l.length)], out = [];
while (out.length < 120) {
  const w = 1 + Math.floor(rnd() * 3), h = 1 + Math.floor(rnd() * 3), nodes = [], bars = [], id = (i, j) => j * (w + 1) + i;
  for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) nodes.push({ x: i * 4 + rnd(), y: j * 3 + rnd(), support: j ? 'free' : pick(['fixed', 'pin', 'roller']), fx: j ? 10 * rnd() : 0, fy: j ? -10 * rnd() : 0, m: j ? 5 * rnd() : 0 });
  const L = () => (rnd() < .6 ? [pick([{ kind: 'line', dir: 'down', q1: 10 * rnd(), q2: 10 * rnd() }, { kind: 'line', dir: 'right', q1: 10 * rnd(), q2: 10 * rnd() }, { kind: 'point', dir: 'down', p: 20 * rnd(), at: .1 + .8 * rnd() }, { kind: 'moment', m: 10 * rnd(), at: .1 + .8 * rnd() }])] : []), S = () => ({ E: 210, A: 20 + 80 * rnd(), I: 1000 + 9000 * rnd(), hingeA: false, hingeB: rnd() < .1 });
  for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) { if (i < w && j) bars.push({ a: id(i, j), b: id(i + 1, j), loads: L(), ...S() }); if (j < h) bars.push({ a: id(i, j), b: id(i, j + 1), loads: L(), ...S() }); }
  const s = { nodes, bars }, r = Core.analyse(s); if (r.state !== 'hyper' && r.state !== 'iso') continue;
  out.push({ s, R: r.reactions, d: r.d, mid: r.bars.map((p, i) => { const x = r.model.bars[i].L * .37, q = p.find((z) => x <= z.to); return [Core.pval(q.N, x), Core.pval(q.V, x), Core.pval(q.M, x)]; }) });
}
console.log(JSON.stringify(out));
