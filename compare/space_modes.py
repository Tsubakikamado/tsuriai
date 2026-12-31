# Solves the same space frames with an ordinary finite element mesh (12 cubic pieces per bar, numpy and scipy) and prints the largest relative difference.
# pip install numpy scipy ; python compare/space_modes.py
import json, pathlib, subprocess
import numpy as np
from scipy.linalg import eigh
cases = json.loads(subprocess.run(['node', str(pathlib.Path(__file__).with_name('space_modes.js'))], capture_output=True, text=True, check=True).stdout)
P = 12; worst = {'buckling': 0, 'frequency': 0}
def bend(L): return np.array([[12, 6*L, -12, 6*L], [6*L, 4*L*L, -6*L, 2*L*L], [-12, -6*L, 12, -6*L], [6*L, 2*L*L, -6*L, 4*L*L]]) / L**3, np.array([[36, 3*L, -36, 3*L], [3*L, 4*L*L, -3*L, -L*L], [-36, -3*L, 36, -3*L], [3*L, -L*L, -3*L, 4*L*L]]) / 30 / L, np.array([[156, 22*L, 54, -13*L], [22*L, 4*L*L, 13*L, -3*L*L], [54, 13*L, 156, -22*L], [-13*L, -3*L*L, -22*L, 4*L*L]]) * L / 420
for c in cases:
    nodes, bars = c['s']['nodes'], c['s']['bars']; size = 6 * (len(nodes) + len(bars) * (P - 1)); K = np.zeros((size, size)); G = K.copy(); M = K.copy(); top = 6 * len(nodes)
    for i, b in enumerate(bars):
        a, e = nodes[b['a']], nodes[b['b']]; L = np.linalg.norm([e[k] - a[k] for k in 'xyz']) / P; R = np.array(c['axes'][i]); T = np.kron(np.eye(4), R); m = (c['own'][i] + c['line'][i]) / 9.81; B, Q, W = bend(L); k = np.zeros((12, 12)); g = k.copy(); q = k.copy()
        ids = [list(range(6 * b['a'], 6 * b['a'] + 6))] + [list(range(top + 6 * j, top + 6 * j + 6)) for j in range(P - 1)] + [list(range(6 * b['b'], 6 * b['b'] + 6))]; top += 6 * (P - 1)
        for x, v in ((0, b['E'] * b['A'] * 1e2 / L), (3, b['G'] * b['J'] * 1e-2 / L)): k[np.ix_([x, x + 6], [x, x + 6])] += v * np.array([[1, -1], [-1, 1]])
        q[np.ix_([0, 6], [0, 6])] += m * L / 6 * np.array([[2, 1], [1, 2]])
        for y, I, z in (([1, 5, 7, 11], b['I'], 1), ([2, 4, 8, 10], b['I2'], -1)): D = np.diag([1, z, 1, z]); w = np.ix_(y, y); k[w] += D @ (B * b['E'] * I * 1e-2) @ D; g[w] += D @ Q @ D; q[w] += D @ (W * m) @ D
        for j in range(P): w = np.ix_(ids[j] + ids[j + 1], ids[j] + ids[j + 1]); K[w] += T.T @ k @ T; G[w] += c['N'][i][j] * T.T @ g @ T; M[w] += T.T @ q @ T
    for i in range(len(nodes)):
        for d in range(3): M[6*i+d, 6*i+d] += c['weights'][i] / 9.81
    free = [j for j in range(size) if not (j < 6 * len(nodes) and nodes[j // 6]['hold'][j % 6])]; w = np.ix_(free, free)
    mu = eigh(-G[w], K[w], eigvals_only=True, subset_by_index=[len(free) - 3, len(free) - 1])[::-1]; f = np.sqrt(1 / eigh(M[w], K[w], eigvals_only=True, subset_by_index=[len(free) - 4, len(free) - 1])[::-1]) / 2 / np.pi
    worst['buckling'] = max(worst['buckling'], np.max(np.abs(1 / mu / c['buckling'] - 1))); worst['frequency'] = max(worst['frequency'], np.max(np.abs(f / c['frequency'] - 1)))
print(len(cases), 'space frames,', ', '.join(f'{k} {v:.0e}' for k, v in worst.items()))
