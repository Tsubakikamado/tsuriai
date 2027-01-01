// Large symmetric systems with few numbers in each row: ordered by cutting the structure in halves, then factorised as L·D·Lᵀ row by row.
(function (root) {
  'use strict';
  // points: position of each group of unknowns; near: list of neighbours of each group → order in which to eliminate them (nested dissection by coordinates)
  function dissect(points, near) {
    const out = [], side = new Int8Array(points.length), cut = (list) => {
      if (list.length <= 6) { for (const i of list) out.push(i); return; } let axis = 0, best = -1; for (let k = 0; k < 3; k++) { let lo = Infinity, hi = -Infinity; for (const i of list) { const v = points[i][k]; if (v < lo) lo = v; if (v > hi) hi = v; } if (hi - lo > best) { best = hi - lo; axis = k; } }
      const l = list.slice().sort((a, b) => points[a][axis] - points[b][axis] || a - b), half = l.length >> 1; l.forEach((i, k) => { side[i] = k < half ? 1 : 2; }); const wall = [], left = [], right = []; l.forEach((i, k) => { if (k >= half) right.push(i); else if (near[i].some((j) => side[j] === 2)) wall.push(i); else left.push(i); }); for (const i of l) side[i] = 0; if (!left.length || wall.length > 0.8 * l.length) { for (const i of l) out.push(i); return; } cut(left); cut(right); for (const i of wall) out.push(i);
    }; cut(points.map((_, i) => i)); return out;
  }
  // rows, cols, vals: entries of the upper or lower part, repeated ones are added; order: old unknown at each new place. weak: pivots smaller than this part of their diagonal count as no stiffness at all
  function factor(n, rows, cols, vals, count, order, weak = 1e-11) {
    const place = new Int32Array(n); order.forEach((o, i) => { place[o] = i; }); const heads = new Int32Array(n + 1); for (let k = 0; k < count; k++) heads[Math.max(place[rows[k]], place[cols[k]]) + 1]++; for (let i = 0; i < n; i++) heads[i + 1] += heads[i];
    const at = heads.slice(0, n), Ai = new Int32Array(count), Ax = new Float64Array(count); for (let k = 0; k < count; k++) { const a = place[rows[k]], b = place[cols[k]], c = Math.max(a, b), p = at[c]++; Ai[p] = Math.min(a, b); Ax[p] = vals[k]; }
    const mark = new Int32Array(n).fill(-1), Ap = new Int32Array(n + 1); let q = 0; for (let j = 0; j < n; j++) { const start = q; for (let p = heads[j]; p < heads[j + 1]; p++) { const i = Ai[p]; if (mark[i] >= start) Ax[mark[i]] += Ax[p]; else { mark[i] = q; Ai[q] = i; Ax[q++] = Ax[p]; } } Ap[j] = start; } Ap[n] = q;
    // which places of L are used (elimination tree)
    const parent = new Int32Array(n), flag = new Int32Array(n), Lnz = new Int32Array(n), Lp = new Int32Array(n + 1); for (let k = 0; k < n; k++) { parent[k] = -1; flag[k] = k; for (let p = Ap[k]; p < Ap[k + 1]; p++) { let i = Ai[p]; if (i < k) for (; flag[i] !== k; i = parent[i]) { if (parent[i] === -1) parent[i] = k; Lnz[i]++; flag[i] = k; } } } for (let k = 0; k < n; k++) Lp[k + 1] = Lp[k] + Lnz[k];
    const Li = new Int32Array(Lp[n]), Lx = new Float64Array(Lp[n]), D = new Float64Array(n), Y = new Float64Array(n), path = new Int32Array(n), diag = new Float64Array(n); Lnz.fill(0); let loose = 0, less = 0;
    for (let k = 0; k < n; k++) {
      Y[k] = 0; let top = n; flag[k] = k; for (let p = Ap[k]; p < Ap[k + 1]; p++) { let i = Ai[p]; Y[i] += Ax[p]; let len = 0; for (; flag[i] !== k; i = parent[i]) { path[len++] = i; flag[i] = k; } while (len > 0) path[--top] = path[--len]; }
      D[k] = diag[k] = Y[k]; Y[k] = 0; for (; top < n; top++) { const i = path[top], yi = Y[i], end = Lp[i] + Lnz[i]; Y[i] = 0; for (let p = Lp[i]; p < end; p++) Y[Li[p]] -= Lx[p] * yi; const l = D[i] ? yi / D[i] : 0; D[k] -= l * yi; Li[end] = k; Lx[end] = l; Lnz[i]++; }
      if (Math.abs(D[k]) <= weak * Math.abs(diag[k]) || !diag[k]) { D[k] = 0; loose++; } else if (D[k] < 0) less++;
    }
    const once = (b) => { const x = b; for (let j = 0; j < n; j++) { const v = x[j]; if (v) for (let p = Lp[j]; p < Lp[j + 1]; p++) x[Li[p]] -= Lx[p] * v; } for (let j = 0; j < n; j++) x[j] = D[j] ? x[j] / D[j] : 0; for (let j = n - 1; j >= 0; j--) { let v = x[j]; for (let p = Lp[j]; p < Lp[j + 1]; p++) v -= Lx[p] * x[Li[p]]; x[j] = v; } return x; };
    const left = (b, x) => { const r = Float64Array.from(b); for (let j = 0; j < n; j++) for (let p = Ap[j]; p < Ap[j + 1]; p++) { const i = Ai[p], v = Ax[p]; r[j] -= v * x[i]; if (i !== j) r[i] -= v * x[j]; } return r; };
    const solve = (b) => { const y = Float64Array.from(order, (o) => b[o]), x = once(y.slice()); for (let k = 0; k < 1; k++) { const e = once(left(y, x)); for (let i = 0; i < n; i++) x[i] += e[i]; } const r = left(y, x); let a = 0, c = 1e-300; for (let i = 0; i < n; i++) { a = Math.max(a, Math.abs(r[i])); c = Math.max(c, Math.abs(y[i])); } solve.off = a / c; const out = new Float64Array(n); for (let i = 0; i < n; i++) out[order[i]] = x[i]; return out; };
    solve.quick = (b) => { const x = once(Float64Array.from(order, (o) => b[o])), out = new Float64Array(n); for (let i = 0; i < n; i++) out[order[i]] = x[i]; return out; }; solve.loose = loose; solve.less = less; solve.filled = Lp[n]; return solve;
  }
  root.Sparse = { dissect, factor }; (root.Core || require('./core.js').Core).hooks.sparse = root.Sparse;
})(typeof module === 'object' && module.exports ? module.exports : window);
