# Solves the same frames with an ordinary finite element mesh (30 cubic pieces per bar, numpy and scipy) and prints the largest relative difference.
# pip install numpy scipy ; python compare/modes.py
import json, pathlib, subprocess
import numpy as np
from scipy.linalg import eigh
cases = json.loads(subprocess.run(['node', str(pathlib.Path(__file__).with_name('modes.js'))], capture_output=True, text=True, check=True).stdout)
P = 30; worst = {'buckling': 0, 'frequency': 0}
for c in cases:
    nodes, bars = c['s']['nodes'], c['s']['bars']; size = 3 * len(nodes) + sum(3 * (P - 1) + (1 if b['hingeB'] else 0) for b in bars); K = np.zeros((size, size)); G = K.copy(); M = K.copy(); top = 3 * len(nodes)
    for i, b in enumerate(bars):
        a, e = nodes[b['a']], nodes[b['b']]; d = np.array([e['x'] - a['x'], e['y'] - a['y']]); L = np.hypot(*d) / P; u, v = d / L / P; EA, EI = b['E'] * b['A'] * 1e2, b['E'] * b['I'] * 1e-2; m = (c['own'][i] + c['line'][i]) / 9.81; N = c['N'][i]
        ids = [[3 * b['a'] + k for k in range(3)]] + [[top + 3 * j + k for k in range(3)] for j in range(P - 1)] + [[3 * b['b'] + k for k in range(3)]]; top += 3 * (P - 1)
        if b['hingeB']: ids[-1][2] = top; top += 1
        R = np.array([[u, v, 0], [-v, u, 0], [0, 0, 1]]); T = np.block([[R, np.zeros((3, 3))], [np.zeros((3, 3)), R]]); k = np.zeros((6, 6)); g = k.copy(); q = k.copy(); x = [0, 3]; y = [1, 2, 4, 5]
        k[np.ix_(x, x)] = EA / L * np.array([[1, -1], [-1, 1]]); k[np.ix_(y, y)] = EI / L**3 * np.array([[12, 6*L, -12, 6*L], [6*L, 4*L*L, -6*L, 2*L*L], [-12, -6*L, 12, -6*L], [6*L, 2*L*L, -6*L, 4*L*L]])
        g[np.ix_(y, y)] = 1 / 30 / L * np.array([[36, 3*L, -36, 3*L], [3*L, 4*L*L, -3*L, -L*L], [-36, -3*L, 36, -3*L], [3*L, -L*L, -3*L, 4*L*L]])
        q[np.ix_(x, x)] = m * L / 6 * np.array([[2, 1], [1, 2]]); q[np.ix_(y, y)] = m * L / 420 * np.array([[156, 22*L, 54, -13*L], [22*L, 4*L*L, 13*L, -3*L*L], [54, 13*L, 156, -22*L], [-13*L, -3*L*L, -22*L, 4*L*L]])
        for j in range(P): w = np.ix_(ids[j] + ids[j + 1], ids[j] + ids[j + 1]); K[w] += T.T @ k @ T; G[w] += N[j] * T.T @ g @ T; M[w] += T.T @ q @ T
    for i, n in enumerate(nodes): K[3*i, 3*i] += n['spring'][0]; M[3*i, 3*i] += c['weights'][i] / 9.81; M[3*i+1, 3*i+1] += c['weights'][i] / 9.81
    free = [j for j in range(size) if not (j < 3 * len(nodes) and (nodes[j // 3]['support'] == 'fixed' or (nodes[j // 3]['support'] == 'pin' and j % 3 < 2)))]; free = [j for j in free if K[j, j] > 0]; w = np.ix_(free, free)
    mu = eigh(-G[w], K[w], eigvals_only=True)[::-1][:len(c['buckling'])]; f = np.sqrt(eigh(K[w], M[w], eigvals_only=True, subset_by_index=[0, 3])) / 2 / np.pi
    worst['buckling'] = max(worst['buckling'], np.max(np.abs(1 / mu / c['buckling'] - 1))); worst['frequency'] = max(worst['frequency'], np.max(np.abs(f / c['frequency'] - 1)))
print(len(cases), 'frames,', ', '.join(f'{k} {v:.0e}' for k, v in worst.items()))
