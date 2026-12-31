// Puts everything into one index.html that works by double-clicking it. Run: node scripts/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { manual } from './manual.mjs';
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const parts = { '/*style.css*/': read('src/style.css'), '/*scripts*/': ['core', 'sections', 'concrete', 'edit', 'checks', 'moving', 'modes', 'second', 'quake', 'dxf', 'words', 'icons', 'draw', 'draw3', 'solid', 'concreteview', 'solution', 'manual', 'app'].map((n) => (n === 'manual' ? `window.Manual = ${JSON.stringify({ es: manual(read('docs/manual.es.md')), en: manual(read('docs/manual.en.md')) }).replace(/<\//g, '<\\/')};` : read(`src/${n}.js`))).join('\n') };
let html = read('src/index.html');
for (const [mark, text] of Object.entries(parts)) { if (/<\/(script|style)/i.test(text)) throw new Error(`closing tag inside ${mark}`); html = html.replace(mark, () => text); }
html = html.replace('<head>', '<head>\n<!-- Tsuriai, MIT licence. This file is built from src/. -->');
writeFileSync(new URL('../index.html', import.meta.url), html);
console.log(`index.html, ${Math.round(html.length / 1024)} KB`);
const { write } = await import('./exercises.mjs'); console.log(`${write()} addresses in the site`);
