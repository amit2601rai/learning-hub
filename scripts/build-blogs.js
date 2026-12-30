#!/usr/bin/env node
// Builds site/blogs.json from the feeds in site/blogs.txt (RSS 2.0 or Atom; Blogger feeds are paged).
// Posts from the live site's previous blogs.json are kept, so the archive grows even when a feed
// only carries recent posts, and a feed that fails one night doesn't empty its blog.
const fs = require('fs');
const path = require('path');

const SITE = path.join(__dirname, '..', 'site');
const [owner, repo] = (process.env.GITHUB_REPOSITORY || '/').split('/');
const PREV_URL = process.env.PREV_BLOGS_URL || (owner && `https://${owner}.github.io/${repo}/blogs.json`);
const UA = { 'user-agent': 'LearningHub/1.0 (+https://github.com/amit2601rai/learning-hub)', accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, text/html, */*' };
const FIELDS = ['cs', 'maths', 'physics', 'space', 'ai'];

function parseList(txt) {
  const out = [];
  for (const raw of txt.split(/\r?\n/)) {
    const [line0, name = ''] = raw.split(/\s#\s?/);
    const author = (/\bauthor="([^"]+)"/.exec(line0) || [])[1] || null;   // only posts by this author (multi-author blogs)
    const pages = (/\bpages="([^"]+)"/.exec(line0) || [])[1] || null;     // listing pages to crawl for the archive; {n} = 1, 2, …
    const line = line0.replace(/\b(author|pages)="[^"]*"/g, '');
    const field = (/\sfield=(\S+)/.exec(line) || [])[1] || 'cs', max = +(/\smax=(\d+)/.exec(line) || [])[1] || 0;
    const [url, id] = line.trim().split(/\s+/);
    if (!url || url.startsWith('#') || !/^https?:\/\//.test(url)) continue;
    if (!FIELDS.includes(field)) { console.log(`::warning::${id}: unknown field "${field}", skipped`); continue; }
    out.push({ url, field, max, author, pages, id: (id || new URL(url).hostname.split('.')[0]).toLowerCase(), name: name.split(':')[0].trim() || id, about: name.includes(':') ? name.slice(name.indexOf(':') + 1).trim() : '' });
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
    const sum = decode(tag(b, 'description') || tag(b, 'summary') || tag(b, 'content') || tag(b, 'content:encoded')).slice(0, 600);
    return { t, u: (u || '').replace(/^http:\/\//, 'https://'), d, by, s: sum };
  }).filter(x => x.t && x.u);
  return { title: decode(tag(head, 'title')), home: atom ? altLink(head) : decode(tag(head, 'link')), items, total: +decode(tag(head, 'openSearch:totalResults')) || 0 };
}

// A blog's listing page (e.g. planetscale.com/blog?page=3) -> [{ t, u, d, text }] in page order.
// Each post is the stretch of HTML from its first link to the next post's first link, which holds
// its title, byline and date.
const MONTHS = 'January|February|March|April|May|June|July|August|September|October|November|December';
function parseListing(html, pageUrl) {
  const base = new URL(pageUrl);
  const prefix = base.pathname.replace(/\/$/, '');                     // e.g. /blog
  const esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`<a\\b[^>]*href=["']((?:${esc(base.origin)})?${esc(prefix)}/([a-z0-9][a-z0-9-]*))["'][^>]*>([\\s\\S]*?)</a>`, 'gi');
  const seen = new Map();                                                 // slug -> { start, title }
  let m;
  while ((m = re.exec(html))) {
    const slug = m[2], text = decode(m[3]);
    if (/^(page|feed|rss|atom|tag|tags)$/.test(slug)) continue;
    if (!seen.has(slug)) seen.set(slug, { start: m.index, title: '' });
    const e = seen.get(slug);
    if (!e.title && text && text !== '→' && text.length > 2) e.title = text;
  }
  const list = [...seen.entries()].sort((a, b) => a[1].start - b[1].start);
  return list.map(([slug, e], i) => {
    const chunk = html.slice(e.start, i + 1 < list.length ? list[i + 1][1].start : e.start + 4000);
    const text = decode(chunk);
    const dt = (/<time[^>]*datetime=["']([^"']+)["']/i.exec(chunk) || [])[1] || (new RegExp(`(?:${MONTHS}) \\d{1,2}, \\d{4}`).exec(text) || [])[0];
    return { t: e.title || slug.replace(/-/g, ' '), u: `${base.origin}${prefix}/${slug}`, d: Date.parse(dt || '') || 0, text };
  });
}

async function crawlPages(b, log) {
  const out = [];
  for (let n = 1; n <= 60; n++) {
    let html;
    try { html = await get(b.pages.replace('{n}', n)); } catch (e) { if (n > 1) break; throw e; }
    const posts = parseListing(html, b.pages.replace('{n}', n));
    const fresh = posts.filter(p => !out.some(o => o.u === p.u));
    if (!fresh.length) break;                                            // past the last page
    out.push(...fresh);
  }
  log(`${b.id}: ${out.length} posts on the listing pages`);
  return out;
}

async function get(url) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 60000);
  try {
    const r = await fetch(url, { headers: UA, signal: ctl.signal, redirect: 'follow' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.text();
  } finally { clearTimeout(timer); }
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
      if (total && start > total || b.max && items.length >= b.max) break;
    }
    if (total && items.length < total && !(b.max && items.length >= b.max)) log(`::warning::${b.id}: got ${items.length} of ${total} posts`);
  }
  if (b.author) { const who = b.author.toLowerCase(); items = items.filter(i => i.by.some(n => n.toLowerCase().includes(who))); }
  if (b.pages) {
    const who = (b.author || '').toLowerCase();
    for (const p of await crawlPages(b, log)) if (!who || p.text.toLowerCase().includes(who)) if (!items.some(i => i.u === p.u)) items.push({ t: p.t, u: p.u, d: p.d, by: [] });
  }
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
    blogs.push({ id: b.id, f: b.field, name: b.name, about: b.about, home: meta.home || new URL(b.url).origin });
  }
  const per = {}, all = [...posts.values()].sort((a, b) => b.d - a.d).filter(p => { const { max } = list.find(b => b.id === p.b); per[p.b] = (per[p.b] || 0) + 1; return !max || per[p.b] <= max; });
  for (const b of blogs) b.n = all.filter(p => p.b === b.id).length;
  fs.writeFileSync(path.join(SITE, 'blogs.json'), JSON.stringify({ at: Date.now(), blogs, posts: all }));
  log(`Blogs: ${blogs.map(b => `${b.name} ${b.n}`).join(' · ')}`);
}

if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
module.exports = { parseFeed, parseList, parseListing };
