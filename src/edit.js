// The model and the changes to it. Everything works on plain data:
// { step, stiff, sections: [{ name, E, g, A, I, h, t }], cases: [{ name, self }], combos: [{ name, f: [factor of each case] }],
//   nodes: [{ x, y, support, angle, hinge, spring: [along, across, turning], loads: { case: [fx, fy, m] }, give: { case: [along, across (mm), turning (mrad)] } }], bars: [{ a, b, hingeA, hingeB, sec, loads: [{ kind, c, … }] }] }
(function (root) {
  'use strict';
  const { Core, Sections } = root.Core ? root : { ...require('./core.js'), ...require('./sections.js') };
  const DIRS = ['down', 'right', 'across', 'snow'], TINY = 1e-6, tidy = (v) => Math.round(v * 1e9) / 1e9;
  const tidyName = (t, or = '?') => String(t).replace(/[<>&"'`\\\u0000-\u001f]/g, '').trim().slice(0, 40) || or; // names are written into the page, so nothing that could be markup
  const profile = (name, mat = 'steel') => ({ name, ...Sections.MATERIALS[mat], ...Sections.PROFILES[name] });
  // axles: [distance to the first one (m), load (kN)]
  const coach = (x) => [[x + 2.5, 150], [x + 5, 150], [x + 20, 150], [x + 22.5, 150]], fromFirst = (l) => l.map(([x, p]) => [x - l[0][0], p]);
  const TRAINS = { axles: [[0, 250], [1.6, 250], [3.2, 250], [4.8, 250]], one: [[0, 100]], truck: [[0, 60], [3.5, 120], [4.9, 120]], coaches: fromFirst([0, 25, 50, 75].flatMap(coach)) };
  const blank = (caseName = 'G') => ({ title: '', step: 0.5, stiff: false, sections: [profile('IPE 300')], cases: [{ name: caseName, self: 0 }], combos: [], nodes: [], bars: [], train: TRAINS.axles.slice() });
  const newBar = (a, b, sec = 0, more = {}) => ({ a, b, hingeA: false, hingeB: false, sec, loads: [], ...more }), newNode = (x, y, more = {}) => ({ x, y, support: 'free', angle: 0, hinge: false, spring: [0, 0, 0], loads: {}, give: {}, ...more });
  const length = (s, b) => Math.hypot(s.nodes[b.b].x - s.nodes[b.a].x, s.nodes[b.b].y - s.nodes[b.a].y), nodeAt = (s, x, y) => s.nodes.findIndex((n) => Math.hypot(n.x - x, n.y - y) < TINY);
  const weight = (sec) => sec.g * sec.A * 1e-4; // kN/m

  // factors of a result: 'c0' is a load case, 'k0' a combination
  const factors = (s, key) => (key[0] === 'c' ? s.cases.map((_, i) => (i === +key.slice(1) ? 1 : 0)) : s.combos[+key.slice(1)].f);
  // the structure with only the loads of one case or combination, as the solver wants it
  function loaded(s, key) {
    const f = factors(s, key), own = s.cases.reduce((t, c, i) => t + (f[i] || 0) * c.self, 0);
    const nodes = s.nodes.map((n) => { const q = [0, 0, 0]; for (const [c, v] of Object.entries(n.loads)) for (let k = 0; k < 3; k++) q[k] += (f[c] || 0) * v[k]; const give = [0, 0, 0]; for (const [c, v] of Object.entries(n.give)) for (let k = 0; k < 3; k++) give[k] += (f[c] || 0) * v[k] / 1000; return { x: n.x, y: n.y, support: n.support, angle: n.angle, hinge: n.hinge, spring: n.spring, give, fx: q[0], fy: q[1], m: n.hinge ? 0 : q[2] }; });
    const bars = s.bars.map((b) => { const c = s.sections[b.sec], loads = []; for (const l of b.loads) { const k = f[l.c] || 0; if (k) loads.push(l.kind === 'line' ? { ...l, q1: l.q1 * k, q2: l.q2 * k } : l.kind === 'point' ? { ...l, p: l.p * k } : l.kind === 'heat' ? { ...l, mean: l.mean * k, diff: l.diff * k } : { ...l, m: l.m * k }); } if (own) loads.push({ kind: 'line', dir: 'down', q1: weight(c) * own, q2: weight(c) * own, own: true }); return { a: b.a, b: b.b, hingeA: b.hingeA, hingeB: b.hingeB, E: c.E, A: c.A, I: c.I, h: c.h / 100, alpha: c.t * 1e-6, section: c.name, loads }; });
    return { nodes, bars, stiff: s.stiff };
  }

  // cuts a bar at t (0…1), sharing out its loads, and returns the new joint
  function split(s, i, t) {
    const b = s.bars[i], p = s.nodes[b.a], q = s.nodes[b.b]; if (t <= TINY) return b.a; if (t >= 1 - TINY) return b.b;
    const n = s.nodes.push(newNode(tidy(p.x + (q.x - p.x) * t), tidy(p.y + (q.y - p.y) * t))) - 1, one = [], two = [];
    for (const l of b.loads) { if (l.kind === 'line') { const mid = l.q1 + (l.q2 - l.q1) * t; one.push({ ...l, q2: mid }); two.push({ ...l, q1: mid }); } else if (l.kind === 'heat') { one.push({ ...l }); two.push({ ...l }); } else if (l.at <= t) one.push({ ...l, at: l.at / t }); else two.push({ ...l, at: (l.at - t) / (1 - t) }); }
    s.bars.push({ ...b, a: n, hingeA: false, loads: two }); s.bars[i] = { ...b, b: n, hingeB: false, loads: one }; return n;
  }
  // the joint at a point, making one (and cutting the bar it falls on) if needed
  function joint(s, x, y) {
    const n = nodeAt(s, x, y); if (n >= 0) return n;
    for (let i = 0; i < s.bars.length; i++) { const b = s.bars[i], p = s.nodes[b.a], q = s.nodes[b.b], L = length(s, b), t = ((x - p.x) * (q.x - p.x) + (y - p.y) * (q.y - p.y)) / L / L; if (t > 0 && t < 1 && Math.hypot(p.x + (q.x - p.x) * t - x, p.y + (q.y - p.y) * t - y) < 1e-4) return split(s, i, t); }
    return s.nodes.push(newNode(tidy(x), tidy(y))) - 1;
  }
  const linked = (s, a, b) => s.bars.some((r) => (r.a === a && r.b === b) || (r.a === b && r.b === a));
  // joins two points; joints that lie on the way are joined too
  function link(s, from, to, sec = 0) {
    const a = joint(s, ...from), b = joint(s, ...to); if (a === b) { clean(s); return false; }
    const p = s.nodes[a], q = s.nodes[b], L2 = (q.x - p.x) ** 2 + (q.y - p.y) ** 2, on = s.nodes.map((n, i) => ({ i, t: ((n.x - p.x) * (q.x - p.x) + (n.y - p.y) * (q.y - p.y)) / L2, d: Math.abs((n.x - p.x) * (q.y - p.y) - (n.y - p.y) * (q.x - p.x)) / Math.sqrt(L2) })).filter((o) => o.d < 1e-4 && o.t > -TINY && o.t < 1 + TINY).sort((u, v) => u.t - v.t);
    let made = false; for (let k = 0; k + 1 < on.length; k++) if (!linked(s, on[k].i, on[k + 1].i)) { s.bars.push(newBar(on[k].i, on[k + 1].i, sec)); made = true; } return made;
  }
  // forgets joints that hold no bar
  function clean(s) { const used = new Set(s.bars.flatMap((b) => [b.a, b.b])), map = []; let k = 0; s.nodes = s.nodes.filter((_, i) => { map[i] = used.has(i) ? k++ : -1; return used.has(i); }); s.bars.forEach((b) => { b.a = map[b.a]; b.b = map[b.b]; }); return map; }
  function remove(s, nodes, bars) { const n = new Set(nodes), b = new Set(bars); s.bars = s.bars.filter((x, i) => !b.has(i) && !n.has(x.a) && !n.has(x.b)); clean(s); }
  // after moving joint i: if it sits on another one they become the same
  function settle(s, i) {
    const n = s.nodes[i], j = s.nodes.findIndex((o, k) => k !== i && Math.hypot(o.x - n.x, o.y - n.y) < TINY); if (j < 0) return i;
    for (const b of s.bars) { if (b.a === i) b.a = j; if (b.b === i) b.b = j; }
    const o = s.nodes[j]; if (o.support === 'free') { o.support = n.support; o.angle = n.angle; } for (const w of ['loads', 'give']) for (const [c, v] of Object.entries(n[w])) o[w][c] = (o[w][c] || [0, 0, 0]).map((x, k) => x + v[k]); o.spring = o.spring.map((x, k) => x + n.spring[k]);
    const seen = new Set(); s.bars = s.bars.filter((b) => { const k = [b.a, b.b].sort().join(); if (b.a === b.b || seen.has(k)) return false; seen.add(k); return true; }); return clean(s)[j];
  }
  // copies bars with everything on them, n times, each dx, dy further
  function repeat(s, bars, dx, dy, n) {
    let made = 0; for (let k = 1; k <= n; k++) for (const i of bars) { const b = s.bars[i], from = [s.nodes[b.a], s.nodes[b.b]], ends = from.map((o) => { const x = tidy(o.x + dx * k), y = tidy(o.y + dy * k), old = nodeAt(s, x, y); if (old >= 0) return old; const j = joint(s, x, y); Object.assign(s.nodes[j], { support: o.support, angle: o.angle, hinge: o.hinge, spring: o.spring.slice(), loads: JSON.parse(JSON.stringify(o.loads)), give: JSON.parse(JSON.stringify(o.give)) }); return j; }); if (ends[0] === ends[1] || linked(s, ...ends)) continue; s.bars.push({ ...JSON.parse(JSON.stringify(b)), a: ends[0], b: ends[1] }); made++; }
    return made;
  }
  function removeCase(s, i) { if (s.cases.length < 2) return false; const down = (c) => (c > i ? c - 1 : c); s.cases.splice(i, 1); s.combos.forEach((k) => k.f.splice(i, 1)); s.bars.forEach((b) => { b.loads = b.loads.filter((l) => l.c !== i); b.loads.forEach((l) => { l.c = down(l.c); }); }); s.nodes.forEach((n) => { for (const w of ['loads', 'give']) n[w] = Object.fromEntries(Object.entries(n[w]).filter(([c]) => +c !== i).map(([c, v]) => [down(+c), v])); }); return true; }
  function removeSection(s, i) { if (s.sections.length < 2 || s.bars.some((b) => b.sec === i)) return false; s.sections.splice(i, 1); s.bars.forEach((b) => { if (b.sec > i) b.sec--; }); return true; }
  const setLoad = (n, c, k, v, what = 'loads') => { const q = n[what][c] || [0, 0, 0]; q[k] = v; if (q.some(Boolean)) n[what][c] = q; else delete n[what][c]; };

  // ---- to and from text. Used by files and links, so everything is checked on the way in ----
  const SUP = ['free', 'roller', 'pin', 'guide', 'fixed', 'rollx', 'guidex', 'turn'], KIND = ['line', 'point', 'moment', 'heat'], r6 = (v) => +(+v).toFixed(6), r9 = (v) => +(+v).toFixed(9);
  const flat = (s) => ['tsuriai', 3, r6(s.step), s.stiff ? 1 : 0, s.sections.map((c) => [c.name, c.E, c.g, c.A, c.I, c.h, c.t]), s.cases.map((c) => [c.name, c.self]), s.combos.map((k) => [k.name, ...k.f]), s.nodes.map((n) => [r6(n.x), r6(n.y), SUP.indexOf(n.support), r6(n.angle), n.hinge ? 1 : 0, ...Object.entries(n.loads).map(([c, v]) => [+c, ...v.map(r6)])]), s.bars.map((b) => [b.a, b.b, (b.hingeA ? 1 : 0) + (b.hingeB ? 2 : 0), b.sec, ...b.loads.map((l) => (l.kind === 'line' ? [0, l.c, DIRS.indexOf(l.dir), r6(l.q1), r6(l.q2)] : l.kind === 'point' ? [1, l.c, DIRS.indexOf(l.dir), r6(l.p), r9(l.at)] : l.kind === 'heat' ? [3, l.c, 0, r6(l.mean), r6(l.diff)] : [2, l.c, 0, r6(l.m), r9(l.at)]))]), s.title || '', s.nodes.flatMap((n, i) => (n.spring.some(Boolean) || Object.keys(n.give).length ? [[i, ...n.spring.map(r6), ...Object.entries(n.give).map(([c, v]) => [+c, ...v.map(r6)])]] : [])), s.bars.flatMap((b, i) => (b.road ? [i] : [])), s.train.map((a) => a.map(r6))];
  function read(o) {
    try {
      const num = (v, lo = -1e6, hi = 1e6) => { if (typeof v !== 'number' || !(v >= lo && v <= hi)) throw 0; return v; }, whole = (v, n) => { if (!Number.isInteger(v) || v < 0 || v >= n) throw 0; return v; }, few = (l, n, least = 0) => { if (!Array.isArray(l) || l.length > n || l.length < least) throw 0; return l; };
      const [what, version, step, stiff, sections, cases, combos, nodes, bars, title, soft = [], road = [], train] = o; if (what !== 'tsuriai' || (version !== 3 && version !== 2)) return null; few(sections, 60, 1); few(cases, 30, 1); few(combos, 60); few(nodes, 400); few(bars, 600);
      const s = { title: title ? tidyName(title, '') : '', step: num(step, 0.01, 10), stiff: !!stiff, sections: sections.map((c) => ({ name: tidyName(c[0]), E: num(c[1], 1e-3), g: num(c[2], 0, 1e3), A: num(c[3], 1e-3), I: num(c[4], 1e-3, 1e9), h: version === 2 ? (Sections.PROFILES[c[0]] || { h: 30 }).h : num(c[5], 1e-3), t: version === 2 ? (c[1] === 210 ? 12 : 10) : num(c[6], 0, 1e3) })), cases: cases.map((c) => ({ name: tidyName(c[0]), self: num(c[1], -100, 100) })), combos: combos.map((k) => ({ name: tidyName(k[0]), f: cases.map((_, i) => num(k[i + 1], -100, 100)) })) };
      s.nodes = nodes.map((n) => newNode(num(n[0]), num(n[1]), { support: SUP[whole(n[2], 8)], angle: num(n[3], -360, 360), hinge: !!n[4], loads: Object.fromEntries(few(n.slice(5), 30).map((l) => [whole(l[0], cases.length), [num(l[1]), num(l[2]), num(l[3])]])) }));
      s.bars = bars.map((b) => ({ a: whole(b[0], nodes.length), b: whole(b[1], nodes.length), hingeA: !!(b[2] & 1), hingeB: !!(b[2] & 2), sec: whole(b[3], sections.length), loads: few(b.slice(4), 60).map((l) => { const kind = KIND[whole(l[0], 4)], c = whole(l[1], cases.length), dir = DIRS[whole(l[2], 4)]; return kind === 'line' ? { kind, c, dir, q1: num(l[3]), q2: num(l[4]) } : kind === 'point' ? { kind, c, dir, p: num(l[3]), at: num(l[4], 0, 1) } : kind === 'heat' ? { kind, c, mean: num(l[3], -2e3, 2e3), diff: num(l[4], -2e3, 2e3) } : { kind, c, m: num(l[3]), at: num(l[4], 0, 1) }; }) }));
      for (const q of few(soft, 400)) { const n = s.nodes[whole(q[0], nodes.length)]; n.spring = [1, 2, 3].map((k) => num(q[k], 0, 1e12)); n.give = Object.fromEntries(few(q.slice(4), 30).map((l) => [whole(l[0], cases.length), [num(l[1]), num(l[2]), num(l[3])]])); }
      for (const i of few(road, 600)) s.bars[whole(i, bars.length)].road = true; s.train = train ? few(train, 200, 1).map((a) => [num(a[0], 0, 1e4), num(a[1])]) : TRAINS.axles.slice();
      if (s.bars.some((b) => length(s, b) < 1e-3)) return null; clean(s); return s;
    } catch { return null; }
  }
  const toText = (s) => JSON.stringify(flat(s)), fromText = (t) => { try { return t.length < 2e6 ? read(JSON.parse(t)) : null; } catch { return null; } };
  const pack = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(toText(s)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unpack = (t) => { try { return fromText(new TextDecoder().decode(Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)))); } catch { return null; } };

  // ---- ready-made models ----
  const line = (q, dir = 'down', c = 0) => ({ kind: 'line', dir, c, q1: q, q2: q }), force = (p, at, c = 0) => ({ kind: 'point', dir: 'down', p, at, c });
  function make(nodes, bars, sections = ['IPE 300'], cases = ['G'], combos = []) {
    const s = blank(); s.sections = sections.map((n) => profile(n)); s.cases = cases.map((name) => ({ name, self: 0 })); s.combos = combos.map(([name, ...f]) => ({ name, f }));
    s.nodes = nodes.map(([x, y, support = 'free', more]) => newNode(x, y, { support, ...more })); s.bars = bars.map(([a, b, loads = [], sec = 0]) => newBar(a, b, sec, { loads })); return s;
  }
  const H = { hinge: true }, at = (fx, fy, c = 0) => ({ loads: { [c]: [fx, fy, 0] } });
  // text: names of the cases in the language of the page
  const T0 = { dead: 'Permanente', live: 'Uso', wind: 'Viento', all: 'Cargas' };
  const TEMPLATES = {
    beam: { ask: { n: 3, l: 5, q: 10 }, make: ({ n, l, q }, t = T0) => make(Array.from({ length: n + 1 }, (_, i) => [i * l, 0, i ? 'roller' : 'pin']), Array.from({ length: n }, (_, i) => [i, i + 1, [line(q)]]), ['IPE 300'], [t.all]) },
    frame: { ask: { n: 2, f: 3, l: 5, h: 3 }, make: ({ n, f, l, h }, t = T0) => { const N = [], B = [], id = (i, j) => j * (n + 1) + i; for (let j = 0; j <= f; j++) for (let i = 0; i <= n; i++) N.push([i * l, j * h, j ? 'free' : 'fixed', j && !i ? at(j === f ? 8 : 15, 0, 2) : {}]); for (let j = 0; j < f; j++) for (let i = 0; i <= n; i++) B.push([id(i, j), id(i, j + 1), [], 1]); for (let j = 1; j <= f; j++) for (let i = 0; i < n; i++) B.push([id(i, j), id(i + 1, j), [line(20), line(j === f ? 5 : 10, 'down', 1)], 0]); const s = make(N, B, ['IPE 300', 'HEB 200'], [t.dead, t.live, t.wind], [[1.35, 1.5, 0], [1.35, 1.5, 0.9], [1.35, 1.05, 1.5], [1, 0, 1.5]].map((f) => [f.map((v, i) => v && `${v.toFixed(2).replace('.', t.point || '.')} ${'GQW'[i]}`).filter(Boolean).join(' + '), ...f])); s.cases[0].self = 1; return s; } },
    truss: { ask: { n: 6, l: 2, h: 2.5, p: 20 }, make: ({ n, l, h, p }, t = T0) => { const N = [], B = []; for (let i = 0; i <= n; i++) N.push([i * l, 0, i ? (i === n ? 'roller' : 'free') : 'pin', { ...H, ...(i && i < n ? at(0, -p) : {}) }]); for (let i = 1; i < n; i++) N.push([i * l, h, 'free', H]); const up = (i) => n + i; for (let i = 0; i < n; i++) B.push([i, i + 1]); for (let i = 1; i < n; i++) { B.push([i, up(i)]); if (i < n - 1) B.push([up(i), up(i + 1)]); } B.push([0, up(1)], [n, up(n - 1)]); for (let i = 1; i < n - 1; i++) B.push(i < n / 2 ? [up(i), i + 1] : [i, up(i + 1)]); return make(N, B, ['HEA 100'], [t.all]); } },
  };
  const EXAMPLES = {
    simple: (t = T0) => make([[0, 0, 'pin'], [6, 0, 'roller']], [[0, 1, [line(10), force(20, 1 / 3)]]], undefined, [t.all]),
    gerber: (t = T0) => make([[0, 0, 'pin'], [5, 0, 'roller'], [6.5, 0, 'free', H], [10.5, 0, 'roller']], [[0, 1, [line(12)]], [1, 2, [line(12)]], [2, 3, [line(12), force(15, 0.5)]]], undefined, [t.all]),
    threehinge: (t = T0) => make([[0, 0, 'pin'], [0, 4], [4, 5, 'free', H], [8, 4], [8, 0, 'pin']], [[0, 1, [line(4, 'right')]], [1, 2, [line(10, 'snow')]], [2, 3, [line(10, 'snow')]], [3, 4]], undefined, [t.all]),
    truss: (t = T0) => TEMPLATES.truss.make({ n: 6, l: 2, h: 2.5, p: 20 }, t),
    continuous: (t = T0) => make([[0, 0, 'pin'], [5, 0, 'roller'], [11, 0, 'roller'], [16, 0, 'roller']], [[0, 1, [line(12)]], [1, 2, [line(12)]], [2, 3, [line(12)]]], undefined, [t.all]),
    portal: (t = T0) => make([[0, 0, 'fixed'], [0, 4], [6, 4], [6, 0, 'fixed']], [[0, 1, [line(5, 'right')], 1], [1, 2, [line(18)]], [2, 3, [], 1]], ['IPE 300', 'HEB 200'], [t.all]),
    braced: (t = T0) => make([[0, 0, 'pin', H], [4, 0, 'pin', H], [4, 3, 'free', H], [0, 3, 'free', { ...H, ...at(30, 0) }]], [[0, 3], [3, 2, [], 1], [2, 1], [0, 2, [], 1], [3, 1, [], 1]], ['HEB 200', 'IPE 200'], [t.all]),
    building: (t = T0) => TEMPLATES.frame.make({ n: 2, f: 3, l: 5, h: 3 }, t),
    bridge: (t = T0) => { const s = make([[0, 8, 'roller'], [15, 8], [35, 8], [50, 8, 'roller'], [15, 0, 'fixed'], [35, 0, 'fixed']], [[0, 1, [line(12)]], [1, 2, [line(12)]], [2, 3, [line(12)]], [4, 1, [], 1], [5, 2, [], 1]], ['HEB 600', 'HEB 400'], [t.dead]); s.bars.slice(0, 3).forEach((b) => { b.road = true; }); s.step = 1; s.train = TRAINS.coaches.map((a) => a.slice()); return s; },
    mechanism: (t = T0) => make([[0, 0, 'pin'], [0, 4, 'free', { ...H, ...at(10, 0) }], [6, 4, 'free', H], [6, 0, 'pin']], [[0, 1, [], 1], [1, 2, [line(10)]], [2, 3, [], 1]], ['IPE 300', 'HEB 200'], [t.all]),
  };
  const supportFor = (hold) => SUP.find((k) => Core.SUPPORTS[k].every((v, i) => !!v === !!hold[i])); // the name of a way of holding
  root.Edit = { supportFor, TRAINS, DIRS, EXAMPLES, TEMPLATES, blank, profile, newBar, newNode, tidyName, weight, factors, loaded, split, joint, link, clean, remove, settle, repeat, removeCase, removeSection, setLoad, length, nodeAt, toText, fromText, pack, unpack };
})(typeof module === 'object' && module.exports ? module.exports : window);
