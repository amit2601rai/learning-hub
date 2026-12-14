#!/usr/bin/env node
// Builds site/blogs.json from the feeds in site/blogs.txt (RSS 2.0 or Atom; Blogger feeds are paged).
// Posts from the live site's previous blogs.json are kept, so the archive grows even when a feed
// only carries recent posts, and a feed that fails one night doesn't empty its blog.
const fs = require('fs');
const path = require('path');

const SITE = path.join(__dirname, '..', 'site');
const [owner, repo] = (process.env.GITHUB_REPOSITORY || '/').split('/');
const PREV_URL = process.env.PREV_BLOGS_URL || (owner && `https://${owner}.github.io/${repo}/blogs.json`);
const UA = { 'user-agent': 'LearningHub/1.0 (+https://github.com/amit2601rai/learning-hub)' };

function parseList(txt) {
  const out = [];
  for (const raw of txt.split(/\r?\n/)) {
    const [line0, name = ''] = raw.split(/\s#\s?/);
    const author = (/\bauthor="([^"]+)"/.exec(line0) || [])[1] || null;   // only posts by this author (multi-author blogs)
    const line = line0.replace(/\bauthor="[^"]*"/, '');
    const [url, id] = line.trim().split(/\s+/);
    if (!url || url.startsWith('#') || !/^https?:\/\//.test(url)) continue;
    out.push({ url, author, id: (id || new URL(url).hostname.split('.')[0]).toLowerCase(), name: name.split(':')[0].trim() || id, about: name.includes(':') ? name.slice(name.indexOf(':') + 1).trim() : '' });
  }
  return out;
}

const decode = s => String(s || '')
  .replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/, '$1')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
  .replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&amp;/g, '&').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
const tag = (xml, name) => { const m = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i').exec(xml); return m ? m[1].trim() : ''; };

// -> { title, home, items: [{ t, u, d }] }
function parseFeed(xml) {
  const atom = /<feed[\s>]/i.test(xml);
  const blocks = xml.match(atom ? /<entry[\s>][\s\S]*?<\/entry>/gi : /<item[\s>][\s\S]*?<\/item>/gi) || [];
  const head = xml.split(atom ? /<entry[\s>]/i : /<item[\s>]/i)[0];
  const altLink = s => { const m = /<link\b[^>]*rel=["']alternate["'][^>]*>/i.exec(s) || /<link\b(?![^>]*rel=)[^>]*href=[^>]*>/i.exec(s); return m ? (/href=["']([^"']+)["']/.exec(m[0]) || [])[1] : ''; };
  const items = blocks.map(b => {
    const t = decode(tag(b, 'title'));
    const u = atom ? altLink(b) : decode(tag(b, 'link')) || decode(tag(b, 'guid'));
    const ds = atom ? tag(b, 'published') || tag(b, 'updated') : tag(b, 'pubDate') || tag(b, 'dc:date');
    const d = Date.parse(decode(ds)) || 0;
    const by = atom ? (b.match(/<author[\s>][\s\S]*?<\/author>/gi) || []).map(a => decode(tag(a, 'name')))
      : [...(b.match(/<dc:creator[\s>][\s\S]*?<\/dc:creator>/gi) || []), ...(b.match(/<author[\s>][\s\S]*?<\/author>/gi) || [])].map(a => decode(a));
    return { t, u: (u || '').replace(/^http:\/\//, 'https://'), d, by };
  }).filter(x => x.t && x.u);
  return { title: decode(tag(head, 'title')), home: atom ? altLink(head) : decode(tag(head, 'link')), items, total: +decode(tag(head, 'openSearch:totalResults')) || 0 };
}

async function get(url) {
  const r = await fetch(url, { headers: UA });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.text();
}

async function fetchBlog(b, log) {
  const first = parseFeed(await get(b.url));
  let items = first.items;
  if (/blogspot\.com|blogger\.com/.test(b.url)) {        // Blogger: page through the whole archive, 150 at a time
    // Blogger may return fewer entries than asked for, so step by what actually came back
    // and stop at openSearch:totalResults (or at an empty page).
    items = [];
    let total = 0;
    for (let start = 1, pages = 0; pages < 200; pages++) {
      const page = parseFeed(await get(`${b.url}${b.url.includes('?') ? '&' : '?'}max-results=150&start-index=${start}`));
      total = page.total || total;
      if (!page.items.length) break;
      items.push(...page.items);
      start += page.items.length;
      if (total && start > total) break;
    }
    if (total && items.length < total) log(`::warning::${b.id}: got ${items.length} of ${total} posts`);
  }
  if (b.author) { const who = b.author.toLowerCase(); items = items.filter(i => i.by.some(n => n.toLowerCase().includes(who))); }
  log(`${b.id}: ${items.length} posts from the feed${b.author ? ` by ${b.author}` : ''}`);
  return { title: first.title, home: first.home, items };
}

async function main() {
  const log = m => console.log(m);
  const list = parseList(fs.readFileSync(path.join(SITE, 'blogs.txt'), 'utf8'));
  let prev = { blogs: [], posts: [] };
  try { if (PREV_URL) { const r = await fetch(PREV_URL, { cache: 'no-store' }); if (r.ok) prev = await r.json(); } } catch {}
  const blogs = [], posts = new Map();
  for (const p of prev.posts || []) if (list.some(b => b.id === p.b)) posts.set(p.u, p);
  for (const b of list) {
    let meta = (prev.blogs || []).find(x => x.id === b.id) || {};
    try {
      const f = await fetchBlog(b, log);
      meta = { home: f.home || meta.home };
      for (const it of f.items) posts.set(it.u, { b: b.id, t: it.t, u: it.u, d: it.d });
    } catch (e) { log(`::warning::${b.id}: feed failed (${e.message}); keeping ${[...posts.values()].filter(p => p.b === b.id).length} posts from the last build`); }
    blogs.push({ id: b.id, name: b.name, about: b.about, home: meta.home || new URL(b.url).origin });
  }
  const all = [...posts.values()].sort((a, b) => b.d - a.d);
  for (const b of blogs) b.n = all.filter(p => p.b === b.id).length;
  fs.writeFileSync(path.join(SITE, 'blogs.json'), JSON.stringify({ at: Date.now(), blogs, posts: all }));
  log(`Blogs: ${blogs.map(b => `${b.name} ${b.n}`).join(' · ')}`);
}

if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
module.exports = { parseFeed, parseList };
