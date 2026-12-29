#!/usr/bin/env node
// Builds the Articles section from the private knowledge-vault checkout.
//
// Only notes you opt in are published (everything else stays private by default):
//   - front matter `publish: true` at the top of a note, or
//   - a path / glob in `publish.txt` at the vault root (`!pattern` excludes; `publish: false` in a note always wins).
// For each published note it writes site/notes/<path>.md (front matter stripped), copies the images it uses,
// and rewrites links: links to other published notes open in the reader; links to anything private
// become plain text, so no private file name or path ends up on the site.
//
// Usage:
//   node scripts/build-articles.js [vaultDir]          build into site/ (default vault dir: ./vault or $VAULT_DIR)
//   node scripts/build-articles.js [vaultDir] --list   only print what would be published
const fs = require('fs');
const path = require('path');
const LN = require('../site/notes.js');

const P = path.posix;
const SITE = path.join(__dirname, '..', 'site');
const OUT = path.join(SITE, 'notes');
const IMG = /\.(png|jpe?g|gif|svg|webp|avif)$/i;

// Top-level vault folder -> track. Anything else needs `track:` in its front matter.
const TRACK_OF = {
  '01-computer-science-and-engineering': 'cs',
  '02-mathematics': 'maths',
  '03-physics': 'physics',
  '04-career-and-personal-growth': 'growth',
  '06-ai-research': 'cs',
  '07-database-research': 'cs',
  'space': 'space',
};
const TRACKS = new Set(['cs', 'physics', 'maths', 'space', 'growth']);

function walk(dir, rel = '', out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.') || e.name === 'node_modules') continue;   // .git, .github, .scripts, .idea, .assets …
    const r = rel ? rel + '/' + e.name : e.name;
    if (e.isDirectory()) walk(path.join(dir, e.name), r, out);
    else if (e.isFile() && /\.(md|html)$/i.test(e.name)) out.push(r);
  }
  return out;
}

