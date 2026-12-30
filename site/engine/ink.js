/* Handwriting on a sheet of paper: the Pencil (or a mouse) writes, a finger scrolls.
 *   const p = INK.paper(sheet, {onchange, view});   sheet: an element with position:relative and a set size; view: what it scrolls in
 *   p.set({tool:'pen'|'mark'|'eraser', size:2.4, colour:'white', finger:false, paper:'dark'|'black', lines:'dots'|'ruled'|'blank'}); p.undo(); p.redo(); p.clear(); p.load(strokes, set); p.strokes; p.stats
 * A stroke is {c: colour name, z: size, p: [x, y, width, …], h: 1 for the highlighter} in paper units: the sheet is always 1000 units
 * wide, so ink keeps its place on any screen. Four layers: ground (the paper's pattern and the highlighter, under the ink), base
 * (finished strokes), live (the settled part of this stroke), tail (its last few millimetres, redrawn every time), so that one move
 * never costs more than a few short lines. When the sheet is zoomed so far that whole layers would take too much memory, they cover
 * what is in view and a margin around it, and move along as you scroll. */
(function (root) {
  'use strict';
  const W = 1000, RULE = 50, DOTS = 25, SHEER = 0.32, now = () => performance.now();
  // Light inks for dark paper. A thin line looks darker than a filled shape of the same colour, so these are a step brighter than the
  // app's hues, and all of similar lightness: none shouts, and each reads at 8:1 or better on both papers.
  const INKS = { white: '#f1f1ee', yellow: '#f3d97f', orange: '#f5b583', pink: '#f5a3ae', green: '#94d9ab', blue: '#93c5f8', violet: '#cdb2f5' };
  const PAPERS = { dark: { bg: '#212124', dot: 'rgba(255,255,255,.2)', rule: 'rgba(255,255,255,.12)' }, black: { bg: '#000000', dot: 'rgba(255,255,255,.27)', rule: 'rgba(255,255,255,.17)' } };

  function paper(sheet, o = {}) {
    const layer = () => { const c = document.createElement('canvas'); c.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none'; sheet.append(c); return c; };
    const [ground, base, live, tail] = [layer(), layer(), layer(), layer()], [gx, bx, lx, tx] = [ground, base, live, tail].map(c => c.getContext('2d'));
    const st = { tool: 'pen', size: 2.4, colour: 'white', finger: false, paper: 'dark', lines: 'dots' }, strokes = [], done = [], undone = [];
    // what the trial page reports
    const stats = { strokes: 0, dots: 0, moves: 0, points: 0, ms: 0, delay: [], gaps: [], pMin: 1, pMax: 0, rescued: 0, palms: 0, cancelled: 0, scrolled: 0, coalesced: 'getCoalescedEvents' in (root.PointerEvent || {}).prototype, predicted: 'getPredictedEvents' in (root.PointerEvent || {}).prototype, pen: false };
    let k = 1, dpr = 1, win = { x: 0, y: 0, w: 0, h: 0 }, cur = null, lastPen = -1e9, dirty = null;   // k: screen pixels per paper unit
    const colour = c => INKS[c] || INKS.white;

    // ------------------------------------------------------------- drawing
    const pen = (x, c) => { x.strokeStyle = x.fillStyle = c; x.lineCap = x.lineJoin = 'round'; };
    const dot = (x, a) => { x.beginPath(); x.arc(a[0], a[1], a[2] / 2, 0, 7); x.fill(); };
    // from the middle of a–b to the middle of b–c, bending at b
    function bend(x, a, b, c) { x.lineWidth = (a[2] + 2 * b[2] + c[2]) / 4; x.beginPath(); x.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); x.quadraticCurveTo(b[0], b[1], (b[0] + c[0]) / 2, (b[1] + c[1]) / 2); x.stroke(); }
    function line(x, a, b) { x.lineWidth = (a[2] + b[2]) / 2; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); }
    const at = (s, i) => [s.p[3 * i], s.p[3 * i + 1], s.p[3 * i + 2]], len = s => s.p.length / 3, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    // the highlighter is one see-through path of one width: overlapping pieces would show as darker spots
    function band(s) {
      pen(gx, colour(s.c)); gx.globalAlpha = SHEER; const n = len(s), a = at(s, 0);
      if (n === 1) dot(gx, a); else { gx.lineWidth = s.z; gx.beginPath(); gx.moveTo(a[0], a[1]); for (let i = 1; i < n - 1; i++) { const b = at(s, i), m = mid(b, at(s, i + 1)); gx.quadraticCurveTo(b[0], b[1], m[0], m[1]); } const e = at(s, n - 1); gx.lineTo(e[0], e[1]); gx.stroke(); }
      gx.globalAlpha = 1;
    }
    function whole(x, s) {
      if (s.h) return band(s);
      pen(x, colour(s.c)); const n = len(s); if (n === 1) return dot(x, at(s, 0));
      line(x, at(s, 0), mid(at(s, 0), at(s, 1)));
      for (let i = 1; i < n - 1; i++) bend(x, at(s, i - 1), at(s, i), at(s, i + 1));
      line(x, mid(at(s, n - 2), at(s, n - 1)), at(s, n - 1));
    }
    const wipe = x => { x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, base.width, base.height); x.restore(); };
    // The pattern is measured in paper units like the ink, so words stay on their line when the iPad is turned; its lines are then
    // moved to whole pixels, which keeps every one of them equally sharp.
    function pattern() {
      const P = PAPERS[st.paper] || PAPERS.dark, s = k * dpr, ox = win.x * dpr, oy = win.y * dpr, H = sheet.clientHeight / k; sheet.style.backgroundColor = P.bg; if (st.lines === 'blank') return;
      const from = (o, g) => Math.max(1, Math.floor(o / s / g)), out = (v, max) => v < -9 || v > max + 9;      // only what the layer covers
      gx.save(); gx.setTransform(1, 0, 0, 1, 0, 0);
      if (st.lines === 'ruled') { gx.fillStyle = P.rule; const t = Math.max(1, Math.round(dpr)); for (let i = from(oy, RULE); i * RULE < H; i++) { const b = Math.round(i * RULE * s - oy); if (b > base.height) break; gx.fillRect(0, b, base.width, t); } }
      else { gx.fillStyle = P.dot; const g = W / DOTS, r = Math.min(1.8, Math.max(0.7, 1.15 * Math.sqrt(k * 1000 / 640))) * dpr; gx.beginPath(); for (let i = from(oy, g); i * g < H - 1; i++) { const b = Math.round(i * g * s - oy); if (b > base.height + 9) break; for (let j = from(ox, g); j < DOTS; j++) { const a = Math.round(j * g * s - ox); if (out(a, base.width)) continue; gx.moveTo(a + r, b); gx.arc(a, b, r, 0, 7); } } gx.fill(); }
      gx.restore();
    }
    // where a stroke lies, worked out once: what's outside the layer needn't be drawn
    const span = s => s.b || (s.b = (() => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < s.p.length; i += 3) { a = Math.min(a, s.p[i]); c = Math.max(c, s.p[i]); b = Math.min(b, s.p[i + 1]); d = Math.max(d, s.p[i + 1]); } const m = s.z * 2; return [a - m, b - m, c + m, d + m]; })());
    function redraw() {
      wipe(gx); wipe(bx); pattern(); const l = win.x / k, t = win.y / k, r = l + win.w / k, u = t + win.h / k;
      for (const s of strokes) { if (s.off) continue; const b = span(s); if (b[0] < r && b[2] > l && b[1] < u && b[3] > t) whole(bx, s); }
    }
    let held = false, late = false, size = '';                                                 // held: while a divider or two fingers move, the picture only stretches
    const MOST = 6e6;                                                                          // pixels in one layer (four bytes each, four layers)
    function resize() {
      const w = sheet.clientWidth, h = sheet.clientHeight; if (!w || !h || held) return; if (cur) { late = true; return; }
      let d = Math.min(root.devicePixelRatio || 1, 2), a = { x: 0, y: 0, w, h };
      if (o.view && w * h * d * d > MOST) {
        const v = o.view.getBoundingClientRect(), s = sheet.getBoundingClientRect(), cut = (p, len, full, m) => { const from = Math.max(0, Math.floor(p - m)), to = Math.min(full, Math.ceil(p + len + m)); return [from, Math.max(1, to - from)]; };
        const L = v.left - s.left, T = v.top - s.top, whole = size === w + 'x' + h + '@' + d;
        if (whole && Math.max(0, L) >= win.x && Math.min(w, L + v.width) <= win.x + win.w && Math.max(0, T) >= win.y && Math.min(h, T + v.height) <= win.y + win.h) return;      // still covered
        const f = Math.max(0.1, Math.min(0.5, (Math.sqrt(MOST / (v.width * v.height * d * d)) - 1) / 2)); [a.x, a.w] = cut(L, v.width, w, v.width * f);
        [a.y, a.h] = cut(T, v.height, h, Math.max(v.height * 0.1, Math.min(v.height * 1.5, (MOST / (a.w * d * d) - v.height) / 2)));      // the rest of the room goes above and below: that is where you scroll
      } else { d = Math.min(d, Math.sqrt(16e6 / (w * h))); if (size === w + 'x' + h + '@' + d && win.w === w && win.h === h) return; }      // Safari draws nothing above 16.7 million pixels
      size = w + 'x' + h + '@' + d; dpr = d; k = w / W; win = a;
      for (const c of [ground, base, live, tail]) { const cw = Math.round(a.w * dpr), ch = Math.round(a.h * dpr); if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; } c.style.left = 100 * a.x / w + '%'; c.style.top = 100 * a.y / h + '%'; c.style.width = 100 * a.w / w + '%'; c.style.height = 100 * a.h / h + '%'; }
      for (const x of [gx, bx, lx, tx]) x.setTransform(k * dpr, 0, 0, k * dpr, -a.x * dpr, -a.y * dpr);
      redraw();
    }
    if (o.view) { let t = 0; o.view.addEventListener('scroll', () => { if (!t) t = requestAnimationFrame(() => { t = 0; resize(); }); }, { passive: true }); }
    // the tail: from the last settled point to the tip, and on to where the browser expects the Pencil next
    function drawTail(s, guess) {
      if (dirty) { tx.clearRect(...dirty); dirty = null; }
      if (s.h) { const n = len(s); if (n === 1) dot(lx, at(s, 0)); else line(lx, mid(at(s, n - 2), at(s, n - 1)), at(s, n - 1)); return; }
      const n = len(s), a = n > 1 ? mid(at(s, n - 2), at(s, n - 1)) : at(s, 0), pts = [a, at(s, n - 1), ...guess];
      pen(tx, colour(s.c)); for (let i = 1; i < pts.length; i++) line(tx, pts[i - 1], pts[i]); if (n === 1) dot(tx, a);
      const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), m = 12 + s.z * 3; dirty = [Math.min(...xs) - m, Math.min(...ys) - m, Math.max(...xs) - Math.min(...xs) + 2 * m, Math.max(...ys) - Math.min(...ys) + 2 * m];
    }

    // ------------------------------------------------------------- one stroke
    let box = null; const place = (x, y) => [(x - box.left) / k, (y - box.top) / k];
    const width = p => st.size / k * (st.tool === 'mark' ? 1 : 0.45 + 1.25 * Math.pow(p, 0.75));      // light 0.45×, full pressure 1.7×
    function begin(x, y, p, how) {
      box = sheet.getBoundingClientRect(); const [a, b] = place(x, y);
      cur = { how, erase: st.tool === 'eraser', gone: [], pr: p, t: now(), x: a, y: b, s: { c: st.colour, z: st.size / k, p: [a, b, width(p)] } };
      if (cur.erase) return rub(a, b);
      if (st.tool === 'mark') cur.s.h = 1; live.style.opacity = cur.s.h ? SHEER : 1; pen(lx, colour(st.colour)); drawTail(cur.s, []);
    }
    function add(x, y, p) {
      const [a, b] = place(x, y), s = cur.s; if (cur.erase) return rub(a, b);
      const n = len(s), q = at(s, n - 1); cur.pr += (p - cur.pr) * 0.35;                        // pressure comes in steps: smooth it a little
      if (Math.hypot(a - q[0], b - q[1]) * k < 0.4) return;
      s.p.push(+a.toFixed(2), +b.toFixed(2), +width(cur.pr).toFixed(2)); stats.points++;
      if (n === 1) line(lx, at(s, 0), mid(at(s, 0), at(s, 1))); else bend(lx, at(s, n - 2), at(s, n - 1), at(s, n));
    }
    function end(ok) {
      const c = cur; if (!c) return; cur = null; if (dirty) { tx.clearRect(...dirty); dirty = null; }
      wipe(lx); stats.ms += now() - c.t;
      let op = {};
      if (c.erase) { if (c.gone.length) { done.push(op = { off: c.gone }); undone.length = 0; } }
      else if (ok || len(c.s) > 3) { c.s.p = Float32Array.from(c.s.p); strokes.push(c.s); whole(bx, c.s); done.push(op = { on: [c.s] }); undone.length = 0; len(c.s) === 1 ? stats.dots++ : stats.strokes++; }
      if (late) { late = false; resize(); }
      if (o.onchange) o.onchange(op);                                                          // {on, off}: the strokes that came and went
    }
    // the eraser takes whole strokes
    function rub(x, y) {
      const r = 11 / k, reach = s => (s.h ? Math.max(r, s.z / 2) : r), hit = (r, a, b, c, d) => { const vx = c - a, vy = d - b, t = Math.max(0, Math.min(1, ((x - a) * vx + (y - b) * vy) / (vx * vx + vy * vy || 1))); return Math.hypot(x - a - t * vx, y - b - t * vy) < r; };
      let any = false;
      for (const s of strokes) { if (s.off) continue; for (let i = 0; i < Math.max(1, len(s) - 1); i++) { const a = at(s, i), b = at(s, Math.min(i + 1, len(s) - 1)); if (hit(reach(s), a[0], a[1], b[0], b[1])) { s.off = true; cur.gone.push(s); any = true; break; } } }
      if (any) redraw();
    }

    // ------------------------------------------------------------- the Pencil, through pointer events
    const writes = e => e.pointerType === 'pen' || e.pointerType === 'mouse' && e.button <= 0 || e.pointerType === 'touch' && st.finger;
    const press = e => (e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0.5);
    const note = e => { const d = now() - e.timeStamp; if (d >= 0 && d < 500 && stats.delay.length < 5000) stats.delay.push(d); };
    const seen = e => { if (e.pointerType !== 'pen') return; stats.pen = true; if (e.pressure > 0) { stats.pMin = Math.min(stats.pMin, e.pressure); stats.pMax = Math.max(stats.pMax, e.pressure); } };
    let id = null, last = 0;
    sheet.addEventListener('pointerdown', e => {
      if (cur && cur.how === 'pointer' && e.pointerId !== id && writes(e)) end(true);            // the end of the last stroke got lost
      if (cur || !writes(e)) return;
      id = e.pointerId; last = 0; try { sheet.setPointerCapture(id); } catch {}
      if (e.pointerType === 'pen') lastPen = now(); if (e.pointerType !== 'touch') e.preventDefault(); seen(e); begin(e.clientX, e.clientY, press(e), 'pointer');
    });
    sheet.addEventListener('pointermove', e => {
      if (!cur || cur.how !== 'pointer' || e.pointerId !== id) return;
      const t = now(); if (last && stats.gaps.length < 5000) stats.gaps.push(t - last); last = t; stats.moves++; if (e.pointerType === 'pen') lastPen = t;
      const all = e.getCoalescedEvents ? e.getCoalescedEvents() : [];                          // their pointerId can't be trusted in Safari 18
      for (const q of all.length ? all : [e]) { seen(q); add(q.clientX, q.clientY, press(q)); }
      if (!cur.erase) drawTail(cur.s, (e.getPredictedEvents ? e.getPredictedEvents() : []).slice(0, 2).map(q => [...place(q.clientX, q.clientY), width(cur.pr)]));
      note(e);
    });
    const up = ok => e => { if (!cur || cur.how !== 'pointer' || e.pointerId !== id) return; if (!ok) stats.cancelled++; if (e.pointerType === 'pen') lastPen = now(); end(ok); };
    sheet.addEventListener('pointerup', up(true)); sheet.addEventListener('pointercancel', up(false));

    // ------------------------------------------------------------- touch events, for what Safari does on its own
    // Safari scrolls with the Pencil as it does with a finger, unless the touch is refused here. A stroke whose pointerdown never
    // came (it happens with quick taps) is drawn from the touch itself. While you write, other touches are your hand.
    const stylus = t => t.touchType === 'stylus', find = e => [...e.changedTouches].find(stylus);
    sheet.addEventListener('touchstart', e => {
      const t = find(e);
      if (t) { e.preventDefault(); lastPen = now(); stats.pen = true; if (!cur) { stats.rescued++; begin(t.clientX, t.clientY, t.force || 0.5, 'touch'); } return; }
      if (cur || now() - lastPen < 350 || [...e.changedTouches].some(x => x.radiusX > 34)) { stats.palms++; e.preventDefault(); return; }
      if (st.finger) e.preventDefault();
    }, { passive: false });
    sheet.addEventListener('touchmove', e => { if (cur && e.cancelable) e.preventDefault(); const t = cur && cur.how === 'touch' && find(e); if (t) { lastPen = now(); add(t.clientX, t.clientY, t.force || 0.5); if (!cur.erase) drawTail(cur.s, []); } }, { passive: false });
    for (const [n, ok] of [['touchend', true], ['touchcancel', false]]) sheet.addEventListener(n, e => { if (find(e)) { lastPen = now(); if (cur && cur.how === 'touch') end(ok); } });
    for (const n of ['gesturestart', 'contextmenu', 'selectstart', 'dragstart']) sheet.addEventListener(n, e => e.preventDefault());
    for (const n of ['blur', 'pagehide']) addEventListener(n, () => end(true));
    let sy = null; addEventListener('scroll', () => { const y = root.scrollY; if (cur && sy != null) stats.scrolled += Math.abs(y - sy); sy = y; if (cur) box = sheet.getBoundingClientRect(); }, { passive: true, capture: true });

    const flip = (op, on) => { for (const s of op.on || []) s.off = !on; for (const s of op.off || []) s.off = on; redraw(); if (o.onchange) o.onchange(op); };
    const ro = new ResizeObserver(resize); ro.observe(sheet); if (o.view) ro.observe(o.view); resize();
    return { strokes, stats, redraw, state: st, busy: () => !!cur, finish: () => end(true), sincePen: () => now() - lastPen, hold(on) { held = on; if (!on) resize(); },
      load(list, p) { if (cur) end(true); strokes.length = done.length = undone.length = 0; for (const s of list) strokes.push(s); Object.assign(st, p); redraw(); },
      set(p) { const was = st.paper + st.lines; Object.assign(st, p); if (st.paper + st.lines !== was) redraw(); },
      undo() { const op = done.pop(); if (op) { undone.push(op); flip(op, false); } }, redo() { const op = undone.pop(); if (op) { done.push(op); flip(op, true); } },
      clear() { const on = strokes.filter(s => !s.off); if (on.length) { done.push({ off: on }); undone.length = 0; flip({ off: on }, true); } return on; },
      bring(on) { const op = { on: on.filter(s => s.off) }; if (op.on.length) { done.push(op); undone.length = 0; flip(op, true); } },      // back again, whatever was written since
      depth: () => strokes.reduce((d, s) => (s.off ? d : Math.max(d, span(s)[3])), 0),
      can: () => ({ undo: done.length > 0, redo: undone.length > 0, clear: strokes.some(s => !s.off) }) };
  }
  root.INK = { paper, INKS, PAPERS, RULE, DOTS, SHEER };
})(window);
