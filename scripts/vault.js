// Small helpers for reading the knowledge-vault, used by build-articles.js.
// Minimal YAML front matter: `key: value` lines between leading --- fences.
function frontMatter(md) {
  const m = /^﻿?---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(md);
  if (!m) return { data: {}, body: md };
  const data = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = /^([A-Za-z_][\w-]*)\s*:\s*(.*)$/.exec(line);
    if (!kv) continue;
    let v = kv[2].trim().replace(/^["']|["']$/g, '');
    if (v === 'true') v = true; else if (v === 'false') v = false;
    data[kv[1].toLowerCase()] = v;
  }
  return { data, body: md.slice(m[0].length) };
}

// "ds-and-algo" -> "DS & Algo"
const UPPER = new Set(['ds', 'db', 'lld', 'hld', 'os', 'ai', 'ml', 'cs', 'api', 'io', 'sql', 'cdc']);
const humanize = seg => String(seg).replace(/^\d+[-_.\s]+/, '').replace(/\.md$/i, '').split(/[-_\s]+/).filter(Boolean)
  .map(w => (w === 'and' ? '&' : UPPER.has(w.toLowerCase()) ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1))).join(' ');

module.exports = { frontMatter, humanize };
