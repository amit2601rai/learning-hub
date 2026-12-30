/* The notepad beside a module: paper to write on with the Apple Pencil (or a mouse) while you read.
 * lesson.js loads this on every module page; the writing itself is ink.js, loaded when the notepad opens.
 *
 * Pages live in this browser's IndexedDB, database 'learning-hub', store 'pages', one record per page:
 *   {id, mod: 'db09', t: module title, u: its address, secs: [{id, t}] the sections you were reading while writing on it,
 *    lines: 'dots'|'ruled'|'blank', at: created, up: changed, strokes: [see ink.js]}
 * A page exists from its first stroke on; one that is left empty is dropped.
 * Choices are in localStorage 'lh.pad': colours, widths, paper, and the notepad's share of the screen.
 */
(function (root) {
  'use strict';
  const SRC = document.currentScript.src;

  // ------------------------------------------------------------- storage
  let dbp = null;
  const db = () => dbp || (dbp = new Promise((ok, no) => {
    const r = indexedDB.open('learning-hub', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('pages', { keyPath: 'id' }).createIndex('mod', 'mod');
    r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); dbp = null; }; r.result.onclose = () => { dbp = null; }; ok(r.result); };
    r.onerror = () => { dbp = null; no(r.error); };
  }));
  const run = (mode, f) => db().then(d => new Promise((ok, no) => { const t = d.transaction('pages', mode), q = f(t.objectStore('pages')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error || q.error); }));
  const PAGES = root.PAGES = {
    list: mod => run('readonly', s => (mod ? s.index('mod').getAll(mod) : s.getAll())).then(l => l.sort((a, b) => a.at - b.at)),
    put: p => run('readwrite', s => s.put(p)), del: id => run('readwrite', s => s.delete(id)),
  };

  const MOD = (document.querySelector('meta[name="lh-module"]') || {}).content, html = document.documentElement, body = document.body, bar = document.querySelector('.lbar');
  if (!MOD || !bar || !root.indexedDB) return;

  // ------------------------------------------------------------- styles
  const st = document.createElement('style'); st.textContent = `
.pd,.lbar .pd-b{display:none}
@media screen and (min-width:560px) and (min-height:500px){
  .lbar .pd-b{display:grid}
  .pad-side{padding-right:var(--padw);--pad:clamp(16px,2.2vw,30px)}.pad-bot{padding-bottom:var(--padh)}
  :is(.pad-side,.pad-bot) .pd{display:flex}
  .pad-side :is(.toc,.tb){right:var(--padw)}
}
html:has(.pad-bot){scroll-padding-bottom:var(--padh)}
.pd-b[aria-expanded=true]{color:var(--ink);background:var(--panel2)}
.pd-b.has::after{content:"";position:absolute;right:8px;top:9px;width:7px;height:7px;border-radius:50%;background:var(--c);box-shadow:0 0 0 2px var(--bg)}.pd-b{position:relative}
.ts li.inked .tr a::after{content:"";flex:none;width:16px;height:16px;margin-left:auto;background:var(--c);-webkit-mask:var(--pen) center/contain no-repeat;mask:var(--pen) center/contain no-repeat}
.pd{position:fixed;z-index:15;right:0;bottom:0;flex-direction:column;background:var(--bg2);color:var(--mute);font:14px/1.4 Inter,system-ui,sans-serif;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;touch-action:manipulation}
.pad-side .pd{top:0;width:var(--padw);border-left:1px solid var(--line2)}
.pad-bot .pd{left:0;height:var(--padh);border-top:1px solid var(--line2)}
.pd button{display:grid;place-items:center;height:44px;min-width:0;padding:0;border:0;border-radius:11px;background:none;color:inherit;font:inherit;cursor:pointer}
.pd button:focus-visible,.pd a:focus-visible,.pd-g:focus-visible{outline:2px solid var(--acc);outline-offset:-2px}
.pd svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;pointer-events:none}
.pd [aria-disabled=true]{opacity:.35;cursor:default}
.pd-t{flex:none;display:flex;flex-wrap:wrap;align-items:center;padding:max(8px,env(safe-area-inset-top)) 10px 6px}
.pad-bot .pd-t{padding-top:10px}
.pd-r{display:flex;align-items:center;gap:2px}.pd-r button{width:44px}.pd-r .gap{width:8px}.pd-e{margin-left:auto}
.pd-r [aria-pressed=true],.pd-w [aria-pressed=true]{background:var(--panel2);color:var(--ink)}
.pd-c{display:flex;order:1;flex:1 0 100%;align-items:center}
@media(min-width:720px){.pad-bot .pd-c{order:0;flex:1 1 0;max-width:470px;margin:0 auto;padding:0 12px}.pad-bot .pd-e{margin:0}}
.pd-c>div{display:flex}.pd-k{flex:7 1 0}.pd-w{flex:3 1 0;max-width:150px;margin-left:auto}.pd-c button{flex:1 1 0;max-width:46px}
.pd-k i{width:22px;height:22px;border-radius:50%;background:var(--k)}.pd-k [aria-pressed=true] i{box-shadow:0 0 0 3px var(--bg2),0 0 0 5px var(--k)}
.pd-w i{display:block;width:20px;border-radius:6px;background:currentColor}
.pd-s{flex:1;min-height:0;overflow:hidden auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;padding:0 10px}
.pd-s>div{min-height:calc(100% + 1px)}
.pd-p{position:relative;width:100%;aspect-ratio:1000/1414;border-radius:10px;overflow:hidden;cursor:crosshair;touch-action:pan-y;box-shadow:0 0 0 1px var(--line)}
.pd-p.n{animation:pd-n .2s ease}.pd-p.p{animation:pd-p .2s ease}
@keyframes pd-n{from{transform:translateX(36px);opacity:0}}@keyframes pd-p{from{transform:translateX(-36px);opacity:0}}
.pd-h{position:absolute;inset:0;z-index:1;display:grid;place-content:start center;justify-items:center;gap:4px;padding:130px 24px 0;text-align:center;color:var(--mute);font-size:15px;pointer-events:none}.pd-h[hidden]{display:none}.pd-h b{color:var(--text);font-weight:600;font-size:16px}
.pd-f{flex:none;display:flex;align-items:center;gap:6px;padding:2px 10px max(4px,env(safe-area-inset-bottom))}
.pd-f button{flex:0 0 44px;width:44px}.pd-f p{flex:1;margin:0;min-width:0;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
.pd-f b{color:var(--text);font-weight:600;margin-right:8px}.pd-f a{display:inline-block;padding:11px 0;color:var(--mute);text-decoration:none}.pd-f .er{color:var(--h-amber)}
.pd-m{position:absolute;z-index:3;right:10px;top:calc(max(8px,env(safe-area-inset-top)) + 46px);width:272px;padding:14px;border-radius:16px;background:var(--panel2);box-shadow:0 14px 44px rgba(0,0,0,.5),0 0 0 1px var(--line2)}
.pd-m[hidden]{display:none}.pd-m small{display:block;margin:0 2px 6px;font-size:13px}.pd-m .seg{display:flex;gap:2px;margin-bottom:14px;padding:3px;border-radius:12px;background:var(--bg)}.pd-m .seg button{flex:1;height:40px;border-radius:9px;color:var(--mute);font-weight:500}.pd-m .seg [aria-pressed=true]{background:var(--panel2);color:var(--ink)}
.pd-m .del{width:100%;border-radius:12px;color:var(--h-coral);font-weight:600}
.pd-g{position:absolute;z-index:2;touch-action:none}.pd-g::after{content:"";position:absolute;border-radius:3px;background:var(--dim)}
.pad-side .pd-g{left:-15px;top:0;bottom:0;width:28px;cursor:col-resize}.pad-side .pd-g::after{left:12px;top:calc(50% - 26px);width:5px;height:52px}
.pad-bot .pd-g{top:-14px;left:0;right:0;height:26px;cursor:row-resize}.pad-bot .pd-g::after{top:12px;left:calc(50% - 26px);width:52px;height:5px}
.pd-g:hover::after,.pd.drag .pd-g::after{background:var(--ink)}
@media(hover:hover){.pd button:hover,.pd-f a:hover{color:var(--ink)}}
@media(prefers-reduced-motion:reduce){.pd-p.n,.pd-p.p{animation:none}}
@media print{body{padding:0!important}}`;
  document.head.append(st);
  const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`, PEN = 'm4.5 19.5 1-4.5L16 4.5 19.5 8 9 18.500zM13.5 7 17 10.5';
  const I = {
    pad: svg('<path d="M12.5 4.500H6A1.5 1.5 0 0 0 4.5 6v12A1.5 1.5 0 0 0 6 19.500h12a1.5 1.5 0 0 0 1.5-1.500v-6.500M10 14l.700-3L18 3.7 20.3 6 13 13.300z"/>'),
    pen: svg(`<path d="${PEN}"/>`), mark: svg('<path d="m9 11.5 7.5-7.5 4 4-7.5 7.500M9 11.500l4 4M9 11.500l-2 4.5 1.5 1.5 4.5-2M7 16l-3.5 3.500H7l1.5-2"/>'), eraser: svg('<path d="m8.5 19.5-4.5-4.500L14 5l5.5 5.5-9 9zM9.5 9.5 15 15M8.5 19.500H20"/>'),
    undo: svg('<path d="M8.5 5 4 9.5 8.5 14M4 9.500h10a5.5 5.5 0 0 1 0 11h-3"/>'), redo: svg('<path d="M15.5 5 20 9.5 15.5 14M20 9.500H10a5.5 5.5 0 0 0 0 11h3"/>'),
    more: svg('<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>'), x: svg('<path d="M6 6l12 12M18 6 6 18"/>'), prev: svg('<path d="m14.5 6-6 6 6 6"/>'), next: svg('<path d="m9.5 6 6 6-6 6"/>'), plus: svg('<path d="M12 5v14M5 12h14"/>'),
  };
  html.style.setProperty('--pen', `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${PEN}"/></svg>`)}")`);

  // ------------------------------------------------------------- choices
  const KEY = 'lh.pad', pref = Object.assign({ ink: 'white', size: 2.4, mark: 'yellow', msize: 20, paper: 'dark', lines: 'dots', w: 0.46, h: 0.5 }, (() => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } })());
  const keepPref = p => { Object.assign(pref, p); try { localStorage.setItem(KEY, JSON.stringify(pref)); } catch {} };
  const OPEN = 'lh.pad.open', wasOpen = () => { try { return sessionStorage.getItem(OPEN) === '1'; } catch { return false; } }, remember = on => { try { on ? sessionStorage.setItem(OPEN, '1') : sessionStorage.removeItem(OPEN); } catch {} };

  // ------------------------------------------------------------- the button in the bar
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'me-b pd-b'; btn.innerHTML = I.pad; btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'pad');
  bar.insertBefore(btn, bar.querySelector('.tbtn')); btn.onclick = () => (isOpen ? close() : open());

  let el = null, isOpen = false, P = null, list = [], page = null, failed = '';
  const $ = s => el.querySelector(s), section = () => (root.LH && LH.section ? LH.section() : null);
  const inked = p => p.strokes.some(s => !s.off);
  const say = (m, a, f) => root.ME && ME.toast(m, a, f);

  function paintMarks() {
    const L = list.filter(inked); btn.classList.toggle('has', L.length > 0); btn.setAttribute('aria-label', 'Notepad' + (L.length ? `, ${L.length} page${L.length > 1 ? 's' : ''}` : ''));
    document.dispatchEvent(new CustomEvent('lh:pages', { detail: new Set(L.flatMap(p => p.secs.map(s => s.id))) }));
  }

  // ------------------------------------------------------------- pages
  let timer = 0, dirty = false, writing = 0;
  const fresh = () => ({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), mod: MOD, t: (((root.LH || {}).COURSE || []).find(m => m.id === MOD) || {}).t || document.title, u: 'notes/' + decodeURIComponent(location.pathname.split('/notes/')[1] || ''), secs: [], lines: pref.lines, at: 0, up: 0, strokes: [] });
  const at = () => list.indexOf(page);                                    // -1: a new page without ink
  function changed(e) {
    page.strokes = P.strokes.slice(); const s = section(), n = P.strokes.length;
    if (!page.at && !n) return;
    if (!page.at) { page.at = Date.now(); list.push(page); }
    if (s && n > seen && !page.secs.some(x => x.id === s.id)) page.secs.push(s);   // more strokes than before: this section was being read
    seen = n; page.up = Date.now(); dirty = true; clearTimeout(timer); timer = setTimeout(save, 250); foot();
  }
  let seen = 0;
  const record = p => Object.assign({}, p, { strokes: p.strokes.filter(s => !s.off).map(s => (s.h ? { c: s.c, z: s.z, p: s.p, h: 1 } : { c: s.c, z: s.z, p: s.p })) });
  async function save() {
    clearTimeout(timer); if (!dirty) return; if (P.busy()) { timer = setTimeout(save, 250); return; }   // never in the middle of a stroke
    dirty = false; const p = record(page); writing++;
    try {
      if (p.strokes.length) { await PAGES.put(p); if (!save.asked && navigator.storage && navigator.storage.persist) { save.asked = 1; navigator.storage.persist().catch(() => {}); } }
      else await PAGES.del(p.id);
      failed = ''; if (!dirty) forget();
    } catch (e) { failed = 'Not saved: ' + (e && e.name === 'QuotaExceededError' ? 'this device has no room left' : 'this browser can’t keep pages here'); }
    writing--; paintMarks(); foot();
  }
  // The database can't finish a save once you leave the page, so what isn't in it yet goes to localStorage, and from there into the
  // database when the next module opens.
  const LATE = 'lh.pad.late', forget = () => { try { localStorage.removeItem(LATE); } catch {} };
  function leave() { if (!page) return; const left = dirty || writing; save(); if (left) try { localStorage.setItem(LATE, JSON.stringify(record(page), (k, v) => (v instanceof Float32Array ? Array.from(v, x => +x.toFixed(2)) : v))); } catch {} }
  async function late() {
    let p; try { p = JSON.parse(localStorage.getItem(LATE)); } catch {} if (!p || !p.id || !Array.isArray(p.strokes)) return;
    const old = (await PAGES.list(p.mod)).find(x => x.id === p.id); if (!old || old.up < p.up) { p.strokes.forEach(s => { s.p = Float32Array.from(s.p); }); await (p.strokes.length ? PAGES.put(p) : PAGES.del(p.id)); } forget();
  }
  function show(p, way) {
    if (page) { P.busy() && P.load([]); if (dirty) save(); if (page !== p) { page.strokes = page.strokes.filter(s => !s.off); if (page.at && !page.strokes.length) list.splice(list.indexOf(page), 1); } }
    page = p; seen = p.strokes.length; P.load(p.strokes, { lines: p.lines, paper: pref.paper }); $('.pd-s').scrollTop = 0;
    const s = $('.pd-p'); s.classList.remove('n', 'p'); if (way) { void s.offsetWidth; s.classList.add(way > 0 ? 'n' : 'p'); }
    foot(); paintMenu();
  }
  function turn(d) {
    const i = at(), n = list.length;
    if (d < 0) { const j = i < 0 ? n - 1 : i - 1; if (j >= 0) show(list[j], -1); }
    else if (i >= 0) show(i + 1 < n ? list[i + 1] : fresh(), 1);
  }
  function remove() {
    const p = page, i = at(); if (i < 0) return; clearTimeout(timer); dirty = false; forget(); list.splice(i, 1); PAGES.del(p.id).catch(() => {}); page = null;
    show(list[i] || list[i - 1] || fresh()); paintMarks();
    say('Page deleted', 'Undo', () => { list.push(p); list.sort((a, b) => a.at - b.at); show(p); dirty = true; save(); });
  }
  // open where it helps: the newest page of the section you are reading, or else the page you wrote on last
  function best() { const s = section(), here = s && list.filter(p => p.secs.some(x => x.id === s.id)).pop(); return here || list.slice().sort((a, b) => b.up - a.up)[0] || fresh(); }

  function foot() {
    if (!el || !page) return; const i = at(), c = P.can(), now = section(), secs = i < 0 ? (now ? [now] : []) : page.secs, esc = t => t.replace(/[&<>"]/g, x => `&#${x.charCodeAt(0)};`);
    $('.pd-f p').innerHTML = failed ? `<span class="er">${esc(failed)}</span>` : `<b>${i < 0 ? 'New page' : `Page ${i + 1} of ${list.length}`}</b>` + secs.map(s => (i < 0 ? esc(s.t) : `<a href="#${s.id}">${esc(s.t)}</a>`)).join(', ');
    const last = i === list.length - 1, nx = $('[data-turn="1"]'); nx.innerHTML = last && i >= 0 ? I.plus : I.next; nx.setAttribute('aria-label', last && i >= 0 ? 'New page' : 'Next page'); nx.setAttribute('aria-disabled', i < 0); $('[data-turn="-1"]').setAttribute('aria-disabled', i < 0 ? !list.length : i === 0);
    $('[data-do=undo]').setAttribute('aria-disabled', !c.undo); $('[data-do=redo]').setAttribute('aria-disabled', !c.redo); $('.del').setAttribute('aria-disabled', i < 0);
    $('.pd-h').hidden = list.length > 0;
  }

  // ------------------------------------------------------------- tools
  let last = 'pen';
  const press = (sel, f) => el.querySelectorAll(sel).forEach(b => b.setAttribute('aria-pressed', !!f(b)));
  function tool(t) {
    if (t !== 'eraser') last = t; const m = last === 'mark'; P.set({ tool: t, colour: m ? pref.mark : pref.ink, size: m ? pref.msize : pref.size });
    press('[data-tool]', b => b.dataset.tool === t); press('[data-ink]', b => b.dataset.ink === P.state.colour); press('[data-w]', b => WIDTH[last][b.dataset.w] === P.state.size);
  }
  const WIDTH = { pen: [1.6, 2.4, 4], mark: [13, 20, 30] };
  function paintMenu() { if (!el) return; press('[data-paper]', b => b.dataset.paper === pref.paper); press('[data-lines]', b => b.dataset.lines === page.lines); }
  const menu = on => { $('.pd-m').hidden = !on; $('[data-do=more]').setAttribute('aria-expanded', on); };
  const DO = { undo: () => P.undo(), redo: () => P.redo(), more: () => menu($('.pd-m').hidden), close: () => close(), del: () => { menu(false); remove(); } };

  function build() {
    el = document.createElement('aside'); el.className = 'pd'; el.id = 'pad'; el.setAttribute('aria-label', 'Notepad');
    const b = (k, v, label, icon, x = '') => `<button type="button" data-${k}="${v}" aria-label="${label}" ${x}>${icon}</button>`, cap = s => s[0].toUpperCase() + s.slice(1);
    el.innerHTML = `<div class="pd-g" role="separator" tabindex="0" aria-label="Size of the notepad" aria-valuemin="0" aria-valuemax="100"></div>
      <div class="pd-t"><div class="pd-r">${b('tool', 'pen', 'Pen', I.pen)}${b('tool', 'mark', 'Highlighter', I.mark)}${b('tool', 'eraser', 'Eraser', I.eraser)}<span class="gap"></span>${b('do', 'undo', 'Undo', I.undo)}${b('do', 'redo', 'Redo', I.redo)}</div>
      <div class="pd-c"><div class="pd-k" role="group" aria-label="Colour">${Object.keys(INK.INKS).map(k => b('ink', k, cap(k), '<i></i>', `style="--k:${INK.INKS[k]}"`)).join('')}</div><div class="pd-w" role="group" aria-label="Width">${['Thin', 'Medium', 'Thick'].map((t, i) => b('w', i, t, `<i style="height:${[2, 4, 7][i]}px"></i>`)).join('')}</div></div>
      <div class="pd-r pd-e">${b('do', 'more', 'Paper and page', I.more, 'aria-expanded="false"')}${b('do', 'close', 'Close notepad', I.x)}</div></div>
      <div class="pd-s"><div><div class="pd-p" role="img" aria-label="Paper to write on"><p class="pd-h" style="margin:0"><b>Write here with the Pencil</b><span>A finger scrolls, or turns the page with a swipe.</span></p></div></div></div>
      <div class="pd-f">${b('turn', '-1', 'Previous page', I.prev)}<p aria-live="polite"></p>${b('turn', '1', 'Next page', I.next)}</div>
      <div class="pd-m" hidden><small>Paper</small><div class="seg">${b('paper', 'dark', 'Dark paper', 'Dark')}${b('paper', 'black', 'Black paper', 'Black')}</div><small>This page</small><div class="seg">${b('lines', 'dots', 'Dotted', 'Dotted')}${b('lines', 'ruled', 'Ruled', 'Ruled')}${b('lines', 'blank', 'Blank', 'Blank')}</div>${b('do', 'del', 'Delete this page', 'Delete this page', 'class="del"')}</div>`;
    body.append(el); P = INK.paper($('.pd-p'), { onchange: changed });
    el.addEventListener('click', e => {
      const x = e.target.closest('button'); if (!e.target.closest('.pd-m,[data-do=more]')) menu(false); if (!x || x.getAttribute('aria-disabled') === 'true') return; const d = x.dataset;
      if (d.tool) tool(d.tool); else if (d.ink) { keepPref({ [last === 'mark' ? 'mark' : 'ink']: d.ink }); tool(last); } else if (d.w) { keepPref({ [last === 'mark' ? 'msize' : 'size']: WIDTH[last][d.w] }); tool(last); }
      else if (d.turn) turn(+d.turn); else if (d.paper) { keepPref({ paper: d.paper }); P.set({ paper: d.paper }); paintMenu(); }
      else if (d.lines) { keepPref({ lines: d.lines }); page.lines = d.lines; P.set({ lines: d.lines }); paintMenu(); if (page.at) { page.up = Date.now(); dirty = true; save(); } } else if (d.do) DO[d.do]();
    });
    // writing puts the menu away
    $('.pd-p').addEventListener('pointerdown', () => menu(false));
    // a sideways flick with a finger turns the page; not while the hand that writes is resting on it
    let f = null; const s = $('.pd-s');
    s.addEventListener('touchstart', e => { const t = e.touches[0]; f = e.touches.length === 1 && !e.defaultPrevented && t.touchType !== 'stylus' && P.sincePen() > 900 ? { x: t.clientX, y: t.clientY, t: performance.now() } : null; }, { passive: true });
    s.addEventListener('touchcancel', () => { f = null; });
    s.addEventListener('touchend', e => { const g = f, t = e.changedTouches[0]; f = null; if (!g || !t || P.busy() || P.sincePen() < 900) return; const dx = t.clientX - g.x, dy = t.clientY - g.y; if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy) && performance.now() - g.t < 600) turn(dx < 0 ? 1 : -1); });
    divider(); tool('pen');
    // The hand that writes rests on the buttons under the paper, or on the text: a touch that began or ended around a stroke is no tap.
    let tap = null; const near = ms => P.busy() || P.sincePen() < ms, wait = t => (t.closest('.pd-f') ? 900 : t.closest('.pd') ? 0 : 350);
    addEventListener('pointerdown', e => { tap = e.pointerType === 'touch' && isOpen ? { t: performance.now(), palm: near(wait(e.target)) } : null; }, true);
    addEventListener('click', e => { const g = tap; tap = null; if (!g || !isOpen || !wait(e.target)) return; if (g.palm || near(wait(e.target)) || (e.target.closest('.pd-f') && performance.now() - g.t > 700)) { e.preventDefault(); e.stopPropagation(); } }, true);
  }

  // ------------------------------------------------------------- place on the screen
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const side = () => innerWidth > innerHeight && innerWidth >= 860, fits = () => innerWidth >= 560 && innerHeight >= 500;
  const size = () => (side() ? clamp(innerWidth * pref.w, 380, innerWidth - 400) : clamp(innerHeight * pref.h, 260, innerHeight - 240));
  // the line you are reading stays where it is when the text gets a new width
  let line = null;
  function mark() {
    line = null; if (scrollY < 40) return; const m = document.querySelector('main').getBoundingClientRect(), y = bar.offsetHeight + 40;
    for (let d = 0; d < 160; d += 16) { const e = document.elementFromPoint(m.left + m.width / 2, y + d); if (e && e.closest('main') && e.tagName !== 'MAIN' && !e.matches('section.part')) { const r = e.getBoundingClientRect(); line = { e, f: (y + d - r.top) / (r.height || 1), y: y + d }; return; } }
  }
  function back() { if (!line || !line.e.isConnected) return; const r = line.e.getBoundingClientRect(); scrollBy({ top: r.top + line.f * r.height - line.y, behavior: 'instant' }); }
  function place() {
    const on = isOpen && fits(), s = side(), px = Math.round(size());
    body.classList.toggle('pad-side', on && s); body.classList.toggle('pad-bot', on && !s);
    html.style.setProperty('--padw', on && s ? px + 'px' : '0px'); html.style.setProperty('--padh', on && !s ? px + 'px' : '0px');
    if (el) { const g = $('.pd-g'); g.setAttribute('aria-orientation', s ? 'vertical' : 'horizontal'); g.setAttribute('aria-valuenow', Math.round(100 * px / (s ? innerWidth : innerHeight))); }
    document.dispatchEvent(new CustomEvent('lh:room'));
  }
  const move = f => { mark(); f(); place(); back(); dispatchEvent(new Event('resize')); };      // simulations redraw on resize
  addEventListener('resize', e => { if (e.isTrusted && isOpen) { place(); back(); } });
  let sT = 0; addEventListener('scroll', () => { if (!isOpen) return; clearTimeout(sT); sT = setTimeout(mark, 160); }, { passive: true });
  function divider() {
    const g = $('.pd-g'); let on = null;
    g.addEventListener('pointerdown', e => { e.preventDefault(); g.setPointerCapture(e.pointerId); on = side(); el.classList.add('drag'); P.hold(true); });
    // while it moves only the notepad follows; the text gets its new width when you let go
    g.addEventListener('pointermove', e => { if (on == null) return; if (on) pref.w = clamp(innerWidth - e.clientX, 380, innerWidth - 400) / innerWidth; else pref.h = clamp(innerHeight - e.clientY, 260, innerHeight - 240) / innerHeight; el.style.setProperty(on ? '--padw' : '--padh', Math.round(size()) + 'px'); });
    const done = () => { if (on == null) return; on = null; el.classList.remove('drag'); move(() => { el.style.removeProperty('--padw'); el.style.removeProperty('--padh'); keepPref({}); }); P.hold(false); };
    g.addEventListener('pointerup', done); g.addEventListener('pointercancel', done);
    g.addEventListener('keydown', e => { const d = { ArrowLeft: 1, ArrowUp: 1, ArrowRight: -1, ArrowDown: -1 }[e.key]; if (!d) return; e.preventDefault(); const s = side(), k = s ? 'w' : 'h', full = s ? innerWidth : innerHeight; move(() => keepPref({ [k]: clamp(size() / full + d * 0.04, 0.2, 0.8) })); });
  }

  // ------------------------------------------------------------- open and close
  const need = src => new Promise((ok, no) => { if (root.INK) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('offline')); }; document.head.append(s); });
  async function refresh() { list = await PAGES.list(MOD); }
  let busy = false;
  async function open(quiet) {
    if (busy || isOpen) return; busy = true;
    try {
      await need(SRC.replace(/pad\.js.*$/, 'ink.js')); try { await loaded; await refresh(); failed = ''; } catch { list = []; failed = 'Pages can’t be saved in this browser window'; }
      if (!el) build();
      move(() => { isOpen = true; }); btn.setAttribute('aria-expanded', 'true'); remember(true); page = null; show(best()); paintMarks();
      if (!quiet) $('[data-tool=pen]').focus({ preventScroll: true });
    } catch { say('The notepad needs a connection the first time'); }
    busy = false;
  }
  function close() { if (P.busy()) return; save(); menu(false); move(() => { isOpen = false; }); btn.setAttribute('aria-expanded', 'false'); remember(false); btn.focus({ preventScroll: true }); }

  document.addEventListener('lh:section', () => { if (isOpen && page && at() < 0) foot(); });
  addEventListener('keydown', e => {
    if (!isOpen) return; if (e.key === 'Escape' && !$('.pd-m').hidden) return menu(false);
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !/^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName)) { e.preventDefault(); e.shiftKey ? P.redo() : P.undo(); }
  });
  // leaving: write now. Coming back: another window may have added to the same pages
  addEventListener('pagehide', () => { if (isOpen) leave(); });
  addEventListener('pointerdown', e => { if (isOpen && !el.contains(e.target)) save(); }, true);
  document.addEventListener('visibilitychange', async () => {
    if (!isOpen) return; if (document.hidden) return leave(); if (dirty || P.busy()) return;
    try { const old = page, had = at() >= 0; await refresh(); if (dirty || P.busy() || page !== old) return; const p = list.find(x => x.id === old.id); if (p && p.up === old.up) { list[list.indexOf(p)] = old; foot(); } else if (p) show(p); else if (had) { page = null; show(best()); } else foot(); paintMarks(); } catch {}
  });
  const loaded = late().then(refresh).then(paintMarks, () => { paintMarks(); });
  if (wasOpen()) open(true);
  root.PAD = { open, close, get state() { return { isOpen, list, page, P, dirty }; } };
})(window);
