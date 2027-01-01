// Writes the structure as a Python script for OpenSees, with the movements that Tsuriai gives, so that anyone can solve it again with another program and compare.
// Loads on bars go as the forces that hold their ends, which is exact at the joints. Hinges, springs, sloping and sinking supports go as elements of zero length.
(function (root) {
  'use strict';
  const { Core } = root.Core ? root : require('./core.js');
  const tidy = (v) => (Math.abs(v) < 1e-13 ? 0 : +Number(v).toPrecision(15)), list = (l) => `(${l.map((v) => (Array.isArray(v) ? list(v) : typeof v === 'string' ? JSON.stringify(v) : v === true ? 'True' : v === false ? 'False' : v === null ? 'None' : tidy(v))).join(', ')}${l.length === 1 ? ',' : ''})`, rows = (name, l) => `${name} = [${l.map((r) => `\n    ${list(r)},`).join('')}${l.length ? '\n' : ''}]\n`;

  // r: an answer of the program in first order. → the text of the script
  function write(r, { title = '', load = '', version = '' } = {}) {
    const m = r.mesh ? r.mesh.model : r.model, three = m.three, slack = new Set(r.slack || []), D = r.mesh ? r.all : r.d, six = (v, or = 0) => (three ? v.slice(0, 6) : [v[0], v[1], or, or, or, v[2]]);
    const nodes = [], bars = [], held = [], loads = [], sides = [], floors = (m.floors || []).map((f) => [...new Set(f.ties.map((t) => t.i))].map((i) => [i + 1, [0, 1, 2, 3, 4, 5].map((k) => ((k < 3 || m.nodes[i].rigid) && f.ties.some((t) => t.i === i && (three ? t.k : t.k > 1 ? 5 : t.k) === k) ? 1 : 0))])), stiff = 1e6 * Math.max(1, ...m.bars.map((b) => Math.min(b.EA, 1e12) / b.L), ...(m.shells || []).map((s) => s.plate.E * s.plate.t));
    m.nodes.forEach((n, i) => { const hold = six(n.hold, 1), spring = six(n.spring), give = six(n.give), plain = n.e[0][0] === 1, still = m.shells && m.shells.length ? false : !n.rigid; nodes.push([i + 1, n.x, n.y, n.z]);
      const fix = [0, 0, 0, 0, 0, 0], k = [0, 0, 0, 0, 0, 0]; for (let c = 0; c < 6; c++) { if (c > 2 && still && !spring[c]) { fix[c] = 1; continue; } if (!three && (c === 2 || c === 3 || c === 4)) { fix[c] = 1; continue; } if (hold[c] && plain && !give[c]) fix[c] = 1; else if (hold[c]) k[c] = stiff; else if (spring[c]) k[c] = spring[c]; }
      const F = six(n.load); give.forEach((g, c) => { if (g && hold[c]) { const e = n.e[c % 3]; for (let q = 0; q < 3; q++) F[q + (c > 2 ? 3 : 0)] += stiff * g * e[q]; } }); held.push([i + 1, fix]); if (k.some(Boolean)) sides.push([i + 1, k, n.e[0], n.e[1]]); if (F.some(Boolean)) loads.push([i + 1, F]); });
    m.bars.forEach((b, i) => { if (slack.has(i)) return; const f = Core.fixedEnds(b, three), big = (v) => (Number.isFinite(v) && v > 0 ? v : 0), off = b.off || [0, 0, 0]; bars.push([i + 1, b.a + 1, b.b + 1, b.hinge[0], b.hinge[1], b.EA, Number.isFinite(b.GJ) ? b.GJ : b.EI, Number.isFinite(b.EI2) ? b.EI2 : b.EI, b.EI, big(three ? b.GA2 : b.GA), big(b.GA), b.ex, b.ey, b.ez, off, Array.from(f)]); });
    const plates = [], quads = []; (m.shells || []).forEach((s, k) => { plates.push([k + 1, s.plate.E, s.plate.nu, s.plate.t, s.plate.soft || 1]); for (const e of s.elements) quads.push([quads.length + 1, k + 1, ...e.q.map((n) => n + 1)]); });
    const want = D.map((d, i) => [i + 1, ...six(d)]).filter((q) => m.nodes[q[0] - 1]), clean = (t) => String(t).replace(/[^\p{L}\p{N} .,_+()×-]/gu, ' ').slice(0, 120);
    return `# ${clean(title) || 'Structure'}${load ? `, ${clean(load)}` : ''}
# Written by Tsuriai${version ? ` ${version}` : ''} (https://github.com/Tsubakikamado/tsuriai) for OpenSeesPy: pip install openseespy
# Units: kN and m. Y points up. First order, elastic. It solves the same structure again and compares the movements.
import openseespy.opensees as ops

# joint, x, y, z
${rows('NODES', nodes)}
# joint, which movements are held: x, y, z, and the turns about them
${rows('HELD', held.filter((h) => h[1].some(Boolean)))}
# joint, stiffness along and about the axes of its support (x, y, z, turns), and the first two of those axes
${rows('SPRINGS', sides)}
# joint, forces (kN) and moments (kN m). Settlements go in as forces on very stiff springs
${rows('LOADS', loads)}
# bar, from, to, hinge at each end, EA, GJ, EIy, EIz, GAy, GAz (0: no shear deformation), its three axes, how far its axis is from the joints, and the forces that hold its ends under its loads (own axes)
${rows('BARS', bars.map((b) => [...b.slice(0, 9), b[10], b[9], ...b.slice(11)]))}
# slab or wall, E (kN/m2), nu, thickness (m), part of the bending stiffness that is left
${rows('PLATES', plates)}
# element, slab or wall, corners
${rows('QUADS', quads)}
# floors that move across as one body: joint, and which of its movements go with the floor
${rows('FLOORS', floors)}
# movements according to Tsuriai: joint, x, y, z (m), turns (rad)
${rows('EXPECTED', want)}
THREE = ${three ? 'True' : 'False'}
STIFF = ${tidy(stiff)}

ops.wipe()
ops.model('basic', '-ndm', 3, '-ndf', 6)
tags = {'node': len(NODES), 'mat': 0, 'ele': len(QUADS)}


def new(kind):
    tags[kind] += 1
    return tags[kind]


def springs(a, b, k, *axes):
    """Joins two joints at the same place with six springs."""
    mats = []
    for v in k:
        mats.append(new('mat'))
        ops.uniaxialMaterial('Elastic', mats[-1], v)
    ops.element('zeroLength', new('ele'), a, b, '-mat', *mats, '-dir', 1, 2, 3, 4, 5, 6, *axes)


place = {}
for n, *x in NODES:
    ops.node(n, *x)
    place[n] = x
for n, h in HELD:
    ops.fix(n, *(int(v) for v in h))
for n, k, e1, e2 in SPRINGS:
    g = new('node')
    ops.node(g, *place[n])
    ops.fix(g, 1, 1, 1, 1, 1, 1)
    springs(g, n, k, '-orient', *e1, *e2)
for p, E, nu, t, soft in PLATES:
    ops.section('ElasticMembranePlateSection', p, E, nu, t, 0.0, soft)
for q, p, *corners in QUADS:
    ops.element('ShellMITC4', q, *corners, p)

ops.timeSeries('Linear', 1)
ops.pattern('Plain', 1, 1)
for n, f in LOADS:
    ops.load(n, *f)
made = {}
for i, a, b, ha, hb, EA, GJ, EIy, EIz, GAy, GAz, ex, ey, ez, off, f in BARS:
    ends = []
    for n, h in ((a, ha), (b, hb)):
        x = place[n]
        if any(off):  # the axis of the bar is not at its joints
            g = new('node')
            x = [v + o for v, o in zip(x, off)]
            ops.node(g, *x)
            ops.rigidLink('beam', n, g)
            n = g
        if h:  # a hinge: another joint at the same place, free to turn
            g = new('node')
            ops.node(g, *x)
            springs(n, g, [STIFF] * 3 + [1e-9 * EIz] * 3)
            n = g
        ends.append(n)
    e = new('ele')
    ops.geomTransf('Linear', e, *ez)
    if GAy and GAz:
        ops.element('ElasticTimoshenkoBeam', e, *ends, 1.0, 1.0, EA, GJ, EIy, EIz, GAy, GAz, e)
    else:
        ops.element('elasticBeamColumn', e, *ends, EA, 1.0, 1.0, GJ, EIy, EIz, e)
    made[i] = e
    for n, q in ((ends[0], f[:6]), (ends[1], f[6:])):
        F = [-sum(q[c] * ax[k] for c, ax in enumerate((ex, ey, ez))) for k in range(3)]
        M = [-sum(q[3 + c] * ax[k] for c, ax in enumerate((ex, ey, ez))) for k in range(3)]
        ops.load(n, *F, *M)
for joints in FLOORS:
    c = new('node')
    ops.node(c, *(sum(place[n][k] for n, _ in joints) / len(joints) for k in range(3)))
    ops.fix(c, 0, 1, 0 if THREE else 1, 1, 0 if THREE else 1, 1)
    for n, ties in joints:
        g = new('node')
        ops.node(g, *place[n])
        ops.rigidLink('beam', c, g)
        springs(g, n, [STIFF * v for v in ties])

ops.constraints('Transformation')
ops.numberer('RCM')
ops.system('UmfPack')
ops.test('NormDispIncr', 1e-12, 10)
ops.algorithm('Linear')
ops.integrator('LoadControl', 1.0)
ops.analysis('Static')
if ops.analyze(1) != 0:
    raise SystemExit('OpenSees did not find a solution')

most, worst, where = 0.0, 0.0, None
print('joint        x (mm)        y (mm)        z (mm)')
for n, *d in EXPECTED:
    u = ops.nodeDisp(n)
    if n <= 40:
        print(f'{n:5d}' + ''.join(f'{1000 * v:14.5f}' for v in u[:3]))
    for v, w in zip(u[:3], d[:3]):
        most = max(most, abs(w))
        if abs(v - w) > worst:
            worst, where = abs(v - w), n
print(f'Largest movement: {1000 * most:.5f} mm')
print(f'Largest difference with Tsuriai: {1000 * worst:.2e} mm' + (f', at joint {where} ({100 * worst / most:.2g} %)' if most and where else ''))
`;
  }
  root.OpenSees = { write };
})(typeof module === 'object' && module.exports ? module.exports : window);
