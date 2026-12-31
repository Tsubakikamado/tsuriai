// Reads the lines of a DXF drawing (text format): LINE, LWPOLYLINE and POLYLINE. Anything else is counted and left out.
(function (root) {
  'use strict';
  function read(text) {
    const raw = text.split(/\r\n|\r|\n/), lines = [], left = {}; let i = 0, here = false, item = null, poly = null;
    const done = () => {
      if (!item) return; const { type: t, v } = item, get = (c) => (v.find((p) => p[0] === c) || [0, NaN])[1];
      if (t === 'LINE') lines.push([get(10), get(20), get(11), get(21)]); else if (t === 'LWPOLYLINE') { const P = []; v.forEach(([c, x]) => { if (c === 10) P.push([x, NaN]); else if (c === 20 && P.length) P[P.length - 1][1] = x; }); if (get(70) & 1) P.push(P[0]); for (let k = 0; k + 1 < P.length; k++) lines.push([...P[k], ...P[k + 1]]); }
      else if (t === 'POLYLINE') poly = { closed: get(70) & 1, P: [] }; else if (t === 'VERTEX' && poly) poly.P.push([get(10), get(20)]); else if (t === 'SEQEND' && poly) { const P = poly.P; if (poly.closed) P.push(P[0]); for (let k = 0; k + 1 < P.length; k++) lines.push([...P[k], ...P[k + 1]]); poly = null; } else if (!['VERTEX', 'SEQEND', 'ENDSEC'].includes(t)) left[t] = (left[t] || 0) + 1; item = null;
    };
    for (; i + 1 < raw.length; i += 2) { const code = parseInt(raw[i], 10), v = raw[i + 1].trim(); if (code === 0) { done(); if (v === 'ENDSEC') here = false; if (here) item = { type: v, v: [] }; } else if (code === 2 && v === 'ENTITIES') here = true; else if (item && ((code >= 10 && code < 60) || code === 70)) item.v.push([code, parseFloat(v)]); } done();
    return { lines: lines.filter((l) => l.every(Number.isFinite) && Math.hypot(l[2] - l[0], l[3] - l[1]) > 0), left };
  }
  root.Dxf = { read };
})(typeof module === 'object' && module.exports ? module.exports : window);
