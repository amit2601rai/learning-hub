/* My learning: favourites, to-dos, study time and backups.
 * Shared by the app (index.html) and by the interactive lesson pages (lesson.js loads it).
 * Everything stays in this browser's localStorage: nothing is uploaded.
 *   lh.favs   [{k,id,t,s,sub,u,at}]                      k: a note/module · c course · v video · b blog post · n news · p open problem
 *   lh.todos  [{id,t,due,at,up,done,auto,r:{k,id,s,sub,u}}]  due: 'YYYY-MM-DD' or ''; done: timestamp or 0
 *   lh.days   {'YYYY-MM-DD':{m:{track:minutes},q:questions answered}}
 */
(function (root) {
  'use strict';
  // ------------------------------------------------------------- dates (local time, as 'YYYY-MM-DD')
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => { d = d instanceof Date ? d : new Date(d == null ? Date.now() : d); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const day = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const plus = (s, n) => { const d = day(s); d.setDate(d.getDate() + n); return ymd(d); };
  const gap = (a, b) => Math.round((day(b) - day(a)) / 864e5);           // days from a to b
  // Quick choices for a due date; a choice that repeats an earlier one is left out (e.g. "Weekend" on a Friday).
  function quickDates(today) {
    const w = day(today).getDay(), seen = new Set();
    return [['Today', today], ['Tomorrow', plus(today, 1)], ['Weekend', plus(today, (6 - w + 7) % 7)], ['Next week', plus(today, ((1 - w + 7) % 7) || 7)], ['No date', '']]
      .filter(([, d]) => !seen.has(d) && seen.add(d));
  }
  function dueLabel(due, today) {
    if (!due) return '';
    const g = gap(today, due), d = day(due);
    if (g === 0) return 'Today'; if (g === 1) return 'Tomorrow'; if (g === -1) return 'Yesterday';
    if (g < 0 && g > -7) return `${-g} days ago`;
    if (g > 0 && g < 7) return d.toLocaleDateString(undefined, { weekday: 'long' });
    return d.toLocaleDateString(undefined, d.getFullYear() === day(today).getFullYear() ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' });
  }
  const GROUPS = [['late', 'Overdue'], ['today', 'Today'], ['tomorrow', 'Tomorrow'], ['week', 'Next 7 days'], ['later', 'Later'], ['none', 'No date']];
  const groupOf = (t, today) => { if (!t.due) return 'none'; const g = gap(today, t.due); return g < 0 ? 'late' : g === 0 ? 'today' : g === 1 ? 'tomorrow' : g <= 7 ? 'week' : 'later'; };
  const byDue = (a, b) => (a.due || '9') < (b.due || '9') ? -1 : (a.due || '9') > (b.due || '9') ? 1 : a.at - b.at;

  // ------------------------------------------------------------- backup: merge two copies, never dropping anything
  const uniq = xs => [...new Set(xs)];
  const mergeObj = (a, b, f) => { const o = Object.assign({}, a); for (const k in b || {}) o[k] = k in o ? f(o[k], b[k]) : b[k]; return o; };
  const later = (a, b) => ((b.at || 0) > (a.at || 0) ? b : a);
  function mergeList(a, b, key, pick) { const m = new Map(); for (const x of [...(a || []), ...(b || [])]) { const k = key(x); m.set(k, m.has(k) ? pick(m.get(k), x) : x); } return [...m.values()]; }
  function mergeMod(a, b) {
    const got = Object.assign({}, a.got, b.got), o = Object.assign({}, a, b, { got, seen: Object.assign({}, a.seen, b.seen), xp: Math.max(a.xp || 0, b.xp || 0), quiz: Math.max(a.quiz || 0, b.quiz || 0), mastered: !!(a.mastered || b.mastered), last: Math.max(a.last || 0, b.last || 0) });
    const at = [a.masteredAt, b.masteredAt].filter(Boolean); if (at.length) o.masteredAt = Math.min(...at);
    return o;
  }
  const MERGE = {
    'lh.favs': (a, b) => mergeList(a, b, x => x.k + '|' + x.id, later).sort((x, y) => y.at - x.at),
    'lh.todos': (a, b) => mergeList(a, b, x => x.id, (x, y) => (y.up || 0) > (x.up || 0) ? y : x),
    'lh.days': (a, b) => mergeObj(a, b, (x, y) => ({ m: mergeObj(x.m || {}, y.m || {}, Math.max), q: Math.max(x.q || 0, y.q || 0) })),
    'lh.hist': (a, b) => mergeList(a, b, x => x.k + '|' + x.id, later).sort((x, y) => y.at - x.at).slice(0, 60),
    'lh.read': (a, b) => mergeObj(a, b, (x, y) => { const d = [x.done, y.done].filter(Boolean), o = Object.assign({}, later(x, y)); if (d.length) o.done = Math.min(...d); return o; }),
    'lh.pos': (a, b) => mergeObj(a, b, Math.max),
    'lh.done': (a, b) => mergeObj(a, b, (x, y) => uniq([...x, ...y])),
    'lh.lessons': (a, b) => { const mods = mergeObj((a || {}).mods, (b || {}).mods, mergeMod); return { xp: Object.values(mods).reduce((s, m) => s + (m.xp || 0), 0), mods }; },
  };
  const FORMAT = 'learning-hub-backup';
  function mergeBackup(mine, theirs) { const o = {}; for (const k in MERGE) if (mine[k] != null || theirs[k] != null) { const e = Array.isArray(mine[k] || theirs[k]) ? [] : {}; o[k] = MERGE[k](mine[k] || e, theirs[k] || e); } return o; }
  // A backup is only accepted if every part has the expected shape.
  function readBackup(text) {
    let x; try { x = JSON.parse(text); } catch { throw new Error('This file isn’t a Learning Hub backup.'); }
    if (!x || x.format !== FORMAT || !x.data || typeof x.data !== 'object') throw new Error('This file isn’t a Learning Hub backup.');
    const out = {}; for (const k in MERGE) { const v = x.data[k]; if (v == null) continue; const list = ['lh.favs', 'lh.todos', 'lh.hist'].includes(k); if (list !== Array.isArray(v) || typeof v !== 'object') throw new Error('This backup is damaged (' + k + ').'); out[k] = list ? v.filter(e => e && typeof e === 'object') : v; }
    return out;
  }

  const pure = { ymd, plus, gap, quickDates, dueLabel, groupOf, byDue, GROUPS, mergeBackup, readBackup, FORMAT };
  if (typeof module !== 'undefined' && module.exports) { module.exports = pure; return; }

  // ------------------------------------------------------------- storage: always read fresh, so tabs don't overwrite each other
  const get = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
  const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
  const subs = []; const changed = what => subs.forEach(f => f(what));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ref = x => x.k + '|' + x.id;
  const favs = () => get('lh.favs', []), todos = () => get('lh.todos', []);
  const isFav = r => favs().some(x => ref(x) === r);
  const openTodo = r => todos().find(t => !t.done && t.r && ref(t.r) === r);
  const slim = x => { const o = { k: x.k, id: x.id, t: x.t }; for (const f of ['s', 'sub', 'u']) if (x[f]) o[f] = x[f]; return o; };
  function toggleFav(x) {
    const l = favs(), r = ref(x), had = l.some(y => ref(y) === r);
    set('lh.favs', had ? l.filter(y => ref(y) !== r) : [Object.assign(slim(x), { at: Date.now() }), ...l]);
    paintButtons(); changed('fav'); return !had;
  }
  function addTodo(t, due, x) {
    const l = todos(), now = Date.now(), it = { id: now.toString(36) + Math.random().toString(36).slice(2, 6), t: String(t).trim().slice(0, 300), due: due || '', at: now, up: now, done: 0 };
    if (x) { it.r = slim(x); delete it.r.t; }
    set('lh.todos', [...l, it]); paintButtons(); changed('todo'); return it;
  }
  function editTodo(id, patch) { set('lh.todos', todos().map(t => t.id === id ? Object.assign({}, t, patch, { up: Date.now() }) : t)); paintButtons(); changed('todo'); }
  function removeTodos(ids) { const s = new Set(ids), l = todos(), gone = l.filter(t => s.has(t.id)); set('lh.todos', l.filter(t => !s.has(t.id))); paintButtons(); changed('todo'); return () => { set('lh.todos', MERGE['lh.todos'](todos(), gone)); paintButtons(); changed('todo'); }; }
  function finish(id) { editTodo(id, { done: Date.now(), auto: false }); toast('Done', 'Undo', () => editTodo(id, { done: 0 })); }

  // ------------------------------------------------------------- study time and answered questions, per day
  function logDay(f) { const d = get('lh.days', {}), k = ymd(); d[k] = d[k] || { m: {}, q: 0 }; d[k].m = d[k].m || {}; f(d[k]); set('lh.days', d); }
  // Counts time only while the page is visible and you've touched, scrolled or typed in the last 3 minutes
  // (what() may return {track, hold:true} for a video, where touches go to the player).
  function clock(what) {
    let touched = Date.now(); const TICK = 15;
    for (const e of ['scroll', 'pointerdown', 'pointermove', 'keydown', 'touchstart']) addEventListener(e, () => { touched = Date.now(); }, { passive: true, capture: true });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) touched = Date.now(); });
    setInterval(() => { if (document.hidden) return; const w = what(); if (!w || !w.track) return; const idle = Date.now() - touched; if (idle > (w.hold ? 90 : 3) * 60e3) return; logDay(d => { d.m[w.track] = Math.round(((d.m[w.track] || 0) + TICK / 60) * 100) / 100; }); }, TICK * 1000);
  }
  document.addEventListener('lh:award', e => { if (/^prob:/.test((e.detail || {}).key || '')) logDay(d => { d.q = (d.q || 0) + 1; }); });

  // ------------------------------------------------------------- backup file
  // Hands you a file: the share sheet on phones and tablets (Files, Goodnotes, AirDrop), a download elsewhere. Making a file can take
  // longer than a tap counts for, and then the share sheet needs another tap. true: handed over, false: you closed the sheet.
  async function deliver(file) {
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return true; }
      catch (e) { if (e && e.name === 'AbortError') return false; if (e && e.name === 'NotAllowedError') return new Promise(ok => toast('Your file is ready', 'Share it', () => deliver(file).then(ok), 60000)); }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
  }
  // Notepads (engine/pages.js) stand next to the data, so older copies of the site can still read the rest.
  const LAST = 'lh.backup', padsIn = l => new Set(l.map(p => p.mod)).size;
  async function saveBackup() {
    const data = {}; for (const k in MERGE) { const v = get(k, null); if (v != null) data[k] = v; }
    const pages = root.PAGES ? await root.PAGES.forBackup() : [];         // if the notepads can't be read there is no backup: better than one without them
    const file = new File([JSON.stringify({ format: FORMAT, version: 2, saved: new Date().toISOString(), data, pages })], `learning-hub-${ymd()}.json`, { type: 'application/json' });
    if (!await deliver(file)) return null; set(LAST, Date.now()); return { pads: padsIn(pages) };
  }
  async function restore(text) {
    const theirs = readBackup(text), pages = root.PAGES ? root.PAGES.readPages(JSON.parse(text).pages) : [], mine = {}; for (const k in MERGE) mine[k] = get(k, null);
    const out = mergeBackup(mine, theirs); for (const k in out) if (!set(k, out[k])) throw new Error('This device has no room left to store the backup.');
    if (root.PAGES) await root.PAGES.merge(pages);
    paintButtons(); changed('restore'); return { pads: padsIn(pages), favs: (theirs['lh.favs'] || []).length, todos: (theirs['lh.todos'] || []).length, mods: Object.keys((theirs['lh.lessons'] || {}).mods || {}).length };
  }

  // ------------------------------------------------------------- shared interface pieces
  const css = `
.me-b{flex:none;display:grid;place-items:center;width:44px;height:44px;border:0;background:none;color:var(--dim,#7c7c85);border-radius:11px;cursor:pointer;padding:0;font:inherit}
.me-b svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;pointer-events:none}
.me-b:hover{color:var(--ink,#f0f0f3)}
.me-b[data-star][aria-pressed=true]{color:var(--h-amber,#e0c07b)}.me-b[data-star][aria-pressed=true] svg{fill:currentColor}
.me-b[data-plan][aria-pressed=true]{color:var(--good,var(--cs,#3fd69a))}
.me-b:focus-visible,.me-sheet button:focus-visible,.me-toast button:focus-visible{outline:2px solid var(--acc,#8ea6ff);outline-offset:-2px}
.me-toast{position:fixed;left:50%;bottom:calc(18px + var(--dock,0px) + env(safe-area-inset-bottom));transform:translate(-50%,16px);opacity:0;z-index:60;display:flex;align-items:center;gap:6px;width:max-content;max-width:min(92vw,440px);box-sizing:border-box;padding:4px 8px 4px 16px;min-height:48px;border-radius:13px;background:#38383e;color:#f0f0f3;font:500 14.5px/1.35 Inter,system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.45),0 0 0 1px rgba(255,255,255,.1);transition:opacity .18s,transform .18s;pointer-events:none}
.me-toast.on{opacity:1;transform:translate(-50%,0);pointer-events:auto}
.me-toast button{border:0;background:none;color:var(--acc,#85a9ec);font:600 14.5px Inter,system-ui,sans-serif;padding:0 10px;min-height:44px;cursor:pointer;white-space:nowrap;border-radius:9px}
dialog.me-sheet{border:0;padding:0;margin:auto;width:min(420px,94vw);max-height:88vh;overflow:auto;border-radius:18px;background:var(--bg2,#1b1b1e);color:var(--ink,#f0f0f3);box-shadow:0 30px 80px rgba(0,0,0,.6),0 0 0 1px rgba(255,255,255,.12);font:15px/1.45 Inter,system-ui,sans-serif}
dialog.me-sheet::backdrop{background:rgba(4,5,12,.62)}
.me-sheet h3{margin:0;padding:18px 56px 4px 18px;font:600 17px/1.3 "Space Grotesk",Inter,sans-serif;color:inherit}
.me-sheet p{margin:0;padding:0 18px 8px;color:var(--mute,#a8a8b1);font-size:13.5px}
.me-sheet .me-x{position:absolute;right:6px;top:8px}
.me-sheet input[type=text]{display:block;width:calc(100% - 36px);margin:10px 18px 8px;font:16px Inter,system-ui,sans-serif;color:inherit;background:var(--panel,#222226);border:1px solid rgba(255,255,255,.13);border-radius:12px;padding:11px 13px}
.me-sheet ul{list-style:none;margin:6px 0;padding:0}
.me-sheet li>button,.me-sheet li>label{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:48px;padding:6px 18px;border:0;background:none;color:inherit;font:500 15.5px Inter,system-ui,sans-serif;text-align:left;cursor:pointer}
.me-sheet li>button:hover{background:rgba(255,255,255,.05)}
.me-sheet li small{color:var(--mute,#a8a8b1);font-size:13.5px;font-weight:400}
.me-sheet li>button[aria-pressed=true]{color:var(--acc,#85a9ec)}.me-sheet li>button[aria-pressed=true] small{color:inherit}.me-sheet li>button[aria-pressed=true] small::after{content:"  ✓"}
.me-sheet input[type=date]{font:15px Inter,system-ui,sans-serif;color:inherit;background:var(--panel,#222226);border:1px solid rgba(255,255,255,.13);border-radius:10px;padding:7px 10px;min-height:40px}
.me-sheet .me-foot{display:flex;gap:8px;padding:10px 18px calc(18px + env(safe-area-inset-bottom));border-top:1px solid rgba(255,255,255,.07)}
.me-sheet .me-foot[hidden]{display:none}
.me-foot button{flex:1;min-height:46px;border-radius:12px;border:1px solid rgba(255,255,255,.13);background:var(--panel,#222226);color:inherit;font:600 14.5px Inter,system-ui,sans-serif;cursor:pointer}
.me-foot .pri{background:var(--pri,#4b5d99);border-color:transparent;color:#fff}.me-foot .del{color:var(--h-coral,#eb958e)}
@media(max-width:600px){dialog.me-sheet{width:100vw;max-width:100vw;margin:auto 0 0;border-radius:18px 18px 0 0}}
@media(prefers-reduced-motion:reduce){.me-toast{transition:none}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.append(st);
  const I = {
    star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/></svg>',
    plan: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 6h9M11 12h5M11 18h4M3.5 6l1.4 1.4L7.6 4.7M3.5 12.5l1.4 1.4 2.7-2.7M19.5 14.5v7M16 18h7"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    more: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/></svg>',
  };
  const star = x => { const r = ref(x), on = isFav(r); return `<button type="button" class="me-b" data-star="${esc(r)}" aria-pressed="${on}" aria-label="${on ? 'Remove from' : 'Add to'} favourites: ${esc(x.t)}">${I.star}</button>`; };
  const plan = x => { const r = ref(x), on = !!openTodo(r); return `<button type="button" class="me-b" data-plan="${esc(r)}" aria-pressed="${on}" aria-label="${on ? 'On your to-do list' : 'Add to to-do list'}: ${esc(x.t)}">${I.plan}</button>`; };
  function paintButtons() {
    const F = new Set(favs().map(ref)), T = new Set(todos().filter(t => !t.done && t.r).map(t => ref(t.r)));
    for (const b of document.querySelectorAll('[data-star]')) { const on = F.has(b.dataset.star); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', b.getAttribute('aria-label').replace(/^(Add to|Remove from)/, on ? 'Remove from' : 'Add to')); }
    for (const b of document.querySelectorAll('[data-plan]')) { const on = T.has(b.dataset.plan); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', b.getAttribute('aria-label').replace(/^(On your to-do list|Add to to-do list)/, on ? 'On your to-do list' : 'Add to to-do list')); }
  }
  let toastT = 0;
  function toast(msg, action, fn, ms) {
    document.querySelectorAll('.me-toast').forEach(e => e.remove());
    const e = document.createElement('div'); e.className = 'me-toast'; e.setAttribute('role', 'status'); e.innerHTML = `<span style="padding:8px 8px 8px 0">${esc(msg)}</span>`;
    if (action) { const b = document.createElement('button'); b.type = 'button'; b.textContent = action; b.onclick = ev => { ev.stopPropagation(); e.remove(); fn(); }; e.append(b); }
    ([...document.querySelectorAll('dialog[open]')].pop() || document.body).append(e);     // above an open player
    requestAnimationFrame(() => requestAnimationFrame(() => e.classList.add('on')));
    clearTimeout(toastT); toastT = setTimeout(() => { e.classList.remove('on'); setTimeout(() => e.remove(), 220); }, ms || (action ? 5000 : 2400));
  }
  // The "when?" sheet: adds x to the list, or edits an existing task.
  function sheet(t, x) {
    const today = ymd(), d = document.createElement('dialog'), own = t && !t.r; d.className = 'me-sheet'; d.setAttribute('aria-label', t ? 'Edit task' : 'Add to to-do list');
    const Q = quickDates(today), short = s => s ? day(s).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) : '';
    d.innerHTML = `<button type="button" class="me-b me-x" aria-label="Close">${I.x}</button><h3>${t ? 'Edit task' : 'Add to your to-do list'}</h3>${own ? `<input type="text" aria-label="Task" maxlength="300" value="${esc(t.t)}">` : `<p>${esc(t ? t.t : x.t)}</p>`}
      <ul>${Q.map(([l, v]) => `<li><button type="button" data-due="${v}" aria-pressed="${!!t && t.due === v}">${l}<small>${short(v)}</small></button></li>`).join('')}<li><label>Pick a date<input type="date" min="${today}" value="${t && t.due ? t.due : ''}"></label></li></ul>
      <div class="me-foot"${t ? '' : ' hidden'}>${t ? '<button type="button" class="del" data-del>Delete</button>' : ''}<button type="button" class="pri" data-ok>Save</button></div>`;
    const dateIn = d.querySelector('input[type=date]'), picked = () => (/^\d{4}-\d\d-\d\d$/.test(dateIn.value) && dateIn.value !== ((t && t.due) || '') ? dateIn.value : null);
    const close = () => { d.close(); d.remove(); }, title = () => { const i = own && d.querySelector('input[type=text]'), v = i && i.value.trim(); return v && v !== t.t ? { t: v } : {}; };
    const choose = due => { close(); if (t) { editTodo(t.id, Object.assign({ due }, title())); } else { addTodo(x.t, due, x); toast(due ? `On your list for ${dueLabel(due, today).replace(/^To(day|morrow)$/, 'to$1')}` : 'On your to-do list', 'Undo', () => { const u = openTodo(ref(x)); if (u) removeTodos([u.id]); }); } };
    d.addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('button'); if (e.target === d || (b && b.classList.contains('me-x'))) return close(); if (!b) return; if (b.dataset.due != null) choose(b.dataset.due); else if ('del' in b.dataset) { close(); const undo = removeTodos([t.id]); toast('Task deleted', 'Undo', undo); } else if ('ok' in b.dataset) { const v = picked(); if (v) return choose(v); close(); const p = title(); if (p.t) editTodo(t.id, p); } });
    // Phones report a value as soon as the picker opens and while you browse months, so a picked date waits for the button.
    for (const ev of ['input', 'change']) dateIn.addEventListener(ev, () => { const v = picked(), ok = d.querySelector('[data-ok]'); if (!t) { ok.parentNode.hidden = !v; ok.textContent = v ? 'Add for ' + short(v) : ''; } });
    if (own) d.querySelector('input[type=text]').addEventListener('keydown', e => { if (e.key === 'Enter') d.querySelector('[data-ok]').click(); });
    d.addEventListener('close', () => d.remove()); document.body.append(d); d.showModal();
  }
  let resolve = () => null;                                               // set by the page: 'k|id' -> {k,id,t,s,sub,u}
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-star],[data-plan]'); if (!b) return; e.preventDefault(); e.stopPropagation();
    const r = b.dataset.star || b.dataset.plan, x = resolve(r); if (!x) return;
    if (b.dataset.star) { if (toggleFav(x)) toast('Added to favourites', openTodo(r) ? '' : 'Add to to-do', () => sheet(null, x)); else toast('Removed from favourites', 'Undo', () => { if (!isFav(r)) toggleFav(x); }); }
    else sheet(openTodo(r) || null, x);
  }, true);
  addEventListener('storage', e => { if (!e.key || MERGE[e.key]) { paintButtons(); changed('storage'); } });
  addEventListener('pageshow', e => { if (e.persisted) { paintButtons(); changed('storage'); } });

  // ------------------------------------------------------------- lesson pages: buttons in the bar, history, time
  function lesson(o) {                                                    // {id, title, track, area, root}
    const x = { k: 'a', id: o.id, t: o.title, s: o.track, sub: o.area, u: 'notes/' + o.id + '.html' };
    const all = [x, ...(o.more || [])]; resolve = r => all.find(y => ref(y) === r) || null;
    const bar = document.querySelector('.lbar .sp'); if (bar) bar.insertAdjacentHTML('afterend', star(x) + plan(x));
    set('lh.hist', [{ k: 'a', id: x.id, at: Date.now() }, ...get('lh.hist', []).filter(h => !(h.k === 'a' && h.id === x.id))].slice(0, 60));
    clock(() => ({ track: o.track })); paintButtons();
  }
  root.ME = Object.assign({}, pure, { get, set, esc, ref, favs, todos, isFav, openTodo, toggleFav, addTodo, editTodo, removeTodos, finish, clock, days: () => get('lh.days', {}), saveBackup, lastBackup: () => get(LAST, 0), restore, deliver, star, plan, toast, sheet, icons: I, onChange: f => subs.push(f), setResolver: f => { resolve = f; }, lesson });
})(typeof globalThis !== 'undefined' ? globalThis : this);
