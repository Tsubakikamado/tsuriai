// The written solution, by virtual work, with the numbers of the structure on screen.
(function (root) {
  'use strict';
  const { Core, Draw } = root, { num, letter, barName, svg, fit } = Draw, { pval } = Core;
  const fill = (t, v) => t.replace(/\{(\w+)\}/g, (_, k) => v[k]), low = (n) => String(n).replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[d]);
  const frac = (a, b) => `<span class="frac"><span>${a}</span><span>${b}</span></span>`, X = (i) => `<i>X</i><sub>${i}</sub>`;
  const many = (list, h) => (h > 1 ? list[2] : list[1]);
  const digits = (gap) => Math.min(15, Math.max(0, Math.floor(-Math.log10(Math.max(gap, 1e-16)))));

  function name(u, r, W) {
    const S = W.s, n = u.kind === 'R' ? letter(u.node) : '', b = u.bar !== undefined ? r.model.bars[u.bar] : null;
    if (u.kind === 'S') return fill(S.S[u.dir], { n: letter(u.node) }); if (u.kind === 'N') return fill(S.N, { b: barName(b) }); if (u.kind === 'M') return fill(S.M, { n: letter(u.end ? b.b : b.a), b: barName(b) });
    if (u.dir === 2) return fill(S.R2, { n }); const t = r.model.nodes[u.node].t, straight = Math.abs(t[1]) < 1e-9; return fill(straight ? S[`R${u.dir}`] : u.dir ? S.Rw : S.Rt, { n });
  }
  // what is left once the spare restraints are released, and an arrow for each unknown (or only for one of them)
  function released(s, r, only) {
    const holds = r.model.nodes.map((n) => n.hold.slice()), cuts = [], marks = [], free = []; r.spare.forEach((j) => { const u = r.unknowns[j]; if (u.kind === 'S') free.push(`${u.node}.${u.dir}`); else if (u.kind === 'R') holds[u.node][u.dir] = 0; else if (u.kind === 'N') cuts.push(u.bar); else marks.push(`${u.bar}.${u.end}`); });
    const extra = ({ at, geo, arrow, turnArrow, say }) => r.spare.map((j, i) => { if (only !== undefined && only !== i) return ''; const u = r.unknowns[j], tag = only === undefined ? `X${low(i + 1)}` : '1';
      if (u.kind === 'R' || u.kind === 'S') { const n = r.model.nodes[u.node], [x, y] = at(s.nodes[u.node]); if (u.dir === 2) { say(x + 14, y - 10, tag, 'x', 9, 0.8, -0.6); return turnArrow(x, y, 1, 'unknown', 15); } const [c, k] = u.dir ? n.w : n.t; say(x - c * 34, y + k * 34, tag, 'x', 9, u.dir ? 0.9 : -c, u.dir ? 0.2 : k); return arrow(x - c * 34, y + k * 34, x - c * 6, y + k * 6, 'unknown', 8); }
      const g = geo[u.bar]; if (u.kind === 'N') { const x = (g.x0 + g.x1) / 2, y = (g.y0 + g.y1) / 2; say(x + g.v * 6, y - g.u * 6, tag, 'x', 9, g.v || 0.01, -g.u); return arrow(x - g.u * 24, y - g.v * 24, x - g.u * 5, y - g.v * 5, 'unknown', 7) + arrow(x + g.u * 24, y + g.v * 24, x + g.u * 5, y + g.v * 5, 'unknown', 7); }
      const e = u.end ? -1 : 1, x = (u.end ? g.x1 : g.x0) + g.u * 8 * e, y = (u.end ? g.y1 : g.y0) + g.v * 8 * e; say(x + g.u * 12 * e, y + g.v * 12 * e, tag, 'x', 9, g.u * e + g.v * 0.6, g.v * e - g.u * 0.6); return turnArrow(x, y, -e, 'unknown', 11); }).join('');
    return { holds, cuts, marks, free, extra };
  }
  const poly = (p, top) => { let t = ''; p.forEach((c, i) => { if (Math.abs(c) <= top * 1e-9) return; const v = num(Math.abs(c)), one = i && v === '1'; t += `${t ? (c < 0 ? ' − ' : ' + ') : c < 0 ? '−' : ''}${one ? '' : v}${i ? `${one ? '' : ' '}<i>x</i>${i > 1 ? `<sup>${i}</sup>` : ''}` : ''}`; }); return t || '0'; };

  function write(s, r, W, pick, title = '') {
    const S = W.s, h = r.degree, m = r.model, wide = 330, span = (f) => { const v = s.nodes.map(f); return Math.max(...v) - Math.min(...v); }, tallFor = (w, pad, most) => Math.round(Math.min(most, Math.max(0, span((n) => n.y) / Math.max(0.1, span((n) => n.x)) * (w - 2 * pad)) + 2 * pad + 24)), tall = tallFor(330, 46, 220), first = tallFor(560, 74, 330), cam = fit(s.nodes, wide, tall, 46), top = Math.max(1e-9, ...['N', 'V', 'M'].flatMap((k) => r.bars.flatMap((p) => Core.peaks(p, k).map((q) => Math.abs(q.v))))), out = [];
    const picture = (view, result, more = {}) => svg(s, { w: wide, h: tall, cam, small: true, view, result, ...more }), fig = (cap, body) => `<figure>${body}<figcaption>${cap}</figcaption></figure>`;
    const step = (t) => out.push(`${out.length ? '</section>' : ''}<section><h2>${t}</h2>`);
    // 1
    step(S.h1); if (title) out.push(`<p>${title}</p>`); const u = r.unknowns.length, e = u - h;
    out.push(`<div class="figs">${svg(s, { w: 560, h: first, cam: fit(s.nodes, 560, first, 74, 90), names: true })}</div><p>${fill(S.count, { u, e })} ${h ? fill(S.hyperEnd, { u, e, h }) : S.isoEnd}</p>`);
    out.push(`<div class="scroll"><table><thead><tr><th>${S.bars}</th><th>${S.length}</th><th>${W.section}</th><th>${W.E}</th><th>${W.A}</th><th>${W.I}</th></tr></thead><tbody>${m.bars.map((b, i) => `<tr><th>${barName(b)}</th><td>${num(b.L, 5)}</td><td>${s.bars[i].section}</td><td>${num(s.bars[i].E)}</td><td>${num(s.bars[i].A)}</td><td>${num(s.bars[i].I, 6)}</td></tr>`).join('')}</tbody></table></div><p class="note">${S.signs}</p>`);
    if (h) {
      // 2
      step(S.h2); out.push(`<p>${fill(many(S.choose, h), { h })} ${S.change}</p>`);
      const all = r.unknowns.map((x, j) => ({ j, id: Core.nameOf(x), text: name(x, r, W) }));
      out.push(`<div class="pair">${svg(s, { w: wide, h: tall, cam: fit(s.nodes, wide, tall, 52), small: true, loads: false, names: true, ...released(s, r) })}<ul class="xs">${r.spare.map((j, i) => `<li><label>${X(i + 1)} <select data-x="${i}">${all.filter((a) => a.j === j || !r.spare.includes(a.j)).map((a) => `<option value="${a.id}"${a.j === j ? ' selected' : ''}>${a.text}</option>`).join('')}</select></label><span class="printed">${all[j].text}</span></li>`).join('')}</ul></div>`);
      // 3
      step(S.h3); const shown = Math.min(h, 6); if (h > 6) out.push(`<p>${fill(S.many, { h })}</p>`);
      for (let k = 0; k <= shown; k++) { const st = r.states[k], size = (key) => Math.max(0, ...st.bars.flatMap((p) => Core.peaks(p, key).map((q) => Math.abs(q.v)))), big = Math.max(size('M'), size('N'), 1e-12); out.push(`<h3>${k ? fill(S.stateI, { i: k, s: low(k) }) : S.state0}</h3><div class="figs">${['M', 'N'].map((key) => { const cap = `${key === 'M' ? S.bend : S.pull} ${key}${low(k)}`; return size(key) > big * 1e-9 ? fig(cap, picture(key, r, { bars: st.bars, loads: !k, floor: big * 1e-9, ...released(s, r, k - 1) })) : `<p class="note">${cap}: ${S.nothing}.</p>`; }).join('')}</div>`); }
      // 4
      step(S.h4); out.push(`<p class="eq">δ<sub>ij</sub> = Σ ∫ ${frac('<i>M</i><sub>i</sub>·<i>M</i><sub>j</sub>', '<i>EI</i>')} d<i>x</i> + Σ ∫ ${frac('<i>N</i><sub>i</sub>·<i>N</i><sub>j</sub>', '<i>EA</i>')} d<i>x</i></p><p>${S.delta}${[['springs', S.alsoSprings], ['heat', S.alsoHeat], ['give', S.alsoGive]].filter(([k]) => r.first.some((d) => d[k]) || r.delta.flat().some((d) => d[k])).map(([, t]) => ` ${t}`).join('')}</p>`);
      const sameEI = s.stiff && m.bars.every((b) => !b.onlyPulls && Math.abs(b.EI / m.bars[0].EI - 1) < 1e-12), peak = Math.max(...r.first.map((d) => Math.abs(d.sum)), ...r.delta.flat().map((d) => Math.abs(d.sum))), power = sameEI ? 0 : Math.max(0, 3 * Math.ceil(-Math.log10(peak) / 3)), k = sameEI ? m.bars[0].EI : 10 ** power, g = (v) => (Math.abs(v * k) < peak * k * 1e-9 ? '0' : num(v * k));
      const E = sameEI ? '<i>EI</i>·' : '', cols = []; for (let i = 0; i < h; i++) cols.push([`${E}δ<sub>${i + 1}0</sub>`, r.first[i]]); for (let i = 0; i < h; i++) for (let j = i; j < h; j++) cols.push([`${E}δ<sub>${i + 1}${h > 9 ? ',' : ''}${j + 1}</sub>`, r.delta[i][j]]);
      out.push(`<p class="note">${sameEI ? S.timesEI : power ? fill(S.scaled, { k: `10<sup>${power}</sup>` }) : ''}</p>`);
      if (h <= 6) { const pulls = cols.map(([, d]) => d.each.reduce((a, x) => a + x.pull, 0)); // turned round when there are many: one line per coefficient
        const byCol = cols.length <= 5, bars = m.bars.map((b, i) => [`${S.fromBend}, ${barName(b)}`, cols.map(([, d]) => d.each[i].bend)]).filter(([, v]) => v.some((x, i) => Math.abs(x) > 1e-12 * peak)), rows = [...bars, ...(s.stiff && pulls.every((p, i) => Math.abs(p) < 1e-4 * peak) ? [] : [[S.fromPull, pulls]]), ...[['springs', S.fromSprings], ['heat', S.fromHeat], ['give', S.fromGive]].map(([k, t]) => [t, cols.map(([, d]) => d[k] || 0)]).filter(([, v]) => v.some((x) => Math.abs(x) > 1e-12 * peak)), [S.total, cols.map(([, d]) => d.sum)]];
        const short = (t) => t.replace(`${S.fromBend}, `, '');
        out.push(byCol ? `<div class="scroll"><table><thead><tr><th></th>${cols.map(([t]) => `<th>${t}</th>`).join('')}</tr></thead><tbody>${rows.map(([t, v], i) => `<tr${i === rows.length - 1 ? ' class="sum"' : ''}><th>${t}</th>${v.map((x) => `<td>${g(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : `<div class="scroll"><table><thead><tr><th></th>${rows.map(([t]) => `<th>${short(t)}</th>`).join('')}</tr></thead><tbody>${cols.map(([t], i) => `<tr><th>${t}</th>${rows.map(([, v], q) => `<td${q === rows.length - 1 ? ' class="sum"' : ''}>${g(v[i])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      } else out.push(`<p>${S.tooBig}</p>`);
      // 5
      step(S.h5); out.push(`<p>${S.closed}</p>`);
      if (h <= 6) out.push(`<div class="scroll"><div class="system">${r.delta.map((row, i) => `<p>${g(r.first[i].sum)}${row.map((d, j) => { const t = g(d.sum), minus = t.startsWith('−'); return t === '0' ? '' : ` ${minus ? '−' : '+'} ${t.replace('−', '')} ${X(j + 1)}`; }).join('')} = 0</p>`).join('')}</div></div>`); else out.push('<p class="eq">δ<sub>i0</sub> + Σ δ<sub>ij</sub>·<i>X</i><sub>j</sub> = 0</p>');
      const unit = (x) => (x.kind === 'M' || (/R|S/.test(x.kind) && x.dir === 2) ? 'kN·m' : 'kN'), biggest = Math.max(...r.X.map(Math.abs), top);
      out.push(`<p>${S.gives}</p><ul class="xs answer">${r.X.map((v, i) => `<li>${X(i + 1)} = <b>${Math.abs(v) < biggest * 1e-9 ? '0' : num(v)} ${unit(r.unknowns[r.spare[i]])}</b> <span>${name(r.unknowns[r.spare[i]], r, W)}</span></li>`).join('')}</ul>`);
    }
    // 6
    step(S.h6); out.push(`<p>${h ? S.superpose : S.direct}</p>`); const some = (k) => r.bars.some((p) => Core.peaks(p, k).some((q) => Math.abs(q.v) > top * 1e-9));
    out.push(`<div class="figs">${fig(W.reactions, picture('load', r, { reactions: 'all' }))}${['M', 'V', 'N'].filter(some).map((k) => fig(W.views[k], picture(k, r, { floor: top * 1e-9 }))).join('')}</div><h3>${S.laws}</h3><p class="note">${S.lawsNote}</p>`);
    out.push(`<div class="scroll"><table class="laws"><thead><tr><th>${S.bars}</th><th>${S.stretch}</th><th><i>N</i>(<i>x</i>), kN</th><th><i>V</i>(<i>x</i>), kN</th><th><i>M</i>(<i>x</i>), kN·m</th></tr></thead><tbody>${r.bars.map((ps, i) => ps.map((p, k) => `<tr>${k ? '' : `<th rowspan="${ps.length}">${barName(m.bars[i])}</th>`}<td>${num(p.from)} – ${num(p.to)}</td><td>${poly(p.N, top)}</td><td>${poly(p.V, top)}</td><td>${poly(p.M, top)}</td></tr>`).join('')).join('')}</tbody></table></div>`);
    // 7
    const free = []; m.nodes.forEach((n, i) => { for (const d of [0, 1, 2]) if ((d < 2 || n.rigid) && !(d === 2 ? n.hold[2] && !n.give[2] : n.hold[0] && n.hold[1] && !n.give[0] && !n.give[1])) free.push([i, d]); });
    if (free.length) { let best = free[0]; for (const f of free) if (f[1] < 2 && Math.abs(r.d[f[0]][f[1]]) > (best[1] < 2 ? Math.abs(r.d[best[0]][best[1]]) * 1.0001 : 0)) best = f; const [i, d] = (pick && free.find((f) => f[0] === pick[0] && f[1] === pick[1])) || best, w = Core.unitLoad(r, i, d), k = 1000, un = d === 2 ? 'mrad' : 'mm', big = Math.max(...r.d.flat().map(Math.abs), 1e-30), say = (v) => (Math.abs(v) < big * 1e-9 ? '0' : num(v * k)), unitNode = { ...s, nodes: s.nodes.map((n, q) => ({ ...n, fx: q === i && d === 0 ? 1 : 0, fy: q === i && d === 1 ? 1 : 0, m: q === i && d === 2 ? 1 : 0 })), bars: s.bars.map((b) => ({ ...b, loads: [] })) };
      step(S.h7); out.push(`<p>${S.unit} ${S.elsewhere}</p><p class="picks"><label>${S.of} <select id="unode">${[...new Set(free.map((f) => f[0]))].map((q) => `<option value="${q}"${q === i ? ' selected' : ''}>${letter(q)}</option>`).join('')}</select></label> <label>${S.moves} <select id="udir">${free.filter((f) => f[0] === i).map((f) => `<option value="${f[1]}"${f[1] === d ? ' selected' : ''}>${S.dirs[f[1]]}</option>`).join('')}</select></label></p>`);
      const key = Math.abs(w.each.reduce((a, x) => a + x.bend, 0)) < 1e-9 * Math.abs(w.sum) ? 'N' : 'M'; out.push(`<div class="figs">${fig(key === 'M' ? S.bendUnit : S.pullUnit, svg(unitNode, { w: wide, h: tall, cam, small: true, view: key, result: r, bars: w.bars, floor: 1e-9, ...released(s, r, -1) }))}${fig(key === 'M' ? S.bendReal : S.pullReal, picture(key, r, { floor: top * 1e-9 }))}</div><p class="eq">δ = Σ ∫ ${frac('<i>M</i>·<i>M̄</i>', '<i>EI</i>')} d<i>x</i> + Σ ∫ ${frac('<i>N</i>·<i>N̄</i>', '<i>EA</i>')} d<i>x</i> = ${say(w.each.reduce((a, x) => a + x.bend, 0))}${[w.each.reduce((a, x) => a + x.pull, 0), w.springs, w.heat, w.give].filter((x) => Math.abs(x) > big * 1e-9).map((x) => ` ${x < 0 ? '−' : '+'} ${say(Math.abs(x))}`).join('')} = <b>${say(w.sum)} ${un}</b></p><p>${S.other}: ${say(r.d[i][d])} ${un}.</p>`); }
    // 8
    step(S.h8); const L = [0, 0, 0], R = [0, 0, 0], O = m.nodes[0], add = (T, x, y, fx, fy, q) => { T[0] += fx; T[1] += fy; T[2] += (x - O.x) * fy - (y - O.y) * fx + q; };
    m.nodes.forEach((n, i) => { add(L, n.x, n.y, ...n.load); add(R, n.x, n.y, ...r.reactions[i]); }); for (const b of m.bars) { const a = m.nodes[b.a], at = (x, U, V, q) => add(L, a.x + b.c * x, a.y + b.s * x, U * b.c - V * b.s, U * b.s + V * b.c, q); for (const p of b.points) at(p.x, p.u, p.v, 0); for (const t of b.turns) at(t.x, 0, 0, t.m); for (const l of b.lines) { at(b.L / 3, l.u1 * b.L / 2, l.v1 * b.L / 2, 0); at(2 * b.L / 3, l.u2 * b.L / 2, l.v2 * b.L / 2, 0); } }
    const big = Math.max(top, ...L.map(Math.abs)), v = (x) => (Math.abs(x) < big * 1e-9 ? '0' : num(x));
    out.push(`<p>${S.balance}</p><div class="scroll"><table><thead><tr><th></th><th>${W.horizontal}</th><th>${W.vertical}</th><th>${fill(S.aboutO, { n: 'A' })} ↺</th></tr></thead><tbody><tr><th>${S.loadsL}</th>${L.map((x) => `<td>${v(x)}</td>`).join('')}</tr><tr><th>${S.reactL}</th>${R.map((x) => `<td>${v(x)}</td>`).join('')}</tr><tr class="sum"><th>${S.sum}</th>${L.map((x, i) => `<td>${v(x + R[i])}</td>`).join('')}</tr></tbody></table></div><p>${r.gap < 1e-6 ? fill(S.both, { n: digits(r.gap) }) : W.disagree}</p></section>`);
    return out.join('');
  }
  root.Solution = { write, digits, fill, many };
})(window);
