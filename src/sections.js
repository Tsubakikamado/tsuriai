// Sections and materials. The rolled profiles are kept as their dimensions; area and inertia are worked out from them, fillets included.
(function (root) {
  'use strict';
  // name: depth, width, web, flange, fillet radius (mm)
  const ROLLED = {
    IPE: '80:80,46,3.8,5.2,5;100:100,55,4.1,5.7,7;120:120,64,4.4,6.3,7;140:140,73,4.7,6.9,7;160:160,82,5,7.4,9;180:180,91,5.3,8,9;200:200,100,5.6,8.5,12;220:220,110,5.9,9.2,12;240:240,120,6.2,9.8,15;270:270,135,6.6,10.2,15;300:300,150,7.1,10.7,15;330:330,160,7.5,11.5,18;360:360,170,8,12.7,18;400:400,180,8.6,13.5,21;450:450,190,9.4,14.6,21;500:500,200,10.2,16,21;550:550,210,11.1,17.2,24;600:600,220,12,19,24',
    HEA: '100:96,100,5,8,12;120:114,120,5,8,12;140:133,140,5.5,8.5,12;160:152,160,6,9,15;180:171,180,6,9.5,15;200:190,200,6.5,10,18;220:210,220,7,11,18;240:230,240,7.5,12,21;260:250,260,7.5,12.5,24;280:270,280,8,13,24;300:290,300,8.5,14,27;320:310,300,9,15.5,27;340:330,300,9.5,16.5,27;360:350,300,10,17.5,27;400:390,300,11,19,27;450:440,300,11.5,21,27;500:490,300,12,23,27;550:540,300,12.5,24,27;600:590,300,13,25,27',
    HEB: '100:100,100,6,10,12;120:120,120,6.5,11,12;140:140,140,7,12,12;160:160,160,8,13,15;180:180,180,8.5,14,15;200:200,200,9,15,18;220:220,220,9.5,16,18;240:240,240,10,17,21;260:260,260,10,17.5,24;280:280,280,10.5,18,24;300:300,300,11,19,27;320:320,300,11.5,20.5,27;340:340,300,12,21.5,27;360:360,300,12.5,22.5,27;400:400,300,13.5,24,27;450:450,300,14,26,27;500:500,300,14.5,28,27;550:550,300,15,29,27;600:600,300,15.5,30,27',
  };
  const keep = (v) => +v.toPrecision(4);
  function rolled(h, b, w, f, r) { // cm² and cm⁴
    const q = r * r * (1 - Math.PI / 4), own = r ** 4 * (1 - 5 * Math.PI / 16) - q * (r * (10 - 3 * Math.PI) / (12 - 3 * Math.PI)) ** 2, y = h / 2 - f - r * (10 - 3 * Math.PI) / (12 - 3 * Math.PI); // each fillet: area, inertia about its centre, distance to the axis
    return { A: keep((2 * b * f + (h - 2 * f) * w + 4 * q) / 100), I: keep((b * h ** 3 / 12 - (b - w) * (h - 2 * f) ** 3 / 12 + 4 * (own + q * y * y)) / 1e4) };
  }
  // What bending the other way, twisting and shear need. Shear areas come from equating the work of the real shear flow (Jourawski) with that of an even one.
  const sum = (f, a, b, n = 200) => { let t = 0; const h = (b - a) / n; for (let i = 0; i <= n; i++) t += f(a + h * i) * (i === 0 || i === n ? 1 : i % 2 ? 4 : 2); return t * h / 3; };
  function deeper(h, b, w, f, r) {
    const a = h / 2, c = a - f, I = (b * h ** 3 - (b - w) * (2 * c) ** 3) / 12, As = I * I / 2 / (sum((y) => (b / 2 * (a * a - y * y)) ** 2 / b, c, a) + sum((y) => (b * f * (h - f) / 2 + w / 2 * (c * c - y * y)) ** 2 / w, 0, c)), I0 = (2 * f * b ** 3 + (h - 2 * f) * w ** 3) / 12, As2 = I0 * I0 / 2 / (sum((x) => (f * (b * b / 4 - x * x)) ** 2 / (2 * f), w / 2, b / 2) + sum((x) => (f * (b * b / 4 - x * x) + (h - 2 * f) / 2 * (w * w / 4 - x * x)) ** 2 / h, 0, w / 2));
    const q = r * r * (1 - Math.PI / 4), I2 = I0 + 4 * (r ** 4 * (1 - 5 * Math.PI / 16) - q * (r * (10 - 3 * Math.PI) / (12 - 3 * Math.PI)) ** 2 + q * (w / 2 + r * (10 - 3 * Math.PI) / (12 - 3 * Math.PI)) ** 2), D = ((r + w / 2) ** 2 + (r + f) ** 2 - r * r) / (2 * r + f), J = 2 / 3 * (b - 0.63 * f) * f ** 3 + (h - 2 * f) * w ** 3 / 3 + 2 * (w / f) * (0.145 + 0.1 * r / f) * D ** 4;
    return { I2: keep(I2 / 1e4), J: keep(J / 1e4), As: keep(As / 100), As2: keep(As2 / 100), h: h / 10, b: b / 10, form: ['I', keep(w / 10), keep(f / 10)] };
  }
  const PROFILES = {}; for (const [k, t] of Object.entries(ROLLED)) for (const p of t.split(';')) { const [n, d] = p.split(':'), v = d.split(',').map(Number); PROFILES[`${k} ${n}`] = { ...rolled(...v), ...deeper(...v) }; }
  const rectangle = (b, h) => { const [m, M] = b < h ? [b, h] : [h, b]; return { A: keep(b * h), I: keep(b * h ** 3 / 12), I2: keep(h * b ** 3 / 12), J: keep(M * m ** 3 * (1 / 3 - 0.21 * m / M * (1 - m ** 4 / 12 / M ** 4))), As: keep(b * h * 5 / 6), As2: keep(b * h * 5 / 6), h, b, form: ['R'] }; }; // cm
  const tube = (d, t) => { const e = d - 2 * t, A = Math.PI * (d * d - e * e) / 400, I = Math.PI * (d ** 4 - e ** 4) / 64 / 1e4, q = (1 + (e / d) ** 2) ** 2, k = 6 * q / (7 * q + 20 * (e / d) ** 2); return { A: keep(A), I: keep(I), I2: keep(I), J: keep(2 * I), As: keep(k * A), As2: keep(k * A), h: d / 10, b: d / 10, form: ['O', t / 10] }; }; // mm; shear area after Cowper
  const box = (h, b, t) => { const H = h - 2 * t, B = b - 2 * t, I = (b * h ** 3 - B * H ** 3) / 12, I2 = (h * b ** 3 - H * B ** 3) / 12, hm = h - t, bm = b - t, side = (h1, b1, I1) => { const c = h1 / 2 - t, a = h1 / 2; return I1 * I1 / 2 / (sum((y) => (b1 / 2 * (a * a - y * y)) ** 2 / b1, c, a) + sum((y) => (b1 * t * (h1 - t) / 2 + t * (c * c - y * y)) ** 2 / (2 * t), 0, c)); }; return { A: keep((b * h - B * H) / 100), I: keep(I / 1e4), I2: keep(I2 / 1e4), J: keep(2 * t * (hm * bm) ** 2 / (hm + bm) / 1e4), As: keep(side(h, b, I) / 100), As2: keep(side(b, h, I2) / 100), h: h / 10, b: b / 10, form: ['B', t / 10] }; }; // mm; twist after Bredt
  const MATERIALS = { steel: { E: 210, G: 81, g: 78.5, t: 12 }, c25: { E: 31, G: 12.9, g: 25, t: 10 }, c30: { E: 33, G: 13.75, g: 25, t: 10 }, c40: { E: 35, G: 14.6, g: 25, t: 10 }, c24: { E: 11, G: 0.69, g: 4.12, t: 5 }, alu: { E: 70, G: 27, g: 27, t: 23 } }; // GPa, kN/m³, millionths per °C
  root.Sections = { PROFILES, MATERIALS, rectangle, tube, box, rolled, shaped: (...v) => ({ ...rolled(...v), ...deeper(...v) }) }; // shaped: an I of any size (mm)
})(typeof module === 'object' && module.exports ? module.exports : window);
