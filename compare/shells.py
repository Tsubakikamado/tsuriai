"""Slabs and walls against OpenSees (ShellMITC4 and elasticBeamColumn) on the same mesh: movements, forces at the foot of the columns and frequencies.
Slabs bend with the same element and must agree; in their own plane, walls here use an element with corners that turn, which gets closer to the answer with coarse meshes, so there the two meet as the mesh gets finer.
pip install openseespy, node compare/shells.js /tmp/shells.json && python3 compare/shells.py /tmp/shells.json"""
import json, sys, math
import numpy as np, openseespy.opensees as o
for c in json.load(open(sys.argv[1] if len(sys.argv) > 1 else '/tmp/shells.json')):
    o.wipe(); o.model('basic', '-ndm', 3, '-ndf', 6); sec = {}
    for i, n in enumerate(c['nodes']): o.node(i, *n['p']); any(n['hold']) and o.fix(i, *n['hold'])
    for i, q in enumerate(c['quads']):
        if q['t'] not in sec: sec[q['t']] = len(sec) + 1; o.section('ElasticMembranePlateSection', sec[q['t']], 30e6, .2, q['t'], 0.)
        o.element('ShellMITC4', i, *q['q'], sec[q['t']])
    for i, b in enumerate(c['bars']): s = c['sections'][b['k']]; up = abs(c['nodes'][b['a']]['p'][1] - c['nodes'][b['b']]['p'][1]) > 1e-6; o.geomTransf('Linear', i + 1, *b['z'], *(['-jntOffset', *b['off'], *b['off']] if any(b['off']) else [])); o.element('elasticBeamColumn', 100000 + i, b['a'], b['b'], s['A'] * 1e-4, 30e6, 12.5e6, s['J'] * 1e-8, s['I2'] * 1e-8, s['I'] * 1e-8, i + 1)
    o.timeSeries('Linear', 1); o.pattern('Plain', 1, 1)
    for i, n in enumerate(c['nodes']): any(n['load']) and o.load(i, *n['load']); n['mass'] and o.mass(i, *([n['mass']] * 3), 0, 0, 0)
    o.system('UmfPack'); o.numberer('RCM'); o.constraints('Plain'); o.integrator('LoadControl', 1.); o.algorithm('Linear'); o.analysis('Static'); o.analyze(1); o.reactions()
    a, b = np.array([o.nodeDisp(i) for i in range(len(c['nodes']))]), np.array(c['d']); top = np.abs(a[:, :3]).max(); held = [i for i, n in enumerate(c['nodes']) if any(n['hold'])]; R, S = np.array([o.nodeReaction(i) for i in held]), np.array([c['r'][i] for i in held])
    T = [2 * math.pi / math.sqrt(v) for v in o.eigen('-genBandArpack', 3)]; print(f"{c['name']:34s} movements {np.abs(a[:, :3] - b[:, :3]).max() / top * 100:.4f} %  reactions {np.abs(R - S).max() / np.abs(R).max() * 100:.4f} %  periods", ' '.join(f'{x:.4f}/{y:.4f}' for x, y in zip(T, c['T'])))
