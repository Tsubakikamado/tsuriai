(function () {
  'use strict';
  const { Core, Edit, Draw, Solution, Words } = window, { fill, many, digits } = Solution, { num, letter } = Draw, $ = (id) => document.getElementById(id);
  const TOOLS = ['move', 'bar', 'pin', 'roller', 'fixed', 'hinge', 'force', 'line', 'moment', 'erase'], VIEWS = ['load', 'N', 'V', 'M', 'def'], still = matchMedia('(prefers-reduced-motion: reduce)');
  let lang = (navigator.language || 'en').startsWith('es') ? 'es' : 'en'; try { lang = localStorage.getItem('tsuriai.lang') || lang; } catch { /* no storage */ }
  let W = Words[lang] || Words.en, s, r = null, view = 'M', tool = 'move', picked = null, cam = null, past = [], future = [], chain = null, hover = null, remove = null, unit = null, open = false, raf = 0;
  const sheet = $('sheet'), size = () => [sheet.clientWidth || 800, sheet.clientHeight || 600], small = () => size()[0] < 620;

  // ---- state ----
  const snap = () => JSON.stringify(s), empty = () => ({ nodes: [], bars: [], step: 0.5, stiff: false });
  function commit(before) { if (before !== undefined && before !== snap()) { past.push(before); if (past.length > 100) past.shift(); future = []; } remove = null; solve(); render(); }
  function change(f) { const b = snap(); f(); commit(b); }
  function solve() {
    r = s.bars.length ? Core.analyse(s, { stiffAxis: s.stiff, remove: remove || [] }) : null; const code = Edit.pack(s);
    try { history.replaceState(null, '', s.bars.length ? `#${code}` : location.pathname + location.search); } catch { /* opened as a file */ } try { localStorage.setItem('tsuriai', code); } catch { /* no storage */ }
  }
  function step(from, to) { if (!from.length) return; to.push(snap()); s = JSON.parse(from.pop()); picked = null; chain = null; remove = null; solve(); render(); }
  const toast = (t) => { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2800); };
  const frame = () => { const [w, h] = size(), top = small() ? 62 : 120, low = small() ? 122 : 100, c = Draw.fit(s.nodes, w, h - top - low, small() ? 76 : 92); c.y += top; cam = c; };

  // ---- sheet ----
  const world = (x, y) => [(x - cam.x) / cam.k, (cam.y - y) / cam.k], round = (v, q = s.step) => +(Math.round(v / q) * q).toFixed(6);
  function grid(w, h) { let q = s.step; while (q * cam.k < 11) q *= 2; const [x0, y1] = world(0, 0), [x1, y0] = world(w, h), line = (every) => { let d = ''; for (let x = Math.ceil(x0 / every) * every; x <= x1; x += every) d += `M${(cam.x + x * cam.k).toFixed(1)} 0V${h}`; for (let y = Math.ceil(y0 / every) * every; y <= y1; y += every) d += `M0 ${(cam.y - y * cam.k).toFixed(1)}H${w}`; return d; }; return `<path class="grid" d="${line(q)}"/><path class="grid big" d="${line(Math.max(1, q * 2))}"/>`; }
  const near = (x, y) => { // joint or point of a bar under the pointer
    const far = tool === 'move' ? 14 : 24; let best = null; s.nodes.forEach((n, i) => { const d = Math.hypot(cam.x + n.x * cam.k - x, cam.y - n.y * cam.k - y); if (d < Math.min(far, 18) && (!best || d < best.d)) best = { node: i, d }; }); if (best) return best;
    s.bars.forEach((b, i) => { const p = s.nodes[b.a], q = s.nodes[b.b], x0 = cam.x + p.x * cam.k, y0 = cam.y - p.y * cam.k, dx = (q.x - p.x) * cam.k, dy = -(q.y - p.y) * cam.k, t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy))), d = Math.hypot(x0 + dx * t - x, y0 + dy * t - y); if (d < far && (!best || d < best.d)) best = { bar: i, t, d }; }); return best;
  };
  const along = (i, t) => { const L = Edit.length(s, s.bars[i]), x = Math.min(L, Math.max(0, round(t * L))); return L - x < s.step * 0.3 ? 1 : x / L; };
  const spot = (x, y) => { let hit = near(x, y); if (hit && hit.d > 13) hit = null; // drawing sticks to the grid first
    if (hit && hit.node !== undefined) return [s.nodes[hit.node].x, s.nodes[hit.node].y]; const [a, b] = world(x, y); if (hit) { const t = along(hit.bar, hit.t), p = s.nodes[s.bars[hit.bar].a], q = s.nodes[s.bars[hit.bar].b]; return [p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t]; } return [round(a), round(b)]; };
  function paint(now) {
    const [w, h] = size(); if (!cam) frame(); const moves = r && r.state === 'mechanism', beat = moves ? (still.matches || now === undefined ? 1 : Math.sin(now / 560)) : 1;
    const shown = view, o = { w, h, cam, view: moves ? 'load' : shown, result: r, picked, names: true, reactions: r && r.reactions, motion: moves ? { d: r.motion, t: beat } : null, floor: r && r.bars ? r.top * 1e-9 : 0 }, d = Draw.draw(s, o); let live = '';
    if (chain && hover) { const [ax, ay] = chain, [bx, by] = hover; live += `<path class="bar want" d="M${cam.x + ax * cam.k} ${cam.y - ay * cam.k}L${cam.x + bx * cam.k} ${cam.y - by * cam.k}"/>`; const L = Math.hypot(bx - ax, by - ay); if (L) live += `<text x="${cam.x + (ax + bx) / 2 * cam.k}" y="${cam.y - (ay + by) / 2 * cam.k - 12}" font-size="14">${num(L)} m</text>`; }
    if (tool === 'bar' && hover) live += `<circle class="dot" cx="${cam.x + hover[0] * cam.k}" cy="${cam.y - hover[1] * cam.k}" r="4.5"/>`;
    sheet.setAttribute('viewBox', `0 0 ${w} ${h}`); sheet.innerHTML = grid(w, h) + d.svg + live;
    $('unit').textContent = !s.bars.length ? W.empty : tool !== 'move' ? W.hints[tool] : moves ? W.hints.move : fill(W.units[view], { z: d.zoom ? num(d.zoom, 2) : '' });
    cancelAnimationFrame(raf); if (moves && !still.matches && !open) raf = requestAnimationFrame(paint);
  }
  const redraw = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(paint); };

  // ---- pointer ----
  const fingers = new Map(); let act = null;
  const place = (e) => { const b = sheet.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  sheet.addEventListener('pointerdown', (e) => {
    if (e.button > 1) return; const p = place(e); fingers.set(e.pointerId, p); try { sheet.setPointerCapture(e.pointerId); } catch { /* gone already */ } if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    if (fingers.size === 2) { if (act && act.before) { s = JSON.parse(act.before); solve(); } const [a, b] = [...fingers.values()]; act = { kind: 'pinch', d: Math.hypot(a[0] - b[0], a[1] - b[1]), mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; chain = null; return; }
    const hit = near(...p); $('probe').hidden = true;
    if (tool === 'move' || e.button === 1) { if (hit && hit.node !== undefined && e.button !== 1) act = { kind: 'node', i: hit.node, before: snap(), p, moved: false }; else act = { kind: 'pan', p, hit, cam: { ...cam }, moved: false }; return; }
    if (tool === 'bar') { const q = spot(...p); if (chain) { act = { kind: 'end', p }; } else { chain = q; act = { kind: 'bar', p }; } hover = q; redraw(); return; }
    act = { kind: 'use', hit, p };
  });
  sheet.addEventListener('pointermove', (e) => {
    const p = place(e); if (fingers.has(e.pointerId)) fingers.set(e.pointerId, p);
    if (act && act.kind === 'pinch' && fingers.size === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; zoom(d / act.d, ...mid); cam.x += mid[0] - act.mid[0]; cam.y += mid[1] - act.mid[1]; act.d = d; act.mid = mid; redraw(); return; }
    if (act && act.p && Math.hypot(p[0] - act.p[0], p[1] - act.p[1]) > 5) act.moved = true;
    if (act && act.kind === 'pan' && act.moved) { cam = { ...act.cam, x: act.cam.x + p[0] - act.p[0], y: act.cam.y + p[1] - act.p[1] }; sheet.classList.add('pan'); redraw(); return; }
    if (act && act.kind === 'node' && act.moved) { const [x, y] = world(...p), n = s.nodes[act.i], ox = n.x, oy = n.y; n.x = round(x); n.y = round(y); if (s.bars.some((b) => (b.a === act.i || b.b === act.i) && Edit.length(s, b) < 1e-3) && !s.nodes.some((o, k) => k !== act.i && o.x === n.x && o.y === n.y)) { n.x = ox; n.y = oy; } if (n.x !== ox || n.y !== oy) { if (!s.bars.some((b) => Edit.length(s, b) < 1e-3)) solve(); redraw(); } return; }
    if (tool === 'bar') { hover = spot(...p); redraw(); return; }
    if (e.pointerType === 'touch' && act) return; const hit = near(...p); sheet.classList.toggle('over', !!hit); probe(hit, p);
  });
  function probe(hit, p) {
    const b = $('probe'), on = hit && hit.bar !== undefined && r && r.bars && tool === 'move'; b.hidden = !on; if (!on) return;
    const i = hit.bar, m = r.model.bars[i], x = hit.t * m.L, q = r.bars[i].find((k) => x <= k.to + 1e-9) || r.bars[i][0], z = r.shapes[i].find((k) => x <= k.to + 1e-9) || r.shapes[i][0], v = (k) => { const t = Core.pval(q[k], x); return Math.abs(t) < r.top * 1e-9 ? '0' : num(t); };
    b.textContent = `${Draw.barName(m)}, ${fill(W.probe, { x: num(x, 3), n: letter(m.a) })}\nN = ${v('N')} kN\nV = ${v('V')} kN\nM = ${v('M')} kN·m\nδ = ${num(1000 * Math.hypot(Core.pval(z.u, x), Core.pval(z.v, x)), 3)} mm`;
    const [w, h] = size(); b.style.left = `${Math.min(p[0] + 18, w - b.offsetWidth - 8)}px`; b.style.top = `${Math.min(p[1] + 18, h - b.offsetHeight - 8)}px`;
  }
  const addBar = (to) => { const from = chain, b = snap(), like = s.bars[s.bars.length - 1], ok = Edit.link(s, from, to, like); if (!ok) { s = JSON.parse(b); if (from[0] !== to[0] || from[1] !== to[1]) toast(W.already); } picked = null; commit(b); return ok; };
  const same = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6;
  function up(e) {
    const p = place(e); fingers.delete(e.pointerId); const a = act; if (a && a.kind === 'pinch') { if (!fingers.size) act = null; return; } act = null; sheet.classList.remove('pan'); if (!a) return;
    if (e.type === 'pointercancel') { if (a.before) { s = JSON.parse(a.before); solve(); } chain = null; render(); return; }
    if (a.kind === 'pan') { if (!a.moved) { picked = a.hit ? { bar: a.hit.bar } : null; render(); if (a.hit && e.pointerType === 'touch') probe(a.hit, p); } return; }
    if (a.kind === 'node') { if (a.moved) { const i = Edit.settle(s, a.i); picked = { node: i }; commit(a.before); } else { picked = { node: a.i }; render(); } return; }
    if (a.kind === 'bar') { const q = spot(...p); if (!same(q, chain)) { addBar(q); chain = null; if (e.pointerType === 'touch') hover = null; } redraw(); return; } // dragged; a plain click leaves the chain open
    if (a.kind === 'end') { const q = spot(...p); if (same(q, chain)) chain = null; else { addBar(q); chain = q; } redraw(); return; }
    use(a.hit);
  }
  sheet.addEventListener('pointerup', up); sheet.addEventListener('pointercancel', up);
  sheet.addEventListener('pointerleave', () => { hover = null; $('probe').hidden = true; if (tool === 'bar') redraw(); });
  sheet.addEventListener('dblclick', () => { chain = null; redraw(); });
  function zoom(f, x, y) { const k = Math.min(600, Math.max(4, cam.k * f)); cam = { k, x: x - (x - cam.x) * k / cam.k, y: y - (y - cam.y) * k / cam.k }; }
  sheet.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(-e.deltaY * 0.0014), ...place(e)); redraw(); }, { passive: false });

  function use(hit) {
    if (!hit) return toast(W.noBar);
    change(() => {
      if (tool === 'erase') { picked = null; if (hit.node !== undefined) Edit.removeNode(s, hit.node); else Edit.removeBar(s, hit.bar); return; }
      if (tool === 'line') { const list = hit.bar !== undefined ? [hit.bar] : s.bars.map((b, i) => i).filter((i) => s.bars[i].a === hit.node || s.bars[i].b === hit.node).slice(0, 1); s.bars[list[0]].loads.push({ kind: 'line', dir: 'down', q1: 10, q2: 10 }); picked = { bar: list[0] }; return; }
      const t = hit.bar !== undefined ? along(hit.bar, hit.t) : 0;
      if (tool === 'force' || tool === 'moment') {
        if (hit.bar !== undefined && t > 0 && t < 1) { s.bars[hit.bar].loads.push(tool === 'force' ? { kind: 'point', dir: 'down', p: 10, at: t } : { kind: 'moment', m: 10, at: t }); picked = { bar: hit.bar }; return; }
        const i = hit.node !== undefined ? hit.node : t ? s.bars[hit.bar].b : s.bars[hit.bar].a; if (tool === 'force') s.nodes[i].fy -= 10; else if (s.nodes[i].hinge) toast(W.noMoment); else s.nodes[i].m += 10; picked = { node: i }; return;
      }
      const i = hit.node !== undefined ? hit.node : Edit.split(s, hit.bar, t), n = s.nodes[i]; if (tool === 'hinge') { n.hinge = !n.hinge; if (n.hinge) n.m = 0; } else n.support = tool; picked = { node: i };
    });
  }

  // ---- panel ----
  const icon = { move: '<path d="M10 4L24 17L17 18L20 26L17 27L14 19L9 23Z" class="solid"/>', bar: '<path d="M5 23L29 7" stroke-width="3"/><circle cx="5" cy="23" r="3" class="solid"/><circle cx="29" cy="7" r="3" class="solid"/>', pin: `<g transform="translate(17 5)">${Draw.supportGlyph([1, 1, 0])}</g>`, roller: `<g transform="translate(17 4)">${Draw.supportGlyph([0, 1, 0])}</g>`, fixed: `<path d="M17 4V20" stroke-width="3"/><g transform="translate(17 20)">${Draw.supportGlyph([1, 1, 1])}</g>`, hinge: '<path d="M3 15H12M22 15H31" stroke-width="3"/><circle cx="17" cy="15" r="5"/>', force: '<path d="M17 2V18" stroke-width="2.6"/><path d="M17 25L11.500 15H22.500Z" class="solid"/><path d="M3 28H31" stroke-width="3"/>', line: '<path d="M4 5H30M4 5V16M12.700 5V16M21.300 5V16M30 5V16"/><path d="M4 22l-3-7h6zM12.700 22l-3-7h6zM21.300 22l-3-7h6zM30 22l-3-7h6z" class="solid"/><path d="M2 27H32" stroke-width="3"/>', moment: '<path d="M25 21A10 10 0 1 0 9.500 22" stroke-width="2.400"/><path d="M13.500 27L5.500 25.500L11.500 18Z" class="solid"/>', erase: '<path d="M8 6L26 24M26 6L8 24" stroke-width="3"/>', guide: `<g transform="translate(17 8)">${Draw.supportGlyph([0, 1, 1])}</g>`, free: '<circle cx="17" cy="15" r="3" class="solid"/>' };
  const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
  const field = (label, value, set, more = '') => { const e = el(`<label class="up">${label}<input type="number" step="any" required ${more}></label>`), i = e.querySelector('input'); i.value = +(+value).toFixed(6); i.addEventListener('change', () => { if (i.value === '' || !i.checkValidity()) { i.reportValidity(); return; } change(() => set(+i.value)); }); return e; };
  const choice = (label, options, value, set) => { const e = el(`<label class="up">${label}<select>${options.map(([v, t]) => `<option value="${v}"${v === value ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`); e.querySelector('select').addEventListener('change', (x) => change(() => set(x.target.value))); return e; };
  const check = (label, on, set) => { const e = el(`<label class="check"><input type="checkbox"${on ? ' checked' : ''}><span>${label}</span></label>`); e.querySelector('input').addEventListener('change', (x) => change(() => set(x.target.checked))); return e; };
  const button = (label, f, cls = '') => { const e = el(`<button class="${cls}">${label}</button>`); e.addEventListener('click', f); return e; };
  const box = (cls, ...kids) => { const e = el(`<div class="${cls}"></div>`); e.append(...kids.filter(Boolean)); return e; };
  const head = (t) => el(`<h3>${t}</h3>`);

  function nodePanel(i) {
    const n = s.nodes[i], e = box('edit'), set = (k) => (v) => { n[k] = v; }, move = (k) => (v) => { const old = n[k]; n[k] = v; if (s.bars.some((b) => (b.a === i || b.b === i) && Edit.length(s, b) < 1e-3)) { n[k] = old; return; } picked = { node: Edit.settle(s, i) }; };
    e.append(box('top', el(`<h2>${W.node} ${letter(i)}</h2>`), button(W.done, () => { picked = null; render(); })), box('two', field('x (m)', n.x, move('x')), field('y (m)', n.y, move('y'))), head(W.support));
    const kinds = box('kinds'); for (const k of ['free', 'roller', 'pin', 'guide', 'fixed']) { const b = button(`<svg viewBox="-3 0 40 30" fill="none" stroke="#16222b" stroke-width="1.5" aria-hidden="true">${icon[k]}</svg>${W.supports[k]}`, () => change(() => { n.support = k; })); b.setAttribute('aria-pressed', n.support === k); kinds.append(b); } e.append(kinds);
    if (n.support !== 'free' && n.support !== 'fixed') e.append(field(W.angle, n.angle, set('angle'), 'min="-360" max="360"'));
    e.append(check(W.isHinge, n.hinge, (v) => { n.hinge = v; if (v) n.m = 0; }), head(W.loadsHere)); const m = field(W.turnN, n.m, set('m')); m.querySelector('input').disabled = n.hinge;
    e.append(box('three', field(W.right, n.fx, set('fx')), field(W.downN, -n.fy || 0, (v) => { n.fy = -v || 0; }), m)); if (n.hinge) e.append(el(`<p class="note">${W.noMoment}</p>`));
    e.append(button(W.removeNode, () => { picked = null; change(() => Edit.removeNode(s, i)); }, 'link red')); return e;
  }
  function barPanel(i) {
    const b = s.bars[i], L = Edit.length(s, b), A = letter(b.a), B = letter(b.b), e = box('edit'), now = Object.entries(Edit.SECTIONS).find(([, v]) => v[0] === b.E && v[1] === b.A && v[2] === b.I), positive = 'min="0.001"';
    e.append(box('top', el(`<h2>${W.bar} ${Draw.barName(b)}, ${num(L)} m</h2>`), button(W.done, () => { picked = null; render(); })), head(W.loads));
    b.loads.forEach((l, k) => { const one = box('one'), place2 = () => field(fill(W.where, { n: A }), l.at * L, (v) => { l.at = Math.min(1, Math.max(0, v / L)); }, `min="0" max="${+L.toFixed(6)}"`);
      one.append(box('top', el(`<span>${W.kinds[l.kind]}</span>`), button(W.remove, () => change(() => b.loads.splice(k, 1)), 'link')));
      if (l.kind !== 'moment') one.append(choice(W.dirL, Edit.DIRS.filter((d) => l.kind === 'line' || d !== 'snow').map((d) => [d, W.dirs[d]]), l.dir, (v) => { l.dir = v; }));
      one.append(l.kind === 'line' ? box('two', field(fill(W.q1, { n: A }), l.q1, (v) => { if (l.q1 === l.q2) l.q2 = v; l.q1 = v; }), field(fill(W.q2, { n: B }), l.q2, (v) => { l.q2 = v; })) : l.kind === 'point' ? box('two', field(W.p, l.p, (v) => { l.p = v; }), place2()) : box('two', field(W.m, l.m, (v) => { l.m = v; }), place2())); e.append(one); });
    if (b.loads.length < 20) e.append(box('row', button(`+ ${W.addLine}`, () => change(() => b.loads.push({ kind: 'line', dir: 'down', q1: 10, q2: 10 }))), button(`+ ${W.addPoint}`, () => change(() => b.loads.push({ kind: 'point', dir: 'down', p: 10, at: 0.5 }))), button(`+ ${W.addMoment}`, () => change(() => b.loads.push({ kind: 'moment', m: 10, at: 0.5 })))));
    const same2 = (v) => { b.E = v.E; b.A = v.A; b.I = v.I; };
    e.append(head(W.section), choice('', [...Object.keys(Edit.SECTIONS).map((k) => [k, k]), ...(now ? [] : [['', W.own]])], now ? now[0] : '', (k) => { if (k) { const [E, A2, I] = Edit.SECTIONS[k]; same2({ E, A: A2, I }); } }), box('three', field(W.E, b.E, (v) => { b.E = v; }, positive), field(W.A, b.A, (v) => { b.A = v; }, positive), field(W.I, b.I, (v) => { b.I = v; }, positive)));
    e.querySelector('select[aria-label]'); e.lastChild.previousSibling.querySelector('select').setAttribute('aria-label', W.section);
    if (s.bars.length > 1) e.append(button(W.everywhere, () => change(() => s.bars.forEach((o) => { o.E = b.E; o.A = b.A; o.I = b.I; })), 'link'));
    for (const [k, n] of [['hingeA', b.a], ['hingeB', b.b]]) if (!s.nodes[n].hinge) e.append(check(fill(W.hingeAt, { n: letter(n) }), b[k], (v) => { b[k] = v; }));
    e.append(button(W.halve, () => change(() => { picked = { node: Edit.split(s, i, 0.5) }; }), 'link'), el('<br>'), button(W.removeBar, () => { picked = null; change(() => Edit.removeBar(s, i)); }, 'link red')); return e;
  }
  function panel() {
    const side = $('side'), keep = side.scrollTop, focus = document.activeElement && side.contains(document.activeElement) ? [...side.querySelectorAll('input,select,button,summary')].indexOf(document.activeElement) : -1, opened = [...side.querySelectorAll('details')].map((d) => d.open), kids = [];
    if (r) {
      const h = r.state === 'mechanism' ? r.loose : r.degree; kids.push(el(`<p id="state" class="${r.state === 'mechanism' ? 'bad' : ''}">${r.state === 'mechanism' ? W.mech : r.state === 'iso' ? W.iso : fill(W.hyper, { h })}</p>`), el(`<p id="why">${r.state === 'mechanism' ? fill(many(W.mechWhy, h), { h }) : r.state === 'iso' ? W.isoWhy : fill(many(W.hyperWhy, h), { h })}</p>`));
      if (r.bars) { const ok = r.gap < 1e-6; kids.push(ok ? el(`<p class="note">${fill(W.agree, { n: digits(r.gap) })}</p>`) : el(`<p class="alarm" role="alert">${W.disagree}</p>`)); const b = button(W.solve, () => show(true), 'main'); b.id = 'solve'; kids.push(b); }
    } else kids.push(el(`<p>${W.empty}</p>`));
    if (picked) kids.push(picked.node !== undefined ? nodePanel(picked.node) : barPanel(picked.bar));
    if (r && r.bars) {
      const max = (k) => { let v = 0; r.bars.forEach((p) => Core.peaks(p, k).forEach((q) => { if (Math.abs(q.v) > Math.abs(v) + 1e-9 * r.top) v = q.v; })); return Math.abs(v) < r.top * 1e-9 ? 0 : v; }, z = (v) => (Math.abs(v) < r.top * 1e-9 ? '0' : num(v));
      kids.push(el(`<h2>${W.most}</h2>`), el(`<div class="maxs">${['N', 'V', 'M'].map((k) => `<div style="--c:var(--${k})"><span>${W.views[k]}, ${k === 'M' ? 'kN·m' : 'kN'}</span><b>${num(max(k))}</b></div>`).join('')}</div>`), el(`<h2>${W.reactions}</h2>`));
      kids.push(el(`<table><thead><tr><th>${W.node}</th><th>${W.horizontal}</th><th>${W.vertical}</th><th>${W.turn}</th></tr></thead><tbody>${r.model.nodes.map((n, i) => (n.hold.some(Boolean) ? `<tr><th>${letter(i)}</th>${r.reactions[i].map((v, k) => `<td>${k === 2 && !n.hold[2] ? '' : z(v)}</td>`).join('')}</tr>` : '')).join('')}</tbody></table>`));
    }
    kids.push(el(`<h2>${W.examples}</h2>`)); const shelf = box('shelf'); for (const [k, f] of Object.entries(Edit.EXAMPLES)) { const x = f(), b = button(`${Draw.svg(x, { w: 120, h: 84, cam: Draw.fit(x.nodes, 120, 76, 21), small: true })}${W.ex[k]}`, () => { picked = null; chain = null; const old = snap(); s = f(); cam = null; tool = 'move'; commit(old); if (innerWidth <= 900) scrollTo({ top: 0, behavior: still.matches ? 'auto' : 'smooth' }); }); shelf.append(b); } kids.push(shelf);
    if (s.nodes.length) { const d = el(`<details><summary>${W.parts}</summary></details>`), n = box('chips'), b = box('chips'); s.nodes.forEach((_, i) => n.append(button(letter(i), () => { picked = { node: i }; render(); }))); s.bars.forEach((o, i) => b.append(button(Draw.barName(o), () => { picked = { bar: i }; render(); }))); b.style.marginTop = '7px'; d.append(n, b); kids.push(d); }
    kids.push(el(`<h2>${W.settings}</h2>`), choice(W.step, [0.1, 0.25, 0.5, 1].map((v) => [v, `${num(v)} m`]), s.step, (v) => { s.step = +v; }), check(W.stiff, s.stiff, (v) => { s.stiff = v; }));
    kids.push(box('row', button(W.share, async () => { try { await navigator.clipboard.writeText(location.href); toast(W.shared); } catch { toast(W.noShare); } }), button(lang === 'es' ? 'English' : 'Español', () => { lang = lang === 'es' ? 'en' : 'es'; try { localStorage.setItem('tsuriai.lang', lang); } catch { /* no storage */ } dress(); render(); })), el(`<p class="note">${W.privacy} <a href="https://github.com/Tsubakikamado/tsuriai" target="_blank" rel="noopener">${W.code}</a></p>`));
    side.replaceChildren(...kids); side.querySelectorAll('.row')[side.querySelectorAll('.row').length - 1].style.marginTop = '12px'; side.querySelectorAll('details').forEach((d, i) => { d.open = !!opened[i]; }); side.scrollTop = keep; if (focus >= 0) { const f = side.querySelectorAll('input,select,button,summary')[focus]; if (f) f.focus({ preventScroll: true }); }
  }
  function render() {
    if (r && r.bars) r.top = Math.max(1e-9, ...['N', 'V', 'M'].flatMap((k) => r.bars.flatMap((p) => Core.peaks(p, k).map((q) => Math.abs(q.v)))));
    panel(); for (const b of $('tools').children) b.setAttribute('aria-pressed', b.dataset.t === tool); for (const b of $('views').children) b.setAttribute('aria-pressed', b.dataset.v === view); $('views').hidden = !(r && r.bars); sheet.dataset.t = tool; const [u, d] = $('corner').children; u.disabled = !past.length; d.disabled = !future.length; if (open) paperwork(); redraw();
  }

  // ---- written solution ----
  function paperwork() {
    const p = $('paper'), S = W.s, keep = p.scrollTop; if (!r || !r.bars) return show(false); const inner = box('in'), bar = box('bar-top', el(`<h1>${S.title}</h1>`), button(S.print, () => print()), button(S.close, () => show(false), 'main')); inner.append(bar, el(`<div>${Solution.write(s, r, W, unit)}<p class="note" style="margin-top:34px">${S.by}</p></div>`)); p.replaceChildren(inner); p.scrollTop = keep;
    p.querySelectorAll('[data-x]').forEach((e) => e.addEventListener('change', () => { const want = r.spare.map((j) => Core.nameOf(r.unknowns[j])); want[+e.dataset.x] = e.value; remove = [e.value, ...want.filter((v) => v !== e.value)]; solve(); render(); const got = r.spare.map((j) => Core.nameOf(r.unknowns[j])); if (!want.every((v) => got.includes(v))) toast(S.swapped); }));
    const a = $('unode'), b = $('udir'); if (a) { a.addEventListener('change', () => { unit = [+a.value, +b.value]; paperwork(); $('unode').focus(); }); b.addEventListener('change', () => { unit = [+a.value, +b.value]; paperwork(); $('udir').focus(); }); }
  }
  function show(on) { open = on && !!(r && r.bars); $('paper').hidden = !open; if (open) { $('paper').scrollTop = 0; paperwork(); $('paper').querySelector('button').focus({ preventScroll: true }); } else { redraw(); const b = $('solve'); if (b) b.focus({ preventScroll: true }); } }

  // ---- start ----
  function dress() {
    W = Words[lang]; Draw.setLocale(lang); document.documentElement.lang = lang; $('tag').textContent = W.tag; $('toy').textContent = W.toy; $('views').setAttribute('aria-label', W.viewsFor); sheet.setAttribute('aria-label', W.s.h1);
    $('tools').replaceChildren(...TOOLS.map((t) => { const b = button(`<svg viewBox="0 0 34 30" aria-hidden="true">${icon[t]}</svg>${W.tools[t]}`, () => { tool = t; chain = null; hover = null; render(); }); b.dataset.t = t; return b; }));
    $('views').replaceChildren(...VIEWS.map((v) => { const b = button(W.views[v], () => { view = v; render(); }); b.dataset.v = v; if (/[NVM]/.test(v)) b.style.setProperty('--c', `var(--${v})`); return b; }));
    $('corner').replaceChildren(button(W.undo, () => step(past, future)), button(W.redo, () => step(future, past)), button(W.fit, () => { frame(); redraw(); }), button(W.clear, () => { if (!s.bars.length) return; picked = null; chain = null; tool = 'bar'; change(() => { s = { ...empty(), step: s.step, stiff: s.stiff }; }); cam = null; redraw(); toast(W.gone); }));
  }
  addEventListener('keydown', (e) => {
    const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName); if (e.key === 'Escape') { if (open) show(false); else { chain = null; picked = null; tool = 'move'; render(); } return; } if (typing || open) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) step(future, past); else step(past, future); } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); step(future, past); } else if ((e.key === 'Delete' || e.key === 'Backspace') && picked) { e.preventDefault(); const p = picked; picked = null; change(() => (p.node !== undefined ? Edit.removeNode(s, p.node) : Edit.removeBar(s, p.bar))); }
  });
  addEventListener('hashchange', () => { const t = Edit.unpack(location.hash.slice(1)); if (t) { const b = snap(); s = t; picked = null; cam = null; commit(b); } else if (location.hash.length > 1) toast(W.badLink); });
  new ResizeObserver(() => { if (s) { cam = null; redraw(); } }).observe(sheet);
  dress(); const given = location.hash.slice(1); s = given ? Edit.unpack(given) : null; if (given && !s) setTimeout(() => toast(W.badLink), 300);
  if (!s) { try { s = Edit.unpack(localStorage.getItem('tsuriai') || ''); } catch { /* no storage */ } } if (!s || !s.bars.length) s = Edit.EXAMPLES.portal(); solve(); render();
}());
