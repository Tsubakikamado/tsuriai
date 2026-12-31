// Writes the cases for quake.py: periods, masses and largest forces of buildings under a response spectrum.
const { Core } = require('../src/core.js'), { Quake } = require('../src/quake.js'), fs = require('node:fs');
const beam = { E: 210, G: 81, A: 53.8, I: 8360, I2: 604, J: 20.1, As: 25.7, As2: 32.1, h: 0.3, wide: 0.15 }, column = { E: 210, G: 81, A: 78.1, I: 5700, I2: 2000, J: 59.3, As: 24.8, As2: 60, h: 0.2, wide: 0.2 };
function building(nx, nz, ny, floors, pull = 0) {
  const n = [], b = [], id = (i, j, q) => (j * (nz + 1) + q) * (nx + 1) + i; for (let j = 0; j <= ny; j++) for (let q = 0; q <= nz; q++) for (let i = 0; i <= nx; i++) n.push({ x: i * (5 + i), y: j * 3 + (j ? 1 : 0), z: q * 4.5, hold: j ? [0, 0, 0, 0, 0, 0] : [1, 1, 1, 1, 1, 1], load: [0, j ? -(60 + 25 * i + pull * q) : 0, 0, 0, 0, 0] });
  for (let j = 0; j < ny; j++) for (let q = 0; q <= nz; q++) for (let i = 0; i <= nx; i++) b.push({ a: id(i, j, q), b: id(i, j + 1, q), ...column, I: column.I * (i ? 1 : 2.5), loads: [] });
  for (let j = 1; j <= ny; j++) for (let q = 0; q <= nz; q++) for (let i = 0; i <= nx; i++) { if (i < nx) b.push({ a: id(i, j, q), b: id(i + 1, j, q), ...beam, loads: [{ kind: 'line', dir: 'down', q1: 10, q2: 16 }] }); if (q < nz) b.push({ a: id(i, j, q), b: id(i, j, q + 1), ...beam, loads: [] }); }
  return { dim: 3, nodes: n, bars: b, floors: floors ? Array.from({ length: ny }, (_, j) => 4 + 3 * j) : [] };
}
const spec = { kind: 'design', a: 0.16, S: 1.2, TB: 0.15, TC: 0.5, TD: 2, q: 1.5, beta: 0.2, damp: 5, sum: 'cqc' }, out = [];
for (const [name, s, shear, sum] of [['one storey, floor', building(1, 1, 1, true, 30), false, 'cqc'], ['three storeys, floors', building(2, 1, 3, true, 40), true, 'cqc'], ['three storeys, no floors', building(2, 1, 3, false, 40), true, 'cqc'], ['the same, SRSS', building(2, 1, 3, true, 40), false, 'srss'], ['eight storeys, no floors', building(3, 2, 8, false, 15), false, 'cqc']]) {
  const m = Core.prepare(s, { shear }), w = Quake.weights(m), t = Date.now(), f = Quake.modes(m, w), dirs = {}; for (const d of [0, 2]) { const e = Quake.respond(m, f, { ...spec, sum }, d); dirs[d] = { base: e.base, d: e.d, ends: e.bars.map((l) => { const z = l[l.length - 1]; return ['N', 'V', 'M', 'T', 'V2', 'M2'].map((k) => [Core.pval(l[0][k], 0), Core.pval(z[k], z.to)]); }), reactions: e.reactions }; } console.log(name, f.list.length, 'modes', Date.now() - t, 'ms', f.exact);
  out.push({ name, s, shear, spec: { ...spec, sum }, T: f.list.map((o) => o.T), part: f.list.map((o) => [o.part[0], o.part[2]]), total: f.total[0], dirs });
}
fs.writeFileSync(process.argv[2] || '/tmp/quake.json', JSON.stringify(out));
