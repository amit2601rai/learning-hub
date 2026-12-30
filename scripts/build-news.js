#!/usr/bin/env node
// Builds site/news.json from the feeds in site/news.txt: new papers, launches and research news per stream.
// Items from the live site's previous news.json are kept, so a feed that fails one night keeps its items
// and quiet feeds build up a history; anything older than KEEP_DAYS drops out.
const fs = require('fs');
const path = require('path');
const { parseFeed } = require('./build-blogs.js');

const SITE = path.join(__dirname, '..', 'site');
const [owner, repo] = (process.env.GITHUB_REPOSITORY || '/').split('/');
const PREV_URL = process.env.PREV_NEWS_URL || (owner && `https://${owner}.github.io/${repo}/news.json`);
const UA = { 'user-agent': 'LearningHub/1.0 (+https://github.com/amit2601rai/learning-hub)', accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*' };
const KEEP_DAYS = 60, DEFAULT_MAX = 60, STREAMS = ['cs', 'maths', 'physics', 'space', 'ai'], KINDS = ['paper', 'news', 'launch'];

function parseList(txt) {
  const out = [];
  for (const raw of txt.split(/\r?\n/)) {
    const [line, name = ''] = raw.split(/\s#\s?/);
    const [url, id] = line.trim().split(/\s+/);
    if (!url || url.startsWith('#') || !/^https?:\/\//.test(url)) continue;
    const opt = k => (new RegExp(`\\b${k}=(\\S+)`).exec(line) || [])[1];
    const stream = opt('stream'), kind = opt('kind') || 'news';
    if (!STREAMS.includes(stream)) { console.log(`::warning::${id}: unknown stream "${stream}", skipped`); continue; }
    out.push({ url, id: (id || new URL(url).hostname).toLowerCase(), stream, kind: KINDS.includes(kind) ? kind : 'news', max: +opt('max') || DEFAULT_MAX,
      name: name.split(':')[0].trim() || id, about: name.includes(':') ? name.slice(name.indexOf(':') + 1).trim() : '' });
  }
  return out;
}

// arXiv's feeds carry "arXiv:2412.01234v1 Announce Type: new Abstract: …": keep new submissions only, tidy the text.
function clean(src, it) {
  let s = it.s || '';
  if (/arxiv\.org/.test(src.url)) {
    const type = (/Announce Type:\s*([a-z-]+)/i.exec(s) || [])[1];
    if (type && !/^new$/i.test(type)) return null;
    s = s.replace(/^.*?Abstract:\s*/i, '');
  }
  s = s.replace(/\s*(The post .* appeared first on .*|Continue reading.*|Read more.*)$/i, '').trim();
  if (s.length > 280) s = s.slice(0, 277).replace(/\s+\S*$/, '') + '…';
  const by = (it.by || []).join(', ').split(/,\s*/).filter(Boolean);
  return { t: it.t.replace(/ --+ /g, ' – '), u: it.u, d: it.d, s, a: by.length > 3 ? by.slice(0, 3).join(', ') + ' et al.' : by.join(', ') };
}

async function get(url) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 60000);
  try { const r = await fetch(url, { headers: UA, signal: ctl.signal, redirect: 'follow' }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return await r.text(); }
  finally { clearTimeout(timer); }
}

async function main() {
  const log = m => console.log(m);
  const list = parseList(fs.readFileSync(path.join(SITE, 'news.txt'), 'utf8'));
  let prev = { items: [] };
  try { if (PREV_URL) { const r = await fetch(PREV_URL, { cache: 'no-store' }); if (r.ok) prev = await r.json(); } } catch {}
  const now = Date.now(), cutoff = now - KEEP_DAYS * 864e5;
  const items = new Map();
  for (const it of prev.items || []) if (list.some(s => s.id === it.src)) items.set(it.u, it);
  const firstSeen = new Map((prev.items || []).map(it => [it.u, it.d]));
  const sources = [], ok = [], failed = [];
  await Promise.all(list.map(async src => {
    try {
      const f = parseFeed(await get(src.url));
      let n = 0;
      for (const raw of f.items) {
        const it = clean(src, raw);
        if (!it) continue;
        it.d = it.d || firstSeen.get(it.u) || now;           // undated items: the first build that saw them
        it.src = src.id;
        items.set(it.u, it); n++;
      }
      src.home = f.home || new URL(src.url).origin;
      ok.push(`${src.id} ${n}`);
    } catch (e) { failed.push(`${src.id} (${e.message})`); log(`::warning::${src.id}: feed failed (${e.message}); keeping its items from the last build`); }
  }));
  for (const src of list) sources.push({ id: src.id, name: src.name, about: src.about, stream: src.stream, kind: src.kind, home: src.home || new URL(src.url).origin });
  // newest first; drop old items and cap each source
  const per = new Map();
  const all = [...items.values()].filter(it => it.d >= cutoff && it.d <= now + 864e5).sort((a, b) => b.d - a.d).filter(it => {
    const src = list.find(s => s.id === it.src); const k = (per.get(it.src) || 0) + 1; per.set(it.src, k); return k <= src.max;
  });
  for (const s of sources) s.n = per.has(s.id) ? Math.min(per.get(s.id), list.find(x => x.id === s.id).max) : 0;
  fs.writeFileSync(path.join(SITE, 'news.json'), JSON.stringify({ at: now, sources, items: all }));
  log(`News: ${all.length} items · fetched ${ok.join(', ')}${failed.length ? ` · failed: ${failed.join(', ')}` : ''}`);
}

if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
module.exports = { parseList, clean };
