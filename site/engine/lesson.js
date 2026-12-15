/* Learning Hub interactive lessons: shared engine.
 * A lesson page declares <meta name="lh-module" content="p01"> and loads this file. The engine adds:
 * top bar + XP, section rail, step-by-step derivations, simulation helpers (LH.*), auto-checked
 * problems with hints/solutions, the 10-question mastery check (8/10 masters the module), badges,
 * and the learning-path map. Progress lives in localStorage ('lh.lessons'), shared with the app.
 */
(function () {
  'use strict';
  const SCRIPT = document.currentScript;
  const ROOT = SCRIPT ? SCRIPT.src.replace(/engine\/lesson\.js(\?.*)?$/, '') : '../';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const h = (tag, attrs = {}, html) => { const e = document.createElement(tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (html != null) e.innerHTML = html; return e; };

  // ---------------------------------------------------------------- course registry
  // Classical mechanics path: 20 maths modules (m01–m20) + 16 physics modules (p01–p16).
  const M = (id, n, kind, course, t, path, pre, stage, ready) => ({ id, n, kind, course, t, path, pre, stage, ready: !!ready });
  const MA = '02-mathematics/', PH = '03-physics/classical-mechanics/';
  const COURSE = [
    M('m01', 1, 'maths', 'MA-106', 'Functions, exponentials & logarithms', MA + 'ma-106-classical-algebra/01-functions.html', [], 1, true),
    M('m02', 2, 'maths', 'MA-106', 'Trigonometry & polar coordinates', MA + 'ma-106-classical-algebra/02-trigonometry-polar.html', ['m01'], 1, true),
    M('m04', 4, 'maths', 'MA-105', 'Limits & continuity', MA + 'ma-105-calculus/04-limits.html', ['m01'], 1, true),
    M('m05', 5, 'maths', 'MA-105', 'Derivatives', MA + 'ma-105-calculus/05-derivatives.html', ['m04'], 1, true),
    M('m08', 8, 'maths', 'MA-104', 'Vectors, dot & cross products', MA + 'ma-104-linear-algebra/08-vectors.html', ['m02'], 1, true),
    M('p01', 1, 'physics', 'PH-101', 'Kinematics & reference frames', PH + '01-kinematics.html', ['m02', 'm05', 'm08'], 1, true),
    M('m15', 15, 'maths', 'MA-110', 'First-order ODEs', MA + 'ma-110-odes/15-first-order-odes.html', ['m05', 'm06'], 1, true),
    M('p02', 2, 'physics', 'PH-101', "Newton's laws, friction & drag", PH + '02-newtons-laws.html', ['p01', 'm15'], 1, true),
    M('m03', 3, 'maths', 'MA-106', 'Complex numbers & phasors', MA + 'ma-106-classical-algebra/03-complex-numbers.html', ['m02'], 2, true),
    M('m06', 6, 'maths', 'MA-105', 'Integrals & the fundamental theorem', MA + 'ma-105-calculus/06-integrals.html', ['m05'], 2, true),
    M('m07', 7, 'maths', 'MA-105', 'Taylor series & approximation', MA + 'ma-105-calculus/07-taylor-series.html', ['m06'], 2, true),
    M('m11', 11, 'maths', 'MA-109', 'Partial derivatives & gradients', MA + 'ma-109-vector-calculus/11-partial-derivatives.html', ['m05', 'm08'], 2, true),
    M('m13', 13, 'maths', 'MA-109', 'Vector fields, line integrals & curl', MA + 'ma-109-vector-calculus/13-vector-fields.html', ['m11', 'm06'], 2, true),
    M('m16', 16, 'maths', 'MA-110', 'Second-order linear ODEs', MA + 'ma-110-odes/16-second-order-odes.html', ['m15', 'm03'], 2, true),
    M('p03', 3, 'physics', 'PH-101', 'Work, energy & potentials', PH + '03-energy.html', ['p02', 'm06', 'm07', 'm11', 'm13'], 2, true),
    M('p04', 4, 'physics', 'PH-101', 'Momentum & systems of particles', PH + '04-momentum.html', ['p02', 'm06'], 2, true),
    M('p05', 5, 'physics', 'PH-101', 'Rotation & angular momentum', PH + '05-rotation.html', ['p04', 'm08'], 2, true),
    M('p06', 6, 'physics', 'PH-101', 'Oscillations & resonance', PH + '06-oscillations.html', ['p03', 'm03', 'm16'], 2, true),
    M('m09', 9, 'maths', 'MA-104', 'Matrices, determinants & rotations', MA + 'ma-104-linear-algebra/09-matrices.html', ['m08'], 3, true),
    M('m10', 10, 'maths', 'MA-104', 'Eigenvalues & the spectral theorem', MA + 'ma-104-linear-algebra/10-eigenvalues.html', ['m09'], 3, true),
    M('m12', 12, 'maths', 'MA-109', 'Multiple integrals & Jacobians', MA + 'ma-109-vector-calculus/12-multiple-integrals.html', ['m06', 'm11'], 3, true),
    M('m14', 14, 'maths', 'MA-109', 'Divergence & Stokes; curvilinear coordinates', MA + 'ma-109-vector-calculus/14-divergence-stokes.html', ['m13', 'm12'], 3, true),
    M('p07', 7, 'physics', 'PH-101', 'Central forces & gravitation', PH + '07-central-forces.html', ['p03', 'm02', 'm13', 'm14'], 3, true),
    M('p08', 8, 'physics', 'PH-101', 'Non-inertial & rotating frames', PH + '08-rotating-frames.html', ['p01', 'p05', 'm09'], 3, true),
    M('p09', 9, 'physics', 'PH-102', 'Rigid-body dynamics', PH + '09-rigid-bodies.html', ['p05', 'm09', 'm10', 'm12'], 3, true),
    M('m17', 17, 'maths', 'MA-110', 'Systems of ODEs & phase plane', MA + 'ma-110-odes/17-systems-phase-plane.html', ['m16', 'm10'], 4, true),
    M('m18', 18, 'maths', 'MA-110', 'Numerical methods & symplectic integrators', MA + 'ma-110-odes/18-numerical-methods.html', ['m16'], 4, true),
    M('m19', 19, 'maths', 'MA-111', 'Calculus of variations & Legendre transform', MA + 'ma-111-methods/19-calculus-of-variations.html', ['m11', 'm06'], 4, true),
    M('m20', 20, 'maths', 'MA-111', 'Fourier series', MA + 'ma-111-methods/20-fourier-series.html', ['m06', 'm03'], 4, true),
    M('p10', 10, 'physics', 'PH-102', 'Least action & Lagrangian mechanics', PH + '10-lagrangian.html', ['p03', 'm19'], 4, true),
    M('p11', 11, 'physics', 'PH-102', "Symmetry & Noether's theorem", PH + '11-noether.html', ['p10'], 4, true),
    M('p12', 12, 'physics', 'PH-102', 'Hamiltonian mechanics & phase space', PH + '12-hamiltonian.html', ['p11', 'm18', 'm19'], 4, true),
    M('p13', 13, 'physics', 'PH-102', 'Canonical transformations & Hamilton–Jacobi', PH + '13-hamilton-jacobi.html', ['p12'], 4, true),
    M('p14', 14, 'physics', 'PH-102', 'Small oscillations & normal modes', PH + '14-normal-modes.html', ['p10', 'm10', 'm17'], 4, true),
    M('p15', 15, 'physics', 'PH-102', 'Nonlinear dynamics & chaos', PH + '15-chaos.html', ['p12', 'm17'], 4, true),
    M('p16', 16, 'physics', 'PH-102', 'Capstone: continuum waves & a solar-system simulator', PH + '16-capstone.html', ['p14', 'm18', 'm20'], 4, true),
  ];
  const STAGES = {
    1: ['Foundations → motion', 'Functions, limits, derivatives and vectors, then describing and causing motion.'],
    2: ['Energy, momentum, oscillation', 'Integrals, Taylor series, fields and ODEs power the conservation laws and resonance.'],
    3: ['Orbits, frames & rigid bodies', 'Linear algebra and multivariable integrals for gravitation, rotating frames and spinning bodies.'],
    4: ['Analytical mechanics', 'Variational calculus, phase space and numerical integration: Lagrange, Hamilton, chaos.'],
  };
  const byId = Object.fromEntries(COURSE.map(m => [m.id, m]));
  const label = m => `${m.kind === 'maths' ? 'Maths' : 'Physics'} ${m.n}`;

  // ---------------------------------------------------------------- state & XP
  const KEY = 'lh.lessons';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  let S = load(); S.xp = S.xp || 0; S.mods = S.mods || {};
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
  const LEVELS = ['Novice', 'Apprentice', 'Calculator', 'Derivator', 'Integrator', 'Analyst', 'Mechanician', 'Lagrangian', 'Hamiltonian', 'Laureate'];
  const levelOf = xp => { let n = 0; while (xp >= 150 * (n + 1) * (n + 2) / 2) n++; return n; };   // 150, 450, 900, …
  const MOD = (document.querySelector('meta[name="lh-module"]') || {}).content || null;
  const ms = id => (S.mods[id] = S.mods[id] || { xp: 0, got: {}, quiz: 0, mastered: false });
  function award(key, pts, why) {
    if (!MOD) return;
    const m = ms(MOD);
    if (m.got[key]) return false;
    m.got[key] = 1; m.xp += pts; const before = levelOf(S.xp); S.xp += pts; save();
    toast(`+${pts} XP · ${why}`);
    if (levelOf(S.xp) > before) setTimeout(() => toast(`Level up! ${LEVELS[Math.min(levelOf(S.xp), LEVELS.length - 1)]}`), 1400);
    paintXP();
    return true;
  }
  let toastT, toastQ = Promise.resolve();
  function toast(msg) {
    toastQ = toastQ.then(() => new Promise(res => {
      let t = $('.toast'); if (!t) { t = h('div', { class: 'toast', role: 'status' }); document.body.append(t); }
      t.textContent = msg; t.classList.add('on'); clearTimeout(toastT);
      toastT = setTimeout(() => { t.classList.remove('on'); setTimeout(res, 250); }, 1300);
    }));
  }
  function paintXP() {
    const c = $('.xpchip'); if (!c) return;
    const lv = levelOf(S.xp);
    c.innerHTML = `<i>★ ${S.xp.toLocaleString()}</i><span class="lv">Lv ${lv + 1} · ${LEVELS[Math.min(lv, LEVELS.length - 1)]}</span>`;
  }

  // ---------------------------------------------------------------- page chrome
  function chrome() {
    const track = (document.querySelector('meta[name="lh-track"]') || {}).content || 'physics';
    document.documentElement.style.setProperty('--c', `var(--${track})`);
    const back = ROOT + 'index.html#articles/' + track + '/' + ((document.querySelector('meta[name="lh-area-id"]') || {}).content || '');
    const bar = h('div', { class: 'lbar' }, `<a class="back" href="${back}">Learning Hub</a><span class="sp"></span>
      ${!MOD || byId[MOD] ? `<a class="pathlink" href="${ROOT}notes/${PH}00-learning-path.html">Path</a>` : ''}<div class="xpchip"></div><i class="lprog"></i>`);
    document.body.prepend(bar);
    paintXP();
    addEventListener('scroll', () => { const max = document.documentElement.scrollHeight - innerHeight; $('.lprog').style.width = (max > 0 ? 100 * scrollY / max : 0) + '%'; }, { passive: true });
    // section rail
    const parts = $$('section.part[id]');
    if (parts.length && !$('.toc')) {
      const toc = h('nav', { class: 'toc', 'aria-label': 'Sections' }, parts.map(p => `<a href="#${p.id}" data-p="${p.id}">${p.dataset.short || p.querySelector('h2')?.textContent || p.id}</a>`).join(''));
      (parts[0].before ? parts[0] : document.body).before(toc);
      const io = new IntersectionObserver(es => es.forEach(e => {
        if (!e.isIntersecting) return;
        const a = toc.querySelector(`[data-p="${e.target.id}"]`); if (a) a.classList.add('done');
        if (MOD) { const m = ms(MOD); m.seen = m.seen || {}; if (!m.seen[e.target.id]) { m.seen[e.target.id] = 1; save(); } }
      }), { rootMargin: '0px 0px -70% 0px' });
      parts.forEach(p => io.observe(p));
      if (MOD && S.mods[MOD] && S.mods[MOD].seen) for (const id in S.mods[MOD].seen) toc.querySelector(`[data-p="${id}"]`)?.classList.add('done');
    }
  }

  // ---------------------------------------------------------------- step-by-step derivations
  function steps() {
    $$('.steps').forEach((box, bi) => {
      const st = $$(':scope > .step', box); if (st.length < 2) return;
      const id = box.dataset.id || 'd' + bi;
      const done = MOD && S.mods[MOD] && S.mods[MOD].got['steps:' + id];
      let shown = done ? st.length : 1;
      const ctl = h('div', { class: 'row' });
      const next = h('button', { class: 'btn pri', type: 'button' }), all = h('button', { class: 'btn ghost', type: 'button' }, 'Show all');
      ctl.append(next, all); box.after(ctl);
      const paint = () => {
        st.forEach((s, i) => s.classList.toggle('hide', i >= shown));
        next.textContent = shown < st.length ? `Next step (${shown}/${st.length})` : 'Derivation complete';
        next.disabled = shown >= st.length; all.hidden = shown >= st.length;
        if (shown >= st.length) award('steps:' + id, 10, 'derivation');
      };
      next.onclick = () => { shown++; paint(); };
      all.onclick = () => { shown = st.length; paint(); };
      paint();
    });
  }

  // ---------------------------------------------------------------- answer checking
  // Accepts numbers and simple expressions: 2*pi/3, sqrt(2)*9.8, 1.2e3, 3^2, ln(2)
  function num(s) {
    s = String(s).trim().toLowerCase().replace(/×/g, '*').replace(/−/g, '-').replace(/,/g, '').replace(/π/g, 'pi').replace(/\^/g, '**');
    // log = natural log (as in mathematics); log10 and log2 for the others
    const FN = ['pi', 'sqrt', 'cbrt', 'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'sinh', 'cosh', 'tanh', 'asinh', 'acosh', 'atanh', 'ln', 'log', 'log10', 'log2', 'exp', 'abs', 'e'];
    const VAL = [Math.PI, Math.sqrt, Math.cbrt, Math.sin, Math.cos, Math.tan, Math.asin, Math.acos, Math.atan, Math.sinh, Math.cosh, Math.tanh, Math.asinh, Math.acosh, Math.atanh, Math.log, Math.log, Math.log10, Math.log2, Math.exp, Math.abs, Math.E];
    if (!s || !/^[0-9+\-*/().\se]*$/.test(s.replace(/\b(pi|sqrt|cbrt|asinh|acosh|atanh|sinh|cosh|tanh|asin|acos|atan|sin|cos|tan|ln|log10|log2|log|exp|abs)\b/g, ''))) return NaN;
    try {
      const f = new Function(...FN, `return (${s});`);
      const v = f(...VAL);
      return typeof v === 'number' ? v : NaN;
    } catch { return NaN; }
  }
  const close = (got, want, tol) => Math.abs(got - want) <= (want === 0 ? 1e-6 : Math.abs(want) * tol);

  const TIER = { core: ['Core', 20], adv: ['Advanced', 40], boss: ['Boss problem', 100] };
  function problems() {
    let n = 0, lastTier = null;
    $$('.prob').forEach(p => {
      n++;
      const id = p.dataset.id || 'p' + n, tier = p.dataset.tier || 'core', [tname, pts] = TIER[tier] || TIER.core;
      if (tier !== lastTier && p.closest('.pset')) {
        p.before(h('div', { class: 'tierh ' + tier }, `<i>${tname}</i>${tier === 'core' ? 'Build the skill' : tier === 'adv' ? 'Stretch it' : 'Prove you own it'}`));
        lastTier = tier;
      }
      if (tier === 'boss') p.classList.add('boss');
      const head = h('div', { class: 'ph' }, `<b>${p.dataset.title ? p.dataset.title : 'Problem ' + n}</b><span>+${pts} XP</span>`);
      p.prepend(head);
      const key = 'prob:' + id;
      const solved = () => { p.classList.add('solved'); };
      if (MOD && S.mods[MOD] && S.mods[MOD].got[key]) solved();
      const sol = p.querySelector('.reveal.solution');
      if (p.dataset.answer != null) {
        const wants = p.dataset.answer.split('|').map(num), labels = (p.dataset.labels || '').split('|'), tol = +(p.dataset.tol || 0.01);
        const units = (p.dataset.unit || '').split('|');
        const box = h('div', { class: 'ans' });
        const ins = wants.map((_, i) => {
          const w = h('div', { class: 'row', style: 'margin:6px 0' });
          if (labels[i]) w.append(h('span', { style: 'min-width:5.5em;color:var(--mute);font-size:14px' }, labels[i]));
          const inp = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: 'e.g. 2*pi/3', 'aria-label': labels[i] || 'Answer' });
          w.append(inp); if (units[i]) w.append(h('span', { class: 'unit' }, units[i]));
          box.append(w); return inp;
        });
        const btn = h('button', { class: 'btn pri', type: 'button' }, 'Check'), fb = h('div', { class: 'fb', 'aria-live': 'polite' });
        box.append(h('div', { class: 'row' }), fb); box.children[box.children.length - 2].append(btn);
        btn.onclick = () => {
          const got = ins.map(i => num(i.value));
          if (got.some(isNaN)) { fb.className = 'fb no'; fb.textContent = 'Enter a number or simple expression (e.g. 9.8*2, sqrt(2), pi/4).'; return; }
          const ok = got.map((g, i) => close(g, wants[i], tol));
          if (ok.every(Boolean)) { fb.className = 'fb ok'; fb.textContent = 'Correct.'; solved(); award(key, pts, tname); }
          else { fb.className = 'fb no'; fb.textContent = ins.length > 1 ? `Not yet: part ${ok.map((o, i) => o ? null : i + 1).filter(Boolean).join(', ')} off. Check your setup, units and signs.` : 'Not yet. Check your setup, units and signs — or open a hint.'; }
        };
        ins.forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') btn.click(); }));
        (p.querySelector('.reveal') || null) ? p.querySelector('.reveal').before(box) : p.append(box);
      } else if (sol) {
        // proof / derivation problems: self-assessed after reading the solution
        const btn = h('button', { class: 'btn', type: 'button', style: 'margin-top:10px' }, 'I solved it (compared with the solution)');
        btn.hidden = !(MOD && S.mods[MOD] && S.mods[MOD].got[key]) && true;
        sol.addEventListener('toggle', () => { if (sol.open) btn.hidden = false; });
        btn.onclick = () => { solved(); award(key, Math.round(pts * 0.75), tname + ' (proof)'); btn.disabled = true; };
        if (p.classList.contains('solved')) { btn.hidden = false; btn.disabled = true; }
        sol.after(btn);
      }
      $$('.reveal', p).forEach(d => { const s = d.querySelector('summary'); if (s && !s.textContent.trim()) s.textContent = d.classList.contains('solution') ? 'Full solution' : 'Hint'; });
    });
  }

  // ---------------------------------------------------------------- mastery check
  function quiz() {
    const qz = $('.quiz'); if (!qz) return;
    const qs = $$('.q', qz), picks = new Array(qs.length).fill(-1);
    qs.forEach((q, qi) => {
      const ul = q.querySelector('ul'); const items = $$('li', ul);
      const opts = h('div', { class: 'opts' });
      items.forEach((li, oi) => {
        const b = h('button', { class: 'opt', type: 'button' }, `<b>${'ABCDE'[oi]}</b><span>${li.innerHTML}</span>`);
        b.dataset.correct = li.hasAttribute('data-correct') ? '1' : '';
        b.onclick = () => { if (qz.classList.contains('graded')) return; picks[qi] = oi; $$('.opt', opts).forEach((x, k) => x.classList.toggle('sel', k === oi)); };
        opts.append(b);
      });
      ul.replaceWith(opts);
      q.querySelector('.ex')?.classList.add('ex');
    });
    const ctl = h('div', { class: 'row', style: 'margin-top:14px' });
    const submit = h('button', { class: 'btn pri', type: 'button' }, 'Submit answers'), retry = h('button', { class: 'btn', type: 'button', hidden: '' }, 'Try again');
    const out = h('div', { 'aria-live': 'polite', style: 'margin-top:12px' });
    ctl.append(submit, retry); qz.append(ctl, out);
    const best = MOD && S.mods[MOD] ? S.mods[MOD].quiz || 0 : 0;
    if (best) out.innerHTML = `<p class="score">Best: ${best}/${qs.length}${best >= 8 ? ' · mastered' : ''}</p>`;
    submit.onclick = () => {
      if (picks.includes(-1)) { out.innerHTML = `<p style="color:var(--bad)">Answer all ${qs.length} questions first (${picks.filter(x => x < 0).length} left).</p>`; return; }
      let score = 0;
      qs.forEach((q, qi) => $$('.opt', q).forEach((b, oi) => {
        if (b.dataset.correct) b.classList.add('right');
        if (oi === picks[qi]) { if (b.dataset.correct) score++; else b.classList.add('wrong'); }
      }));
      qz.classList.add('graded'); submit.hidden = true; retry.hidden = false;
      const m = ms(MOD); m.quiz = Math.max(m.quiz || 0, score);
      const pass = score >= Math.ceil(qs.length * 0.8);
      if (pass && !m.mastered) { m.mastered = true; m.masteredAt = Date.now(); }
      save();
      const me = byId[MOD], nx = me && nextOf(me);
      out.innerHTML = `<p class="score">${score}/${qs.length}</p>` + (pass
        ? `<div class="badge-earned"><span class="medal">🏅</span><div><b style="color:var(--ink)">Module mastered: ${me ? me.t : ''}</b><br><span style="color:var(--mute);font-size:14px">Badge earned. ${nx ? `Next on your path: <a href="${ROOT}notes/${nx.path}">${label(nx)} · ${nx.t}</a>${nx.ready ? '' : ' (coming soon)'}` : ''}</span></div></div>`
        : `<p style="color:var(--mute)">You need ${Math.ceil(qs.length * 0.8)}/${qs.length} to master this module. Read the explanations, revisit the sections they point to, and try again.</p>`);
      if (pass) award('mastery', 150, 'module mastered');
      out.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };
    retry.onclick = () => {
      picks.fill(-1); qz.classList.remove('graded'); $$('.opt', qz).forEach(b => b.classList.remove('sel', 'right', 'wrong'));
      submit.hidden = false; retry.hidden = true; out.innerHTML = ''; qs[0].scrollIntoView({ behavior: 'smooth' });
    };
  }

  // ---------------------------------------------------------------- learning path
  const statusOf = m => {
    const st = S.mods[m.id];
    if (st && st.mastered) return 'mastered';
    if (!m.ready) return 'soon';
    if (m.pre.some(p => !(S.mods[p] && S.mods[p].mastered))) return 'locked';
    return st && st.xp ? 'progress' : 'open';
  };
  const nextOf = m => { const i = COURSE.indexOf(m); return COURSE.slice(i + 1).find(x => statusOf(x) !== 'mastered') || null; };
  function map() {
    const el = $('#lh-map'); if (!el) return;
    const done = COURSE.filter(m => statusOf(m) === 'mastered').length;
    const nextUp = COURSE.find(m => m.ready && !['mastered'].includes(statusOf(m)));
    let html = `<div class="box hook"><span class="bt">Your progress</span><p style="margin:0"><b>${done}/${COURSE.length}</b> modules mastered · <b>${S.xp.toLocaleString()}</b> XP · Level ${levelOf(S.xp) + 1} ${LEVELS[Math.min(levelOf(S.xp), LEVELS.length - 1)]}${nextUp ? `<br>Next up: <a href="${ROOT}notes/${nextUp.path}">${label(nextUp)} · ${nextUp.t}</a>` : ''}</p></div>
      <div class="legend"><span>🏅 mastered</span><span>▶ open</span><span>🔒 prerequisites not mastered (you can still open it)</span><span>⏳ coming soon</span></div>`;
    for (const s of [1, 2, 3, 4]) {
      html += `<div class="stage"><h3>Stage ${s} · ${STAGES[s][0]}</h3><p>${STAGES[s][1]}</p><div class="mods">`;
      for (const m of COURSE.filter(x => x.stage === s)) {
        const st = statusOf(m), mx = S.mods[m.id] || {};
        const icon = { mastered: '🏅', open: '▶', progress: '▶', locked: '🔒', soon: '⏳' }[st];
        const pre = m.pre.length ? 'Needs ' + m.pre.map(p => label(byId[p])).join(', ') : 'No prerequisites';
        const tag = m.ready ? 'a' : 'div';
        html += `<${tag} class="mod ${st}" style="--mc:var(--${m.kind})" ${m.ready ? `href="${ROOT}notes/${m.path}"` : ''}>
          <small>${label(m)} · ${m.course}</small><b>${m.t}</b><small>${pre}</small><span class="st">${icon}</span>
          ${mx.xp ? `<div class="bar"><i style="width:${Math.min(100, Math.round((mx.quiz || 0) * 10))}%"></i></div>` : ''}</${tag}>`;
      }
      html += '</div></div>';
    }
    el.innerHTML = html;
  }
  function nextBox() {
    const el = $('#lh-next'); if (!el || !MOD) return;
    const me = byId[MOD]; if (!me) return;
    const uses = COURSE.filter(m => m.pre.includes(MOD));
    el.innerHTML = `<div class="box used"><span class="bt">Where this leads</span><p style="margin:0">${uses.length ? 'This module is a prerequisite for ' + uses.map(m => `${m.ready ? `<a href="${ROOT}notes/${m.path}">` : ''}${label(m)} · ${m.t}${m.ready ? '</a>' : ''}`).join('; ') + '.' : ''} <a href="${ROOT}notes/${PH}00-learning-path.html">See the whole learning path →</a></p></div>`;
  }

  // ---------------------------------------------------------------- simulation toolkit
  const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const COL = () => ({ ink: css('--ink'), text: css('--text'), mute: css('--mute'), dim: css('--dim'), line: 'rgba(255,255,255,.08)', line2: 'rgba(255,255,255,.18)', physics: css('--physics'), maths: css('--maths'), good: css('--good'), bad: css('--bad'), xp: css('--xp'), violet: '#c98bff', cyan: '#4cc9e6', pink: '#ff6fae' });

  // A canvas sized to its container with a math-coordinate view. Returns helpers.
  function stage(canvas, { aspect = 0.6, view = [-1, 1, -1, 1], pad = 28, equal = false } = {}) {
    const ctx = canvas.getContext('2d');
    const g = { ctx, canvas, W: 0, H: 0, view: view.slice(), pad, equal, C: COL() };
    g.resize = () => {
      const w = canvas.parentElement.clientWidth, hgt = Math.round(Math.max(220, Math.min(520, w * aspect)));
      const dpr = Math.min(2, devicePixelRatio || 1);
      canvas.width = w * dpr; canvas.height = hgt * dpr; canvas.style.height = hgt + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); g.W = w; g.H = hgt;
      if (g.equal) { // keep x and y scales equal by widening the narrower range
        const [x0, x1, y0, y1] = g.view0 || (g.view0 = g.view.slice());
        const sx = (w - 2 * pad) / (x1 - x0), sy = (hgt - 2 * pad) / (y1 - y0), s = Math.min(sx, sy);
        const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, hx = (w - 2 * pad) / s / 2, hy = (hgt - 2 * pad) / s / 2;
        g.view = [cx - hx, cx + hx, cy - hy, cy + hy];
      }
    };
    g.setView = v => { g.view = v.slice(); g.view0 = v.slice(); g.resize(); };
    g.X = x => g.pad + (x - g.view[0]) / (g.view[1] - g.view[0]) * (g.W - 2 * g.pad);
    g.Y = y => g.H - g.pad - (y - g.view[2]) / (g.view[3] - g.view[2]) * (g.H - 2 * g.pad);
    g.ix = px => g.view[0] + (px - g.pad) / (g.W - 2 * g.pad) * (g.view[1] - g.view[0]);
    g.iy = py => g.view[2] + (g.H - g.pad - py) / (g.H - 2 * g.pad) * (g.view[3] - g.view[2]);
    g.clear = () => { ctx.clearRect(0, 0, g.W, g.H); };
    g.grid = (dx = 1, dy = 1, { labels = true, xl = '', yl = '' } = {}) => {
      const [x0, x1, y0, y1] = g.view; ctx.lineWidth = 1;
      ctx.strokeStyle = g.C.line; ctx.beginPath();
      for (let x = Math.ceil(x0 / dx) * dx; x <= x1 + 1e-9; x += dx) { ctx.moveTo(g.X(x), g.Y(y0)); ctx.lineTo(g.X(x), g.Y(y1)); }
      for (let y = Math.ceil(y0 / dy) * dy; y <= y1 + 1e-9; y += dy) { ctx.moveTo(g.X(x0), g.Y(y)); ctx.lineTo(g.X(x1), g.Y(y)); }
      ctx.stroke();
      ctx.strokeStyle = g.C.line2; ctx.beginPath();
      if (y0 <= 0 && y1 >= 0) { ctx.moveTo(g.X(x0), g.Y(0)); ctx.lineTo(g.X(x1), g.Y(0)); }
      if (x0 <= 0 && x1 >= 0) { ctx.moveTo(g.X(0), g.Y(y0)); ctx.lineTo(g.X(0), g.Y(y1)); }
      ctx.stroke();
      if (labels) {
        ctx.fillStyle = g.C.dim; ctx.font = '11px ui-monospace,Menlo,monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        const yb = y0 <= 0 && y1 >= 0 ? 0 : y0;
        for (let x = Math.ceil(x0 / dx) * dx; x <= x1 + 1e-9; x += dx) if (Math.abs(x) > 1e-9) ctx.fillText(+x.toFixed(3), g.X(x), Math.min(g.H - 14, g.Y(yb) + 4));
        ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        const xb = x0 <= 0 && x1 >= 0 ? 0 : x0;
        for (let y = Math.ceil(y0 / dy) * dy; y <= y1 + 1e-9; y += dy) if (Math.abs(y) > 1e-9) ctx.fillText(+y.toFixed(3), Math.max(26, g.X(xb) - 4), g.Y(y));
        ctx.fillStyle = g.C.mute; ctx.font = '12px Inter,sans-serif';
        if (xl) { ctx.textAlign = 'right'; ctx.textBaseline = 'bottom'; ctx.fillText(xl, g.W - 6, g.Y(yb) - 4); }
        if (yl) { ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText(yl, g.X(xb) + 6, 6); }
      }
    };
    g.fn = (f, color, { w = 2.5, from = g.view[0], to = g.view[1], dash = null } = {}) => {
      ctx.strokeStyle = color; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.beginPath();
      let pen = false; const N = Math.max(200, g.W);
      for (let i = 0; i <= N; i++) {
        const x = from + (to - from) * i / N, y = f(x);
        if (!isFinite(y) || Math.abs(y) > 1e6) { pen = false; continue; }
        pen ? ctx.lineTo(g.X(x), g.Y(y)) : ctx.moveTo(g.X(x), g.Y(y)); pen = true;
      }
      ctx.stroke(); ctx.setLineDash([]);
    };
    g.path = (pts, color, { w = 2.5, dash = null, close = false, fill = null } = {}) => {
      if (!pts.length) return;
      ctx.strokeStyle = color; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.beginPath();
      pts.forEach(([x, y], i) => i ? ctx.lineTo(g.X(x), g.Y(y)) : ctx.moveTo(g.X(x), g.Y(y)));
      if (close) ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      ctx.stroke(); ctx.setLineDash([]);
    };
    g.dot = (x, y, color, r = 5) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(g.X(x), g.Y(y), r, 0, 7); ctx.fill(); };
    g.ring = (x, y, color, r = 9) => { ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(g.X(x), g.Y(y), r, 0, 7); ctx.stroke(); };
    g.arrow = (x, y, vx, vy, color, text, { w = 2.5, px = false } = {}) => {   // vector from (x,y); px: (vx,vy) given in pixels
      const ax = g.X(x), ay = g.Y(y), bx = px ? ax + vx : g.X(x + vx), by = px ? ay - vy : g.Y(y + vy);
      const L = Math.hypot(bx - ax, by - ay); if (L < 1) return;
      const ux = (bx - ax) / L, uy = (by - ay) / L, hd = Math.min(10, L * 0.4);
      ctx.strokeStyle = ctx.fillStyle = color; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx - ux * hd * 0.7, by - uy * hd * 0.7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - ux * hd - uy * hd * 0.5, by - uy * hd + ux * hd * 0.5); ctx.lineTo(bx - ux * hd + uy * hd * 0.5, by - uy * hd - ux * hd * 0.5); ctx.closePath(); ctx.fill();
      if (text) { ctx.font = '600 13px Inter,sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'; ctx.fillText(text, bx + 4, by - 2); }
    };
    g.text = (s, x, y, color, { size = 13, align = 'left', base = 'alphabetic', px = false, weight = 500 } = {}) => {
      ctx.fillStyle = color; ctx.font = `${weight} ${size}px Inter,sans-serif`; ctx.textAlign = align; ctx.textBaseline = base;
      ctx.fillText(s, px ? x : g.X(x), px ? y : g.Y(y));
    };
    g.resize();
    let rT; addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(() => { g.resize(); g.onresize && g.onresize(); }, 80); });
    return g;
  }

  // Sliders: LH.controls(simEl, [{id,label,min,max,step,value,unit,fmt}], onChange) -> values object
  function controls(sim, defs, onChange) {
    let ctl = sim.querySelector('.ctl'); if (!ctl) { ctl = h('div', { class: 'ctl' }); sim.querySelector('canvas').after(ctl); }
    const vals = {};
    defs.forEach(d => {
      vals[d.id] = d.value;
      const lab = h('label', {}, `<span>${d.label}</span>`);
      const r = h('input', { type: 'range', min: d.min, max: d.max, step: d.step || (d.max - d.min) / 100, value: d.value, 'aria-label': d.label.replace(/<[^>]*>/g, '') });
      const o = h('output'); const fmt = d.fmt || (v => (+v).toFixed(d.dp != null ? d.dp : 2) + (d.unit ? ' ' + d.unit : ''));
      o.textContent = fmt(d.value);
      r.oninput = () => { vals[d.id] = +r.value; o.textContent = fmt(+r.value); onChange && onChange(vals, d.id); touched(sim); };
      lab.append(r, o); ctl.append(lab);
      vals['_set_' + d.id] = v => { r.value = v; vals[d.id] = +v; o.textContent = fmt(+v); };
    });
    return vals;
  }
  function touched(sim) { const id = sim.id || sim.dataset.id; if (id) award('sim:' + id, 5, 'experiment'); }

  // Animation loop that pauses when the sim is off-screen. step(dt seconds) -> keep going?
  function loop(sim, step) {
    let on = false, vis = true, last = 0, raf = 0;
    const tick = t => { const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t; const more = step(dt); if (more === false) { api.stop(); return; } raf = requestAnimationFrame(tick); };
    const api = {
      get running() { return on; },
      start() { if (on) return; on = true; last = 0; if (vis) raf = requestAnimationFrame(tick); api.onstate && api.onstate(true); },
      stop() { on = false; cancelAnimationFrame(raf); api.onstate && api.onstate(false); },
      toggle() { on ? api.stop() : api.start(); },
    };
    new IntersectionObserver(es => es.forEach(e => { vis = e.isIntersecting; if (on) { cancelAnimationFrame(raf); last = 0; if (vis) raf = requestAnimationFrame(tick); } })).observe(sim);
    return api;
  }
  // Drag helper: onDrag(x, y, phase) in math coordinates
  function drag(g, hit, onDrag) {
    let active = false;
    const pos = e => { const r = g.canvas.getBoundingClientRect(); return [g.ix(e.clientX - r.left), g.iy(e.clientY - r.top), e.clientX - r.left, e.clientY - r.top]; };
    g.canvas.addEventListener('pointerdown', e => { const [x, y, px, py] = pos(e); if (hit(x, y, px, py)) { active = true; g.canvas.setPointerCapture(e.pointerId); onDrag(x, y, 'start'); touched(g.canvas.closest('.sim')); e.preventDefault(); } });
    g.canvas.addEventListener('pointermove', e => { if (!active) return; const [x, y] = pos(e); onDrag(x, y, 'move'); });
    const end = () => { if (active) { active = false; onDrag(NaN, NaN, 'end'); } };
    g.canvas.addEventListener('pointerup', end); g.canvas.addEventListener('pointercancel', end);
  }
  const fmt = (v, dp = 2) => (Math.abs(v) < 1e-12 ? 0 : v).toFixed(dp);

  // ---------------------------------------------------------------- KaTeX
  function typeset(cb) {
    const add = (tag, attrs) => new Promise(ok => { const e = document.createElement(tag); Object.assign(e, attrs); e.onload = ok; e.onerror = ok; document.head.append(e); });
    const CDN = 'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/';
    add('link', { rel: 'stylesheet', href: CDN + 'katex.min.css' });
    add('script', { src: CDN + 'katex.min.js' }).then(() => add('script', { src: CDN + 'contrib/auto-render.min.js' })).then(() => {
      if (window.renderMathInElement) renderMathInElement(document.body, { delimiters: [{ left: '$$', right: '$$', display: true }, { left: '\\[', right: '\\]', display: true }, { left: '\\(', right: '\\)', display: false }, { left: '$', right: '$', display: false }], throwOnError: false, ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code', 'input', 'canvas'] });
      cb && cb();
    });
  }

  window.LH = { stage, controls, loop, drag, fmt, award, toast, COL, COURSE, ROOT, num };
  function boot() {
    const fonts = h('link', { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600&display=swap' });
    document.head.append(fonts);
    chrome(); steps(); problems(); quiz(); map(); nextBox(); typeset();
    if (MOD) { const m = ms(MOD); m.last = Date.now(); save(); }
  }
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', boot) : boot();
})();
