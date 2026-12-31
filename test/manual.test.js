'use strict';
// The manual names the orders of the program: both languages must have the same parts, and every order in bold that the exercise uses must exist.
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
global.window = global; require('../src/words.js'); const read = (l) => fs.readFileSync(path.join(__dirname, `../docs/manual.${l}.md`), 'utf8');
test('both manuals have the same parts, and their pictures exist', async () => {
  const { manual } = await import('../scripts/manual.mjs'), es = manual(read('es')), en = manual(read('en')), shape = (l) => l.map((c) => (c.html.match(/<(h3|p|li|tr|blockquote)/g) || []).join(' ')); assert.strictEqual(es.length, 15); assert.deepStrictEqual(shape(es), shape(en)); for (const c of [...es, ...en]) assert.ok(!/\*\*|\]\(|undefined/.test(c.html), c.title);
  for (const l of ['es', 'en']) for (const [, f] of read(l).matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)) assert.ok(fs.existsSync(path.join(__dirname, '../docs', f)), f);
});
test('the steps open the right part, and the orders named are the ones on the screen', () => {
  const heads = (l) => [...read(l).matchAll(/^## (.*)$/gm)].map((m) => m[1]); assert.deepStrictEqual([3, 5, 6, 7, 8, 9].map((i) => heads('en')[i]), ['Drawing the model', 'Loads and combinations', 'Analysis', 'Results', 'Concrete and steel', 'Solution and report']);
  for (const [l, W] of [['es', Words.es], ['en', Words.en]]) { const text = read(l); for (const t of [W.make, W.looks.blank, W.tools.bar, W.tools.support, W.supports.pin, W.supports.roller, W.tools.line, W.run2, W.solve, W.repeat, W.space.to3, W.space.join, W.env, W.ui.auto, W.ui.shear, W.ui.stiff, W.second.name, W.second.falls, W.wobble, W.road, W.worst, W.freeze, W.ui.addNew, W.ui.check, W.conc.tabs.slender, W.floors.short, W.steel.fillIn, W.tools.plate, W.tools.press, W.slab.kinds, W.slab.name, W.slab.fill.split(/ (?:de|at) /)[0], W.slab.size.replace(/ \(m\)/, ''), W.slab.of, W.slab.q8.d, W.slab.groups.steel, W.slab.dropAll, W.slab.drop, W.punch.short, ...Object.values(W.punch.states), W.tabs.steel, W.tabs.drift, W.more.C, W.ties.only, W.looks.worded, W.quake.short, W.quake.soil, W.quake.sum, W.quake.mass, W.quake.curve, W.tabs.quake, W.mix.not, W.conc.caseName, W.ui.report, W.share, W.dxf, W.save, W.open]) assert.ok(text.includes(t), `${l}: ${t}`); }
});
