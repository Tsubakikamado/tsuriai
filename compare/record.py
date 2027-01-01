"""Buildings shaken by an accelerogram, against their own frame elements and the coupled equations solved step by step (numpy, Newmark, twenty steps between points), without modes.
node compare/record.js /tmp/record.json && python3 compare/record.py /tmp/record.json"""
import json, sys
import numpy as np
from scipy.linalg import eigh, lu_factor, lu_solve
def element(E, Gm, A, Iz, Iy, J, L):
    k = np.zeros((12, 12)); k[np.ix_([0, 6], [0, 6])] = E * A / L * np.array([[1, -1], [-1, 1]]); k[np.ix_([3, 9], [3, 9])] = Gm * J / L * np.array([[1, -1], [-1, 1]])
    for I, dofs, s in ((Iz, [1, 5, 7, 11], 1), (Iy, [2, 4, 8, 10], -1)): k[np.ix_(dofs, dofs)] += E * I / L**3 * np.array([[12, 6*L*s, -12, 6*L*s], [6*L*s, 4*L*L, -6*L*s, 2*L*L], [-12, -6*L*s, 12, -6*L*s], [6*L*s, 2*L*L, -6*L*s, 4*L*L]])
    return k
for c in json.load(open(sys.argv[1] if len(sys.argv) > 1 else '/tmp/record.json')):
    P = np.array([n['p'] for n in c['nodes']], float); n = len(P); K = np.zeros((6*n, 6*n)); bars = []
    for b in c['bars']:
        d = P[b['b']] - P[b['a']]; L = np.linalg.norm(d); x = d / L; z = np.array(b['z']); R = np.kron(np.eye(4), np.array([x, np.cross(z, x), z])); k = element(210e6, 81e6, b['A']*1e-4, b['I']*1e-8, b['I2']*1e-8, b['J']*1e-8, L); ix = np.r_[6*b['a']:6*b['a']+6, 6*b['b']:6*b['b']+6]; K[np.ix_(ix, ix)] += R.T @ k @ R; bars.append((k @ R, ix))
    free = np.array([not h for q in c['nodes'] for h in q['hold']]); m = np.zeros(6*n); mass = np.array([q['mass'] for q in c['nodes']]); m[0::6] = m[2::6] = mass; mo = np.where(free & (m > 0))[0]; st = np.where(free & (m == 0))[0]
    X = np.linalg.solve(K[np.ix_(st, st)], K[np.ix_(st, mo)]); Kc = K[np.ix_(mo, mo)] - K[np.ix_(mo, st)] @ X; M = np.diag(m[mo]); w2, F = eigh(Kc, M); C = M @ F @ np.diag(2 * .05 * np.sqrt(w2)) @ F.T @ M
    a, dt, sub = np.array(c['rec']['a']) * 9.81, c['rec']['dt'], 20; h = dt / sub; r = (mo % 6 == 0).astype(float); u, v = np.zeros(len(mo)), np.zeros(len(mo)); acc = -r * a[0]; S = lu_factor(Kc + 2 / h * C + 4 / h**2 * M); U, A = [u], [acc]
    for i in range((len(a) - 1) * sub):
        j, t = divmod(i + 1, sub); g = a[j] + (a[min(j + 1, len(a) - 1)] - a[j]) * t / sub; un = lu_solve(S, -M @ r * g + M @ (4 / h**2 * u + 4 / h * v + acc) + C @ (2 / h * u + v)); vn = 2 / h * (un - u) - v; acc = 4 / h**2 * (un - u) - 4 / h * v - acc; u, v = un, vn
        if t == 0: U.append(u); A.append(acc)
    U, A = np.array(U), np.array(A); full = np.zeros((len(U), 6*n)); full[:, mo] = U; full[:, st] = -U @ X.T; k = list(mo).index(6 * c['top']); N = len(U); base = np.abs(((A + np.outer(a, r)) * m[mo])[:, r > 0].sum(axis=1)).max()
    f = [np.abs(full[:, ix] @ kR.T).max(axis=0) for kR, ix in (bars[e] for e in c['ends'])]; rel = lambda x, y: np.abs(np.array(x) - np.array(y)).max() / np.abs(np.array(y)).max() * 100
    print(f"{c['name']:14s} roof, whole history: movement {rel(c['trace'][:N], U[:, k]):.3f} %, acceleration {rel(c['acc'][:N], (A[:, k] + a) / 9.81):.3f} %; largest base shear {rel(c['base'], base):.2f} %, moments {rel(c['moments'], [q[5] for q in f]):.2f} %, axial {rel(c['axial'], [q[0] for q in f]):.2f} %")
