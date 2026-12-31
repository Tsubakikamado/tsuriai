# Second order: the same space frames with an ordinary mesh (24 cubic pieces per bar and their geometric stiffness, repeated until the axial forces settle).
# pip install numpy ; python compare/second.py
import json, pathlib, subprocess
import numpy as np
cases = json.loads(subprocess.run(['node', str(pathlib.Path(__file__).with_name('second.js'))], capture_output=True, text=True, check=True).stdout)
P = 24; worst = {'movement': 0, 'moment': 0}; more = []
def bend(L): return np.array([[12, 6*L, -12, 6*L], [6*L, 4*L*L, -6*L, 2*L*L], [-12, -6*L, 12, -6*L], [6*L, 2*L*L, -6*L, 4*L*L]]) / L**3, np.array([[36, 3*L, -36, 3*L], [3*L, 4*L*L, -3*L, -L*L], [-36, -3*L, 36, -3*L], [3*L, -L*L, -3*L, 4*L*L]]) / 30 / L
for c in cases:
    nodes, bars = c['s']['nodes'], c['s']['bars']; size = 6 * (len(nodes) + len(bars) * (P - 1)); top = 6 * len(nodes); parts = []; F0 = np.zeros(size); lean = np.zeros(size)
    for i, n in enumerate(nodes): F0[6*i:6*i+6] += n['load']; lean[6*i] = n['y'] / 200
    for i, b in enumerate(bars):
        a, e = [np.array([nodes[b[k]][q] for q in 'xyz']) for k in 'ab']; L = np.linalg.norm(e - a) / P; R = np.array(c['axes'][i]); T = np.kron(np.eye(4), R); B, Q = bend(L); k = np.zeros((12, 12)); g = k.copy(); ids = [list(range(6 * b['a'], 6 * b['a'] + 6))] + [list(range(top + 6 * j, top + 6 * j + 6)) for j in range(P - 1)] + [list(range(6 * b['b'], 6 * b['b'] + 6))]; top += 6 * (P - 1)
        for j in range(1, P): lean[ids[j][0]] = (a[1] + (e - a)[1] * j / P) / 200; 
        tilt = np.zeros(6); tilt[:3] = 0; way = np.array([1 / 200, 0, 0]) * R[0][1]
        for x, v in ((0, b['E'] * b['A'] * 1e2 / L), (3, b['G'] * b['J'] * 1e-2 / L)): k[np.ix_([x, x + 6], [x, x + 6])] += v * np.array([[1, -1], [-1, 1]])
        for y, I, z in (([1, 5, 7, 11], b['I'], 1), ([2, 4, 8, 10], b['I2'], -1)): D = np.diag([1, z, 1, z]); w = np.ix_(y, y); k[w] += D @ (B * b['E'] * I * 1e-2) @ D; g[w] += D @ Q @ D
        s0 = np.zeros(12); s0[1] = 0; sy, sz = way @ R[1], way @ R[2]; s0[[1, 5, 7, 11]] = [0, sy, sy * L, sy]; s0[[2, 4, 8, 10]] = [0, -sz, sz * L, -sz]; f = np.zeros(12)
        for l in b['loads']: q = R @ np.array([0, -l['q1'], 0]); f[[0, 6]] += q[0] * L / 2; f[[1, 7]] += q[1] * L / 2; f[[2, 8]] += q[2] * L / 2; f[[5, 11]] += np.array([1, -1]) * q[1] * L * L / 12; f[[4, 10]] += np.array([-1, 1]) * q[2] * L * L / 12
        for j in range(P): F0[ids[j] + ids[j + 1]] += T.T @ f
        parts.append((ids, T, k, g, s0, f))
    free = [j for j in range(size) if not (j < 6 * len(nodes) and nodes[j // 6]['hold'][j % 6])]; N = [np.zeros(P) for _ in bars]; x = np.zeros(size)
    for _ in range(40):
        K = np.zeros((size, size)); F = F0.copy()
        for (ids, T, k, g, s0, f), n in zip(parts, N):
            for j in range(P): r = ids[j] + ids[j + 1]; K[np.ix_(r, r)] += T.T @ (k + n[j] * g) @ T; F[r] -= T.T @ (n[j] * g @ s0)
        x = np.zeros(size); x[free] = np.linalg.solve(K[np.ix_(free, free)], F[free]); N2 = [np.array([(p[2][6] @ (p[1] @ x[p[0][j] + p[0][j + 1]])) + (p[5][0] - p[5][6]) / 2 for j in range(P)]) for p in parts]; off = max(np.max(np.abs(a - b)) for a, b in zip(N, N2)); N = N2
        if off < 1e-9: break
    d = np.array(c['d']); mine = x[:6 * len(nodes)].reshape(-1, 6); worst['movement'] = max(worst['movement'], np.max(np.abs(mine[:, :3] - d[:, :3])) / np.max(np.abs(d[:, :3]))); size_m = max(abs(v) for q in c['ends'] for v in q[2:6]); more.append(np.max(np.abs(d[:, :3])) / np.max(np.abs(np.array(c['first'])[:, :3])))
    for i, (p, n) in enumerate(zip(parts, N)):
        ids, T, k, g, s0, f = p; e = [(k + n[j] * g) @ (T @ x[ids[j] + ids[j + 1]]) + n[j] * g @ s0 - f for j in (0, P - 1)]; m = [-e[0][5], e[1][11], e[0][4], -e[1][10]]; worst['moment'] = max(worst['moment'], *(abs(a - b) / size_m for a, b in zip(m, c['ends'][i][2:6])))
print(len(cases), 'space frames in second order,', ', '.join(f'{k} {v:.0e}' for k, v in worst.items()), f'; movements grow by up to {max(more):.1f}')
