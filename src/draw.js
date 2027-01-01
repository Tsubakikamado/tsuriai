// Draws a structure as SVG text: the same drawing on screen and in the written solution.
(function (root) {
  'use strict';
  const { Core } = root, { pval } = Core;
  const letter = (i) => { let t = ''; for (let k = i + 1; k > 0; k = Math.floor((k - 1) / 26)) t = String.fromCharCode(65 + (k - 1) % 26) + t; return t; };
  const barName = (b) => letter(b.a) + letter(b.b);
  const f1 = (v) => (Math.round(v * 10) / 10).toString();
  let locale = 'es';
  const setLocale = (l) => { locale = l; };
  const num = (v, digits = 4) => { if (!Number.isFinite(v)) return '–'; const t = v.toLocaleString(locale, { maximumSignificantDigits: digits, useGrouping: false }); return (/^-0$/.test(t) ? '0' : t).replace('-', '−'); };

  // camera that fits the structure in w × h with a margin
  function fit(nodes, w, h, pad = 70, most = 130) {
    if (!nodes.length) { const k = Math.min(w / 12, h / 8, most); return { k, x: w / 2 - 4 * k, y: h / 2 + 2 * k }; }
    const X = nodes.map((n) => n.x), Y = nodes.map((n) => n.y), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y);
    const k = Math.min(most, Math.max(20, w - 2 * pad) / Math.max(x1 - x0, 0.1), Math.max(20, h - 2 * pad) / Math.max(y1 - y0, 0.1)); return { k, x: w / 2 - k * (x0 + x1) / 2, y: h / 2 + k * (y0 + y1) / 2 };
  }

  // what is drawn on a bar: line loads in the same direction become their sum; weight is added to others but not drawn alone
  function shownLoads(b) { const sum = {}, rest = []; for (const l of b.loads) if (l.kind === 'pre') continue; else if (l.kind !== 'line') rest.push(l); else { const o = sum[l.dir] || (sum[l.dir] = { kind: 'line', dir: l.dir, q1: 0, q2: 0, own: true }); o.q1 += l.q1; o.q2 += l.q2; if (!l.own) o.own = false; } return [...Object.values(sum).filter((l) => !l.own && (l.q1 || l.q2)), ...rest]; }
    // support seen as what it holds: along t, across w, turning. Drawn at the origin with t to the right.
  function supportGlyph([t, w, r], z = 1) {
    const hatch = (x0, x1, y) => { let d = `M${x0} ${y}H${x1}`; for (let x = x0 + 4; x <= x1; x += 6) d += `M${x} ${y}l-5 6`; return d; }, wheels = (y) => [-7, 0, 7].map((x) => `<circle cx="${x}" cy="${y}" r="2.6"/>`).join('');
    let g = '';
    if (t && w && r) g = `<path d="${hatch(-14, 14, 0)}" stroke-width="1.6"/><path d="M-14 0H14" stroke-width="3.4"/>`;
    else if (t && w) g = `<path d="M0 0L-10 16H10Z" fill="#fff"/><path d="${hatch(-15, 15, 16)}"/>`;
    else if (w && r) g = `<path d="M-14 0H14" stroke-width="3.4"/>${wheels(4.8)}<path d="${hatch(-15, 15, 8)}"/>`;
    else if (w) g = `<path d="M0 0L-9 13H9Z" fill="#fff"/>${wheels(16)}<path d="${hatch(-15, 15, 19)}"/>`;
    else if (t && r) g = `<g transform="rotate(90)">${supportGlyph([0, 1, 1])}</g>`;
    else if (t) g = `<g transform="rotate(90)">${supportGlyph([0, 1, 0])}</g>`;
    else if (r) g = '<rect x="-7" y="-7" width="14" height="14" fill="#fff"/>';
    return z === 1 ? g : `<g transform="scale(${z})">${g}</g>`;
  }
  const arrow = (x0, y0, x1, y1, cls, head = 8) => { const L = Math.hypot(x1 - x0, y1 - y0) || 1, u = (x1 - x0) / L, v = (y1 - y0) / L, hx = x1 - u * head, hy = y1 - v * head, s = head * 0.42; return `<path class="${cls}" d="M${f1(x0)} ${f1(y0)}L${f1(hx)} ${f1(hy)}"/><path class="${cls} tip" d="M${f1(x1)} ${f1(y1)}L${f1(hx - v * s)} ${f1(hy + u * s)}L${f1(hx + v * s)} ${f1(hy - u * s)}Z"/>`; };
  // turning arrow around a point; positive is anticlockwise
  function turnArrow(x, y, sign, cls, r = 15, from = -40) {
    const a0 = (sign > 0 ? from : 180 - from) * Math.PI / 180, a1 = a0 + sign * 250 * Math.PI / 180, p = (a, q = r) => [x + q * Math.cos(a), y - q * Math.sin(a)], [x0, y0] = p(a0), [x1, y1] = p(a1), h = a1 + sign * 9 / r, tip = p(h), i = p(a1, r - 4), o = p(a1, r + 4);
    return `<path class="${cls}" d="M${f1(x0)} ${f1(y0)}A${r} ${r} 0 1 ${sign > 0 ? 0 : 1} ${f1(x1)} ${f1(y1)}"/><path class="${cls} tip" d="M${f1(tip[0])} ${f1(tip[1])}L${f1(i[0])} ${f1(i[1])}L${f1(o[0])} ${f1(o[1])}Z"/>`;
  }

  // a diagram as engineers rule it: its outline and one ordinate every few pixels, in one colour above zero and another below
  function ruled(g, pts, small) { // pts: [x, y, value, distance along the bar in pixels]
    const line = { pos: '', neg: '' }, ribs = { pos: '', neg: '' }, body = { pos: '', neg: '' }, sign = (v) => (v < 0 ? 'neg' : 'pos'), gap = small ? 6 : 10; for (let k = 0; k + 1 < pts.length; k++) { const a = pts[k], b = pts[k + 1]; if (a[2] * b[2] < 0 && Math.abs(b[3] - a[3]) > 0.01) { const t = a[2] / (a[2] - b[2]), m = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; line[sign(a[2])] += `M${f1(a[0])} ${f1(a[1])}L${f1(m[0])} ${f1(m[1])}`; line[sign(b[2])] += `M${f1(m[0])} ${f1(m[1])}L${f1(b[0])} ${f1(b[1])}`; } else line[sign(a[2] + b[2])] += `M${f1(a[0])} ${f1(a[1])}L${f1(b[0])} ${f1(b[1])}`; }
    { let run = null; const foot = (d) => `${f1(g.x0 + g.u * d)} ${f1(g.y0 + g.v * d)}`, shut = (d) => { if (run) { body[run.c] += `M${foot(run.d)}L${run.l.join('L')}L${foot(d)}Z`; run = null; } }; pts.forEach((p, k) => { if (Math.abs(p[2]) < 1e-12) { if (run) run.l.push(`${f1(p[0])} ${f1(p[1])}`); shut(p[3]); return; } const c = sign(p[2]); if (run && run.c !== c) { const a = pts[k - 1], t = a[2] / (a[2] - p[2]); shut(a[3] + (p[3] - a[3]) * t); run = { c, d: a[3] + (p[3] - a[3]) * t, l: [] }; } if (!run) run = { c, d: p[3], l: [] }; run.l.push(`${f1(p[0])} ${f1(p[1])}`); }); if (pts.length) shut(pts[pts.length - 1][3]); }
    const n = Math.max(1, Math.round(g.l / gap)); let j = 0; for (let k = 0; k <= n; k++) { const d = g.l * k / n; while (j + 2 < pts.length && pts[j + 1][3] < d) j++; const a = pts[j], b = pts[j + 1] || a, t = b[3] - a[3] > 1e-9 ? Math.min(1, Math.max(0, (d - a[3]) / (b[3] - a[3]))) : 0, v = a[2] + (b[2] - a[2]) * t; if (Math.abs(v) < 1e-12) continue; ribs[sign(v)] += `M${f1(g.x0 + g.u * d)} ${f1(g.y0 + g.v * d)}L${f1(a[0] + (b[0] - a[0]) * t)} ${f1(a[1] + (b[1] - a[1]) * t)}`; }
    return ['pos', 'neg'].map((c) => (body[c] ? `<path class="body ${c}" d="${body[c]}"/>` : '') + (ribs[c] ? `<path class="rib ${c}" d="${ribs[c]}"/>` : '') + (line[c] ? `<path class="dia ${c}" d="${line[c]}"/>` : '')).join('');
  }

  function words(labels, { w, h, size }) {
    const boxes = [], out = []; labels.sort((a, b) => b.weight - a.weight);
    for (const l of labels) { const W = l.text.replace(/<[^>]*>/g, '').length * size * 0.56 + 6, H = size * 1.3; if (boxes.some((q) => q.text === l.text && Math.hypot(q.at[0] - l.x, q.at[1] - l.y) < 4)) continue; for (const d of l.ax || l.ay ? [6, 14, 24, 36] : [0]) { const cx = l.x + l.ax * (d + W / 2 * Math.min(1, Math.abs(l.ax) * 1.2)), cy = l.y + l.ay * (d + H / 2), x = Math.min(w - W / 2 - 2, Math.max(W / 2 + 2, cx)), y = Math.min(h - H / 2, Math.max(H / 2, cy)), box = [x - W / 2, y - H / 2, x + W / 2, y + H / 2]; if (boxes.some((q) => box[0] < q[2] && box[2] > q[0] && box[1] < q[3] && box[3] > q[1])) continue; box.text = l.text; box.at = [l.x, l.y]; boxes.push(box); out.push(`<text class="t-${l.cls}" x="${f1(x)}" y="${f1(y + size * 0.36)}" font-size="${size}">${l.text}</text>`); break; } }
    return out.join('');
  }

  // o: { w, h, cam, view: 'load' | 'N' | 'V' | 'M' | 'def', result, bars (pieces to draw instead of the result's), picked, loads, reactions, names, holds, cuts, marks, motion, small }
  function draw(s, o) {
    const { w, h, cam, view = 'load', result: r } = o, P = (x, y) => [cam.x + x * cam.k, cam.y - y * cam.k], at = (n) => P(n.x, n.y), out = [], labels = [], geo = s.bars.map((b) => { const a = s.nodes[b.a], c = s.nodes[b.b], [x0, y0] = at(a), [x1, y1] = at(c), l = Math.hypot(x1 - x0, y1 - y0) || 1; return { x0, y0, x1, y1, l, u: (x1 - x0) / l, v: (y1 - y0) / l, L: Math.hypot(c.x - a.x, c.y - a.y) }; });
    const solved = r && r.bars, crowd = !o.small && s.bars.length > 8, few = !crowd ? 0 : geo.reduce((a, g) => a + g.l, 0) / geo.length < 75 ? 0.45 : 0.08, reach = (o.small ? 30 : Math.min(80, 0.13 * Math.min(w, h), geo.length > 4 ? 0.42 * geo.reduce((a, g) => a + g.l, 0) / geo.length : 80)), line = o.small ? 2 : 2.8, say = (x, y, text, cls, weight = 0, ax = 0, ay = 0) => labels.push({ x, y, text, cls, weight, ax, ay });
    // --- loads ---
    if (o.loads !== false) {
      const faint = view === 'load' ? '' : ' faint'; let top = 0; const shown = s.bars.map(shownLoads); for (const list of shown) for (const l of list) if (l.kind === 'line') top = Math.max(top, Math.abs(l.q1), Math.abs(l.q2));
      const LEN = o.small ? 15 : 34, POINT = o.small ? 20 : 44, dirOf = (l, g) => (l.dir === 'right' ? [1, 0] : l.dir === 'across' ? [-g.v, g.u] : [0, 1]);
      s.bars.forEach((b, i) => { const g = geo[i];
        for (const l of shown[i]) {
          if (l.kind === 'line') {
            const [dx, dy] = dirOf(l, g), side = Math.abs(g.u * dy - g.v * dx) > 0.15 ? 0 : 6, n = Math.max(2, Math.round(g.l / (o.small ? 12 : 26))), size = (q) => q / top * LEN, gap = o.small ? 2 : 4, pts = []; let arrows = '';
            for (let k = 0; k <= n; k++) { const t = k / n, z = size(l.q1 + (l.q2 - l.q1) * t), x = g.x0 + (g.x1 - g.x0) * t + side * g.v, y = g.y0 + (g.y1 - g.y0) * t - side * g.u, e = Math.sign(z) || 1; pts.push([x - dx * (z + e * gap), y - dy * (z + e * gap)]); if (Math.abs(z) > 5) arrows += arrow(x - dx * (z + e * gap), y - dy * (z + e * gap), x - dx * e * gap, y - dy * e * gap, `load${faint}`, o.small ? 4 : 6); }
            out.push(`<path class="load${faint}" d="M${pts.map((p) => p.map(f1).join(' ')).join('L')}"/>${arrows}`);
            if (view === 'load' && !o.small && o.values !== false) { const same = Math.abs(l.q1 - l.q2) < 1e-9; if (same) say((pts[0][0] + pts[n][0]) / 2, (pts[0][1] + pts[n][1]) / 2, `${num(Math.abs(l.q1))} kN/m`, 'load', 5, -dx * Math.sign(l.q1 || 1), -dy * Math.sign(l.q1 || 1)); else for (const [q, p] of [[l.q1, pts[0]], [l.q2, pts[n]]]) if (q) say(p[0], p[1], `${num(Math.abs(q))} kN/m`, 'load', 5, -dx, -dy); }
          } else {
            const x = g.x0 + (g.x1 - g.x0) * l.at, y = g.y0 + (g.y1 - g.y0) * l.at;
            if (l.kind === 'point') { const [dx, dy] = dirOf(l, g), e = Math.sign(l.p) || 1; out.push(arrow(x - dx * e * POINT, y - dy * e * POINT, x - dx * e * 2, y - dy * e * 2, `load strong${faint}`, o.small ? 6 : 10)); if (view === 'load' && !o.small && o.values !== false) say(x - dx * e * POINT, y - dy * e * POINT, `${num(Math.abs(l.p))} kN`, 'load', 6, -dx * e, -dy * e); }
            else if (l.kind === 'heat') { if (view === 'load' && !o.small && o.values !== false) say((g.x0 + g.x1) / 2, (g.y0 + g.y1) / 2, [l.mean && `${l.mean > 0 ? '+' : ''}${num(l.mean)} °C`, l.diff && `ΔT ${num(l.diff)} °C`].filter(Boolean).join(', '), 'heat', 5, -g.v || 0.01, g.u); }
            else if (l.m) { out.push(turnArrow(x, y, Math.sign(l.m), `load strong${faint}`, o.small ? 8 : 15)); if (view === 'load' && !o.small && o.values !== false) say(x, y - 17, `${num(Math.abs(l.m))} kN·m`, 'load', 6, 0, -1); }
          }
        } });
      s.nodes.forEach((n, i) => { const [x, y] = at(n), busy = (dx, dy) => s.bars.some((b, k) => { const e = b.a === i ? 1 : b.b === i ? -1 : 0; return e && e * (geo[k].u * dx + geo[k].v * dy) > 0.95; }), hang = (dx, dy) => (busy(-dx, -dy) && !busy(dx, dy) ? POINT + 12 : 0); // a load that would hide behind a bar pulls from the other side
        if (n.load[0]) { const e = Math.sign(n.load[0]), o2 = e * hang(e, 0); out.push(arrow(x + o2 - e * (POINT + 6), y, x + o2 - e * 6, y, `load strong${faint}`, o.small ? 6 : 10)); if (view === 'load' && !o.small && o.values !== false) say(o2 ? x + o2 : x - e * (POINT + 6), y, `${num(Math.abs(n.load[0]))} kN`, 'load', 6, o2 ? e : -e, 0); }
        if (n.load[1]) { const e = Math.sign(n.load[1]), o2 = -e * hang(0, -e); out.push(arrow(x, y + o2 + e * (POINT + 6), x, y + o2 + e * 6, `load strong${faint}`, o.small ? 6 : 10)); if (view === 'load' && !o.small && o.values !== false) say(x, o2 ? y + o2 : y + e * (POINT + 6), `${num(Math.abs(n.load[1]))} kN`, 'load', 6, 0, o2 ? -e : e); }
        if (n.load[2]) { out.push(turnArrow(x, y, Math.sign(n.load[2]), `load strong${faint}`, o.small ? 9 : 19)); if (view === 'load' && !o.small && o.values !== false) say(x, y - 21, `${num(Math.abs(n.load[2]))} kN·m`, 'load', 6, 0, -1); } });
    }
    // --- envelope of the combinations ---
    if (o.env && /^[NVM]$/.test(view)) {
      const top = Math.max(0, ...o.env.flat().map((p) => Math.max(Math.abs(p.hi), Math.abs(p.lo)))), z = top > 1e-9 ? reach / top : 0, side = view === 'M' ? 1 : -1;
      if (z) o.env.forEach((list, i) => { const g = geo[i], nx = -g.v, ny = g.u, pos = (x, v) => [g.x0 + g.u * x / g.L * g.l + nx * side * v * z, g.y0 + g.v * x / g.L * g.l + ny * side * v * z], path = (l) => l.map((p) => p.map(f1).join(' ')).join('L'), hi = list.map((p) => pos(p.x, p.hi)), lo = list.map((p) => pos(p.x, p.lo)); if (list.every((p) => Math.max(Math.abs(p.hi), Math.abs(p.lo)) < top * 1e-9)) return;
        out.push(`<path class="dia pos" d="M${path(hi)}"/><path class="dia neg" d="M${path(lo)}"/>`);
        if (o.values === false) return; const a = list.reduce((m, p) => (p.hi > m.hi ? p : m)), b = list.reduce((m, p) => (p.lo < m.lo ? p : m)); for (const [x, v] of [[a.x, a.hi], [b.x, b.lo]]) if (Math.abs(v) > top * (few || 0.02)) { const [px, py] = pos(x, v), e = side * Math.sign(v); say(px, py, num(v), v < 0 ? 'neg' : 'pos', 1 + 3 * Math.abs(v) / top, nx * e, ny * e); } });
    }
    // --- diagrams, on the stretched side for M ---
    if (solved && !o.env && /^[NVM]$/.test(view)) {
      const sets = o.bars || r.bars, all = sets.map((p) => Core.peaks(p, view)), ceiling = o.back ? Math.max(...o.back.flat().map((p) => Math.max(Math.abs(p.hi), Math.abs(p.lo)))) : 0, top = Math.max(ceiling, ...all.flat().map((p) => Math.abs(p.v))), floor = o.floor || 0, z = top > floor ? reach / top : 0, side = view === 'M' ? 1 : -1;
      if (z && o.back) o.back.forEach((l, i) => { const g = geo[i], pos = (x, v) => [g.x0 + g.u * x / g.L * g.l - g.v * side * v * z, g.y0 + g.v * x / g.L * g.l + g.u * side * v * z]; for (const k of ['hi', 'lo']) out.push(`<path class="dia far ${k === 'hi' ? 'pos' : 'neg'}" d="M${l.map((p) => pos(p.x, p[k]).map(f1).join(' ')).join('L')}"/>`); const a = l.reduce((m, p) => (p.hi > m.hi ? p : m)), b = l.reduce((m, p) => (p.lo < m.lo ? p : m)); if (o.values !== false) for (const [x, v] of [[a.x, a.hi], [b.x, b.lo]]) if (Math.abs(v) > top * 0.12) { const [px, py] = pos(x, v), e = side * Math.sign(v); say(px, py, num(v), v < 0 ? 'neg' : 'pos', 5 + Math.abs(v) / top, -g.v * e, g.u * e); } });
      if (z) sets.forEach((pieces, i) => { const g = geo[i], nx = -g.v, ny = g.u, pos = (x, v) => [g.x0 + g.u * x / g.L * g.l + nx * side * v * z, g.y0 + g.v * x / g.L * g.l + ny * side * v * z], pts = []; // (nx, ny): towards the side below
        for (const p of pieces) { const n = p[view].slice(2).some((c) => Math.abs(c) > 1e-12) ? 24 : 1; for (let k = 0; k <= n; k++) { const x = p.from + (p.to - p.from) * k / n; pts.push([...pos(x, pval(p[view], x)), pval(p[view], x), x / g.L * g.l]); } }
        if (all[i].every((p) => Math.abs(p.v) <= top * 1e-9)) return;
        const pulls = (k, e) => k || s.nodes[e].hinge; if (view === 'N' && pulls(s.bars[i].hingeA, s.bars[i].a) && pulls(s.bars[i].hingeB, s.bars[i].b) && all[i].every((p) => Math.abs(p.v - all[i][0].v) < 1e-7 * top)) { const v = all[i][0].v; out.push(`<path class="band ${v > 0 ? 'pull' : 'push'}" stroke-width="${f1((o.small ? 3 : 5) + (o.small ? 8 : 15) * Math.abs(v) / top)}" d="M${f1(g.x0)} ${f1(g.y0)}L${f1(g.x1)} ${f1(g.y1)}"/>`); if (o.values !== false) say(g.x0 + g.u * g.l / 2, g.y0 + g.v * g.l / 2, num(v, o.small ? 3 : 4), v > 0 ? 'pos' : 'neg', 4, 0, 0); return; } // bars that only pull or push: thickness, not height
        out.push(ruled(g, pts, o.small));
        if (o.values === false || o.back) return; const list = all[i], flat = list.every((p) => Math.abs(p.v - list[0].v) < 1e-7 * top); (flat ? [{ x: g.L / 2, v: list[0].v }] : list).forEach((p) => { if (Math.abs(p.v) < top * (few || 5e-3)) return; const [x, y] = pos(p.x, p.v), e = side * Math.sign(p.v); say(x, y, num(p.v, o.small ? 3 : 4), p.v < 0 ? 'neg' : 'pos', 1 + 3 * Math.abs(p.v) / top, nx * e, ny * e); }); });
    }
    if (o.under) out.push(o.under({ geo, f1 }));
    // --- bars ---
    const moved = view === 'def' && r && r.shapes, sway = o.motion;
    s.bars.forEach((b, i) => { const g = geo[i], cut = o.cuts && o.cuts.includes(i), cls = `bar${o.picked && o.picked.bars.has(i) ? ' on' : ''}${moved || sway ? ' ghost' : ''}`;
      if (cut) { const c = 7; for (const [p, q] of [[0, g.l / 2 - c], [g.l / 2 + c, g.l]]) out.push(`<path class="${cls}" stroke-width="${line}" d="M${f1(g.x0 + g.u * p)} ${f1(g.y0 + g.v * p)}L${f1(g.x0 + g.u * q)} ${f1(g.y0 + g.v * q)}"/>`); } else out.push(`<path class="${cls}" stroke-width="${line}" d="M${f1(g.x0)} ${f1(g.y0)}L${f1(g.x1)} ${f1(g.y1)}"/>`); });
    if (moved) { const big = r.most || Math.max(1e-30, ...r.shapes.map((p, i) => Math.max(...p.map((q) => Math.max(...[0, 0.25, 0.5, 0.75, 1].map((t) => { const x = q.from + (q.to - q.from) * t; return Math.hypot(pval(q.u, x), pval(q.v, x)); })))))), z = (o.small ? 14 : Math.min(46, 0.36 * geo.reduce((a, g) => a + g.l, 0) / geo.length)) / big * (o.beat === undefined ? 1 : o.beat); out.zoom = z / cam.k; r.shapes.forEach((pieces, i) => { const g = geo[i], pts = []; for (const p of pieces) for (let k = 0; k <= 20; k++) { const x = p.from + (p.to - p.from) * k / 20, a = pval(p.u, x) * z, c = pval(p.v, x) * z, q = x / g.L * g.l; pts.push([g.x0 + g.u * (q + a) + g.v * c, g.y0 + g.v * (q + a) - g.u * c]); } out.push(`<path class="bent" stroke-width="${line}" d="M${pts.map((p) => p.map(f1).join(' ')).join('L')}"/>`); }); }
    if (sway) { const big = Math.max(1e-9, ...sway.d.map((d) => Math.hypot(d[0], d[1]))), z = (o.small ? 12 : 42) * sway.t / big; s.bars.forEach((b, i) => { const g = geo[i], p = sway.d[b.a], q = sway.d[b.b]; out.push(`<path class="bent bad" stroke-width="${line}" d="M${f1(g.x0 + p[0] * z)} ${f1(g.y0 - p[1] * z)}L${f1(g.x1 + q[0] * z)} ${f1(g.y1 - q[1] * z)}"/>`); }); }
    if (view === 'load' && !o.small) s.bars.forEach((b, i) => { if (!b.cable) return; const g = geo[i], k = 40 / (b.h || 1); out.push(`<path class="cable" d="M${Array.from({ length: 25 }, (_, j) => { const t = j / 24, e = pval(b.cable, t * g.L) * k; return `${f1(g.x0 + g.u * g.l * t + g.v * e)} ${f1(g.y0 + g.v * g.l * t - g.u * e)}`; }).join('L')}"/>`); });
    // --- springs and settlements ---
    s.nodes.forEach((n, i) => { const [x, y] = at(n), k = n.spring || [], z = o.small ? 0.65 : 1, off = (d) => o.free && o.free.includes(`${i}.${d}`), coil = 'M0 0V5L6 7L-6 11L6 15L-6 19L6 23L0 25V29M-9 29H9'; if (k[1] && !off(1)) out.push(`<path class="sup" d="${coil}" transform="translate(${f1(x)} ${f1(y)}) rotate(${-(n.angle || 0)}) scale(${z})"/>`); if (k[0] && !off(0)) out.push(`<path class="sup" d="${coil}" transform="translate(${f1(x)} ${f1(y)}) rotate(${90 - (n.angle || 0)}) scale(${z})"/>`); if (k[2] && !off(2)) out.push(`<path class="sup" d="M0 0C6 -2 5 8 -2 7C-11 6 -9 -9 2 -10C14 -11 16 6 8 13L15 13" transform="translate(${f1(x)} ${f1(y)}) scale(${z})"/>`);
      const v = n.give || []; if (o.loads !== false && !o.small && view === 'load') { if (v[1]) { const e = Math.sign(v[1]); out.push(arrow(x + 20, y - (e > 0 ? 0 : 26), x + 20, y - (e > 0 ? 26 : 0), 'give', 7)); say(x + 22, y - 13, `${num(Math.abs(v[1]) * 1000)} mm`, 'give', 8, 1, 0); } if (v[0]) { const e = Math.sign(v[0]); out.push(arrow(x - 13 * e, y - 22, x + 13 * e, y - 22, 'give', 7)); say(x, y - 24, `${num(Math.abs(v[0]) * 1000)} mm`, 'give', 8, 0, -1); } if (v[2]) say(x + 12, y + 14, `${num(v[2] * 1000)} mrad`, 'give', 6, 1, 0.5); } });
    if (o.tags) o.tags.forEach((t, i) => { const g = geo[i]; if (t && g.l > t.length * 7 + 14) say(g.x0 + g.u * g.l * 0.42, g.y0 + g.v * g.l * 0.42, t, 'tag', 0.5, g.v || 0.01, -g.u); });
    // --- supports, hinges, joints ---
    s.nodes.forEach((n, i) => { const [x, y] = at(n), hold = o.holds ? o.holds[i] : n.hold; let turn = -(n.angle || 0);
      if (hold[0] && hold[1] && hold[2]) { let ax = 0, ay = 0; s.bars.forEach((b, k) => { const g = geo[k], e = b.a === i ? 1 : b.b === i ? -1 : 0; ax += e * g.u; ay += e * g.v; }); if (Math.hypot(ax, ay) > 0.01) turn = Math.round((Math.atan2(ay, ax) * 180 / Math.PI + 90) / 90) * 90; } // the wall faces the bar
      const z = o.small ? 0.68 : 1; if (hold.some(Boolean)) out.push(`<g class="sup" transform="translate(${f1(x)} ${f1(y)}) rotate(${turn})">${supportGlyph(hold, z)}</g>`); });
    s.bars.forEach((b, i) => { const g = geo[i], e = o.small ? 6 : 10; for (const [on, x, y, k] of [[b.hingeA || (o.marks && o.marks.includes(`${i}.0`)), g.x0, g.y0, 1], [b.hingeB || (o.marks && o.marks.includes(`${i}.1`)), g.x1, g.y1, -1]]) if (on && !s.nodes[k > 0 ? b.a : b.b].hinge) out.push(`<circle class="hinge" cx="${f1(x + g.u * e * k)}" cy="${f1(y + g.v * e * k)}" r="${o.small ? 2.8 : 4.4}"/>`); });
    s.nodes.forEach((n, i) => { const [x, y] = at(n), on = o.picked && o.picked.nodes.has(i); if (on) out.push(`<circle class="ring" cx="${f1(x)}" cy="${f1(y)}" r="12"/>`); out.push(n.hinge ? `<circle class="hinge" cx="${f1(x)}" cy="${f1(y)}" r="${o.small ? 3.2 : 5}"/>` : `<circle class="joint" cx="${f1(x)}" cy="${f1(y)}" r="${o.small ? 2 : 3.4}"/>`);
      if (o.names) { let ax = 0, ay = 0; s.bars.forEach((b, k) => { const g = geo[k], e = b.a === i ? 1 : b.b === i ? -1 : 0; ax += e * g.u; ay += e * g.v; }); const l = Math.hypot(ax, ay); if (l < 0.3) { ax = 0.7; ay = -0.7; } else { ax /= -l; ay /= -l; } const t = Math.SQRT1_2, held = (o.holds ? o.holds[i] : n.hold).some(Boolean); let qx = ax * t - ay * t, qy = ax * t + ay * t; if (held) { qx = Math.abs(ax) > 0.9 ? Math.sign(ax) : -1; qy = -0.7; } const near = held && r && r.reactions && o.reactions && n.hold.every(Boolean) ? 20 : 2; say(x + qx * near, y, letter(i), 'name', 9, qx * 1.1, qy * 1.1); } });
    // --- reactions ---
    if (o.reactions && r && r.reactions) { const top = Math.max(1e-9, ...r.reactions.flat().map(Math.abs)), LEN = o.small ? 18 : 40; r.reactions.forEach((q, i) => { const n = r.model.nodes[i], [x, y] = at(s.nodes[i]), below = o.small ? 15 : 27;
      const comps = s.nodes[i].angle ? [[q[0] * n.w[0] + q[1] * n.w[1], n.w], [q[0] * n.t[0] + q[1] * n.t[1], n.t]] : [[q[1], [0, 1]], [q[0], [1, 0]]];
      comps.forEach(([v, [cx, cy]], k) => { if (Math.abs(v) < top * 1e-7) return; const e = Math.sign(v), bx = k ? x - cx * e * 20 : x - cx * below, by = k ? y + cy * e * 20 : y + cy * below, tail = [bx - cx * e * LEN * (k ? 1 : e > 0 ? 1 : 0), by + cy * e * LEN * (k ? 1 : e > 0 ? 1 : 0)], tip = [tail[0] + cx * e * LEN, tail[1] - cy * e * LEN]; out.push(arrow(...tail, ...tip, 'react', o.small ? 5 : 9)); if (!o.small || o.reactions === 'all') { const far = k || e > 0 ? tail : tip, sx = k ? -cx * e : -cx, sy = k ? cy * e : cy; say(far[0], far[1], num(Math.abs(v), o.small ? 3 : 4), 'react', 7, sx, sy); } });
      if (Math.abs(q[2]) > top * 1e-7) { out.push(turnArrow(x, y, Math.sign(q[2]), 'react', o.small ? 11 : 22, -60)); if (!o.small || o.reactions === 'all') say(x + (o.small ? 12 : 23), y - 6, num(Math.abs(q[2]), o.small ? 3 : 4), 'react', 7, 1, -0.4); } }); }
    if (o.extra) out.push(o.extra({ at, geo, arrow, turnArrow, say, small: o.small, P, reach, f1 }));
    // --- words, the important ones first; one that would fall on another is moved away or left out ---
    out.push(words(labels, { w, h, size: o.small ? 11 : crowd ? 11 : 12 }));
    return { svg: out.join(''), zoom: out.zoom, geo };
  }
  const flat = (s) => s.dim !== 3, view = (s, o) => (flat(s) && !o.eye ? draw(s, o) : root.Draw3.draw(s, { eye: root.Draw3.EYES.iso, ...o })), place = (s, w, h, pad, most) => (flat(s) ? fit(s.nodes, w, h, pad, most) : root.Draw3.fit(s.nodes, root.Draw3.EYES.iso, w, h, pad, most));
  const svg = (s, o, title = '') => `<svg viewBox="0 0 ${o.w} ${o.h}" width="${o.w}" height="${o.h}" role="img" aria-label="${title}">${view(s, o).svg}</svg>`;
  root.Draw = { view, place, draw, svg, fit, letter, barName, num, setLocale, supportGlyph, arrow, ruled, words, shownLoads };
})(window);
