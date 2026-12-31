// The model and the changes to it, in the plane (dim 2) or in space (dim 3). Everything works on plain data:
// { dim, title, step, stiff, shear, sections: [{ name, E, G, g, t, A, I, I2, J, As, As2, h, b, form }], cases: [{ name, self }], combos: [{ name, f: [factor of each case] }],
//   nodes: [{ x, y, z, hold, angle, hinge, spring, loads: { case: … }, give: { case: … } }], with six numbers each: x, y, z and the turns about them; give in mm and mrad
//   bars: [{ a, b, hingeA, hingeB, sec, beta, road, loads: [{ kind, c, … }] }], train: [[metres, kN]] }
(function (root) {
  'use strict';
  const { Core, Sections } = root.Core ? root : { ...require('./core.js'), ...require('./sections.js') };
  const DIRS = ['down', 'right', 'across', 'snow'], DIRS3 = ['down', 'right', 'front', 'across', 'side', 'snow'], AXES = ['x', 'y', 'z'], TINY = 1e-6, tidy = (v) => Math.round(v * 1e9) / 1e9, zero = () => [0, 0, 0, 0, 0, 0], copy = (o) => JSON.parse(JSON.stringify(o)), COMPS = { 2: [0, 1, 5], 3: [0, 1, 2, 3, 4, 5] };
  const tidyName = (t, or = '?') => String(t).replace(/[<>&"'`\\\u0000-\u001f]/g, '').trim().slice(0, 40) || or; // names are written into the page, so nothing that could be markup
  const profile = (name, mat = 'steel') => ({ name, ...Sections.MATERIALS[mat], ...Sections.PROFILES[name] });
  // axles: [distance to the first one (m), load (kN)]
  const coach = (x) => [[x + 2.5, 150], [x + 5, 150], [x + 20, 150], [x + 22.5, 150]], fromFirst = (l) => l.map(([x, p]) => [x - l[0][0], p]);
  const TRAINS = { axles: [[0, 250], [1.6, 250], [3.2, 250], [4.8, 250]], one: [[0, 100]], truck: [[0, 60], [3.5, 120], [4.9, 120]], coaches: fromFirst([0, 25, 50, 75].flatMap(coach)) };
  const blank = (caseName = 'G', dim = 2) => ({ dim, title: '', step: 0.5, stiff: false, shear: true, sections: [profile('IPE 300')], cases: [{ name: caseName, self: 0 }], combos: [], nodes: [], bars: [], train: TRAINS.axles.map((a) => a.slice()) });
  const newBar = (a, b, sec = 0, more = {}) => ({ a, b, hingeA: false, hingeB: false, sec, beta: 0, loads: [], ...more }), newNode = (x, y, z = 0, more = {}) => ({ x, y, z, hold: zero(), angle: 0, hinge: false, spring: zero(), loads: {}, give: {}, ...more });
  const length = (s, b) => { const p = s.nodes[b.a], q = s.nodes[b.b]; return Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z); }, nodeAt = (s, x, y, z = 0) => s.nodes.findIndex((n) => Math.hypot(n.x - x, n.y - y, n.z - z) < TINY), weight = (sec) => sec.g * sec.A * 1e-4; // kN/m

  // factors of a result: 'c0' is a load case, 'k0' a combination
  const factors = (s, key) => (key[0] === 'c' ? s.cases.map((_, i) => (i === +key.slice(1) ? 1 : 0)) : s.combos[+key.slice(1)].f);
  // the structure with only the loads of one case or combination, as the solver wants it
  function loaded(s, key) {
    const f = factors(s, key), own = s.cases.reduce((t, c, i) => t + (f[i] || 0) * c.self, 0), comps = COMPS[s.dim], take = (v) => comps.map((c) => v[c]), add = (o, k) => { const q = zero(); for (const [c, v] of Object.entries(o)) for (let d = 0; d < 6; d++) q[d] += (f[c] || 0) * v[d] * k; return q; };
    const nodes = s.nodes.map((n) => { const load = add(n.loads, 1), give = add(n.give, 1e-3); if (n.hinge) load[3] = load[4] = load[5] = 0; return { x: n.x, y: n.y, z: n.z, hold: take(n.hold), angle: n.angle, hinge: n.hinge, spring: take(n.spring), give: take(give), load: take(load) }; });
    const bars = s.bars.map((b) => { const c = s.sections[b.sec], loads = []; for (const l of b.loads) { const k = f[l.c] || 0; if (k) loads.push(l.kind === 'line' ? { ...l, q1: l.q1 * k, q2: l.q2 * k } : l.kind === 'point' ? { ...l, p: l.p * k } : l.kind === 'heat' ? { ...l, mean: l.mean * k, diff: l.diff * k } : { ...l, m: l.m * k }); } if (own) loads.push({ kind: 'line', dir: 'down', q1: weight(c) * own, q2: weight(c) * own, own: true }); return { a: b.a, b: b.b, hingeA: b.hingeA, hingeB: b.hingeB, beta: b.beta, road: b.road, E: c.E, G: c.G, A: c.A, I: c.I, I2: c.I2, J: c.J, As: c.As, As2: c.As2, h: c.h / 100, wide: c.b / 100, form: c.form, alpha: c.t * 1e-6, section: c.name, loads }; });
    return { dim: s.dim, nodes, bars, stiff: s.stiff, shear: s.shear };
  }
  const options = (s) => ({ stiffAxis: s.stiff, shear: s.shear });

  // cuts a bar at t (0…1), sharing out its loads, and returns the new joint
  function split(s, i, t) {
    const b = s.bars[i], p = s.nodes[b.a], q = s.nodes[b.b], mid = (k) => tidy(p[k] + (q[k] - p[k]) * t); if (t <= TINY) return b.a; if (t >= 1 - TINY) return b.b;
    const n = s.nodes.push(newNode(mid('x'), mid('y'), mid('z'))) - 1, one = [], two = [];
    for (const l of b.loads) { if (l.kind === 'line') { const m = l.q1 + (l.q2 - l.q1) * t; one.push({ ...l, q2: m }); two.push({ ...l, q1: m }); } else if (l.kind === 'heat') { one.push({ ...l }); two.push({ ...l }); } else if (l.at <= t) one.push({ ...l, at: l.at / t }); else two.push({ ...l, at: (l.at - t) / (1 - t) }); }
    s.bars.push({ ...b, a: n, hingeA: false, loads: two }); s.bars[i] = { ...b, b: n, hingeB: false, loads: one }; return n;
  }
  const on = (p, q, x) => { const d = ['x', 'y', 'z'].map((k) => q[k] - p[k]), e = ['x', 'y', 'z'].map((k, i) => x[i] - p[k]), L2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, t = (d[0] * e[0] + d[1] * e[1] + d[2] * e[2]) / L2; return { t, d: Math.hypot(e[0] - d[0] * t, e[1] - d[1] * t, e[2] - d[2] * t) }; };
  // the joint at a point, making one (and cutting the bar it falls on) if needed
  function joint(s, x, y, z = 0) {
    const n = nodeAt(s, x, y, z); if (n >= 0) return n; for (let i = 0; i < s.bars.length; i++) { const b = s.bars[i], r = on(s.nodes[b.a], s.nodes[b.b], [x, y, z]); if (r.t > 0 && r.t < 1 && r.d < 1e-4) return split(s, i, r.t); } return s.nodes.push(newNode(tidy(x), tidy(y), tidy(z))) - 1;
  }
  const linked = (s, a, b) => s.bars.some((r) => (r.a === a && r.b === b) || (r.a === b && r.b === a));
  // joins two points; joints that lie on the way are joined too
  function link(s, from, to, sec = 0) {
    const a = joint(s, ...from), b = joint(s, ...to); if (a === b) { clean(s); return false; }
    const p = s.nodes[a], q = s.nodes[b], way = s.nodes.map((n, i) => ({ i, ...on(p, q, [n.x, n.y, n.z]) })).filter((o) => o.d < 1e-4 && o.t > -TINY && o.t < 1 + TINY).sort((u, v) => u.t - v.t);
    let made = false; for (let k = 0; k + 1 < way.length; k++) if (!linked(s, way[k].i, way[k + 1].i)) { s.bars.push(newBar(way[k].i, way[k + 1].i, sec)); made = true; } return made;
  }
  // forgets joints that hold no bar
  function clean(s) { const used = new Set(s.bars.flatMap((b) => [b.a, b.b])), map = []; let k = 0; s.nodes = s.nodes.filter((_, i) => { map[i] = used.has(i) ? k++ : -1; return used.has(i); }); s.bars.forEach((b) => { b.a = map[b.a]; b.b = map[b.b]; }); return map; }
  function remove(s, nodes, bars) { const n = new Set(nodes), b = new Set(bars); s.bars = s.bars.filter((x, i) => !b.has(i) && !n.has(x.a) && !n.has(x.b)); clean(s); }
  // after moving joint i: if it sits on another one they become the same
  function settle(s, i) {
    const n = s.nodes[i], j = s.nodes.findIndex((o, k) => k !== i && Math.hypot(o.x - n.x, o.y - n.y, o.z - n.z) < TINY); if (j < 0) return i;
    for (const b of s.bars) { if (b.a === i) b.a = j; if (b.b === i) b.b = j; }
    const o = s.nodes[j]; if (!o.hold.some(Boolean)) { o.hold = n.hold.slice(); o.angle = n.angle; } for (const w of ['loads', 'give']) for (const [c, v] of Object.entries(n[w])) o[w][c] = (o[w][c] || zero()).map((x, k) => x + v[k]); o.spring = o.spring.map((x, k) => x + n.spring[k]);
    const seen = new Set(); s.bars = s.bars.filter((b) => { const k = [b.a, b.b].sort().join(); if (b.a === b.b || seen.has(k)) return false; seen.add(k); return true; }); return clean(s)[j];
  }
  // copies bars with everything on them, n times, each `step` further. join: also a bar from every joint to its copy
  function repeat(s, bars, step, n, join = false, sec = 0) {
    let made = 0; const [dx, dy, dz] = step, ends = [...new Set(bars.flatMap((i) => [s.bars[i].a, s.bars[i].b]))], source = bars.map((i) => copy(s.bars[i])), from = new Map(ends.map((i) => [i, copy(s.nodes[i])])); let before = new Map(ends.map((i) => [i, i]));
    for (let k = 1; k <= n; k++) {
      const here = new Map(); for (const i of ends) { const o = from.get(i), p = [tidy(o.x + dx * k), tidy(o.y + dy * k), tidy(o.z + dz * k)], old = nodeAt(s, ...p); if (old >= 0) { here.set(i, old); continue; } const j = joint(s, ...p); Object.assign(s.nodes[j], copy({ hold: o.hold, angle: o.angle, hinge: o.hinge, spring: o.spring, loads: o.loads, give: o.give })); here.set(i, j); }
      for (const b of source) { const a = here.get(b.a), e = here.get(b.b); if (a === e || linked(s, a, e)) continue; s.bars.push({ ...copy(b), a, b: e }); made++; }
      if (join) for (const i of ends) { const a = before.get(i), e = here.get(i), p = s.nodes[a], q = s.nodes[e]; if (a === e || linked(s, a, e) || (p.hold[1] && q.hold[1])) continue; s.bars.push(newBar(a, e, sec)); made++; } before = here;
    } return made;
  }
  function removeCase(s, i) { if (s.cases.length < 2) return false; const down = (c) => (c > i ? c - 1 : c); s.cases.splice(i, 1); s.combos.forEach((k) => k.f.splice(i, 1)); s.bars.forEach((b) => { b.loads = b.loads.filter((l) => l.c !== i); b.loads.forEach((l) => { l.c = down(l.c); }); }); s.nodes.forEach((n) => { for (const w of ['loads', 'give']) n[w] = Object.fromEntries(Object.entries(n[w]).filter(([c]) => +c !== i).map(([c, v]) => [down(+c), v])); }); return true; }
  function removeSection(s, i) { if (s.sections.length < 2 || s.bars.some((b) => b.sec === i)) return false; s.sections.splice(i, 1); s.bars.forEach((b) => { if (b.sec > i) b.sec--; }); return true; }
  const setLoad = (n, c, k, v, what = 'loads') => { const q = n[what][c] || zero(); q[k] = v; if (q.some(Boolean)) n[what][c] = q; else delete n[what][c]; };
  // the same structure in space: what was held in the plane is also held out of it
  function toSpace(s) { if (s.dim === 3) return s; s.dim = 3; s.nodes.forEach((n) => { const h = n.hold; if (h[0] || h[1]) h[2] = 1; if (h[5]) h[3] = h[4] = 1; }); return s; }
  const flat2 = (s) => s.nodes.every((n) => Math.abs(n.z) < TINY);
  function toPlane(s) { if (!flat2(s)) return false; s.dim = 2; const cut = (v) => { v[2] = v[3] = v[4] = 0; return v; }; s.nodes.forEach((n) => { cut(n.hold); cut(n.spring); for (const w of ['loads', 'give']) for (const c of Object.keys(n[w])) if (!cut(n[w][c]).some(Boolean)) delete n[w][c]; }); s.bars.forEach((b) => { b.beta = 0; b.loads = b.loads.filter((l) => DIRS.includes(l.dir) || l.kind === 'heat' || (l.kind === 'moment' && (l.axis || 'z') === 'z')); }); return true; }

  // ---- to and from text. Used by files and links, so everything is checked on the way in ----
  const SUP = ['free', 'roller', 'pin', 'guide', 'fixed', 'rollx', 'guidex', 'turn'], KIND = ['line', 'point', 'moment', 'heat'], FORMS = ['I', 'R', 'O', 'B'], r6 = (v) => +(+v).toFixed(6), r9 = (v) => +(+v).toFixed(9), sparse = (v) => v.flatMap((x, i) => (x ? [i, r6(x)] : [])), mask = (h) => h.reduce((t, v, i) => t + (v ? 2 ** i : 0), 0);
  const flat = (s) => ['tsuriai', 4, [s.dim, r6(s.step), s.stiff ? 1 : 0, s.shear ? 1 : 0], s.sections.map((c) => [c.name, c.E, c.G, c.g, c.t, c.A, c.I, c.I2, c.J, c.As, c.As2, c.h, c.b, FORMS.indexOf(c.form[0]), ...c.form.slice(1)]), s.cases.map((c) => [c.name, c.self]), s.combos.map((k) => [k.name, ...k.f]),
    s.nodes.map((n) => [r6(n.x), r6(n.y), r6(n.z), mask(n.hold), r6(n.angle), n.hinge ? 1 : 0, ...Object.entries(n.loads).map(([c, v]) => [+c, ...sparse(v)])]), s.bars.map((b) => [b.a, b.b, (b.hingeA ? 1 : 0) + (b.hingeB ? 2 : 0) + (b.road ? 4 : 0), b.sec, r6(b.beta), ...b.loads.map((l) => (l.kind === 'line' ? [0, l.c, DIRS3.indexOf(l.dir), r6(l.q1), r6(l.q2)] : l.kind === 'point' ? [1, l.c, DIRS3.indexOf(l.dir), r6(l.p), r9(l.at)] : l.kind === 'heat' ? [3, l.c, 0, r6(l.mean), r6(l.diff)] : [2, l.c, AXES.indexOf(l.axis || 'z'), r6(l.m), r9(l.at)]))]),
    s.title || '', s.nodes.flatMap((n, i) => (n.spring.some(Boolean) || Object.keys(n.give).length ? [[i, sparse(n.spring), ...Object.entries(n.give).map(([c, v]) => [+c, ...sparse(v)])]] : [])), s.train.map((a) => a.map(r6))];
  // files of the earlier versions, which only knew the plane
  function older(o) {
    const [, version, step, stiff, sections, cases, combos, nodes, bars, title, soft = [], road = [], train] = o, six = (v) => [v[0], v[1], 0, 0, 0, v[2]], way = [0, 1, 3, 5];
    const sec = sections.map((c) => { const p = Sections.PROFILES[c[0]], h = version === 2 ? (p ? p.h : 30) : c[5], b = p ? p.b : +(c[3] / h).toPrecision(4), q = p || { I2: +(h * b ** 3 / 12).toPrecision(4), J: +(h * b ** 3 / 3).toPrecision(4), As: +(c[3] * 5 / 6).toPrecision(4), As2: +(c[3] * 5 / 6).toPrecision(4), form: ['R'] }; return [c[0], c[1], +(c[1] / 2.6).toPrecision(4), c[2], version === 2 ? 12 : c[6], c[3], c[4], q.I2, q.J, q.As, q.As2, h, b, FORMS.indexOf(q.form[0]), ...q.form.slice(1)]; }), marked = new Set(road);
    return ['tsuriai', 4, [2, step, stiff, 0], sec, cases, combos, nodes.map((n) => [n[0], n[1], 0, mask(six(Core.SUPPORTS[SUP[n[2]]])), n[3], n[4], ...n.slice(5).map((l) => [l[0], ...sparse(six(l.slice(1)))])]), bars.map((b, i) => [b[0], b[1], (b[2] & 3) + (marked.has(i) ? 4 : 0), b[3], 0, ...b.slice(4).map((l) => (l[0] === 2 ? [2, l[1], 2, l[3], l[4]] : l[0] === 3 ? l : [l[0], l[1], way[l[2]], l[3], l[4]]))]), title, soft.map((q) => [q[0], sparse(six(q.slice(1, 4))), ...q.slice(4).map((l) => [l[0], ...sparse(six(l.slice(1)))])]), train || TRAINS.axles];
  }
  function read(o) {
    try {
      if (o[0] === 'tsuriai' && (o[1] === 2 || o[1] === 3)) o = older(o); const num = (v, lo = -1e6, hi = 1e6) => { if (typeof v !== 'number' || !(v >= lo && v <= hi)) throw 0; return v; }, whole = (v, n) => { if (!Number.isInteger(v) || v < 0 || v >= n) throw 0; return v; }, few = (l, n, least = 0) => { if (!Array.isArray(l) || l.length > n || l.length < least) throw 0; return l; }, full = (l, lo, hi) => { const v = zero(); few(l, 12); for (let i = 0; i + 1 < l.length; i += 2) v[whole(l[i], 6)] = num(l[i + 1], lo, hi); return v; };
      const [what, version, [dim, step, stiff, shear], sections, cases, combos, nodes, bars, title, soft, train] = o; if (what !== 'tsuriai' || version !== 4 || (dim !== 2 && dim !== 3)) return null; few(sections, 60, 1); few(cases, 30, 1); few(combos, 60); few(nodes, 800); few(bars, 1200); const plus = (v) => num(v, 1e-6, 1e9);
      const s = { dim, title: title ? tidyName(title, '') : '', step: num(step, 0.01, 10), stiff: !!stiff, shear: !!shear, sections: sections.map((c) => ({ name: tidyName(c[0]), E: plus(c[1]), G: plus(c[2]), g: num(c[3], 0, 1e3), t: num(c[4], 0, 1e3), A: plus(c[5]), I: plus(c[6]), I2: plus(c[7]), J: plus(c[8]), As: plus(c[9]), As2: plus(c[10]), h: plus(c[11]), b: plus(c[12]), form: [FORMS[whole(c[13], 4)], ...few(c.slice(14), 2).map(plus)] })), cases: cases.map((c) => ({ name: tidyName(c[0]), self: num(c[1], -100, 100) })), combos: combos.map((k) => ({ name: tidyName(k[0]), f: cases.map((_, i) => num(k[i + 1], -100, 100)) })) };
      s.nodes = nodes.map((n) => { const h = whole(n[3], 64); return newNode(num(n[0]), num(n[1]), num(n[2]), { hold: zero().map((_, i) => (h >> i) & 1), angle: num(n[4], -360, 360), hinge: !!n[5], loads: Object.fromEntries(few(n.slice(6), 30).map((l) => [whole(l[0], cases.length), full(l.slice(1))])) }); });
      s.bars = bars.map((b) => ({ a: whole(b[0], nodes.length), b: whole(b[1], nodes.length), hingeA: !!(b[2] & 1), hingeB: !!(b[2] & 2), ...(b[2] & 4 ? { road: true } : {}), sec: whole(b[3], sections.length), beta: num(b[4], -360, 360), loads: few(b.slice(5), 60).map((l) => { const kind = KIND[whole(l[0], 4)], c = whole(l[1], cases.length); return kind === 'line' ? { kind, c, dir: DIRS3[whole(l[2], 6)], q1: num(l[3]), q2: num(l[4]) } : kind === 'point' ? { kind, c, dir: DIRS3[whole(l[2], 6)], p: num(l[3]), at: num(l[4], 0, 1) } : kind === 'heat' ? { kind, c, mean: num(l[3], -2e3, 2e3), diff: num(l[4], -2e3, 2e3) } : { kind, c, axis: AXES[whole(l[2], 3)], m: num(l[3]), at: num(l[4], 0, 1) }; }) }));
      for (const q of few(soft, 800)) { const n = s.nodes[whole(q[0], nodes.length)]; n.spring = full(q[1], 0, 1e12); n.give = Object.fromEntries(few(q.slice(2), 30).map((l) => [whole(l[0], cases.length), full(l.slice(1))])); } s.train = few(train, 200, 1).map((a) => [num(a[0], 0, 1e4), num(a[1])]);
      if (dim === 2 && !flat2(s)) return null; if (s.bars.some((b) => length(s, b) < 1e-3)) return null; clean(s); return s;
    } catch { return null; }
  }
  const toText = (s) => JSON.stringify(flat(s)), fromText = (t) => { try { return t.length < 4e6 ? read(JSON.parse(t)) : null; } catch { return null; } };
  const pack = (s) => { const b = new TextEncoder().encode(toText(s)); let t = ''; for (const x of b) t += String.fromCharCode(x); return btoa(t).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unpack = (t) => { try { return fromText(new TextDecoder().decode(Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)))); } catch { return null; } };

  // ---- ready-made models ----
  const line = (q, dir = 'down', c = 0) => ({ kind: 'line', dir, c, q1: q, q2: q }), force = (p, at, c = 0) => ({ kind: 'point', dir: 'down', p, at, c });
  const HOLD = { free: [0, 0, 0, 0, 0, 0], pin: [1, 1, 0, 0, 0, 0], roller: [0, 1, 0, 0, 0, 0], fixed: [1, 1, 0, 0, 0, 1], ball: [1, 1, 1, 0, 0, 0], clamp: [1, 1, 1, 1, 1, 1] };
  function make(dim, nodes, bars, sections = ['IPE 300'], cases = ['G'], combos = []) {
    const s = blank('G', dim); s.sections = sections.map((n) => profile(n)); s.cases = cases.map((name) => ({ name, self: 0 })); s.combos = combos.map(([name, ...f]) => ({ name, f }));
    s.nodes = nodes.map(([p, support = 'free', more]) => newNode(p[0], p[1], p[2] || 0, { hold: HOLD[support].slice(), ...more })); s.bars = bars.map(([a, b, loads = [], sec = 0, more]) => newBar(a, b, sec, { loads, ...more })); return s;
  }
  const H = { hinge: true }, at = (fx, fy, c = 0, fz = 0) => ({ loads: { [c]: [fx, fy, fz, 0, 0, 0] } });
  // text: names of the cases in the language of the page
  const T0 = { dead: 'Permanente', live: 'Uso', wind: 'Viento', all: 'Cargas' }, mixes = (t, list) => list.map((f) => [f.map((v, i) => v && `${v.toFixed(2).replace('.', t.point || '.')} ${'GQW'[i]}`).filter(Boolean).join(' + '), ...f]), USUAL = [[1.35, 1.5, 0], [1.35, 1.5, 0.9], [1.35, 1.05, 1.5], [1, 0, 1.5]];
  const TEMPLATES = {
    beam: { ask: { n: 3, l: 5, q: 10 }, make: ({ n, l, q }, t = T0) => make(2, Array.from({ length: n + 1 }, (_, i) => [[i * l, 0], i ? 'roller' : 'pin']), Array.from({ length: n }, (_, i) => [i, i + 1, [line(q)]]), ['IPE 300'], [t.all]) },
    frame: { ask: { n: 2, f: 3, l: 5, h: 3 }, make: ({ n, f, l, h }, t = T0) => { const N = [], B = [], id = (i, j) => j * (n + 1) + i; for (let j = 0; j <= f; j++) for (let i = 0; i <= n; i++) N.push([[i * l, j * h], j ? 'free' : 'fixed', j && !i ? at(j === f ? 8 : 15, 0, 2) : {}]); for (let j = 0; j < f; j++) for (let i = 0; i <= n; i++) B.push([id(i, j), id(i, j + 1), [], 1]); for (let j = 1; j <= f; j++) for (let i = 0; i < n; i++) B.push([id(i, j), id(i + 1, j), [line(20), line(j === f ? 5 : 10, 'down', 1)], 0]); const s = make(2, N, B, ['IPE 300', 'HEB 200'], [t.dead, t.live, t.wind], mixes(t, USUAL)); s.cases[0].self = 1; return s; } },
    truss: { ask: { n: 6, l: 2, h: 2.5, p: 20 }, make: ({ n, l, h, p }, t = T0) => { const N = [], B = []; for (let i = 0; i <= n; i++) N.push([[i * l, 0], i ? (i === n ? 'roller' : 'free') : 'pin', { ...H, ...(i && i < n ? at(0, -p) : {}) }]); for (let i = 1; i < n; i++) N.push([[i * l, h], 'free', H]); const up = (i) => n + i; for (let i = 0; i < n; i++) B.push([i, i + 1]); for (let i = 1; i < n; i++) { B.push([i, up(i)]); if (i < n - 1) B.push([up(i), up(i + 1)]); } B.push([0, up(1)], [n, up(n - 1)]); for (let i = 1; i < n - 1; i++) B.push(i < n / 2 ? [up(i), i + 1] : [i, up(i + 1)]); return make(2, N, B, ['HEA 100'], [t.all]); } },
    building: { dim: 3, ask: { n: 2, k: 1, f: 2, l: 5, w: 5, h: 3 }, make: ({ n, k, f, l, w, h }, t = T0) => { const N = [], B = [], id = (i, j, q) => (j * (k + 1) + q) * (n + 1) + i; for (let j = 0; j <= f; j++) for (let q = 0; q <= k; q++) for (let i = 0; i <= n; i++) N.push([[i * l, j * h, q * w], j ? 'free' : 'clamp', j && !i ? at(j === f ? 8 : 15, 0, 2) : {}]); for (let j = 0; j < f; j++) for (let q = 0; q <= k; q++) for (let i = 0; i <= n; i++) B.push([id(i, j, q), id(i, j + 1, q), [], 1]); for (let j = 1; j <= f; j++) for (let q = 0; q <= k; q++) for (let i = 0; i <= n; i++) { if (i < n) B.push([id(i, j, q), id(i + 1, j, q), [line(15), line(j === f ? 4 : 8, 'down', 1)], 0]); if (q < k) B.push([id(i, j, q), id(i, j, q + 1), [line(4)], 2]); } const s = make(3, N, B, ['IPE 300', 'HEB 200', 'IPE 220'], [t.dead, t.live, t.wind], mixes(t, USUAL)); s.cases[0].self = 1; return s; } },
    tower: { dim: 3, ask: { f: 5, w: 3, h: 2.5, p: 10 }, make: ({ f, w, h, p }, t = T0) => { const N = [], B = [], id = (j, q) => j * 4 + q % 4; for (let j = 0; j <= f; j++) { const r = w / 2 * (1 - 0.6 * j / f); [[-r, -r], [r, -r], [r, r], [-r, r]].forEach(([x, z]) => N.push([[+x.toFixed(4), j * h, +z.toFixed(4)], j ? 'free' : 'ball', { ...H, ...(j === f ? at(p, -p, 0, 0) : {}) }])); } for (let j = 0; j < f; j++) for (let q = 0; q < 4; q++) { B.push([id(j, q), id(j + 1, q), [], 1]); B.push([id(j, q), id(j + 1, q + 1)]); B.push([id(j + 1, q), id(j + 1, q + 1)]); } for (let j = 1; j <= f; j++) B.push([id(j, 0), id(j, 2)]); const s = make(3, N, B, ['L60', 'HEA 100'].map((n) => (Sections.PROFILES[n] ? n : 'IPE 80')), [t.all]); s.sections[0] = { name: 'Ø 60.3 × 4 mm', ...Sections.MATERIALS.steel, ...Sections.tube(60.3, 4) }; s.step = 0.25; return s; } },
  };
  const EXAMPLES = {
    simple: (t = T0) => make(2, [[[0, 0], 'pin'], [[6, 0], 'roller']], [[0, 1, [line(10), force(20, 1 / 3)]]], undefined, [t.all]),
    gerber: (t = T0) => make(2, [[[0, 0], 'pin'], [[5, 0], 'roller'], [[6.5, 0], 'free', H], [[10.5, 0], 'roller']], [[0, 1, [line(12)]], [1, 2, [line(12)]], [2, 3, [line(12), force(15, 0.5)]]], undefined, [t.all]),
    threehinge: (t = T0) => make(2, [[[0, 0], 'pin'], [[0, 4]], [[4, 5], 'free', H], [[8, 4]], [[8, 0], 'pin']], [[0, 1, [line(4, 'right')]], [1, 2, [line(10, 'snow')]], [2, 3, [line(10, 'snow')]], [3, 4]], undefined, [t.all]),
    truss: (t = T0) => TEMPLATES.truss.make(TEMPLATES.truss.ask, t), continuous: (t = T0) => make(2, [[[0, 0], 'pin'], [[5, 0], 'roller'], [[11, 0], 'roller'], [[16, 0], 'roller']], [[0, 1, [line(12)]], [1, 2, [line(12)]], [2, 3, [line(12)]]], undefined, [t.all]),
    portal: (t = T0) => make(2, [[[0, 0], 'fixed'], [[0, 4]], [[6, 4]], [[6, 0], 'fixed']], [[0, 1, [line(5, 'right')], 1], [1, 2, [line(18)]], [2, 3, [], 1]], ['IPE 300', 'HEB 200'], [t.all]),
    braced: (t = T0) => make(2, [[[0, 0], 'pin', H], [[4, 0], 'pin', H], [[4, 3], 'free', H], [[0, 3], 'free', { ...H, ...at(30, 0) }]], [[0, 3], [3, 2, [], 1], [2, 1], [0, 2, [], 1], [3, 1, [], 1]], ['HEB 200', 'IPE 200'], [t.all]),
    building: (t = T0) => TEMPLATES.frame.make(TEMPLATES.frame.ask, t),
    bridge: (t = T0) => { const s = make(2, [[[0, 8], 'roller'], [[15, 8]], [[35, 8]], [[50, 8], 'roller'], [[15, 0], 'fixed'], [[35, 0], 'fixed']], [[0, 1, [line(12)]], [1, 2, [line(12)]], [2, 3, [line(12)]], [4, 1, [], 1], [5, 2, [], 1]], ['HEB 600', 'HEB 400'], [t.dead]); s.bars.slice(0, 3).forEach((b) => { b.road = true; }); s.step = 1; s.train = TRAINS.coaches.map((a) => a.slice()); return s; },
    mechanism: (t = T0) => make(2, [[[0, 0], 'pin'], [[0, 4], 'free', { ...H, ...at(10, 0) }], [[6, 4], 'free', H], [[6, 0], 'pin']], [[0, 1, [], 1], [1, 2, [line(10)]], [2, 3, [], 1]], ['IPE 300', 'HEB 200'], [t.all]),
    corner: (t = T0) => { const s = make(3, [[[0, 0, 0], 'clamp'], [[3, 0, 0]], [[3, 0, 2], 'free', at(0, -10)]], [[0, 1, [line(4)]], [1, 2, [line(4)]]], ['IPE 300'], [t.all]); s.sections[0] = { name: '200 × 200 × 8 mm', ...Sections.MATERIALS.steel, ...Sections.box(200, 200, 8) }; return s; },
    block: (t = T0) => TEMPLATES.building.make(TEMPLATES.building.ask, t), tower: (t = T0) => TEMPLATES.tower.make(TEMPLATES.tower.ask, t),
    bridge3: (t = T0) => { const N = [], B = [], xs = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45], id = (i, k) => i * 2 + k; xs.forEach((x, i) => [0, 5].forEach((z) => N.push([[x, 8, z], i === 0 || i === 9 ? 'roller' : 'free']))); xs.forEach((_, i) => { B.push([id(i, 0), id(i, 1), [], 1]); if (i < 9) { B.push([id(i, 0), id(i + 1, 0), [line(8)], 0], [id(i, 1), id(i + 1, 1), [line(8)], 0]); if (i % 2) B.push([id(i, 0), id(i + 1, 1), [], 2]); else B.push([id(i, 1), id(i + 1, 0), [], 2]); } }); for (const i of [3, 6]) for (const k of [0, 1]) { N.push([[xs[i], 0, k * 5], 'clamp']); B.push([N.length - 1, id(i, k), [], 3]); } const s = make(3, N, B, ['HEB 600', 'IPE 300', 'HEA 100', 'HEB 400'], [t.dead]); s.bars.forEach((b) => { if (b.sec === 0 && s.nodes[b.a].z === 0) b.road = true; }); s.step = 1; s.train = TRAINS.coaches.map((a) => a.slice()); return s; },
  };
  root.Edit = { TRAINS, DIRS, DIRS3, COMPS, EXAMPLES, TEMPLATES, blank, profile, newBar, newNode, tidyName, weight, factors, loaded, options, split, joint, link, clean, remove, settle, repeat, removeCase, removeSection, setLoad, toSpace, toPlane, flat2, length, nodeAt, toText, fromText, pack, unpack };
})(typeof module === 'object' && module.exports ? module.exports : window);
