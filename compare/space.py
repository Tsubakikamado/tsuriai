# Solves 60 random space frames with PyNite and prints the largest relative difference.
# pip install PyNiteFEA==3.4.0 ; python compare/space.py
import json, math, pathlib, subprocess
from Pynite import FEModel3D
cases = json.loads(subprocess.run(['node', str(pathlib.Path(__file__).with_name('space.js'))], capture_output=True, text=True, check=True).stdout)
worst = dict(R=0, d=0, N=0, V=0, M=0, T=0)
for c in cases:
    s = c['s']; m = FEModel3D(); G = 'FX FY FZ MX MY MZ'.split()
    for i, n in enumerate(s['nodes']):
        m.add_node(f'n{i}', n['x'], n['y'], n['z']); m.def_support(f'n{i}', *map(bool, n['hold']))
        for k in range(6): m.add_node_load(f'n{i}', G[k], n['load'][k])
    for i, b in enumerate(s['bars']):
        m.add_material(f'm{i}', b['E'] * 1e6, b['G'] * 1e6, .3, 0); m.add_section(f's{i}', b['A'] * 1e-4, b['I2'] * 1e-8, b['I'] * 1e-8, b['J'] * 1e-8)
        ex, ey, ez = c['axes'][i]; A, B = s['nodes'][b['a']], s['nodes'][b['b']]; L = math.dist((A['x'], A['y'], A['z']), (B['x'], B['y'], B['z']))
        m.add_member(f'b{i}', f"n{b['a']}", f"n{b['b']}", f'm{i}', f's{i}'); T = m.members[f'b{i}'].T(); py, pz = T[1, :3], T[2, :3]  # turn its axes until they are ours
        m.members[f'b{i}'].rotation = math.degrees(math.atan2(sum(p * q for p, q in zip(ey, pz)), sum(p * q for p, q in zip(ey, py)))); T = m.members[f'b{i}'].T()
        if sum(p * q for p, q in zip(ey, T[1, :3])) < 1 - 1e-9: m.members[f'b{i}'].rotation *= -1; T = m.members[f'b{i}'].T()
        assert sum(p * q for p, q in zip(ey, T[1, :3])) > 1 - 1e-9
        for l in b['loads']:
            if l['kind'] == 'line': d, g = ('FY', -1) if l['dir'] == 'down' else ('FZ', 1); m.add_member_dist_load(f'b{i}', d, g * l['q1'], g * l['q2'])
            elif l['kind'] == 'point': m.add_member_pt_load(f'b{i}', 'FX', l['p'], l['at'] * L)
            else: m.add_member_pt_load(f'b{i}', 'M' + l['axis'].upper(), l['m'], l['at'] * L)
    m.analyze_linear(); big = max(1, *(abs(v) for r in c['R'] for v in r)); dm = max(abs(v) for r in c['d'] for v in r[:3])
    for i in range(len(s['nodes'])):
        o = m.nodes[f'n{i}']; k = list(o.RxnFX)[0]
        for a, b in zip(c['R'][i], (o.RxnFX[k], o.RxnFY[k], o.RxnFZ[k], o.RxnMX[k], o.RxnMY[k], o.RxnMZ[k])): worst['R'] = max(worst['R'], abs(a - b) / big)
        for a, b in zip(c['d'][i], (o.DX[k], o.DY[k], o.DZ[k])): worst['d'] = max(worst['d'], abs(a - b) / dm)
    for i in range(len(s['bars'])):
        o = m.members[f'b{i}']; x = o.L() * .37; N, V, M, T, V2, M2 = c['mid'][i]
        for key, a, b in (('N', N, o.axial(x)), ('V', V, o.shear('Fy', x)), ('V', V2, o.shear('Fz', x)), ('M', M, o.moment('Mz', x)), ('M', M2, o.moment('My', x)), ('T', T, o.torque(x))): worst[key] = max(worst[key], min(abs(a - b), abs(a + b)) / big)
print(len(cases), 'space frames,', ', '.join(f'{k} {v:.0e}' for k, v in worst.items()))
