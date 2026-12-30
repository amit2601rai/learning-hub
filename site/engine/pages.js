/* Handwritten notepads: where they are kept, their part of the backup file, previews, and PDF.
 * Used by the notepad (pad.js) on module pages and by My list and Settings in the app.
 *
 * A module's notepad is one long paper, 1000 units wide. It is kept in pieces 1400 units tall, so that writing on a long one saves only
 * the piece that changed. This browser's IndexedDB, database 'learning-hub', store 'pages', one record per piece:
 *   {id, mod: 'db09', n: its place from the top (0, 1, …), t: module title, u: its address, lines: 'dots'|'ruled'|'blank',
 *    at: created, up: changed, strokes: [see ink.js; y counts from the top of the piece it begins on]}
 * localStorage 'lh.pads' holds a short summary, {mod: {n: pieces, up: last change}}, so that lists needn't open the pieces.
 */
(function (root) {
  'use strict';
  const TALL = 1400, LINES = ['dots', 'ruled', 'blank'], COLOURS = ['white', 'yellow', 'orange', 'pink', 'green', 'blue', 'violet'];

  // ------------------------------------------------------------- pieces and paper
  // In order, each with a place of its own: pieces of two copies that were brought together follow one another. Pieces from before the
  // notepad was one paper have no place yet; they come in the order they were begun. changed: the place is new.
  function place(l) {
    let last = -1; const o = l.slice().sort((a, b) => (a.n ?? -1) - (b.n ?? -1) || a.at - b.at);
    for (const p of o) { const n = Math.max(p.n ?? 0, last + 1); if (p.n !== n) { p.n = n; p.changed = true; } last = n; } return o;
  }
  const down = (p, dy) => { const q = Float32Array.from(p); for (let i = 1; i < q.length; i += 3) q[i] += dy; return q; };
  const join = l => l.flatMap(p => p.strokes.filter(s => !s.off).map(s => Object.assign({ c: s.c, z: s.z, p: down(s.p, p.n * TALL), n: p.n }, s.h ? { h: 1 } : {})));
  const cut = (strokes, n) => strokes.filter(s => s.n === n && !s.off).map(s => Object.assign({ c: s.c, z: s.z, p: down(s.p, -n * TALL) }, s.h ? { h: 1 } : {}));

  // ------------------------------------------------------------- the backup's form of a piece
  // Points become whole tenths of a paper unit (a page is 1000 wide), each as the step from the one before: a third of the size.
  function pack(p) {
    return { id: p.id, mod: p.mod, n: p.n, t: p.t, u: p.u, lines: p.lines, at: p.at, up: p.up, s: p.strokes.filter(s => !s.off).map(s => { const d = [], last = [0, 0, 0]; for (let i = 0; i < s.p.length; i++) { const v = Math.round(s.p[i] * 10); d.push(v - last[i % 3]); last[i % 3] = v; } return Object.assign({ c: s.c, z: +s.z.toFixed(2), d }, s.h ? { h: 1 } : {}); }) };
  }
  // null if anything about it is wrong: the file may come from anywhere
  function unpack(x) {
    const num = v => typeof v === 'number' && isFinite(v);
    if (!x || !/^[a-z0-9]{6,30}$/i.test(x.id || '') || !/^[a-z]{1,6}\d{1,3}$/.test(x.mod || '') || !num(x.at) || !num(x.up) || !(Number.isInteger(x.n) && x.n >= 0 && x.n < 5000) || !Array.isArray(x.s) || !x.s.length) return null;
    const strokes = [];
    for (const s of x.s) {
      if (!s || !Array.isArray(s.d) || !s.d.length || s.d.length % 3 || !s.d.every(num) || !num(s.z)) return null;
      const p = new Float32Array(s.d.length), last = [0, 0, 0]; for (let i = 0; i < p.length; i++) { last[i % 3] += s.d[i]; p[i] = last[i % 3] / 10; }
      strokes.push(Object.assign({ c: COLOURS.includes(s.c) ? s.c : 'white', z: Math.min(80, Math.max(0.2, s.z)), p }, s.h ? { h: 1 } : {}));
    }
    return { id: x.id, mod: x.mod, n: x.n, t: String(x.t || '').slice(0, 200), u: /^notes\/[\w./-]+\.html$/.test(x.u || '') && !x.u.includes('..') ? x.u : '', lines: LINES.includes(x.lines) ? x.lines : 'dots', at: x.at, up: x.up, strokes };
  }
  function readPages(xs) { if (xs == null) return []; const out = Array.isArray(xs) ? xs.map(unpack) : [null]; if (out.includes(null)) throw new Error('This backup is damaged (notepads).'); return out; }

  // ------------------------------------------------------------- PDF: A4 pages with the ink as lines, not as a picture
  const reach = s => { let a = 1e9, b = -1e9; for (let i = 1; i < s.p.length; i += 3) { a = Math.min(a, s.p[i]); b = Math.max(b, s.p[i]); } return [a - s.z / 2, b + s.z / 2]; };
  // Where the long paper is divided: at most 1400 units each, at a gap in the lowest third if there is one, so that no line of writing is
  // cut in two. Stretches without ink are left out.
  function sheets(on) {
    const r = on.map(reach), end = Math.max(...r.map(x => x[1])), out = []; let y = 0;
    while (y < end) {
      let to = y + TALL; if (end > to) { let t = to, again = true; while (again) { again = false; for (const [a, b] of r) if (a < t && b > t) { t = a; again = true; } } if (t > y + 900) to = t; }
      if (r.some(([a, b]) => b > y && a < to)) out.push([y, to]); y = to;
    }
    return out;
  }
  const RGB = h => [1, 3, 5].map(i => +(parseInt(h.slice(i, i + 2), 16) / 255).toFixed(3)).join(' '), f = v => String(+v.toFixed(1));
  const PRINT = { white: '#1d1d22', yellow: '#97710a', orange: '#b4571a', pink: '#bd3350', green: '#1f7a45', blue: '#1f5fae', violet: '#6a40b4' };      // the inks on white paper
  // look: {bg, dot, rule, ink: name -> colour, mark: name -> colour, sheer}
  function ops(strokes, lines, [y0, y1], look) {
    const o = [`${RGB(look.bg)} rg 0 0 1000 1415 re f 1 J 1 j`], turn = y0 % 200;      // the pattern repeats every 200 units: ink stays on its lines
    if (lines !== 'blank') o.push(`q 1 0 0 1 0 ${f(-turn)} cm ${lines === 'ruled' ? '/Rl' : '/Dt'} Do Q`);
    o.push(`0 0 1000 ${f(y1 - y0)} re W n 1 0 0 1 0 ${f(-y0)} cm`);
    let col = ''; const colour = h => { if (h !== col) { col = h; o.push(RGB(h) + ' RG'); } };
    const at = (s, i) => [s.p[3 * i], s.p[3 * i + 1], s.p[3 * i + 2]], mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const curve = (a, b, c) => `${f(a[0] + 2 / 3 * (b[0] - a[0]))} ${f(a[1] + 2 / 3 * (b[1] - a[1]))} ${f(c[0] + 2 / 3 * (b[0] - c[0]))} ${f(c[1] + 2 / 3 * (b[1] - c[1]))} ${f(c[0])} ${f(c[1])} c`;
    const on = strokes.filter(s => { const [a, b] = reach(s); return b > y0 && a < y1; }), dot = a => `${f(a[0])} ${f(a[1])} m ${(a[0] + 0.02).toFixed(2)} ${f(a[1])} l S`;
    o.push('/Sh gs');                                                      // the highlighter, under the ink
    for (const s of on) {
      if (!s.h) continue; const n = s.p.length / 3; colour(look.mark(s.c)); o.push(f(s.z) + ' w');
      if (n === 1) { o.push(dot(at(s, 0))); continue; }
      let a = at(s, 0); o.push(`${f(a[0])} ${f(a[1])} m`); for (let i = 1; i < n - 1; i++) { const m = mid(at(s, i), at(s, i + 1)); o.push(curve(a, at(s, i), m)); a = m; } const e = at(s, n - 1); o.push(`${f(e[0])} ${f(e[1])} l S`);
    }
    o.push('/Fu gs');
    for (const s of on) {                                                  // the pen: a new piece wherever the width changes
      if (s.h) continue; const n = s.p.length / 3; colour(look.ink(s.c));
      if (n === 1) { o.push(f(at(s, 0)[2]) + ' w ' + dot(at(s, 0))); continue; }
      let w = '', a = at(s, 0); const go = v => { v = f(v); if (v === w) return; o.push(`${w ? 'S ' : ''}${v} w ${f(a[0])} ${f(a[1])} m`); w = v; };
      const b = at(s, 1), m0 = mid(a, b); go((a[2] + b[2]) / 2); o.push(`${f(m0[0])} ${f(m0[1])} l`); a = m0;
      for (let i = 1; i < n - 1; i++) { const p0 = at(s, i - 1), q = at(s, i), r = at(s, i + 1), m = mid(q, r); go((p0[2] + 2 * q[2] + r[2]) / 4); o.push(curve(a, q, m)); a = m; }
      const e = at(s, n - 1); go((at(s, n - 2)[2] + e[2]) / 2); o.push(`${f(e[0])} ${f(e[1])} l S`);
    }
    return o.join('\n');
  }
  async function pdf(title, strokes, lines, look, { rule = 50, dots = 25 } = {}) {
    const on = strokes.filter(s => !s.off), pages = sheets(on);
    const enc = new TextEncoder(), parts = [], at = []; let size = 0;
    const add = b => { if (typeof b === 'string') b = enc.encode(b); parts.push(b); size += b.length; };
    const deflate = async b => { if (typeof CompressionStream === 'undefined') return null; try { return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()); } catch { return null; } };
    const obj = (n, s) => { at[n] = size; add(`${n} 0 obj\n${s}\nendobj\n`); };
    const stream = async (n, dict, text) => { const raw = enc.encode(text), z = await deflate(raw), b = z || raw; at[n] = size; add(`${n} 0 obj\n<<${dict}${z ? '/Filter/FlateDecode' : ''}/Length ${b.length}>>\nstream\n`); add(b); add('\nendstream\nendobj\n'); };
    const K = 0.59528, hex = s => { let h = 'FEFF'; for (let i = 0; i < s.length; i++) h += s.charCodeAt(i).toString(16).padStart(4, '0'); return `<${h.toUpperCase()}>`; }, d = new Date(), z = n => String(n).padStart(2, '0');
    const off = -d.getTimezoneOffset(), zone = `${off < 0 ? '-' : '+'}${z(Math.floor(Math.abs(off) / 60))}'${z(Math.abs(off) % 60)}'`;
    add('%PDF-1.4\n'); add(new Uint8Array([37, 226, 227, 207, 211, 10]));
    const first = 7, N = pages.length;
    obj(1, '<</Type/Catalog/Pages 2 0 R>>');
    obj(2, `<</Type/Pages/Count ${N}/Kids[${pages.map((_, i) => `${first + 2 * i} 0 R`).join(' ')}]>>`);
    obj(3, `<</Title ${hex(title)}/Creator(Learning Hub)/CreationDate(D:${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}${zone})>>`);
    const g = 1000 / dots; let D = `${RGB(look.dot)} RG 2 w 1 J\n`, R = `${RGB(look.rule)} RG 0.9 w\n`;
    for (let y = g; y < 1650; y += g) for (let i = 1; i < dots; i++) D += `${f(i * g)} ${f(y)} m ${(i * g + 0.02).toFixed(2)} ${f(y)} l\n`;
    for (let y = rule; y < 1650; y += rule) R += `0 ${f(y)} m 1000 ${f(y)} l\n`;
    await stream(4, '/Type/XObject/Subtype/Form/BBox[0 0 1000 1650]', D + 'S'); await stream(5, '/Type/XObject/Subtype/Form/BBox[0 0 1000 1650]', R + 'S');
    obj(6, `<</XObject<</Dt 4 0 R/Rl 5 0 R>>/ExtGState<</Sh<</CA ${look.sheer}>>/Fu<</CA 1>>>>>>`);
    for (let i = 0; i < N; i++) {
      obj(first + 2 * i, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.28 841.89]/Resources 6 0 R/Contents ${first + 2 * i + 1} 0 R>>`);
      await stream(first + 2 * i + 1, '', `q ${K} 0 0 -${K} 0 841.89 cm\n${ops(on, lines, pages[i], look)}\nQ`);
    }
    const last = first + 2 * N, from = size;
    add(`xref\n0 ${last}\n0000000000 65535 f \n${Array.from({ length: last - 1 }, (_, i) => String(at[i + 1]).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${last}/Root 1 0 R/Info 3 0 R>>\nstartxref\n${from}\n%%EOF\n`);
    const out = new Uint8Array(size); let o = 0; for (const b of parts) { out.set(b, o); o += b.length; } return out;
  }
  const fileName = t => (t.normalize('NFKD').replace(/&/g, ' and ').replace(/[^\p{L}\p{N} ._-]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 90).trim() || 'Notepad') + ' - notes.pdf';

  const pure = { TALL, place, join, cut, sheets, pack, unpack, readPages, pdf, fileName, PRINT, COLOURS };
  if (typeof module !== 'undefined' && module.exports) { module.exports = pure; return; }
  if (!root.indexedDB) return;
  const SRC = document.currentScript.src;

  // ------------------------------------------------------------- storage
  let dbp = null;
  const db = () => dbp || (dbp = new Promise((ok, no) => {
    const r = indexedDB.open('learning-hub', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('pages', { keyPath: 'id' }).createIndex('mod', 'mod');
    r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); dbp = null; }; r.result.onclose = () => { dbp = null; }; ok(r.result); };
    r.onerror = () => { dbp = null; no(r.error); };
  }));
  const run = (mode, fn) => db().then(d => new Promise((ok, no) => { const t = d.transaction('pages', mode), q = fn(t.objectStore('pages')); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error || (q && q.error)); }));
  const list = mod => run('readonly', s => (mod ? s.index('mod').getAll(mod) : s.getAll())).then(l => l.sort((a, b) => a.at - b.at));
  // pieces without ink are taken out
  const write = l => run('readwrite', s => { for (const p of l) p.strokes.length ? s.put(p) : s.delete(p.id); });

  // The database can't finish a save once you leave the page, so what isn't in it yet goes to localStorage, and from there into the
  // database when the next page of the site opens.
  const LATE = 'lh.pad.late', forget = () => { try { localStorage.removeItem(LATE); } catch {} };
  const keepLate = l => { try { localStorage.setItem(LATE, JSON.stringify(l, (k, v) => (v instanceof Float32Array ? Array.from(v, x => +x.toFixed(2)) : v))); } catch {} };
  async function late() {
    let l; try { l = JSON.parse(localStorage.getItem(LATE)); } catch {} if (!l) return false;
    l = (Array.isArray(l) ? l : [l]).filter(p => p && p.id && Array.isArray(p.strokes)); const had = l.length ? await list(l[0].mod) : [];
    l = l.filter(p => !had.some(x => x.id === p.id && x.up >= p.up)); for (const p of l) for (const s of p.strokes) s.p = Float32Array.from(s.p);
    if (l.length) await write(l); forget(); return true;
  }

  // ------------------------------------------------------------- summary
  const SUM = 'lh.pads', sums = () => { try { return JSON.parse(localStorage.getItem(SUM)); } catch { return null; } }, setSums = o => { try { localStorage.setItem(SUM, JSON.stringify(o)); } catch {} };
  const sumOf = l => ({ n: l.length, up: Math.max(...l.map(p => p.up)) });
  function note(mod, l) { const o = sums() || {}, was = JSON.stringify(o[mod]); if (l.length) o[mod] = sumOf(l); else delete o[mod]; if (JSON.stringify(o[mod]) !== was) setSums(o); }
  async function tally() { const by = {}; for (const p of await list()) (by[p.mod] = by[p.mod] || []).push(p); const o = {}; for (const m in by) o[m] = sumOf(by[m]); setSums(o); return by; }
  // on opening the app: finish a late save, and count once if there is no summary yet
  const ready = late().then(l => (l || !sums() ? tally() : null)).catch(() => null);

  // ------------------------------------------------------------- backup
  const forBackup = async () => { await ready; return (await list()).map(pack).filter(p => p.s.length); };
  // adds pieces that are missing here and replaces older versions; nothing is removed
  async function merge(pages) {
    if (!pages.length) return 0; const mine = new Map((await list()).map(p => [p.id, p.up])), news = pages.filter(p => !(mine.get(p.id) >= p.up));
    if (news.length) await write(news); await tally(); return news.length;
  }

  // ------------------------------------------------------------- colours, previews and files
  const ink = () => (root.INK ? Promise.resolve() : ink.p || (ink.p = new Promise((ok, no) => { const s = document.createElement('script'); s.src = SRC.replace(/pages\.js.*$/, 'ink.js'); s.onload = ok; s.onerror = () => { ink.p = null; no(new Error('offline')); }; document.head.append(s); })));
  const paper = () => { try { return JSON.parse(localStorage.getItem('lh.pad')).paper === 'black' ? 'black' : 'dark'; } catch { return 'dark'; } };
  const mix = (rgba, bg) => { const m = /rgba\((\d+),(\d+),(\d+),([\d.]+)\)/.exec(rgba.replace(/\s/g, '')), b = [1, 3, 5].map(i => parseInt(bg.slice(i, i + 2), 16)); return '#' + b.map((v, i) => Math.round(v + (m[i + 1] - v) * m[4]).toString(16).padStart(2, '0')).join(''); };
  function lookOf(white) {
    if (white) return { bg: '#ffffff', dot: '#c4c4ca', rule: '#d6d6dc', ink: c => PRINT[c] || PRINT.white, mark: c => (c === 'white' ? '#9a9aa2' : INK.INKS[c] || INK.INKS.yellow), sheer: 0.5 };
    const P = INK.PAPERS[paper()]; return { bg: P.bg, dot: mix(P.dot, P.bg), rule: mix(P.rule, P.bg), ink: c => INK.INKS[c] || INK.INKS.white, mark: c => INK.INKS[c] || INK.INKS.white, sheer: INK.SHEER };
  }
  async function file(title, strokes, lines, white) { await ink(); return new File([await pdf(title, strokes, lines, lookOf(white), { rule: INK.RULE, dots: INK.DOTS })], fileName(title), { type: 'application/pdf' }); }
  // a small picture of a piece, from its first ink on
  async function preview(canvas, p) {
    await ink(); const L = lookOf(false), r = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight, k = w * r / 1000, x = canvas.getContext('2d'); if (!w) return;
    canvas.width = w * r; canvas.height = h * r; x.fillStyle = L.bg; x.fillRect(0, 0, canvas.width, canvas.height); x.scale(k, k); x.translate(0, -Math.max(0, Math.min(...p.strokes.map(s => reach(s)[0])) - 40)); x.lineCap = x.lineJoin = 'round';
    for (const mark of [1, 0]) for (const s of p.strokes) { if (s.off || !!s.h !== !!mark) continue; x.globalAlpha = mark ? L.sheer : 1; x.strokeStyle = L.ink(s.c); x.lineWidth = Math.max(mark ? s.z : s.z * 1.1, 1.1 * r / k); x.beginPath(); x.moveTo(s.p[0], s.p[1]); x.lineTo(s.p[0] + 0.01, s.p[1]); for (let i = 3; i < s.p.length; i += 3) x.lineTo(s.p[i], s.p[i + 1]); x.stroke(); }
  }

  root.PAGES = Object.assign({}, pure, { list, write, late, keepLate, forget, sums, note, tally, ready, forBackup, merge, file, preview });
})(typeof globalThis !== 'undefined' ? globalThis : this);
