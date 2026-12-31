// Turns docs/manual.*.md into the pages of the manual inside the program. It knows only what those files use: titles, paragraphs, lists, tables, quotes, bold, code and links. Pictures stay on GitHub.
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = (t) => esc(t).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\((https:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
const cells = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => inline(c.trim()));
export function manual(md) { // → [{ title, html }], one for each ##
  const parts = []; for (const block of md.replace(/\r/g, '').split(/\n{2,}/)) {
    const lines = block.trim().split('\n'), first = lines[0]; if (first.startsWith('## ')) { parts.push({ title: esc(first.slice(3)), html: '' }); continue; } const part = parts[parts.length - 1]; if (!part || !first || first.startsWith('![')) continue; // what comes before the first title is for GitHub
    if (first.startsWith('### ')) part.html += `<h3>${inline(first.slice(4))}</h3>`;
    else if (first.startsWith('> ')) part.html += `<blockquote>${inline(lines.map((l) => l.replace(/^> ?/, '')).join(' '))}</blockquote>`;
    else if (first.startsWith('|')) part.html += `<table><thead><tr>${cells(first).map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${lines.slice(2).map((l) => `<tr>${cells(l).map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    else if (/^(- |\d+\. )/.test(first)) { const tag = first.startsWith('- ') ? 'ul' : 'ol'; part.html += `<${tag}>${lines.map((l) => `<li>${inline(l.replace(/^(- |\d+\. )/, ''))}</li>`).join('')}</${tag}>`; }
    else part.html += `<p>${inline(lines.join(' '))}</p>`;
  } return parts;
}