function globRe(pat) {
  let re = '';
  for (let i = 0; i < pat.length; i++) {
    const c = pat[i];
    if (c === '*' && pat[i + 1] === '*') { i++; if (pat[i + 1] === '/') { i++; re += '(?:.*/)?'; } else re += '.*'; }
    else if (c === '*') re += '[^/]*';
    else if (c === '?') re += '[^/]';
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp('^' + re + '$');
}

// publish.txt -> [{neg, re}] in file order; the last matching rule wins.
function readRules(vault) {
  const f = path.join(vault, 'publish.txt');
  if (!fs.existsSync(f)) return [];
  const rules = [];
  for (let line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    line = line.replace(/\s+#.*$/, '').trim();
    if (!line || line.startsWith('#')) continue;
    const neg = line.startsWith('!');
    let pat = (neg ? line.slice(1) : line).trim().replace(/^\.?\//, '');
    const isDir = pat.endsWith('/') || (!/[*?]/.test(pat) && fs.existsSync(path.join(vault, pat)) && fs.statSync(path.join(vault, pat)).isDirectory());
    if (isDir) pat = pat.replace(/\/+$/, '') + '/**';
    rules.push({ neg, re: globRe(pat) });
  }
  return rules;
}

function select(vault) {
  const rules = readRules(vault), picked = [];
  for (const rel of walk(vault).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))) {
    const { data } = LN.frontMatter(fs.readFileSync(path.join(vault, rel), 'utf8'));
    let on = false;
    for (const r of rules) if (r.re.test(rel)) on = !r.neg;
    if (data.publish === true) on = true;
    if (data.publish === false) on = false;
    if (on) picked.push(rel);
  }
  return picked;
}

// Resolve a relative link inside the vault. Returns a vault-relative posix path, or null if it leaves the vault.
function resolve(fromRel, url) {
  let u = url;
  try { u = decodeURI(url); } catch {}
  const p = u.startsWith('/') ? P.normalize(u.slice(1)) : P.normalize(P.join(P.dirname(fromRel), u));
  return p.startsWith('..') || p === '.' ? null : p;
}
const isExternal = url => /^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith('//');
const safeSeg = p => p.split('/').map(s => s.replace(/^\./, '_')).join('/');   // .assets -> _assets
const idOf = rel => rel.replace(/\.(md|html)$/i, '');

function rewrite(md, rel, ctx) {
  const target = (url) => {
    const [u, hash] = url.split('#');
    const r = resolve(rel, u);
    if (!r) return null;
    if (/\.html$/i.test(r) && ctx.published.has(r)) return 'notes/' + encodeURI(safeSeg(r)) + (hash ? '#' + hash : '');   // an interactive lesson
    const cands = /\.md$/i.test(r) ? [r] : [r + '.md', P.join(r, 'README.md')];
    for (const c of cands) if (ctx.published.has(c)) return '#read/' + encodeURI(idOf(c)) + (hash ? '@' + hash : '');
    return null;
  };
  const image = (url) => {
    const r = resolve(rel, url.split('#')[0].split('?')[0]);
    if (!r || !IMG.test(r)) return null;
    const src = path.join(ctx.vault, r);
    if (!fs.existsSync(src) || !fs.statSync(src).isFile()) return null;
    const out = safeSeg(r);
    ctx.images.add(r);
    if (!ctx.list) { fs.mkdirSync(path.dirname(path.join(OUT, out)), { recursive: true }); fs.copyFileSync(src, path.join(OUT, out)); }
    return 'notes/' + encodeURI(out);
  };
  const LINK = /(!?)\[((?:[^\[\]\\]|\\.|\[[^\]]*\])*)\]\(\s*(<[^>]*>|[^)\s]+)(\s+(?:"[^"]*"|'[^']*'))?\s*\)/g;
  const REF = /^(\s{0,3}\[[^\]]+\]:\s*)(<[^>]*>|\S+)(.*)$/gm;
  const HTML = /\b(href|src)\s*=\s*(["'])([^"']*)\2/gi;
  return LN.splitCode(md).map(seg => {
    if (seg.code) return seg.s;
    return seg.s
      .replace(LINK, (all, bang, text, url, title) => {
        url = url.replace(/^<|>$/g, '');
        if (isExternal(url) || url.startsWith('#')) return all;
        if (bang) { const s = image(url); return s ? `![${text}](${s}${title || ''})` : (text ? `*${text}*` : ''); }
        const t = target(url);
        if (t) return `[${text}](${t})`;
        ctx.dropped++;
        return text;
      })
      .replace(REF, (all, head, url, tail) => {
        url = url.replace(/^<|>$/g, '');
        if (isExternal(url) || url.startsWith('#')) return all;
        const t = target(url) || (IMG.test(url) && image(url));
        if (!t) ctx.dropped++;
        return head + (t || '#') + tail;
      })
      .replace(HTML, (all, attr, q, url) => {
        if (!url || isExternal(url) || url.startsWith('#')) return all;
        const t = attr.toLowerCase() === 'src' ? image(url) : target(url);
        if (!t) ctx.dropped++;
        return `${attr}=${q}${t || '#'}${q}`;
      });
  }).join('');
}

// First real paragraph, as plain text.
function snippet(body) {
  for (const seg of LN.splitCode(body)) {
    if (seg.code) continue;
    for (const para of seg.s.split(/\n\s*\n/)) {
      const p = para.trim();
      if (!p || /^(#|\||>|-{3,}|\*{3,}|<|!\[|\$\$)/.test(p) || /^[-*+]\s|^\d+\.\s/.test(p) || /table of contents|navigation/i.test(p) || (p.match(/\|/g) || []).length >= 3) continue;
      const t = p.replace(/<[^>]*>/g, '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`>#]/g, '').replace(/\s+/g, ' ').trim();
      if (t.length > 40) return t.length > 220 ? t.slice(0, 217).replace(/\s+\S*$/, '') + '…' : t;
    }
  }
  return '';
}

// Interactive lessons (.html): published as-is, with {{ROOT}} pointing back at the site root so they
// can load the shared engine (site/engine/). Metadata comes from <title> and <meta name="lh-…"> tags.
// Diagrams were drawn in brighter colours than the app now uses. Markup gets the theme's variables, so diagrams follow the
// warm tone too; scripts (canvas simulations) get the same soft colours as fixed values.
const SOFT = { '3fd69a': 'green', '6f9bff': 'blue', '6b95ff': 'blue', '6ea8fe': 'blue', 'f7b042': 'amber', 'ffd166': 'amber', 'ff6b7a': 'coral', 'ff6b6b': 'coral', 'c98bff': 'violet', '4cc9e6': 'cyan', '66d9ef': 'cyan', 'ff6fae': 'pink', 'ff9f5a': 'orange' };
const HUE = Object.fromEntries([...fs.readFileSync(path.join(SITE, 'engine', 'theme.css'), 'utf8').split('html[data-tone=warm]')[0].matchAll(/--h-(\w+):#([0-9a-f]{6})/g)].map(m => [m[1], m[2]]));
const RGB = Object.fromEntries(Object.entries(SOFT).map(([h, n]) => [[0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)).join(','), [0, 2, 4].map(i => parseInt(HUE[n].slice(i, i + 2), 16)).join(',')]));
function soften(html) {
  const rgb = s => s.replace(/rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,/g, (all, r, g, b) => (RGB[[r, g, b].join(',')] ? `rgba(${RGB[[r, g, b].join(',')]},` : all));
  return html.split(/(<script[\s\S]*?<\/script>)/i).map((part, i) => rgb(i % 2
    ? part.replace(/#([0-9a-f]{6})\b/gi, (all, h) => { h = h.toLowerCase(); return SOFT[h] ? '#' + HUE[SOFT[h]] : h === '1b1b1d' ? '#1f1f22' : all; })
    : part.replace(/#([0-9a-f]{6})\b/gi, (all, h) => { h = h.toLowerCase(); return SOFT[h] ? `var(--h-${SOFT[h]})` : h === '1b1b1d' ? 'var(--bg2)' : all; }))).join('');
}
// Every module and path, as declared in the lesson engine: stage, level, prerequisites and position in its path.
const REG = (() => {
  const src = fs.readFileSync(path.join(SITE, 'engine', 'lesson.js'), 'utf8');
  const { COURSE, PATHS } = new Function(src.slice(src.indexOf('  const M = (id'), src.indexOf('  const byId =')) + '\nreturn { COURSE, PATHS };')();
  return { PATHS, mods: COURSE, byId: Object.fromEntries(COURSE.map(m => [m.id, m])) };
})();
// The learning paths the app shows: computer science as declared above; in maths and physics each folder is a path.
function learningPaths(items) {
  const mods = items.filter(x => x.m && REG.byId[x.m]), by = Object.fromEntries(mods.map(x => [x.m, x])), out = [], seen = new Set();
  for (const m of REG.mods) {
    const x = by[m.id]; if (!x) continue;
    const g = x.s === 'cs' ? m.pth : x.a, key = x.s + '/' + g;
    if (!seen.has(key)) { seen.add(key); const [, code, name] = /^([A-Z]{2}-\d+)?(?: · )?(.*)$/.exec(x.al); out.push({ s: x.s, g, t: x.s === 'cs' ? REG.PATHS[g].title : name, ...(x.s !== 'cs' && code ? { code } : {}), m: [] }); }
    out.find(p => p.s === x.s && p.g === g).m.push(m.id);
  }
  const order = Object.keys(REG.PATHS);
  for (const p of out) if (p.s !== 'cs') p.m.sort((a, b) => REG.byId[a].n - REG.byId[b].n);
  // computer science in the order of plan.py; elsewhere the foundations, then the main course, then by course code
  const key = p => p.s + (p.s === 'cs' ? String(order.indexOf(p.g)).padStart(2, '0') : p.g === 'foundations' ? '0' : p.code ? '2' + p.code : '1');
  return out.sort((a, b) => (key(a) < key(b) ? -1 : 1));
}
// Every note has one home: the module it belongs to (cs-plan/notes.json), otherwise the end of a path, chosen by its folder.
const NOTES = JSON.parse(fs.readFileSync(path.join(__dirname, 'cs-plan', 'notes.json'), 'utf8'));
const FOLDERS = [[/^01-[^/]+\/core-concepts\//, 'cs/cf'], [/^01-[^/]+\/ds-and-algo\//, 'cs/da'], [/^01-[^/]+\/low-level-design\//, 'cs/ld'], [/^01-[^/]+\/programming-languages\//, 'cs/pl'], [/^01-[^/]+\/formal-methods\//, 'cs/ds'],
  [/\/database-and-distributed-systems\/(db-|indexing\/)/, 'cs/db'], [/\/database-and-distributed-systems\//, 'cs/ds'], [/^01-/, 'cs/sd'], [/^06-/, 'cs/ai'], [/^07-/, 'cs/db'], [/^02-/, 'maths/logic'], [/^03-/, 'physics/foundations']];
function placeNotes(items, paths) {
  const notes = new Map(items.filter(x => x.k !== 'h').map(x => [x.id, x])), placed = new Set();
  for (const x of items) { const mine = (NOTES.mods[x.m] || []).filter(id => notes.has(id)); if (mine.length) { x.nt = mine; mine.forEach(id => placed.add(id)); } }
  for (const p of NOTES.paths) { const xs = p.x.filter(id => notes.has(id)); if (xs.length) { paths.splice(paths.findIndex(q => q.s === p.s), 0, { ...p, m: [], x: xs }); xs.forEach(id => placed.add(id)); } }
  for (const x of notes.values()) {
    if (placed.has(x.id) || /(^|\/)README$/.test(x.id) && x.id.split('/').length < 3) continue;      // a folder's cover page belongs nowhere; search still finds it
    const own = paths.find(p => p.s === x.s && p.g === x.a), key = own ? own.s + '/' + own.g : (FOLDERS.find(f => f[0].test(x.id)) || [])[1], p = paths.find(p => p.s + '/' + p.g === key) || paths.find(p => p.s === x.s);
    if (p) (p.x = p.x || []).push(x.id);
  }
  return paths;
}
// Pages that no longer exist, and the address in the app that replaced them. Each becomes a tiny page that forwards there.
const MOVED = JSON.parse(fs.readFileSync(path.join(__dirname, 'moved.json'), 'utf8'));
function writeMoved() {
  for (const [from, to] of Object.entries(MOVED)) {
    const f = path.join(OUT, from), url = '../'.repeat(from.split('/').length) + 'index.html' + to;
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, `<!DOCTYPE html><meta charset="utf-8"><title>Moved</title><meta name="robots" content="noindex"><script>location.replace(${JSON.stringify(url)})</script><meta http-equiv="refresh" content="0;url=${url}"><a href="${url}">This page has moved</a>\n`);
  }
}
const stageOf = id => { const m = REG.byId[id], st = m && (REG.PATHS[m.pth].stages || {})[m.stage]; return m ? { ...(st ? { sn: m.stage, st: st[0], ...(st[2] ? { lv: st[2] } : {}) } : {}), ...(m.pre.length ? { pre: m.pre } : {}) } : {}; };
// The open problems: each "### 2.1 Title [named]" in a published open-problems.md, with its Known / Open / First experiment / Where
// lines and the modules that teach its background. The statement is written into those modules; the app lists the titles.
function openProblems(picked, vault) {
  const byFile = Object.fromEntries(REG.mods.map(m => [m.path, m])), out = [];
  for (const rel of picked.filter(p => /(^|\/)open-problems\.md$/.test(p))) {
    const md = LN.frontMatter(fs.readFileSync(path.join(vault, rel), 'utf8')).body; let g = '';
    for (const part of md.split(/\n(?=#{2,3} )/)) {
      const top = /^## (?:\d+ · )?(.+)/.exec(part); if (top) { g = top[1].trim(); continue; }
      const h = /^### ([\d.]+) (.+?) \[(named|reading)\]/.exec(part); if (!h) continue;
      const lines = [...part.matchAll(/^- \*\*(.+?):?\*\*:?\s*(.+)$/gm)].map(m => [m[1], m[2]]);
      const mods = lines.filter(l => /^Learn it here/.test(l[0])).flatMap(l => [...l[1].matchAll(/\]\(([^)]+)\)/g)].map(m => byFile[resolve(rel, m[1])]).filter(Boolean));
      if (!mods.length) throw new Error(`${rel}: ${h[2]} names no module`);
      const p = mods[0].pth;
      out.push({ id: `${p}-${h[1]}`, p, t: h[2], ...(h[3] === 'named' ? { n: 1 } : {}), g, m: mods.map(m => m.id), rel, lines: lines.filter(l => !/^Learn it here/.test(l[0])) });
    }
  }
  return out;
}
const escH = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// the little Markdown the statements use: links, bold, italics, code
const curly = s => s.replace(/(^|[\s(\[])"/g, '$1“').replace(/"/g, '”').replace(/(\w)'(\w)/g, '$1’$2');
const inline = (s, rel) => escH(curly(s)).replace(/\[([^\]]+)\]\(([^)]+)\)/g, (all, t, u) => { if (isExternal(u)) return `<a href="${u}" target="_blank" rel="noopener">${t}</a>`; const r = resolve(rel, u); return r && /\.html$/.test(r) ? `<a href="{{ROOT}}notes/${encodeURI(safeSeg(r))}">${t}</a>` : t; })
  .replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*\s][^*]*)\*/g, '<em>$1</em>');
const statement = x => `<div class="openp" id="open-${x.id.replace('.', '-')}" data-problem="${x.id}" data-title="${escH(x.t)}">
<p class="ol"><i class="dm${x.n ? ' full' : ''}" aria-hidden="true"></i>${x.n ? 'Open problem, named in a paper' : 'Open problem, our reading'}</p>
<h3>${inline(x.t, x.rel)}</h3>
${x.lines.map(([l, s]) => `<p><strong>${escH(l)}${/[.:]$/.test(l) ? '' : '.'}</strong> ${inline(s, x.rel)}</p>`).join('\n')}
</div>
`;
// before "Questions to start on" if the section has that heading, otherwise right under its title
function withProblems(html, xs) {
  if (!xs.length) return html;
  const at = html.search(/<section class="part"[^>]*\bdata-open\b/); if (at < 0) throw new Error('no open-questions section for ' + xs.map(x => x.id));
  const end = html.indexOf('</section>', at), h3 = html.indexOf('<h3>Questions to start on</h3>', at), h2 = html.indexOf('</h2>', at) + 5, i = h3 > 0 && h3 < end ? h3 : h2;
  return html.slice(0, i) + (i === h2 ? '\n' : '') + xs.map(statement).join('') + html.slice(i);
}
function lesson(rel, vault, list, problems = [], notes = {}) {
  let html = fs.readFileSync(path.join(vault, rel), 'utf8');
  const meta = n => { const m = new RegExp(`<meta\\s+name=["']${n}["']\\s+content=(["'])([\\s\\S]*?)\\1`, 'i').exec(html); return m ? m[2] : ''; };
  const parts = rel.split('/');
  const s = (meta('lh-track') || TRACK_OF[parts[0]] || '').toLowerCase();
  if (!TRACKS.has(s)) return null;
  const about = (NOTES.mods[meta('lh-module')] || []).filter(id => notes[id]);
  if (about.length) html = html.replace('<div id="lh-next"></div>', () => `<div id="lh-next" data-notes="${escH(JSON.stringify(about.map(id => [id, notes[id]])))}"></div>`);
  html = withProblems(html, problems.filter(p => p.m.includes(meta('lh-module'))));
  const inner = parts.slice(1, -1);
  const a = meta('lh-area-id') || inner[0] || 'general';
  const al = meta('lh-area') || (inner[0] ? LN.humanize(inner[0]) : 'General');
  const ent = x => x.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  const t = ent(((/<title>([\s\S]*?)<\/title>/i.exec(html) || [])[1] || LN.humanize(parts[parts.length - 1])).trim());
  const out = 'notes/' + safeSeg(rel);
  const root = '../'.repeat(out.split('/').length - 1);
  if (!list) {
    const f = path.join(OUT, safeSeg(rel));
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, soften(html).replace('<script src="{{ROOT}}engine/lesson.js">', '<link rel="icon" href="{{ROOT}}icons/icon.svg" type="image/svg+xml">\n<link rel="icon" href="{{ROOT}}icons/favicon-32.png" sizes="32x32" type="image/png">\n<link rel="apple-touch-icon" href="{{ROOT}}icons/apple-touch-icon.png">\n<script src="{{ROOT}}engine/look.js"></script>$&').replace(/\{\{ROOT\}\}/g, root));
  }
  const text = html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ');
  const g = meta('lh-group');
  // the module's own table of contents, for the app's Contents view and for search
  const sc = [...html.matchAll(/<section class="part" id="([\w-]+)"(?:[^>]*?data-short="([^"]*)")?[^>]*>([\s\S]*?)(?=<section class="part"|<\/main>)/g)].map(m => [m[1], ent(m[2] || ((/<h2[^>]*>([\s\S]*?)<\/h2>/.exec(m[3]) || [])[1] || m[1]).replace(/<[^>]+>/g, '')), ...(/^<section[^>]*\bdata-open\b/.test(m[0]) ? [1] : [])]);
  if (sc.some(x => x[0] === 'problems')) { const i = sc.findIndex(x => x[0] === 'mastery'); if (i >= 0) sc.splice(i, 1); }
  return { id: idOf(rel), f: out, k: 'h', m: meta('lh-module') || undefined, ...stageOf(meta('lh-module')), t, s, a, al: ent(al), ...(g ? { g } : {}), w: (text.match(/\S+/g) || []).length, x: ent(meta('description')), ...(sc.length ? { sc } : {}) };
}

function build(vault, { list = false } = {}) {
  const picked = select(vault);
  const ctx = { vault, list, published: new Set(picked), images: new Set(), dropped: 0 };
  if (!list) { fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true }); }
  const items = [], skipped = [], problems = openProblems(picked, vault), titleOf = (data, body, rel) => { const h1 = /^\s{0,3}#\s+(.+?)\s*#*\s*$/m.exec(body); return String(data.title || (h1 && h1[1].replace(/[*_`]/g, '')) || LN.humanize(path.basename(rel))).replace(/^Category \d+: /, ''); };
  const titles = Object.fromEntries(picked.filter(r => /\.md$/i.test(r)).map(r => { const { data, body } = LN.frontMatter(fs.readFileSync(path.join(vault, r), 'utf8')); return [idOf(r), titleOf(data, body, r)]; }));
  for (const rel of picked) {
    if (/\.html$/i.test(rel)) { const it = lesson(rel, vault, list, problems, titles); it ? items.push(it) : skipped.push(`${rel} (no track)`); continue; }
    const raw = fs.readFileSync(path.join(vault, rel), 'utf8');
    const { data, body } = LN.frontMatter(raw);
    const parts = rel.split('/');
    const s = String(data.track || TRACK_OF[parts[0]] || '').toLowerCase();
    if (!TRACKS.has(s)) { skipped.push(`${rel} (no track: add \`track: cs|physics|maths|space|growth\`)`); continue; }
    const inner = parts.slice(1, -1);                       // folders below the track folder
    const a = data.area ? String(data.area).toLowerCase().replace(/[^a-z0-9]+/g, '-') : (inner[0] || 'general');
    const al = data.area ? String(data.area) : inner[0] ? LN.humanize(inner[0]) : 'General';
    const g = inner.slice(1).map(LN.humanize).join(' › ');
    const t = titles[idOf(rel)];
    const out = rewrite(body, rel, ctx);
    const words = (body.match(/\S+/g) || []).length;
    if (!list) {
      const f = path.join(OUT, safeSeg(rel));
      fs.mkdirSync(path.dirname(f), { recursive: true });
      fs.writeFileSync(f, out);
    }
    items.push({ id: idOf(rel), f: 'notes/' + safeSeg(rel), t, s, a, al, ...(g ? { g } : {}), w: words, x: snippet(body) });
  }
  const lib = { at: Date.now(), paths: placeNotes(items, learningPaths(items)), moved: Object.fromEntries(Object.entries(MOVED).map(([k, v]) => [idOf(k), v])), problems: problems.map(({ rel, lines, ...p }) => p), articles: items };
  if (!list) writeMoved();
  if (!list) fs.writeFileSync(path.join(SITE, 'articles.json'), JSON.stringify(lib));
  return { lib, picked, skipped, images: ctx.images.size, dropped: ctx.dropped };
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const list = args.includes('--list');
  const vault = path.resolve(args.find(a => !a.startsWith('--')) || process.env.VAULT_DIR || 'vault');
  const summary = process.env.GITHUB_STEP_SUMMARY;
  if (!fs.existsSync(vault)) {
    console.log(`No vault at ${vault}: skipping articles (set the VAULT_TOKEN secret to enable them).`);
    if (!list) { fs.rmSync(OUT, { recursive: true, force: true }); fs.writeFileSync(path.join(SITE, 'articles.json'), JSON.stringify({ at: Date.now(), articles: [] })); }
    process.exit(0);
  }
  const r = build(vault, { list });
  const lines = [
    `Articles: ${r.lib.articles.length} published of ${walk(vault).length} notes in the vault; ${r.images} images; ${r.dropped} links to private notes turned into plain text.`,
    ...r.lib.articles.map(a => `  ✓ ${a.id}  [${a.s} › ${a.al}${a.g ? ' › ' + a.g : ''}]`),
    ...r.skipped.map(s => `  ✗ ${s}`),
  ];
  console.log(lines.join('\n'));
  if (summary && !list) fs.appendFileSync(summary, '### Articles\n```\n' + lines.join('\n') + '\n```\n');
}

module.exports = { build, select, rewrite, globRe, REG };
