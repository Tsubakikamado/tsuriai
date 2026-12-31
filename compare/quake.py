"""Response spectrum worked out again from scratch: its own frame elements, scipy's eigenvalues and its own combination of modes.
node compare/quake.js /tmp/quake.json && python3 compare/quake.py /tmp/quake.json"""
import json, sys
import numpy as np
from scipy.linalg import eigh

G = 9.81

def element(E, Gm, A, Iz, Iy, J, L, Asy, Asz):
    k = np.zeros((12, 12)); k[np.ix_([0, 6], [0, 6])] = E * A / L * np.array([[1, -1], [-1, 1]]); k[np.ix_([3, 9], [3, 9])] = Gm * J / L * np.array([[1, -1], [-1, 1]])
    for I, As, dofs, s in ((Iz, Asy, [1, 5, 7, 11], 1), (Iy, Asz, [2, 4, 8, 10], -1)):
        f = 12 * E * I / (Gm * As * L * L) if As else 0
        c = E * I / (1 + f) / L**3 * np.array([[12, 6*L*s, -12, 6*L*s], [6*L*s, (4+f)*L*L, -6*L*s, (2-f)*L*L], [-12, -6*L*s, 12, -6*L*s], [6*L*s, (2-f)*L*L, -6*L*s, (4+f)*L*L]])
        k[np.ix_(dofs, dofs)] += c
    return k

def spectrum(s, T):
    top = 2.5 / s['q']
    if T < s['TB']: return s['a'] * s['S'] * (2/3 + T / s['TB'] * (top - 2/3))
    v = top if T <= s['TC'] else top * s['TC'] / T if T <= s['TD'] else top * s['TC'] * s['TD'] / T**2
    return s['a'] * s['S'] * v if T <= s['TC'] else max(s['a'] * s['S'] * v, s['beta'] * s['a'])

worst = 0
for case in json.load(open(sys.argv[1] if len(sys.argv) > 1 else '/tmp/quake.json')):
    s, n = case['s'], len(case['s']['nodes']); P = np.array([[p['x'], p['y'], p['z']] for p in s['nodes']]); K = np.zeros((6*n, 6*n)); W = np.array([-p['load'][1] for p in s['nodes']], float); bars = []
    for b in s['bars']:
        d = P[b['b']] - P[b['a']]; L = np.linalg.norm(d); x = d / L; z = np.array([0, 0, 1.]) if abs(x[1]) > .999 else np.cross(x, [0, 1, 0]); y = np.cross(z, x); R = np.zeros((12, 12))
        for i in range(4): R[3*i:3*i+3, 3*i:3*i+3] = [x, y, z]
        sh = case['shear']; k = element(b['E']*1e6, b['G']*1e6, b['A']*1e-4, b['I']*1e-8, b['I2']*1e-8, b['J']*1e-8, L, b['As']*1e-4 if sh else 0, b['As2']*1e-4 if sh else 0)
        ix = np.r_[6*b['a']:6*b['a']+6, 6*b['b']:6*b['b']+6]; K[np.ix_(ix, ix)] += R.T @ k @ R; bars.append((k @ R, ix))
        for l in b['loads']: W[b['a']] += L * (2*l['q1'] + l['q2']) / 6; W[b['b']] += L * (l['q1'] + 2*l['q2']) / 6
    m = np.zeros(6*n); m[0::6] = m[2::6] = W / G
    held = np.array([h for p in s['nodes'] for h in p['hold']], bool); cols = []; tied = set()
    for level in s['floors']:
        on = [i for i in range(n) if abs(P[i, 1] - level) < 1e-9]; c = P[on].mean(axis=0); V = np.zeros((6*n, 3))
        for i in on: V[6*i, 0] = 1; V[6*i, 2] = P[i, 2] - c[2]; V[6*i+2, 1] = 1; V[6*i+2, 2] = -(P[i, 0] - c[0]); V[6*i+4, 2] = 1; tied |= {6*i, 6*i+2, 6*i+4}
        cols.append(V)
    for j in range(6*n):
        if not held[j] and j not in tied: e = np.zeros((6*n, 1)); e[j] = 1; cols.append(e)
    B = np.hstack(cols); k = B.T @ K @ B; M = B.T @ (m[:, None] * B); F = np.linalg.inv(k); lam, U = np.linalg.eigh(M); on = lam > 1e-9; H = U[:, on] * np.sqrt(lam[on])
    mu, Q = eigh(H.T @ F @ H); o = np.argsort(-mu); mu, Q = mu[o], Q[:, o]; T = 2*np.pi*np.sqrt(mu); phi = B @ (F @ H @ Q / mu)
    seen = min(len(T), len(case['T']), 8); e = {'T': np.max(np.abs(np.array(case['T'][:seen]) / T[:seen] - 1))}
    for c in (0, 2):
        r = np.zeros(6*n); r[c::6] = 1; r[held] = 0; g = phi.T @ (m * r); total = (m * r).sum(); mine = case['dirs'][str(c)]; Sa = np.array([spectrum(case['spec'], t) for t in T]) * G; z = .05
        q = np.minimum.outer(T, T) / np.maximum.outer(T, T); rho = 8*z*z*(1+q)*q**1.5 / ((1-q*q)**2 + 4*z*z*q*(1+q)**2) if case['spec']['sum'] == 'cqc' else np.eye(len(T)); mix = lambda v: np.sqrt(np.maximum(0, np.einsum('i...,ij,j...->...', v, rho, v)))
        u = phi * (g * Sa * mu); d = mix(u.T); base = mix(g**2 * Sa); e[f'base{c}'] = abs(mine['base'] / base - 1); e[f'd{c}'] = np.abs(np.array(mine['d']).ravel() - d).max() / d.max(); e[f'mass{c}'] = abs(sum(p[c // 2] for p in case['part']) - (g**2).sum() / total)
        for i, (kr, ix) in enumerate(bars):
            f = mix((kr @ u[ix]).T)  # N V V2 T M2 M at a, the same at b
            for j, a in enumerate((0, 1, 5, 3, 2, 4)):
                size = 1e-9 + max(v[j][0] for v in mine['ends']) if a in (0, 1, 2) else 1e-9 + max(max(v[2]) for v in mine['ends'])
                for end in (0, 1): e[f'forces{c}'] = max(e.get(f'forces{c}', 0), abs(mine['ends'][i][j][end] - f[a + 6*end]) / size)
    top = max(e.values()); worst = max(worst, top); print(f"{case['name']:28s} T1 {T[0]:.4f} s  worst {top:.1e}  " + '  '.join(f'{k} {v:.0e}' for k, v in e.items()))
print('worst of all', worst)
