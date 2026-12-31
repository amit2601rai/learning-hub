// A small explicit-state model checker with its labs, shared by the modules on formal methods (Formal 1–4).
// A spec is written twice: as JavaScript, which the page runs, and as TLA+ (spec.text), which the page shows.
// scripts/specs-selftest.js checks that every spec here still explores the number of states that TLC found for its TLA+ text.
(function (root) {
  'use strict';
  const key = s => JSON.stringify(s);
  const one = r => r ? [r] : [];
  const names = (N, a = 0) => [...Array(N).keys()].map(i => i + a);
  const upd = (a, i, v) => { const b = a.slice(); b[i] = v; return b; };
  const count = (a, v) => a.filter(x => x === v).length;

  // Explore the reachable state graph breadth-first.
  function explore(spec, c, limit = 300000, stop = null) {
    const acts = spec.actions(c);
    let hit = -1; const idx = new Map(), st = [], parent = [], pact = [], depth = [], succ = [];
    const add = (s, p, a) => { const k = key(s); if (idx.has(k)) return idx.get(k); const i = st.length; idx.set(k, i); st.push(s); parent.push(p); pact.push(a); depth.push(p < 0 ? 0 : depth[p] + 1); succ.push(null); if (stop && hit < 0 && stop(s)) hit = i; return i; };
    spec.init(c).forEach(s => add(s, -1, null));
    let edges = 0, truncated = false;
    for (let i = 0; i < st.length && hit < 0; i++) {
      if (st.length > limit) { truncated = true; break; }
      const out = [];
      acts.forEach((a, ai) => a.next(st[i]).forEach(t => { const j = add(t, i, ai); out.push([j, ai]); edges++; }));
      succ[i] = out;
    }
    return { spec, c, acts, st, parent, pact, depth, succ, edges, truncated, idx, hit };
  }

  function trace(G, i) { const path = []; while (i >= 0) { path.push({ s: G.st[i], a: G.pact[i] === null ? null : G.acts[G.pact[i]].name, i }); i = G.parent[i]; } return path.reverse(); }

  function checkSafety(G) {
    const invs = G.spec.invs ? G.spec.invs(G.c) : {};
    if (G.hit >= 0) for (const n in invs) if (!invs[n](G.st[G.hit])) return { kind: 'invariant', name: n, trace: trace(G, G.hit) };
    for (let i = 0; i < G.st.length; i++) {
      if (!G.succ[i]) continue;
      for (const n in invs) if (!invs[n](G.st[i])) return { kind: 'invariant', name: n, trace: trace(G, i) };
      if (!G.spec.allowDeadlock && G.succ[i].every(([j]) => j === i)) return { kind: 'deadlock', name: 'Deadlock', trace: trace(G, i) };
    }
    return null;
  }

  // ---- liveness: P ~> Q under fairness, via fair SCCs in the ¬Q subgraph ----
  function tarjan(nodes, adj) {
    let index = 0; const ix = new Map(), low = new Map(), on = new Set(), stack = [], out = [];
    const nodeList = [...nodes];
    for (const root of nodeList) {
      if (ix.has(root)) continue;
      const work = [[root, 0]]; ix.set(root, index); low.set(root, index); index++; stack.push(root); on.add(root);
      while (work.length) {
        const top = work[work.length - 1], [v, k] = top, nb = adj(v);
        if (k < nb.length) {
          top[1]++; const w = nb[k]; if (!nodes.has(w)) continue;
          if (!ix.has(w)) { ix.set(w, index); low.set(w, index); index++; stack.push(w); on.add(w); work.push([w, 0]); }
          else if (on.has(w)) low.set(v, Math.min(low.get(v), ix.get(w)));
        } else {
          work.pop(); if (work.length) { const u = work[work.length - 1][0]; low.set(u, Math.min(low.get(u), low.get(v))); }
          if (low.get(v) === ix.get(v)) { const comp = new Set(); let w; do { w = stack.pop(); on.delete(w); comp.add(w); } while (w !== v); out.push(comp); }
        }
      }
    }
    return out;
  }

  function checkLiveness(G, fairness) {
    const L = G.spec.live ? G.spec.live(G.c) : null; if (!L) return null;
    const procs = G.spec.procs ? G.spec.procs(G.c) : [];
    const fairActs = p => new Set(G.acts.map((a, ai) => (a.proc === p && a.fair) ? ai : -1).filter(x => x >= 0));
    const FA = procs.map(fairActs);
    const enabled = (p, i) => G.succ[i].some(([, ai]) => FA[p].has(ai));
    const notQ = new Set(); G.st.forEach((s, i) => { if (G.succ[i] && !L.Q(s)) notQ.add(i); });
    // states reachable from a P∧¬Q state while staying in ¬Q
    const R = new Set(), q = [];
    notQ.forEach(i => { if (L.P(G.st[i])) { R.add(i); q.push(i); } });
    while (q.length) { const i = q.pop(); for (const [j] of G.succ[i]) if (notQ.has(j) && !R.has(j)) { R.add(j); q.push(j); } }
    const adj = i => G.succ[i].map(([j]) => j);
    function fairIn(nodes) {
      for (const C of tarjan(nodes, adj)) {
        // every state may stutter, so any SCC (even a single state) carries a cycle
        let ok = true, remove = null;
        for (let p = 0; p < procs.length && ok; p++) {
          if (fairness === 'none') break;
          let step = false; for (const i of C) for (const [j, ai] of G.succ[i]) if (C.has(j) && FA[p].has(ai)) step = true;
          if (step) continue;
          const en = [...C].filter(i => enabled(p, i));
          if (fairness === 'WF' && en.length === C.size) ok = false;
          if (fairness === 'SF' && en.length) { ok = false; remove = new Set([...C].filter(i => !enabled(p, i))); }
        }
        if (ok) return C;
        if (remove && remove.size) { const r = fairIn(remove); if (r) return r; }
      }
      return null;
    }
    const C = fairIn(R);
    if (!C) return { ok: true, name: L.name };
    // build a lasso: prefix to the SCC, then a tour of it taking every fair step it contains
    const entry = [...C].sort((a, b) => G.depth[a] - G.depth[b])[0];
    const pathIn = (from, to) => { if (from === to) return []; const prev = new Map([[from, null]]), qq = [from];
      while (qq.length) { const u = qq.shift(); for (const [v, ai] of G.succ[u]) if (C.has(v) && !prev.has(v)) { prev.set(v, [u, ai]); if (v === to) { const p = []; let x = to; while (x !== from) { const [pu, pa] = prev.get(x); p.push({ s: G.st[x], a: G.acts[pa].name, i: x }); x = pu; } return p.reverse(); } qq.push(v); } } return []; };
    const cycle = []; let cur = entry;
    const targets = [...C].filter(i => i !== entry);
    for (const t of targets) { cycle.push(...pathIn(cur, t)); cur = t; }
    for (const i of C) for (const [j, ai] of G.succ[i]) if (C.has(j) && G.acts[ai].fair && !cycle.some(x => x.a === G.acts[ai].name)) { cycle.push(...pathIn(cur, i)); cycle.push({ s: G.st[j], a: G.acts[ai].name, i: j }); cur = j; }
    cycle.push(...pathIn(cur, entry));
    return { ok: false, name: L.name, prefix: trace(G, entry), cycle, stutter: cycle.length === 0 };
  }


  // Does the spec implement a coarser one? spec.refine(c) = { map(state) -> coarse state, next(coarse) -> [[name, coarse]], show(coarse) }
  // Every step must be a step of the coarse spec, or change nothing there (stuttering).
  function checkRefine(G) {
    const R = G.spec.refine && G.spec.refine(G.c); if (!R) return null;
    const count = { steps: 0, stutter: 0 }; let bad = null;
    const abs = G.st.map(s => R.map(s)), keys = abs.map(key);
    for (let i = 0; i < G.st.length && !bad; i++) for (const [j, ai] of G.succ[i] || []) {
      if (keys[i] === keys[j]) { count.stutter++; continue; }
      if (R.next(abs[i]).some(([, t]) => key(t) === keys[j])) { count.steps++; continue; }
      bad = { kind: 'refinement', name: 'Refinement', trace: [...trace(G, i), { s: G.st[j], a: G.acts[ai].name, i: j }] }; break;
    }
    return { ...count, bad, map: R.map, show: R.show, step: (s, t) => { const a = R.map(s), b = R.map(t); if (key(a) === key(b)) return 'nothing happens'; const m = R.next(a).find(([, x]) => key(x) === key(b)); return m ? m[0] : 'not allowed'; } };
  }

  function run(spec, c, limit) {
    // large models stop at the first violation (breadth-first, so still a shortest one)
    const t0 = Date.now(), invs = spec.big && spec.big(c) && spec.invs ? Object.values(spec.invs(c)) : null;
    const G = explore(spec, c, limit, invs && (s => invs.some(f => !f(s)))), bad = checkSafety(G), goals = {};
    if (spec.goals) for (const [n, f] of Object.entries(spec.goals(c))) goals[n] = G.st.some((s, i) => f(s, () => !G.succ[i] || G.succ[i].every(([j]) => j === i)));
    const refine = bad ? null : checkRefine(G), live = bad || (refine && refine.bad) || c.fair === 'off' ? null : checkLiveness(G, c.fair || 'WF');
    let diam = 0; for (const d of G.depth) if (d > diam) diam = d;
    return { G, states: G.st.length, edges: G.edges, diam, bad: bad || (refine && refine.bad), refine, live, goals, ms: Date.now() - t0, truncated: G.truncated };
  }

  // ================================ specs ================================
  const SPECS = {};
  SPECS.diehard = {
    title: 'Die Hard jugs',
    consts: { S: 3, B: 5, T: 4 },
    vars: ['small', 'big'],
    init: () => [{ small: 0, big: 0 }],
    actions: ({ S, B }) => [
      { name: 'FillSmall', next: s => [{ small: S, big: s.big }] },
      { name: 'FillBig', next: s => [{ small: s.small, big: B }] },
      { name: 'EmptySmall', next: s => [{ small: 0, big: s.big }] },
      { name: 'EmptyBig', next: s => [{ small: s.small, big: 0 }] },
      { name: 'SmallToBig', next: s => { const p = Math.min(s.small, B - s.big); return [{ small: s.small - p, big: s.big + p }]; } },
      { name: 'BigToSmall', next: s => { const p = Math.min(s.big, S - s.small); return [{ small: s.small + p, big: s.big - p }]; } },
    ],
    invs: ({ T, S, B }) => ({ TypeOK: s => s.small >= 0 && s.small <= S && s.big >= 0 && s.big <= B, NotSolved: s => s.big !== T }),
    allowDeadlock: true,
    fmt: s => `small = ${s.small}, big = ${s.big}`,
  };

  // Two (or more) processes competing for a critical section, in several algorithm variants.
  const MUTEX = {
    naive: { pcs: ['idle', 'check', 'set', 'cs'], title: 'Check-then-set lock' },
    flags: { pcs: ['idle', 'raise', 'wait', 'cs'], title: 'Raise flag, then wait' },
    peterson: { pcs: ['idle', 'raise', 'give', 'wait', 'cs'], title: 'Peterson' },
    tas: { pcs: ['idle', 'try', 'cs'], title: 'Atomic test-and-set' },
    ticket: { pcs: ['idle', 'take', 'wait', 'cs'], title: 'Ticket lock' },
  };
  SPECS.mutex = {
    title: 'Mutual exclusion',
    consts: { variant: 'naive', N: 2 },
    procs: ({ N }) => [...Array(N).keys()],
    init: ({ variant, N }) => [{ pc: Array(N).fill('idle'), lock: 0, flag: Array(N).fill(false), turn: 0, ...(variant === 'ticket' ? { my: Array(N).fill(0), next: 0, owner: 0 } : {}) }],
    actions: ({ variant, N }) => {
      const A = [];
      for (let i = 0; i < N; i++) {
        const j = 1 - i, P = (s, v, o = {}) => ({ ...s, pc: upd(s.pc, i, v), ...o });
        const act = (name, fair, f) => A.push({ name: `${name}(${i})`, proc: i, fair, next: s => { const r = f(s); return r ? [r] : []; } });
        if (variant === 'naive') {
          act('Request', false, s => s.pc[i] === 'idle' && P(s, 'check'));
          act('Check', true, s => s.pc[i] === 'check' && s.lock === 0 && P(s, 'set'));
          act('Set', true, s => s.pc[i] === 'set' && P(s, 'cs', { lock: 1 }));
          act('Exit', true, s => s.pc[i] === 'cs' && P(s, 'idle', { lock: 0 }));
        } else if (variant === 'tas') {
          act('Request', false, s => s.pc[i] === 'idle' && P(s, 'try'));
          act('TestAndSet', true, s => s.pc[i] === 'try' && s.lock === 0 && P(s, 'cs', { lock: 1 }));
          act('Exit', true, s => s.pc[i] === 'cs' && P(s, 'idle', { lock: 0 }));
        } else if (variant === 'ticket') {
          act('Request', false, s => s.pc[i] === 'idle' && P(s, 'take'));
          act('Take', true, s => s.pc[i] === 'take' && P(s, 'wait', { my: upd(s.my, i, s.next), next: (s.next + 1) % (N + 1) }));
          act('Enter', true, s => s.pc[i] === 'wait' && s.my[i] === s.owner && P(s, 'cs'));
          act('Exit', true, s => s.pc[i] === 'cs' && P(s, 'idle', { owner: (s.owner + 1) % (N + 1) }));
        } else if (variant === 'flags') {
          act('Request', false, s => s.pc[i] === 'idle' && P(s, 'raise'));
          act('Raise', true, s => s.pc[i] === 'raise' && P(s, 'wait', { flag: upd(s.flag, i, true) }));
          act('Enter', true, s => s.pc[i] === 'wait' && !s.flag[j] && P(s, 'cs'));
          act('Exit', true, s => s.pc[i] === 'cs' && P(s, 'idle', { flag: upd(s.flag, i, false) }));
        } else {
          act('Request', false, s => s.pc[i] === 'idle' && P(s, 'raise'));
          act('Raise', true, s => s.pc[i] === 'raise' && P(s, 'give', { flag: upd(s.flag, i, true) }));
          act('GiveWay', true, s => s.pc[i] === 'give' && P(s, 'wait', { turn: j }));
          act('Enter', true, s => s.pc[i] === 'wait' && (!s.flag[j] || s.turn === i) && P(s, 'cs'));
          act('Exit', true, s => s.pc[i] === 'cs' && P(s, 'idle', { flag: upd(s.flag, i, false) }));
        }
      }
      return A;
    },
    invs: () => ({ MutualExclusion: s => count(s.pc, 'cs') <= 1 }),
    live: () => ({ name: 'Starvation-free: pc[0] ≠ "idle" ~> pc[0] = "cs"', P: s => s.pc[0] !== 'idle' && s.pc[0] !== 'cs', Q: s => s.pc[0] === 'cs' }),
    fmt: (s, { variant }) => `pc = ⟨${s.pc.join(', ')}⟩` + (variant === 'ticket' ? `, my = ⟨${s.my.join(', ')}⟩, next = ${s.next}, owner = ${s.owner}` : variant === 'naive' || variant === 'tas' ? `, lock = ${s.lock}` : `, flag = ⟨${s.flag.map(b => b ? 'T' : 'F').join(', ')}⟩`) + (variant === 'peterson' ? `, turn = ${s.turn}` : ''),
  };

  // Concurrent withdrawals from one account: lost update.
  SPECS.bank = {
    title: 'Concurrent withdrawals',
    consts: { atomic: false, N: 2, bal0: 100, amt: 60 },
    procs: ({ N }) => [...Array(N).keys()],
    init: ({ N, bal0 }) => [{ bal: bal0, pc: Array(N).fill('start'), tmp: Array(N).fill(0), paid: Array(N).fill(0) }],
    actions: ({ atomic, N, amt }) => {
      const A = [];
      for (let i = 0; i < N; i++) {
        const P = (s, v, o = {}) => ({ ...s, pc: upd(s.pc, i, v), ...o });
        const act = (name, f) => A.push({ name: `${name}(${i})`, proc: i, fair: true, next: s => { const r = f(s); return r ? [r] : []; } });
        if (atomic) act('Withdraw', s => s.pc[i] === 'start' && (s.bal >= amt ? P(s, 'done', { bal: s.bal - amt, paid: upd(s.paid, i, amt) }) : P(s, 'done')));
        else {
          act('Read', s => s.pc[i] === 'start' && P(s, 'check', { tmp: upd(s.tmp, i, s.bal) }));
          act('Check', s => s.pc[i] === 'check' && (s.tmp[i] >= amt ? P(s, 'write') : P(s, 'done')));
          act('Write', s => s.pc[i] === 'write' && P(s, 'done', { bal: s.tmp[i] - amt, paid: upd(s.paid, i, amt) }));
        }
      }
      return A;
    },
    invs: ({ bal0 }) => ({ NonNegative: s => s.bal >= 0, MoneyConserved: s => s.bal + s.paid.reduce((a, b) => a + b, 0) === bal0 }),
    allowDeadlock: true,
    fmt: s => `bal = ${s.bal}, pc = ⟨${s.pc.join(', ')}⟩, paid = ⟨${s.paid.join(', ')}⟩`,
  };

  // Two-phase commit (after Lamport & Gray), with switchable design decisions.
  SPECS.tpc = {
    title: 'Two-phase commit',
    consts: { N: 3, commitRule: 'all', abortAfterPrepare: false, tmCanAbort: true, crash: false },
    init: ({ N }) => [{ rm: Array(N).fill('working'), tm: 'init', tmPrep: Array(N).fill(false), msgPrep: Array(N).fill(false), msgCommit: false, msgAbort: false }],
    actions: ({ N, commitRule, abortAfterPrepare, tmCanAbort, crash }) => {
      const A = [], act = (name, f) => A.push({ name, proc: null, fair: false, next: s => { const r = f(s); return r ? [r] : []; } });
      act('TMCommit', s => s.tm === 'init' && (commitRule === 'all' ? s.tmPrep.every(x => x) : s.tmPrep.some(x => x)) && { ...s, tm: 'committed', msgCommit: true });
      if (crash) act('TMCrash', s => s.tm === 'init' && { ...s, tm: 'crashed' });
      if (tmCanAbort) act('TMAbort', s => s.tm === 'init' && { ...s, tm: 'aborted', msgAbort: true });
      for (let r = 0; r < N; r++) {
        act(`TMRcvPrepared(${r})`, s => s.tm === 'init' && s.msgPrep[r] && !s.tmPrep[r] && { ...s, tmPrep: upd(s.tmPrep, r, true) });
        act(`RMPrepare(${r})`, s => s.rm[r] === 'working' && { ...s, rm: upd(s.rm, r, 'prepared'), msgPrep: upd(s.msgPrep, r, true) });
        act(`RMChooseToAbort(${r})`, s => (s.rm[r] === 'working' || (abortAfterPrepare && s.rm[r] === 'prepared')) && { ...s, rm: upd(s.rm, r, 'aborted') });
        act(`RMRcvCommit(${r})`, s => s.msgCommit && s.rm[r] !== 'committed' && { ...s, rm: upd(s.rm, r, 'committed') });
        act(`RMRcvAbort(${r})`, s => s.msgAbort && s.rm[r] !== 'aborted' && { ...s, rm: upd(s.rm, r, 'aborted') });
      }
      return A;
    },
    invs: () => ({ TCConsistent: s => !(s.rm.includes('committed') && s.rm.includes('aborted')) }),
    goals: c => ({ 'a commit can happen': s => s.rm.every(x => x === 'committed'), 'an abort can happen': s => s.rm.every(x => x === 'aborted'), ...(c.crash ? { 'somebody can wait for ever': (s, stuck) => s.tm === 'crashed' && s.rm.includes('prepared') && stuck() } : {}) }),
    allowDeadlock: true,
    fmt: s => `rm = ⟨${s.rm.map(x => x.slice(0, 4)).join(', ')}⟩, tm = ${s.tm}, tmPrepared = {${s.tmPrep.map((b, i) => b ? i : null).filter(x => x !== null).join(', ')}}, msgs: ${[...s.msgPrep.map((b, i) => b ? 'Prep' + i : null).filter(Boolean), s.msgCommit ? 'Commit' : null, s.msgAbort ? 'Abort' : null].filter(Boolean).join(' ') || '∅'}`,
  };

  const KW_TEXT = {
    diehard: c => String.raw`---------------------------- MODULE DieHard ----------------------------
EXTENDS Naturals
CONSTANTS Small, Big, Target     \* ${c.S}, ${c.B}, ${c.T}
VARIABLES small, big

Init == small = 0 /\ big = 0

FillSmall  == small' = Small /\ big' = big
FillBig    == big' = Big /\ small' = small
EmptySmall == small' = 0 /\ big' = big
EmptyBig   == big' = 0 /\ small' = small

Min(m, n) == IF m < n THEN m ELSE n

SmallToBig == LET poured == Min(small, Big - big)
              IN  /\ big'   = big + poured
                  /\ small' = small - poured

BigToSmall == LET poured == Min(big, Small - small)
              IN  /\ small' = small + poured
                  /\ big'   = big - poured

Next == \/ FillSmall \/ FillBig \/ EmptySmall \/ EmptyBig
        \/ SmallToBig \/ BigToSmall

Spec == Init /\ [][Next]_<<small, big>>

TypeOK    == small \in 0..Small /\ big \in 0..Big
NotSolved == big /= Target     \* invariant we WANT TLC to break
=========================================================================`,
    mutex: c => {
      const P = '{' + names(c.N).join(', ') + '}';
      const set = (k, v) => `[${k} EXCEPT ![i] = ${v}]`;
      const head = (name, vars) => `---------------------------- MODULE ${name} ----------------------------\nProcs == ${P}\nVARIABLES ${vars}\nvars == <<${vars}>>\n\n`;
      const tail = (proc, extra = '') => `\nNext == \\E i \\in Procs : Request(i) \\/ ${proc}\n\nSpec == Init /\\ [][Next]_vars${c.fair === 'none' ? '' : ` /\\ \\A i \\in Procs : ${c.fair || 'WF'}_vars(${proc})`}\n\nMutualExclusion == \\A i, j \\in Procs : i /= j => ~(pc[i] = "cs" /\\ pc[j] = "cs")\nStarvationFree  == pc[0] /= "idle" ~> pc[0] = "cs"${extra}\n=========================================================================`;
      if (c.variant === 'naive') return head('CheckThenSet', 'pc, lock') + String.raw`Init == pc = [i \in Procs |-> "idle"] /\ lock = 0

Request(i) == /\ pc[i] = "idle" /\ pc' = ${set('pc', '"check"')}
              /\ UNCHANGED lock

Check(i)   == /\ pc[i] = "check" /\ lock = 0      \* look...
              /\ pc' = ${set('pc', '"set"')} /\ UNCHANGED lock

Set(i)     == /\ pc[i] = "set" /\ lock' = 1       \* ...then leap
              /\ pc' = ${set('pc', '"cs"')}

Exit(i)    == /\ pc[i] = "cs" /\ lock' = 0
              /\ pc' = ${set('pc', '"idle"')}
` + tail('Check(i) \\/ Set(i) \\/ Exit(i)');
      if (c.variant === 'tas') return head('TestAndSet', 'pc, lock') + String.raw`Init == pc = [i \in Procs |-> "idle"] /\ lock = 0

Request(i)    == /\ pc[i] = "idle" /\ pc' = ${set('pc', '"try"')}
                 /\ UNCHANGED lock

TestAndSet(i) == /\ pc[i] = "try" /\ lock = 0    \* one atomic step
                 /\ lock' = 1 /\ pc' = ${set('pc', '"cs"')}

Exit(i)       == /\ pc[i] = "cs" /\ lock' = 0
                 /\ pc' = ${set('pc', '"idle"')}
` + tail('TestAndSet(i) \\/ Exit(i)');
      if (c.variant === 'ticket') return head('TicketLock', 'pc, my, next, owner') .replace('---\n', '---\nEXTENDS Naturals\n') + String.raw`Init == /\ pc = [i \in Procs |-> "idle"] /\ my = [i \in Procs |-> 0]
        /\ next = 0 /\ owner = 0           \* numbers go round: 0..${c.N}

Request(i) == /\ pc[i] = "idle" /\ pc' = ${set('pc', '"take"')}
              /\ UNCHANGED <<my, next, owner>>

Take(i)    == /\ pc[i] = "take" /\ my' = ${set('my', 'next')}
              /\ next' = (next + 1) % ${c.N + 1}
              /\ pc' = ${set('pc', '"wait"')} /\ UNCHANGED owner

Enter(i)   == /\ pc[i] = "wait" /\ my[i] = owner   \* it's my turn, and stays so
              /\ pc' = ${set('pc', '"cs"')} /\ UNCHANGED <<my, next, owner>>

Exit(i)    == /\ pc[i] = "cs" /\ owner' = (owner + 1) % ${c.N + 1}
              /\ pc' = ${set('pc', '"idle"')} /\ UNCHANGED <<my, next>>
` + tail('Take(i) \\/ Enter(i) \\/ Exit(i)');
      if (c.variant === 'flags') return head('RaiseThenWait', 'pc, flag').replace('---\n', '---\nEXTENDS Integers\n') + String.raw`Other(i) == 1 - i
Init == pc = [i \in Procs |-> "idle"] /\ flag = [i \in Procs |-> FALSE]

Request(i) == /\ pc[i] = "idle" /\ pc' = ${set('pc', '"raise"')}
              /\ UNCHANGED flag

Raise(i)   == /\ pc[i] = "raise" /\ flag' = ${set('flag', 'TRUE')}
              /\ pc' = ${set('pc', '"wait"')}

Enter(i)   == /\ pc[i] = "wait" /\ ~flag[Other(i)]
              /\ pc' = ${set('pc', '"cs"')} /\ UNCHANGED flag

Exit(i)    == /\ pc[i] = "cs" /\ flag' = ${set('flag', 'FALSE')}
              /\ pc' = ${set('pc', '"idle"')}
` + tail('Raise(i) \\/ Enter(i) \\/ Exit(i)');
      return head('Peterson', 'pc, flag, turn').replace('---\n', '---\nEXTENDS Integers\n') + String.raw`Other(i) == 1 - i
Init == /\ pc = [i \in Procs |-> "idle"] /\ flag = [i \in Procs |-> FALSE]
        /\ turn = 0

Request(i) == /\ pc[i] = "idle" /\ pc' = ${set('pc', '"raise"')}
              /\ UNCHANGED <<flag, turn>>

Raise(i)   == /\ pc[i] = "raise" /\ flag' = ${set('flag', 'TRUE')}
              /\ pc' = ${set('pc', '"give"')} /\ UNCHANGED turn

GiveWay(i) == /\ pc[i] = "give" /\ turn' = Other(i)
              /\ pc' = ${set('pc', '"wait"')} /\ UNCHANGED flag

Enter(i)   == /\ pc[i] = "wait"
              /\ ~flag[Other(i)] \/ turn = i
              /\ pc' = ${set('pc', '"cs"')} /\ UNCHANGED <<flag, turn>>

Exit(i)    == /\ pc[i] = "cs" /\ flag' = ${set('flag', 'FALSE')}
              /\ pc' = ${set('pc', '"idle"')} /\ UNCHANGED turn
` + tail('Raise(i) \\/ GiveWay(i) \\/ Enter(i) \\/ Exit(i)');
    },
    bank: c => c.atomic ? String.raw`---------------------------- MODULE Withdraw ----------------------------
EXTENDS Integers
Procs == {0, 1}   Amount == 60
VARIABLES bal, pc, paid

Init == /\ bal = 100 /\ pc = [i \in Procs |-> "start"]
        /\ paid = [i \in Procs |-> 0]

Withdraw(i) == /\ pc[i] = "start"                \* one atomic transaction
               /\ IF bal >= Amount
                    THEN /\ bal' = bal - Amount
                         /\ paid' = [paid EXCEPT ![i] = Amount]
                    ELSE UNCHANGED <<bal, paid>>
               /\ pc' = [pc EXCEPT ![i] = "done"]

Next == \E i \in Procs : Withdraw(i)
Spec == Init /\ [][Next]_<<bal, pc, paid>>

NonNegative    == bal >= 0
MoneyConserved == bal + paid[0] + paid[1] = 100
=========================================================================` : String.raw`---------------------------- MODULE Withdraw ----------------------------
EXTENDS Integers
Procs == {0, 1}   Amount == 60
VARIABLES bal, pc, tmp, paid

Init == /\ bal = 100 /\ pc = [i \in Procs |-> "start"]
        /\ tmp = [i \in Procs |-> 0] /\ paid = [i \in Procs |-> 0]

Read(i)  == /\ pc[i] = "start" /\ tmp' = [tmp EXCEPT ![i] = bal]
            /\ pc' = [pc EXCEPT ![i] = "check"]
            /\ UNCHANGED <<bal, paid>>

Check(i) == /\ pc[i] = "check"
            /\ pc' = [pc EXCEPT ![i] = IF tmp[i] >= Amount THEN "write" ELSE "done"]
            /\ UNCHANGED <<bal, tmp, paid>>

Write(i) == /\ pc[i] = "write" /\ bal' = tmp[i] - Amount
            /\ paid' = [paid EXCEPT ![i] = Amount]
            /\ pc' = [pc EXCEPT ![i] = "done"] /\ UNCHANGED tmp

Next == \E i \in Procs : Read(i) \/ Check(i) \/ Write(i)
Spec == Init /\ [][Next]_<<bal, pc, tmp, paid>>

NonNegative    == bal >= 0
MoneyConserved == bal + paid[0] + paid[1] = 100
=========================================================================`,
    tpc: c => String.raw`--------------------------- MODULE TwoPhase ---------------------------
RM == {${names(c.N).join(', ')}}
VARIABLES rmState, tmState, tmPrepared, msgs

Init == /\ rmState = [r \in RM |-> "working"] /\ tmState = "init"
        /\ tmPrepared = {} /\ msgs = {}

TMRcvPrepared(r) == /\ tmState = "init" /\ [type |-> "Prepared", rm |-> r] \in msgs
                    /\ tmPrepared' = tmPrepared \cup {r}
                    /\ UNCHANGED <<rmState, tmState, msgs>>

TMCommit == /\ tmState = "init"
            /\ ${c.commitRule === 'all' ? 'tmPrepared = RM            ' : 'tmPrepared /= {}   \\* any!'}
            /\ tmState' = "committed" /\ msgs' = msgs \cup {[type |-> "Commit"]}
            /\ UNCHANGED <<rmState, tmPrepared>>
` + (c.tmCanAbort ? String.raw`
TMAbort == /\ tmState = "init" /\ tmState' = "aborted"
           /\ msgs' = msgs \cup {[type |-> "Abort"]}
           /\ UNCHANGED <<rmState, tmPrepared>>
` : '') + (c.crash ? String.raw`
TMCrash == /\ tmState = "init" /\ tmState' = "crashed"      \* and never comes back
           /\ UNCHANGED <<rmState, tmPrepared, msgs>>
` : '') + String.raw`
RMPrepare(r) == /\ rmState[r] = "working"
                /\ rmState' = [rmState EXCEPT ![r] = "prepared"]
                /\ msgs' = msgs \cup {[type |-> "Prepared", rm |-> r]}
                /\ UNCHANGED <<tmState, tmPrepared>>

RMChooseToAbort(r) == /\ rmState[r] ${c.abortAfterPrepare ? '\\in {"working", "prepared"}  \\* !' : '= "working"'}
                      /\ rmState' = [rmState EXCEPT ![r] = "aborted"]
                      /\ UNCHANGED <<tmState, tmPrepared, msgs>>

RMRcvCommit(r) == /\ [type |-> "Commit"] \in msgs
                  /\ rmState' = [rmState EXCEPT ![r] = "committed"]
                  /\ UNCHANGED <<tmState, tmPrepared, msgs>>

RMRcvAbort(r) == /\ [type |-> "Abort"] \in msgs
                 /\ rmState' = [rmState EXCEPT ![r] = "aborted"]
                 /\ UNCHANGED <<tmState, tmPrepared, msgs>>

Next == \/ TMCommit ${c.tmCanAbort ? '\\/ TMAbort' : ''}${c.crash ? ' \\/ TMCrash' : ''}
        \/ \E r \in RM : \/ TMRcvPrepared(r) \/ RMPrepare(r) \/ RMChooseToAbort(r)
                         \/ RMRcvCommit(r) \/ RMRcvAbort(r)

Spec == Init /\ [][Next]_<<rmState, tmState, tmPrepared, msgs>>

TCConsistent == \A r1, r2 \in RM : ~(rmState[r1] = "aborted" /\ rmState[r2] = "committed")
=========================================================================`,
  };

  // ---- texts, options and pictures of the first specs ----
  Object.assign(SPECS.diehard, { text: KW_TEXT.diehard, view: [0.4, 7.4, -0.1, 3.6], opts: () => [['jugs → goal', 'jugs', [['3,5,4', '3 & 5 → 4'], ['3,6,4', '3 & 6 → 4'], ['6,10,2', '6 & 10 → 2'], ['6,10,3', '6 & 10 → 3']]]], fix: c => { const [S, B, T] = c.jugs.split(',').map(Number); return { ...c, S, B, T }; } }); SPECS.diehard.consts.jugs = '3,5,4';
  Object.assign(SPECS.mutex, { text: KW_TEXT.mutex, view: [0, 7.6, -0.8, 3.6], opts: c => [['algorithm', 'variant', [['naive', 'check, then set'], ['flags', 'raise, then wait'], ['peterson', 'Peterson'], ['tas', 'test-and-set'], ['ticket', 'tickets']]], ...(/flags|peterson/.test(c.variant) ? [] : [['processes', 'N', [[2, '2'], [3, '3']]]]), ['fairness', 'fair', [['none', 'none'], ['WF', 'weak'], ['SF', 'strong']]]], fix: c => c.N === 3 && /flags|peterson/.test(c.variant) ? { ...c, N: 2 } : c });
  Object.assign(SPECS.bank, { text: KW_TEXT.bank, view: [0.1, 7.4, -0.1, 3.0], opts: () => [['withdrawing is', 'atomic', [[false, 'three steps'], [true, 'one step']]]] });
  Object.assign(SPECS.tpc, { text: KW_TEXT.tpc, view: [0.2, 7.6, 0, 3.5], opts: () => [['machines', 'N', [[2, '2'], [3, '3']]], ['commit when', 'commitRule', [['all', 'all are prepared'], ['any', 'any is prepared']]], ['a prepared machine', 'abortAfterPrepare', [[false, 'must wait'], [true, 'may still abort']]], ['coordinator may abort', 'tmCanAbort', [[true, 'yes'], [false, 'no']]], ['coordinator', 'crash', [[false, 'never fails'], [true, 'may crash for good']]]] });
  const PCS = { naive: ['idle', 'check', 'set', 'cs'], flags: ['idle', 'raise', 'wait', 'cs'], peterson: ['idle', 'raise', 'give', 'wait', 'cs'], tas: ['idle', 'try', 'cs'], ticket: ['idle', 'take', 'wait', 'cs'] };
  SPECS.diehard.draw = (g, s, c, bad, P) => {
    const C = P.C; [[c.S, s.small, 1.2, 'small'], [c.B, s.big, 4.2, 'big']].forEach(([cap, v, x, n]) => {
      const u = 2.75 / Math.max(5, c.B); P.box(x, 0.5, 2, cap * u, 'rgba(255,255,255,.04)', C.line2);
      if (v) P.box(x + 0.08, 0.55, 1.84, v * u - 0.1, n === 'big' && v === c.T ? C.good : 'rgba(117,197,220,.75)');
      for (let k = 1; k < cap; k++) g.path([[x, 0.5 + k * u], [x + 0.25, 0.5 + k * u]], C.line2, { w: 1 });
      g.text(`${n}: ${v} / ${cap}`, x + 1, 0.2, C.ink, { size: 13, align: 'center' });
    });
    const y = 0.5 + c.T * 2.75 / Math.max(5, c.B); g.path([[0.6, y], [6.8, y]], 'rgba(129,202,160,.5)', { w: 1, dash: [5, 4] }); g.text('target ' + c.T, 6.85, y, C.good, { size: 11 });
  };
  SPECS.mutex.draw = (g, s, c, bad, P) => {
    const C = P.C, pcs = PCS[c.variant], N = s.pc.length, inCS = s.pc.filter(p => p === 'cs').length, W = 7 / pcs.length;
    pcs.forEach((p, k) => { const x = 0.3 + k * W; P.box(x, -0.1, W - 0.15, N + 0.4, p === 'cs' ? (inCS > 1 ? 'rgba(235,149,142,.2)' : 'rgba(129,202,160,.12)') : 'rgba(255,255,255,.03)'); g.text(p, x + (W - 0.15) / 2, N + 0.5, p === 'cs' ? C.good : C.mute, { size: 12, align: 'center' }); });
    s.pc.forEach((p, i) => { const x = 0.3 + pcs.indexOf(p) * W + (W - 0.15) / 2, y = N - 1 - i + 0.4; g.dot(x, y, P.pcol(i), 13); g.text('P' + i, x, y, '#0b0d17', { size: 12, align: 'center', base: 'middle', weight: 700 }); });
    g.text(c.variant === 'ticket' ? `tickets ⟨${s.my.join(', ')}⟩   next = ${s.next}   now serving ${s.owner}` : c.variant === 'naive' || c.variant === 'tas' ? `lock = ${s.lock}` : `flag = ⟨${s.flag.map(b => b ? 'T' : 'F').join(', ')}⟩` + (c.variant === 'peterson' ? `   turn = ${s.turn}` : ''), 0.3, -0.5, C.ink, { size: 13 });
  };
  SPECS.bank.draw = (g, s, c, bad, P) => {
    const C = P.C; P.box(0.3, 0.2, 2.2, 2.6, 'rgba(255,255,255,.04)', bad ? C.bad : C.line2); g.text('account', 1.4, 2.4, C.mute, { size: 12, align: 'center' }); g.text(String(s.bal), 1.4, 1.3, s.bal < 0 ? C.bad : C.ink, { size: 26, align: 'center', weight: 700 });
    s.pc.forEach((p, i) => { const y = 2.0 - i * 1.3; P.box(3.0, y - 0.35, 4.2, 0.95, 'rgba(255,255,255,.03)', C.line); g.text(`P${i}: ${p}${c.atomic ? '' : '   tmp=' + s.tmp[i]}   paid=${s.paid[i]}`, 3.15, y + 0.1, P.pcol(i), { size: 13 }); });
  };
  SPECS.tpc.draw = (g, s, c, bad, P) => {
    const C = P.C, col = { working: 'rgba(255,255,255,.05)', prepared: 'rgba(224,192,123,.3)', committed: 'rgba(129,202,160,.35)', aborted: 'rgba(235,149,142,.35)', crashed: 'rgba(255,255,255,.02)' }, W = 7.2 / c.N;
    P.box(2.6, 2.4, 2.4, 0.9, s.tm === 'committed' ? col.committed : s.tm === 'aborted' ? col.aborted : 'rgba(255,255,255,.05)', C.line2); g.text(`TM: ${s.tm}`, 3.8, 2.85, s.tm === 'crashed' ? C.bad : C.ink, { size: 13, align: 'center', base: 'middle' });
    g.text('votes received: {' + s.tmPrep.map((b, i) => b ? 'r' + i : null).filter(Boolean).join(', ') + '}', 3.8, 2.12, C.mute, { size: 11, align: 'center' });
    s.rm.forEach((r, i) => { const x = 0.3 + i * W; P.box(x, 0.2, W - 0.25, 0.9, col[r], bad && (r === 'committed' || r === 'aborted') ? C.bad : C.line2); g.text(`r${i}: ${r}`, x + W / 2 - 0.12, 0.65, C.ink, { size: 12, align: 'center', base: 'middle' }); });
    const m = [...s.msgPrep.map((b, i) => b ? 'Prepared(r' + i + ')' : null).filter(Boolean), s.msgCommit ? 'Commit' : null, s.msgAbort ? 'Abort' : null].filter(Boolean); g.text('messages: ' + (m.join('  ') || 'none'), 0.3, 1.5, C.cyan, { size: 11 });
  };

  // ---- Formal 2: a detailed design and the coarse one it implements ----
  SPECS.buffers = {
    title: 'Two buffers make a queue',
    consts: { map: 'right', put: 'first' },
    opts: () => [['Put goes', 'put', [['first', 'to the first buffer'], ['short', 'to any empty one']]], ['picture of the queue', 'map', [['right', 'second, then first'], ['wrong', 'first, then second']]]],
    init: () => [{ b1: '-', b2: '-', out: '-' }],
    actions: ({ put }) => [
      ...['a', 'b'].map(v => ({ name: `Put(${v})`, next: s => one(s.b1 === '-' && { ...s, b1: v }) })),
      ...(put === 'short' ? ['a', 'b'].map(v => ({ name: `PutDirect(${v})`, next: s => one(s.b2 === '-' && { ...s, b2: v }) })) : []),
      { name: 'Shift', next: s => one(s.b1 !== '-' && s.b2 === '-' && { ...s, b1: '-', b2: s.b1 }) },
      { name: 'Get', next: s => one(s.b2 !== '-' && { ...s, b2: '-', out: s.b2 }) },
    ],
    refine: ({ map }) => ({
      map: s => ({ q: (map === 'right' ? [s.b2, s.b1] : [s.b1, s.b2]).filter(x => x !== '-'), out: s.out }),
      next: t => [...(t.q.length < 2 ? ['a', 'b'].map(v => [`Put(${v})`, { q: [...t.q, v], out: t.out }]) : []), ...(t.q.length ? [['Get', { q: t.q.slice(1), out: t.q[0] }]] : [])],
      show: t => `q = ⟨${t.q.join(', ')}⟩, out = ${t.out}`,
    }),
    fmt: s => `first = ${s.b1}, second = ${s.b2}, out = ${s.out}`,
    text: ({ put, map }) => String.raw`---------------------------- MODULE Buffers ----------------------------
EXTENDS Naturals, Sequences
None == "-"      Values == {"a", "b"}
VARIABLES first, second, out
vars == <<first, second, out>>

Init == first = None /\ second = None /\ out = None

Put(v) == /\ first = None /\ first' = v
          /\ UNCHANGED <<second, out>>
` + (put === 'short' ? String.raw`
PutDirect(v) == /\ second = None /\ second' = v      \* overtakes!
                /\ UNCHANGED <<first, out>>
` : '') + String.raw`
Shift == /\ first # None /\ second = None           \* internal
         /\ second' = first /\ first' = None /\ UNCHANGED out

Get == /\ second # None /\ out' = second
       /\ second' = None /\ UNCHANGED first

Next == Shift \/ Get \/ \E v \in Values : Put(v)${put === 'short' ? ' \\/ PutDirect(v)' : ''}
Spec == Init /\ [][Next]_vars

One(x) == IF x = None THEN <<>> ELSE <<x>>
q == One(${map === 'right' ? 'second) \\o One(first)' : 'first) \\o One(second)'}      \* the picture

APut(v) == Len(q) < 2 /\ q' = Append(q, v) /\ UNCHANGED out
AGet    == Len(q) > 0 /\ out' = Head(q) /\ q' = Tail(q)
Implements == [][AGet \/ \E v \in Values : APut(v)]_<<q, out>>
=========================================================================`,
    view: [0, 7.6, -0.2, 3.4],
    draw: (g, s, c, bad, P) => {
      const cell = (x, y, v, col) => { P.box(x, y, 1.1, 1, v === '-' ? 'rgba(255,255,255,.04)' : col, P.C.line2); if (v !== '-') g.text(v, x + 0.55, y + 0.5, P.C.ink, { size: 16, align: 'center', base: 'middle', weight: 700 }); };
      g.text('first', 1.75, 3.05, P.C.mute, { size: 12, align: 'center' }); g.text('second', 4.05, 3.05, P.C.mute, { size: 12, align: 'center' }); g.text('out', 6.3, 3.05, P.C.mute, { size: 12, align: 'center' });
      cell(1.2, 1.85, s.b1, 'rgba(133,169,236,.35)'); cell(3.5, 1.85, s.b2, 'rgba(133,169,236,.35)'); cell(5.75, 1.85, s.out, 'rgba(129,202,160,.3)');
      g.path([[2.4, 2.35], [3.4, 2.35]], P.C.line2, { w: 1.5 }); g.path([[4.7, 2.35], [5.65, 2.35]], P.C.line2, { w: 1.5 });
      const t = SPECS.buffers.refine(c).map(s); g.text('the queue one sees from outside:', 1.2, 1.2, P.C.mute, { size: 12 }); g.text(`⟨${t.q.join(', ')}⟩`, 1.2, 0.45, P.C.xp, { size: 18, weight: 700 });
    },
  };

  SPECS.pool = {
    title: 'A cache in front of a disk',
    consts: { evict: 'back', map: 'page' },
    opts: () => [['a changed page that must go is', 'evict', [['back', 'written back'], ['drop', 'thrown away']]], ['picture of the value', 'map', [['page', 'cache, else disk'], ['disk', 'disk']]]],
    init: () => [{ disk: 0, page: '-', said: '-' }],
    actions: ({ evict }) => [
      { name: 'Load', next: s => one(s.page === '-' && { ...s, page: s.disk }) },
      ...[0, 1].map(v => ({ name: `Write(${v})`, next: s => one(s.page !== '-' && { ...s, page: v, said: 'wrote ' + v }) })),
      { name: 'Read', next: s => one(s.page !== '-' && { ...s, said: 'read ' + s.page }) },
      { name: 'Evict', next: s => one(s.page !== '-' && { ...s, disk: evict === 'back' ? s.page : s.disk, page: '-' }) },
    ],
    refine: ({ map }) => ({ map: s => ({ value: map === 'page' && s.page !== '-' ? s.page : s.disk, said: s.said }), next: t => [...[0, 1].map(v => [`Write(${v})`, { value: v, said: 'wrote ' + v }]), ['Read', { value: t.value, said: 'read ' + t.value }]], show: t => `value = ${t.value}, said = ${t.said}` }),
    fmt: s => `disk = ${s.disk}, cache = ${s.page}, said = ${s.said}`,
    text: ({ evict, map }) => String.raw`---------------------------- MODULE Cache ----------------------------
None == <<>>     Values == {0, 1}
VARIABLES disk, cache, said     \* cache: <<value>> or None; said: last answer to the client
vars == <<disk, cache, said>>

Init == disk = 0 /\ cache = None /\ said = None

Load     == /\ cache = None /\ cache' = <<disk>>
            /\ UNCHANGED <<disk, said>>
Write(v) == /\ cache # None /\ cache' = <<v>>
            /\ said' = <<"wrote", v>> /\ UNCHANGED disk
Read     == /\ cache # None /\ said' = <<"read", cache[1]>>
            /\ UNCHANGED <<disk, cache>>
Evict    == /\ cache # None /\ cache' = None
            /\ ${evict === 'back' ? 'disk\' = cache[1]' : 'UNCHANGED disk           \\* thrown away!'}
            /\ UNCHANGED said

Next == Load \/ Read \/ Evict \/ \E v \in Values : Write(v)
Spec == Init /\ [][Next]_vars

value == ${map === 'page' ? 'IF cache # None THEN cache[1] ELSE disk     \\* the picture' : 'disk                                          \\* the picture'}
AWrite(v)  == value' = v /\ said' = <<"wrote", v>>
ARead      == value' = value /\ said' = <<"read", value>>
Implements == [][ARead \/ \E v \in Values : AWrite(v)]_<<value, said>>
======================================================================`,
    view: [0, 7.6, -0.2, 3.4],
    draw: (g, s, c, bad, P) => {
      const cell = (x, t, v, col) => { g.text(t, x + 0.75, 3.05, P.C.mute, { size: 12, align: 'center' }); P.box(x, 1.8, 1.5, 1, v === '-' ? 'rgba(255,255,255,.04)' : col, P.C.line2); if (v !== '-') g.text(String(v), x + 0.75, 2.3, P.C.ink, { size: 17, align: 'center', base: 'middle', weight: 700 }); };
      cell(0.6, 'cache', s.page, 'rgba(133,169,236,.35)'); cell(3, 'disk', s.disk, 'rgba(155,140,255,.35)'); g.text('client heard', 5.2, 3.05, P.C.mute, { size: 12 }); g.text(s.said, 5.2, 2.2, P.C.ink, { size: 14 });
      g.text('the value one sees from outside:', 0.6, 1.15, P.C.mute, { size: 12 }); g.text(String(SPECS.pool.refine(c).map(s).value), 0.6, 0.4, P.C.xp, { size: 18, weight: 700 });
    },
  };

  // ---- Formal 3: what one step is, is up to the labels ----
  SPECS.labels = {
    title: 'Two threads put into one buffer',
    consts: { a: true, b: true, lock: false },
    opts: c => [['label after line 1', 'a', [[true, 'yes'], [false, 'no']]], ['label after line 2', 'b', [[true, 'yes'], [false, 'no']]], ['lock around it', 'lock', [[false, 'no'], [true, 'yes']]]],
    init: ({ lock }) => [{ count: 0, buf: ['-', '-'], i: [0, 0], pc: lock ? ['Acquire', 'Acquire'] : ['L1', 'L1'], lock: '-' }],
    actions: ({ a, b, lock }) => {
      const A = [], W = ['A', 'B'];
      const S1 = (s, t) => ({ ...s, i: upd(s.i, t, s.count) }), S2 = (s, t) => ({ ...s, buf: upd(s.buf, s.i[t], W[t]) }), S3 = (s, t) => ({ ...s, count: s.i[t] + 1 });
      const blocks = [[S1]]; a ? blocks.push([S2]) : blocks[0].push(S2); b ? blocks.push([S3]) : blocks[blocks.length - 1].push(S3);
      const lab = ['L1', ...(a ? ['L2'] : []), ...(b ? ['L3'] : [])];
      for (const t of [0, 1]) {
        if (lock) A.push({ name: `Acquire(${W[t]})`, proc: t, fair: true, next: s => one(s.pc[t] === 'Acquire' && s.lock === '-' && { ...s, lock: W[t], pc: upd(s.pc, t, 'L1') }) });
        blocks.forEach((ss, k) => A.push({ name: `${lab[k]}(${W[t]})`, proc: t, fair: true, next: s => { if (s.pc[t] !== lab[k]) return []; let u = s; for (const f of ss) u = f(u, t); return [{ ...u, pc: upd(u.pc, t, lab[k + 1] || (lock ? 'Release' : 'Done')) }]; } }));
        if (lock) A.push({ name: `Release(${W[t]})`, proc: t, fair: true, next: s => one(s.pc[t] === 'Release' && { ...s, lock: '-', pc: upd(s.pc, t, 'Done') }) });
      }
      return A;
    },
    invs: () => ({ BothStored: s => !(s.pc[0] === 'Done' && s.pc[1] === 'Done') || (s.count === 2 && s.buf.includes('A') && s.buf.includes('B')) }),
    allowDeadlock: true,
    fmt: (s, c) => `count = ${s.count}, buf = ⟨${s.buf.join(', ')}⟩, i = ⟨${s.i.join(', ')}⟩, pc = ⟨${s.pc.join(', ')}⟩${c.lock ? `, lock = ${s.lock}` : ''}`,
    text: ({ a, b, lock }) => `---------------------------- MODULE Labels ----------------------------
EXTENDS Naturals, TLC
(* --algorithm Labels
variables count = 0, buf = <<"-", "-">>${lock ? ', lock = "-"' : ''};

process Thread \\in {"A", "B"}
variables i = 0;
begin
${lock ? '  Acquire: await lock = "-"; lock := self;\n' : ''}  L1: i := count;               \\* line 1: where is there room?
${a ? '  L2: ' : '      '}buf[i + 1] := self;      \\* line 2: put it there
${b ? '  L3: ' : '      '}count := i + 1;          \\* line 3: one more
${lock ? '  Release: lock := "-";\n' : ''}end process;
end algorithm; *)
\\* BEGIN TRANSLATION
\\* END TRANSLATION

BothStored == (\\A t \\in {"A", "B"} : pc[t] = "Done")
                 => /\\ count = 2
                    /\\ {buf[1], buf[2]} = {"A", "B"}
=======================================================================`,
    view: [0, 7.6, -0.3, 3.6],
    draw: (g, s, c, bad, P) => {
      g.text('buf', 0.3, 3.25, P.C.mute, { size: 12 }); [0, 1].forEach(k => { P.box(0.3 + k * 1.2, 2, 1.1, 1, s.buf[k] === '-' ? 'rgba(255,255,255,.04)' : P.pcol(s.buf[k] === 'A' ? 0 : 1, 0.35), P.C.line2); if (s.buf[k] !== '-') g.text(s.buf[k], 0.85 + k * 1.2, 2.5, P.C.ink, { size: 16, align: 'center', base: 'middle', weight: 700 }); });
      g.text(`count = ${s.count}`, 3.2, 2.4, bad ? P.C.bad : P.C.ink, { size: 16, weight: 700 }); if (c.lock) g.text(`lock = ${s.lock}`, 5.4, 2.4, P.C.ink, { size: 14 });
      [0, 1].forEach(t => { const y = 1.05 - t * 0.95; P.box(0.3, y - 0.25, 7, 0.8, 'rgba(255,255,255,.03)', P.C.line); g.text(`${'AB'[t]}:  i = ${s.i[t]}   ${s.pc[t] === 'Done' ? 'done' : 'next: ' + s.pc[t]}`, 0.5, y + 0.05, P.pcol(t), { size: 13, weight: 600 }); });
    },
  };

  SPECS.queue = {
    title: 'A bounded queue with wait and notify',
    consts: { P: 1, C: 2, K: 1, wake: 'one', check: 'while' },
    opts: () => [['putting', 'P', [[1, '1'], [2, '2'], [3, '3']]], ['taking', 'C', [[1, '1'], [2, '2'], [3, '3']]], ['room for', 'K', [[1, '1'], [2, '2'], [3, '3']]], ['after a change, wake', 'wake', [['one', 'anyone'], ['all', 'all'], ['other', 'one of the other kind']]], ['woken: look again?', 'check', [['while', 'while'], ['if', 'if']]]],
    init: ({ P, C }) => [{ n: 0, th: Array(P + C).fill('run') }],
    actions: ({ P, C, K, wake, check }) => {
      const A = [], T = P + C, isP = t => t < P, nm = t => isP(t) ? 'p' + (t + 1) : 'c' + (t - P + 1), up = check === 'if' ? 'woken' : 'run';
      const woke = (th, t) => { const w = names(T).filter(x => th[x] === 'wait' && (wake !== 'other' || isP(x) !== isP(t))); return wake === 'all' ? [th.map(x => x === 'wait' ? up : x)] : w.length ? w.map(x => upd(th, x, up)) : [th]; };
      for (let t = 0; t < T; t++) A.push({ name: `${isP(t) ? 'Put' : 'Take'}(${nm(t)})`, proc: t, fair: true, next: s => {
        if (s.th[t] === 'wait' || s.n < 0 || s.n > K) return []; const ok = isP(t) ? s.n < K : s.n > 0;
        return ok || s.th[t] === 'woken' ? woke(upd(s.th, t, 'run'), t).map(th => ({ n: s.n + (isP(t) ? 1 : -1), th })) : [{ n: s.n, th: upd(s.th, t, 'wait') }]; } });
      return A;
    },
    invs: ({ K }) => ({ InBounds: s => s.n >= 0 && s.n <= K, SomebodyAwake: s => s.th.some(x => x !== 'wait') }),
    fmt: (s, { P }) => `in the queue: ${s.n}, ${s.th.map((x, t) => (t < P ? 'p' + (t + 1) : 'c' + (t - P + 1)) + ' ' + { run: 'runs', wait: 'sleeps', woken: 'woken' }[x]).join(', ')}`,
    text: ({ P, C, K, wake, check }) => {
      const S = (k, n) => '{' + names(n, 1).map(i => `"${k}${i}"`).join(', ') + '}', iff = check === 'if';
      const res = iff ? "woken' = (woken \\ {t})" : '';
      const w = wake === 'all' ? `Wake(t) == /\\ asleep' = {}${iff ? `\n           /\\ woken' = (woken \\ {t}) \\cup asleep` : ''}` :
        `Wake(t) == LET who == ${wake === 'one' ? 'asleep' : 'IF t \\in Putters THEN asleep \\cap Takers\n                                       ELSE asleep \\cap Putters'}
           IN  \\/ /\\ who = {} /\\ UNCHANGED asleep${iff ? `\n                  /\\ ${res}` : ''}
               \\/ \\E x \\in who : /\\ asleep' = asleep \\ {x}${iff ? `\n                                /\\ woken' = (woken \\ {t}) \\cup {x}` : ''}`;
      return `---------------------------- MODULE Queue ----------------------------
EXTENDS Integers
Putters == ${S('p', P)}
Takers  == ${S('c', C)}
Room    == ${K}
VARIABLES n, asleep${iff ? ', woken' : ''}      \\* n: how many are in the queue
vars == <<n, asleep${iff ? ', woken' : ''}>>

Init == n = 0 /\\ asleep = {}${iff ? ' /\\ woken = {}' : ''}

${w}

Sleep(t) == asleep' = asleep \\cup {t} /\\ UNCHANGED <<n${iff ? ', woken' : ''}>>

Put(t)  == IF n < Room${iff ? ' \\/ t \\in woken' : ''} THEN n' = n + 1 /\\ Wake(t) ELSE Sleep(t)
Take(t) == IF n > 0${iff ? ' \\/ t \\in woken' : ''}    THEN n' = n - 1 /\\ Wake(t) ELSE Sleep(t)

${iff ? `Next == /\\ n \\in 0..Room                    \\* stop at the first error
        /\\ \\/ \\E t \\in Putters \\ asleep : Put(t)
           \\/ \\E t \\in Takers  \\ asleep : Take(t)` : `Next == \\/ \\E t \\in Putters \\ asleep : Put(t)
        \\/ \\E t \\in Takers  \\ asleep : Take(t)`}
Spec == Init /\\ [][Next]_vars

InBounds      == n \\in 0..Room
SomebodyAwake == asleep # Putters \\cup Takers
======================================================================`; },
    view: [0, 7.6, -0.2, 3.6],
    draw: (g, s, c, bad, P) => {
      const T = c.P + c.C; for (let k = 0; k < c.K; k++) P.box(3.1 + k * 0.95, 1.5, 0.85, 0.85, k < s.n ? 'rgba(224,192,123,.45)' : 'rgba(255,255,255,.04)', P.C.line2);
      g.text(`${s.n} of ${c.K}`, 3.1, 1.1, s.n < 0 || s.n > c.K ? P.C.bad : P.C.mute, { size: 12 });
      s.th.forEach((x, t) => { const isP = t < c.P, k = isP ? t : t - c.P, X = isP ? 0.3 : 6.2, y = 2.5 - k * 1.1; P.box(X, y, 1.2, 0.8, x === 'wait' ? 'rgba(255,255,255,.03)' : P.pcol(isP ? 0 : 1, x === 'woken' ? 0.55 : 0.3), x === 'wait' ? P.C.line : P.C.line2); g.text((isP ? 'p' + (k + 1) : 'c' + (k + 1)) + (x === 'wait' ? ' z z' : x === 'woken' ? ' !' : ''), X + 0.6, y + 0.4, x === 'wait' ? P.C.mute : P.C.ink, { size: 13, align: 'center', base: 'middle' }); });
      g.text('put', 0.9, 3.45, P.C.mute, { size: 12, align: 'center' }); g.text('take', 6.8, 3.45, P.C.mute, { size: 12, align: 'center' });
    },
  };

  SPECS.stack = {
    title: 'A stack without a lock',
    consts: { fix: 'none', nodes: 2, budget: 4 },
    opts: () => [['protection', 'fix', [['none', 'none'], ['tag', 'counter beside the pointer'], ['gc', 'no reuse while someone looks']]], ['plates', 'nodes', [[2, '2'], [3, '3']]]],
    init: ({ nodes }) => { const N = names(nodes); return [{ head: 0, nxt: N.map(i => i + 1 < nodes ? i + 1 : -1), own: N.map(() => -1), pc: ['idle', 'idle'], h: [-1, -1], n: [-1, -1], tag: 0, ht: [0, 0], left: null }].map(s => ({ ...s, left: 4 })); },
    actions: ({ fix, nodes }) => {
      const A = [], L = ['A', 'B', 'C'];
      for (const t of [0, 1]) {
        A.push({ name: `ReadHead(${t})`, next: s => one(s.pc[t] === 'idle' && s.head >= 0 && s.left > 0 && { ...s, pc: upd(s.pc, t, 'next'), h: upd(s.h, t, s.head), ht: fix === 'tag' ? upd(s.ht, t, s.tag) : s.ht }) });
        A.push({ name: `ReadNext(${t})`, next: s => one(s.pc[t] === 'next' && { ...s, pc: upd(s.pc, t, 'cas'), n: upd(s.n, t, s.nxt[s.h[t]]) }) });
        A.push({ name: `CasPop(${t})`, next: s => { if (s.pc[t] !== 'cas') return []; const reset = { pc: upd(s.pc, t, 'idle'), h: upd(s.h, t, -1), n: upd(s.n, t, -1), ht: upd(s.ht, t, 0) }; return [s.head === s.h[t] && (fix !== 'tag' || s.tag === s.ht[t]) ? { ...s, ...reset, head: s.n[t], own: upd(s.own, s.h[t], t), tag: fix === 'tag' ? s.tag + 1 : 0, left: s.left - 1 } : { ...s, ...reset }]; } });
        for (let x = 0; x < nodes; x++) A.push({ name: `Push(${t},${L[x]})`, next: s => one(s.pc[t] === 'idle' && s.own[x] === t && s.left > 0 && (fix !== 'gc' || s.h[1 - t] !== x) && { ...s, own: upd(s.own, x, -1), nxt: upd(s.nxt, x, s.head), head: x, tag: fix === 'tag' ? s.tag + 1 : 0, left: s.left - 1 }) });
      }
      return A;
    },
    invs: () => ({ NothingTwice: s => { let x = s.head, k = 0; while (x >= 0 && k++ < 9) { if (s.own[x] >= 0) return false; x = s.nxt[x]; } return true; } }),
    allowDeadlock: true,
    fmt: s => { const L = x => x < 0 ? '–' : 'ABC'[x], ch = []; let x = s.head, k = 0; while (x >= 0 && k++ < 4) { ch.push(L(x)); x = s.nxt[x]; } return `stack: ${ch.join(' → ') || 'empty'}; ` + [0, 1].map(t => `thread ${t}: ${s.pc[t] === 'idle' ? 'idle' : `saw ${L(s.h[t])}${s.pc[t] === 'cas' ? ', next ' + L(s.n[t]) : ''}`}${s.own.includes(t) ? ', holds ' + s.own.map((o, i) => o === t ? L(i) : '').join('') : ''}`).join('; '); },
    text: ({ fix, nodes }) => { const tag = fix === 'tag', v = tag ? ', tag, hisTag' : ''; const N = names(nodes).map(i => `"${'ABC'[i]}"`); return String.raw`---------------------------- MODULE Stack ----------------------------
EXTENDS Naturals
Threads == {0, 1}   Nodes == {${N.join(', ')}}   None == "-"   Nobody == 2
VARIABLES head, next, owner,      \* the stack, and who has taken what
          pc, h, n,               \* what each thread remembers
          left${tag ? ', tag, hisTag' : ''}                    \* so many operations are still to come
vars == <<head, next, owner, pc, h, n, left${v}>>

Init == /\ head = "A" /\ next = [x \in Nodes |-> CASE ${N.map((x, i) => `x = ${x} -> ${N[i + 1] || 'None'}`).join(' [] ')}]
        /\ owner = [x \in Nodes |-> Nobody] /\ pc = [t \in Threads |-> "idle"]
        /\ h = [t \in Threads |-> None] /\ n = [t \in Threads |-> None]
        /\ left = 4${tag ? ' /\\ tag = 0 /\\ hisTag = [t \\in Threads |-> 0]' : ''}

ReadHead(t) == /\ pc[t] = "idle" /\ head # None /\ left > 0
               /\ h' = [h EXCEPT ![t] = head]
               /\ pc' = [pc EXCEPT ![t] = "next"]${tag ? "\n               /\\ hisTag' = [hisTag EXCEPT ![t] = tag] /\\ UNCHANGED tag" : ''}
               /\ UNCHANGED <<head, next, owner, n, left>>

ReadNext(t) == /\ pc[t] = "next" /\ n' = [n EXCEPT ![t] = next[h[t]]]
               /\ pc' = [pc EXCEPT ![t] = "cas"]
               /\ UNCHANGED <<head, next, owner, h, left${v}>>

CasPop(t) == /\ pc[t] = "cas" /\ pc' = [pc EXCEPT ![t] = "idle"]
             /\ IF head = h[t]${tag ? ' /\\ tag = hisTag[t]' : ''}               \* "still the same?"
                  THEN /\ head' = n[t] /\ owner' = [owner EXCEPT ![h[t]] = t]
                       /\ left' = left - 1${tag ? " /\\ tag' = tag + 1" : ''}
                  ELSE UNCHANGED <<head, owner, left${tag ? ', tag' : ''}>>
             /\ h' = [h EXCEPT ![t] = None] /\ n' = [n EXCEPT ![t] = None]${tag ? "\n             /\\ hisTag' = [hisTag EXCEPT ![t] = 0]" : ''}
             /\ UNCHANGED next

Push(t, x) == /\ pc[t] = "idle" /\ owner[x] = t /\ left > 0${fix === 'gc' ? '\n              /\\ h[1 - t] # x                 \\* nobody else is looking at it' : ''}
              /\ next' = [next EXCEPT ![x] = head] /\ head' = x
              /\ owner' = [owner EXCEPT ![x] = Nobody] /\ left' = left - 1${tag ? "\n              /\\ tag' = tag + 1 /\\ UNCHANGED hisTag" : ''}
              /\ UNCHANGED <<pc, h, n>>

Next == \E t \in Threads : \/ ReadHead(t) \/ ReadNext(t) \/ CasPop(t)
                           \/ \E x \in Nodes : Push(t, x)
Spec == Init /\ [][Next]_vars

Second == IF head = None THEN None ELSE next[head]
Third  == IF Second = None THEN None ELSE next[Second]
NothingTwice == \A x \in {head, Second, Third} \ {None} : owner[x] = Nobody
======================================================================`; },
    view: [0, 7.6, -0.2, 3.6],
    draw: (g, s, c, bad, P) => {
      const L = x => x < 0 ? '–' : 'ABC'[x]; let x = s.head, k = 0; g.text('head', 0.3, 2.75, P.C.mute, { size: 12 });
      const seen = []; while (x >= 0 && k < 4) { const X = 1.4 + k * 1.5; P.box(X, 2.35, 1, 0.85, s.own[x] >= 0 ? 'rgba(235,149,142,.4)' : 'rgba(133,169,236,.3)', s.own[x] >= 0 ? P.C.bad : P.C.line2); g.text(L(x), X + 0.5, 2.78, P.C.ink, { size: 15, align: 'center', base: 'middle', weight: 700 }); g.path([[X - 0.45, 2.78], [X - 0.06, 2.78]], P.C.line2, { w: 1.5 }); if (seen.includes(x)) break; seen.push(x); x = s.nxt[x]; k++; }
      if (s.head < 0) g.text('empty', 1.4, 2.72, P.C.mute, { size: 13 }); if (c.fix === 'tag') g.text('counter ' + s.tag, 6, 2.72, P.C.xp, { size: 13 });
      [0, 1].forEach(t => { const y = 1.15 - t * 1.05; P.box(0.3, y - 0.3, 7, 0.9, 'rgba(255,255,255,.03)', P.C.line); g.text(`thread ${t}: ` + (s.pc[t] === 'idle' ? 'idle' : `saw ${L(s.h[t])}` + (s.pc[t] === 'cas' ? `, wants head := ${L(s.n[t])}` : '')) + (s.own.includes(t) ? `   holds ${s.own.map((o, i) => o === t ? L(i) : '').join(' ')}` : ''), 0.5, y + 0.05, P.pcol(t), { size: 13, weight: 600 }); });
    },
  };

  // Store buffers: a write waits in the processor's own queue before the others can see it (x86-TSO).
  SPECS.tso = {
    title: 'What the processor does with your writes',
    consts: { prog: 'sb', cpu: 'x86', fence: false },
    opts: () => [['program', 'prog', [['sb', 'write mine, read yours'], ['peterson', "Peterson's lock"]]], ['machine', 'cpu', [['sc', 'one memory'], ['x86', 'with store buffers']]], ['fence after the writes', 'fence', [[false, 'no'], [true, 'yes']]]],
    init: () => [{ m: { flag0: 0, flag1: 0, turn: 0 }, sb: [[], []], pc: ['flag', 'flag'], r: ['-', '-'] }],
    actions: ({ prog, cpu, fence }) => {
      const A = [], sc = cpu === 'sc';
      const put = (s, t, k, v) => sc ? { ...s, m: { ...s.m, [k]: v } } : { ...s, sb: upd(s.sb, t, [...s.sb[t], [k, v]]) };
      const get = (s, t, k) => { const own = s.sb[t].filter(e => e[0] === k); return own.length ? own[own.length - 1][1] : s.m[k]; };
      const pc = (s, t, v) => ({ ...s, pc: upd(s.pc, t, v) });
      for (const t of [0, 1]) {
        const o = 1 - t, act = (n, f) => A.push({ name: `${n}(${t})`, proc: t, fair: true, next: s => one(f(s)) }), after = fence ? 'fence' : prog === 'sb' ? 'read' : 'look';
        act('SetFlag', s => s.pc[t] === 'flag' && pc(put(s, t, 'flag' + t, 1), t, prog === 'sb' ? after : 'turn'));
        if (prog === 'peterson') act('GiveTurn', s => s.pc[t] === 'turn' && pc(put(s, t, 'turn', o), t, after));
        if (fence) act('Fence', s => s.pc[t] === 'fence' && !s.sb[t].length && pc(s, t, prog === 'sb' ? 'read' : 'look'));
        if (prog === 'sb') act('ReadOther', s => s.pc[t] === 'read' && pc({ ...s, r: upd(s.r, t, get(s, t, 'flag' + o)) }, t, 'done'));
        else {
          act('LookFlag', s => s.pc[t] === 'look' && pc(s, t, get(s, t, 'flag' + o) ? 'look2' : 'cs'));
          act('LookTurn', s => s.pc[t] === 'look2' && pc(s, t, get(s, t, 'turn') === t ? 'cs' : 'look'));
          act('Leave', s => s.pc[t] === 'cs' && pc(put(s, t, 'flag' + t, 0), t, 'done'));
        }
        if (!sc) act('Drain', s => s.sb[t].length && { ...s, m: { ...s.m, [s.sb[t][0][0]]: s.sb[t][0][1] }, sb: upd(s.sb, t, s.sb[t].slice(1)) });
      }
      return A;
    },
    invs: ({ prog }) => prog === 'sb' ? { SomebodySeesIt: s => !(s.r[0] === 0 && s.r[1] === 0) } : { OnlyOneInside: s => !(s.pc[0] === 'cs' && s.pc[1] === 'cs') },
    allowDeadlock: true,
    fmt: (s, { cpu, prog }) => `memory ⟨${s.m.flag0}, ${s.m.flag1}${prog === 'peterson' ? ', turn ' + s.m.turn : ''}⟩` + (cpu === 'x86' ? `, waiting ${[0, 1].map(t => '[' + s.sb[t].map(e => e[0] + ':=' + e[1]).join(' ') + ']').join(' ')}` : '') + `, pc ⟨${s.pc.join(', ')}⟩` + (prog === 'sb' ? `, read ⟨${s.r.join(', ')}⟩` : ''),
    text: ({ prog, cpu, fence }) => { const sc = cpu === 'sc', pet = prog === 'peterson', after = fence ? 'fence' : pet ? 'look' : 'read', G = (k, t) => sc ? `mem[${k}]` : `Sees(t, ${k})`;
      return String.raw`---------------------------- MODULE Buffers2 ----------------------------
EXTENDS Naturals, Sequences
T == {0, 1}
VARIABLES mem, wait, pc, r         \* wait[t]: writes nobody else can see yet
vars == <<mem, wait, pc, r>>
flag(t) == IF t = 0 THEN "flag0" ELSE "flag1"

Init == /\ mem = [x \in {"flag0", "flag1", "turn"} |-> 0]
        /\ wait = [t \in T |-> <<>>] /\ pc = [t \in T |-> "flag"]
        /\ r = [t \in T |-> 2]          \* 2: not read yet

` + (sc ? String.raw`Write(t, x, v) == mem' = [mem EXCEPT ![x] = v] /\ UNCHANGED wait
` : String.raw`Write(t, x, v) == /\ wait' = [wait EXCEPT ![t] = Append(@, <<x, v>>)]
                  /\ UNCHANGED mem
Sees(t, x) == LET mine == {k \in 1..Len(wait[t]) : wait[t][k][1] = x}
              IN  IF mine = {} THEN mem[x]
                  ELSE wait[t][CHOOSE k \in mine : \A j \in mine : j <= k][2]
Drain(t) == /\ wait[t] # <<>> /\ wait' = [wait EXCEPT ![t] = Tail(@)]
            /\ mem' = [mem EXCEPT ![Head(wait[t])[1]] = Head(wait[t])[2]]
            /\ UNCHANGED <<pc, r>>
`) + String.raw`Goto(t, a, b) == pc[t] = a /\ pc' = [pc EXCEPT ![t] = b]

SetFlag(t) == Goto(t, "flag", "${pet ? 'turn' : after}") /\ Write(t, flag(t), 1) /\ UNCHANGED r
` + (pet ? String.raw`GiveTurn(t) == Goto(t, "turn", "${after}") /\ Write(t, "turn", 1 - t) /\ UNCHANGED r
` : '') + (fence ? String.raw`Fence(t) == /\ wait[t] = <<>> /\ Goto(t, "fence", "${pet ? 'look' : 'read'}")
            /\ UNCHANGED <<mem, wait, r>>
` : '') + (pet ? String.raw`LookFlag(t) == /\ Goto(t, "look", IF ${G('flag(1 - t)')} = 1 THEN "look2" ELSE "cs")
               /\ UNCHANGED <<mem, wait, r>>
LookTurn(t) == /\ Goto(t, "look2", IF ${G('"turn"')} = t THEN "cs" ELSE "look")
               /\ UNCHANGED <<mem, wait, r>>
Leave(t) == Goto(t, "cs", "done") /\ Write(t, flag(t), 0) /\ UNCHANGED r
` : String.raw`ReadOther(t) == /\ Goto(t, "read", "done") /\ r' = [r EXCEPT ![t] = ${G('flag(1 - t)')}]
                /\ UNCHANGED <<mem, wait>>
`) + String.raw`
Next == \E t \in T : \/ SetFlag(t)${pet ? ' \\/ GiveTurn(t)' : ''}${fence ? ' \\/ Fence(t)' : ''}
                     \/ ${pet ? 'LookFlag(t) \\/ LookTurn(t) \\/ Leave(t)' : 'ReadOther(t)'}${sc ? '' : ' \\/ Drain(t)'}
Spec == Init /\ [][Next]_vars

` + (pet ? 'OnlyOneInside == ~(pc[0] = "cs" /\\ pc[1] = "cs")' : 'SomebodySeesIt == ~(r[0] = 0 /\\ r[1] = 0)') + '\n========================================================================='; },
    view: [0, 7.6, -0.2, 3.8],
    draw: (g, s, c, bad, P) => {
      P.box(0.3, 0, 7, 0.95, 'rgba(255,255,255,.04)', P.C.line2); g.text(`memory:  flag0 = ${s.m.flag0}   flag1 = ${s.m.flag1}` + (c.prog === 'peterson' ? `   turn = ${s.m.turn}` : ''), 0.5, 0.38, P.C.ink, { size: 13 });
      [0, 1].forEach(t => { const x = 0.3 + t * 3.6, cs = s.pc[t] === 'cs'; P.box(x, 1.25, 3.4, 2.3, cs ? 'rgba(129,202,160,.16)' : 'rgba(255,255,255,.03)', bad && cs ? P.C.bad : P.C.line2); g.text(`processor ${t}`, x + 0.2, 3.1, P.pcol(t), { size: 13, weight: 700 }); g.text(s.pc[t] === 'done' ? (c.prog === 'sb' ? `read ${s.r[t]}` : 'done') : cs ? 'INSIDE' : 'next: ' + s.pc[t], x + 0.2, 2.55, P.C.ink, { size: 13 }); if (c.cpu === 'x86') { g.text('waiting:', x + 0.2, 2.0, P.C.mute, { size: 11 }); g.text(s.sb[t].map(e => `${e[0]}:=${e[1]}`).join('  ') || '–', x + 0.2, 1.5, P.C.xp, { size: 12 }); } });
    },
  };

  // ---- Formal 4: agreement ----
  SPECS.paxos = {
    title: 'Paxos, one decision, three machines', big: c => c.B === 3,
    consts: { rule: 'highest', quorum: 2, keep: true, B: 2 },
    opts: () => [['round proposes', 'rule', [['highest', 'the value of the highest vote seen'], ['any', 'any value seen'], ['own', 'what it likes']]], ['answers needed', 'quorum', [[2, '2 of 3'], [1, '1 of 3']]], ['promises are', 'keep', [[true, 'kept'], [false, 'forgotten']]], ['rounds', 'B', [[2, '2'], [3, '3 (takes a moment)']]]],
    init: ({ B }) => [{ pr: [-1, -1, -1], vo: names(3).map(() => Array(B).fill('-')), sa: names(3).map(() => Array(B).fill('-')), as: Array(B).fill('-') }],
    actions: ({ rule, quorum, keep, B }) => {
      const A = [], sets = quorum === 2 ? [[0, 1], [0, 2], [1, 2]] : [[0], [1], [2]];
      const last = (s, a) => { for (let b = B - 1; b >= 0; b--) if (s.vo[a][b] !== '-') return b + s.vo[a][b]; return 'none'; };
      for (let b = 0; b < B; b++) {
        for (let a = 0; a < 3; a++) A.push({ name: `Promise(${a + 1},${b})`, next: s => one(b > s.pr[a] && s.sa[a][b] === '-' && { ...s, pr: upd(s.pr, a, b), sa: upd(s.sa, a, upd(s.sa[a], b, last(s, a))) }) });
        for (const v of ['x', 'y']) A.push({ name: `Ask(${b},${v})`, next: s => one(s.as[b] === '-' && sets.some(Q => { if (!Q.every(a => s.sa[a][b] !== '-')) return false; const seen = Q.map(a => s.sa[a][b]).filter(x => x !== 'none').sort(); if (!seen.length || rule === 'own') return true; return rule === 'any' ? seen.some(x => x[1] === v) : seen[seen.length - 1][1] === v; }) && { ...s, as: upd(s.as, b, v) }) });
        for (let a = 0; a < 3; a++) A.push({ name: `Vote(${a + 1},${b})`, next: s => one(s.as[b] !== '-' && s.vo[a][b] === '-' && (b >= s.pr[a] || !keep) && { ...s, vo: upd(s.vo, a, upd(s.vo[a], b, s.as[b])), pr: upd(s.pr, a, Math.max(b, s.pr[a])) }) });
      }
      return A;
    },
    chosen: (s, c) => { const o = new Set(); for (let b = 0; b < c.B; b++) if (s.as[b] !== '-' && s.vo.filter(v => v[b] !== '-').length >= c.quorum) o.add(s.as[b]); return [...o].sort(); },
    invs: c => ({ OneDecision: s => SPECS.paxos.chosen(s, c).length < 2 }),
    goals: c => ({ 'x can be decided': s => SPECS.paxos.chosen(s, c).includes('x'), 'y can be decided': s => SPECS.paxos.chosen(s, c).includes('y') }),
    allowDeadlock: true,
    fmt: (s, c) => names(3).map(a => `${a + 1}: promised ${s.pr[a] < 0 ? '–' : s.pr[a]}, votes ${s.vo[a].map((v, b) => v === '-' ? '' : b + v).filter(Boolean).join(' ') || '–'}`).join('; ') + `; asked: ${s.as.map((v, b) => v === '-' ? '' : b + v).filter(Boolean).join(' ') || '–'}; decided: ${SPECS.paxos.chosen(s, c).join(', ') || '–'}`,
    text: ({ rule, quorum, keep, B }) => String.raw`---------------------------- MODULE Paxos ----------------------------
EXTENDS Integers, FiniteSets
Machines == {1, 2, 3}   Rounds == 0..${B - 1}   Values == {"x", "y"}
Quorums == {Q \in SUBSET Machines : Cardinality(Q) = ${quorum}}
None == <<-1, "-">>
VARIABLES promised,       \* promised[m]: "I'll ignore everything below"
          vote,           \* vote[m][r]: how m voted in round r
          answer,         \* answer[m][r]: m's last vote, told to round r; <<>>: not yet
          asked           \* asked[r]: the value that round r proposes
vars == <<promised, vote, answer, asked>>
Max(a, b) == IF a > b THEN a ELSE b

Init == /\ promised = [m \in Machines |-> -1]
        /\ vote   = [m \in Machines |-> [r \in Rounds |-> "-"]]
        /\ answer = [m \in Machines |-> [r \in Rounds |-> <<>>]]
        /\ asked  = [r \in Rounds |-> "-"]

LastVote(m) == LET R == {r \in Rounds : vote[m][r] # "-"}
               IN  IF R = {} THEN None
                   ELSE LET r == CHOOSE r \in R : \A k \in R : k <= r
                        IN  <<r, vote[m][r]>>

Promise(m, r) == /\ r > promised[m] /\ answer[m][r] = <<>>
                 /\ promised' = [promised EXCEPT ![m] = r]
                 /\ answer' = [answer EXCEPT ![m][r] = LastVote(m)]
                 /\ UNCHANGED <<vote, asked>>

Allowed(Q, r, v) == LET seen == {answer[m][r] : m \in Q} \ {None}
                    IN  ` + (rule === 'own' ? 'TRUE            \\* whatever it likes!' : rule === 'any' ? String.raw`\/ seen = {}
                        \/ \E s \in seen : s[2] = v    \* any of them!` : String.raw`\/ seen = {}
                        \/ \E s \in seen : /\ s[2] = v
                                           /\ \A t \in seen : t[1] <= s[1]`) + String.raw`

Ask(r, v) == /\ asked[r] = "-"
             /\ \E Q \in Quorums : /\ \A m \in Q : answer[m][r] # <<>>
                                   /\ Allowed(Q, r, v)
             /\ asked' = [asked EXCEPT ![r] = v]
             /\ UNCHANGED <<promised, vote, answer>>

Vote(m, r) == /\ asked[r] # "-" /\ vote[m][r] = "-"${keep ? '\n              /\\ r >= promised[m]                   \\* the promise' : ''}
              /\ vote' = [vote EXCEPT ![m][r] = asked[r]]
              /\ promised' = [promised EXCEPT ![m] = Max(r, @)]
              /\ UNCHANGED <<answer, asked>>

Next == \E r \in Rounds : \/ \E m \in Machines : Promise(m, r) \/ Vote(m, r)
                          \/ \E v \in Values : Ask(r, v)
Spec == Init /\ [][Next]_vars

Decided(v) == \E r \in Rounds, Q \in Quorums : \A m \in Q : vote[m][r] = v
OneDecision == ~(Decided("x") /\ Decided("y"))
======================================================================`,
    view: [0, 7.6, -0.2, 3.9],
    draw: (g, s, c, bad, P) => {
      const col = v => v === 'x' ? 'rgba(133,169,236,.45)' : v === 'y' ? 'rgba(224,192,123,.45)' : 'rgba(255,255,255,.03)', W = 5.2 / c.B;
      for (let b = 0; b < c.B; b++) { g.text((c.B > 2 ? '' : 'round ') + (s.as[b] !== '-' ? `${b} asks ${s.as[b]}` : c.B > 2 ? 'round ' + b : b), 2.3 + b * W + W / 2 - 0.05, 3.5, s.as[b] === '-' ? P.C.mute : P.C.ink, { size: 12, align: 'center' }); for (let a = 0; a < 3; a++) { const x = 2.3 + b * W, y = 2.35 - a * 1.05; P.box(x, y, W - 0.12, 0.9, col(s.vo[a][b]), P.C.line2); g.text(s.vo[a][b] !== '-' ? 'votes ' + s.vo[a][b] : s.sa[a][b] !== '-' ? 'answered' + (s.sa[a][b] === 'none' ? '' : ' ' + s.sa[a][b]) : '', x + W / 2 - 0.05, y + 0.45, s.vo[a][b] !== '-' ? P.C.ink : P.C.mute, { size: 12, align: 'center', base: 'middle' }); } }
      for (let a = 0; a < 3; a++) { const y = 2.35 - a * 1.05; g.text(`machine ${a + 1}`, 0.2, y + 0.55, P.C.ink, { size: 12, weight: 600 }); g.text(s.pr[a] < 0 ? 'free' : `promised ${s.pr[a]}`, 0.2, y + 0.18, P.C.mute, { size: 11 }); }
    },
  };

  SPECS.raft = {
    title: 'Raft in small: one place in the log',
    consts: { vote: true, own: true, T: 4 },
    opts: () => [['vote only for a log as good as mine', 'vote', [[true, 'yes'], [false, 'no']]], ['commit by counting', 'own', [[true, 'only entries of my term'], [false, 'any entry']]], ['terms', 'T', [[3, '3'], [4, '4'], [5, '5']]]],
    init: () => [{ term: [0, 0, 0], lead: [false, false, false], log: [0, 0, 0], done: [0, 0] }],
    actions: ({ vote, own, T }) => {
      const A = [];
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) if (j !== i) A.push({ name: `Elect(${i + 1},${j + 1})`, next: s => { const t = Math.max(s.term[i], s.term[j]) + 1; return one(t <= T && (!vote || s.log[i] >= s.log[j]) && { ...s, term: s.term.map((x, k) => k === i || k === j ? t : x), lead: s.lead.map((l, k) => k === i ? true : k === j ? false : l) }); } });
        A.push({ name: `Write(${i + 1})`, next: s => one(s.lead[i] && s.log[i] === 0 && { ...s, log: upd(s.log, i, s.term[i]) }) });
        for (let j = 0; j < 3; j++) if (j !== i) A.push({ name: `Copy(${i + 1},${j + 1})`, next: s => one(s.lead[i] && s.term[j] <= s.term[i] && s.log[i] > 0 && (s.log[j] !== s.log[i] || s.term[j] !== s.term[i]) && { ...s, log: upd(s.log, j, s.log[i]), term: upd(s.term, j, s.term[i]), lead: s.term[j] < s.term[i] ? upd(s.lead, j, false) : s.lead }) });
        A.push({ name: `Commit(${i + 1})`, next: s => one(s.lead[i] && s.log[i] > 0 && s.done[0] === 0 && (!own || s.log[i] === s.term[i]) && s.log.filter((e, k) => e === s.log[i] && s.term[k] <= s.term[i]).length >= 2 && { ...s, done: [s.log[i], s.term[i]] }) });
      }
      return A;
    },
    invs: () => ({ NothingLost: s => s.done[0] === 0 || s.term.every((t, i) => !(s.lead[i] && t >= s.done[1]) || s.log[i] === s.done[0]) }),
    goals: () => ({ 'an entry can be committed': s => s.done[0] > 0 }),
    allowDeadlock: true,
    fmt: s => s.term.map((t, i) => `${i + 1}${s.lead[i] ? '★' : ''}: term ${t}, log ${s.log[i] ? '[' + s.log[i] + ']' : '[ ]'}`).join('; ') + `; committed: ${s.done[0] ? `[${s.done[0]}] in term ${s.done[1]}` : '–'}`,
    text: ({ vote, own, T }) => String.raw`---------------------------- MODULE RaftSmall ----------------------------
EXTENDS Naturals, FiniteSets
Server == {1, 2, 3}      MaxTerm == ${T}
VARIABLES term, leads, log,   \* log[s]: the term in which the entry was written
          done                \* <<entry, term of the leader who committed it>>
vars == <<term, leads, log, done>>

Init == /\ term = [s \in Server |-> 0] /\ leads = [s \in Server |-> FALSE]
        /\ log = [s \in Server |-> 0]  /\ done = <<0, 0>>       \* 0: empty

Max(a, b) == IF a > b THEN a ELSE b

\* s asks v for its vote; with its own that's two of three
Elect(s, v) == /\ s # v /\ Max(term[s], term[v]) < MaxTerm${vote ? '\n               /\\ log[s] >= log[v]            \\* only for a log as good as mine' : ''}
               /\ LET t == Max(term[s], term[v]) + 1
                  IN  term' = [term EXCEPT ![s] = t, ![v] = t]
               /\ leads' = [leads EXCEPT ![s] = TRUE, ![v] = FALSE]
               /\ UNCHANGED <<log, done>>

Write(s) == /\ leads[s] /\ log[s] = 0
            /\ log' = [log EXCEPT ![s] = term[s]] /\ UNCHANGED <<term, leads, done>>

Copy(s, f) == /\ s # f /\ leads[s] /\ term[f] <= term[s] /\ log[s] > 0
              /\ log[f] # log[s] \/ term[f] # term[s]
              /\ log'  = [log EXCEPT ![f] = log[s]]        \* overwrites!
              /\ term' = [term EXCEPT ![f] = term[s]]
              /\ leads' = IF term[f] < term[s] THEN [leads EXCEPT ![f] = FALSE] ELSE leads
              /\ UNCHANGED done

Commit(s) == /\ leads[s] /\ log[s] > 0 /\ done = <<0, 0>>${own ? '\n             /\\ log[s] = term[s]             \\* only an entry of my own term' : ''}
             /\ Cardinality({f \in Server : log[f] = log[s] /\ term[f] <= term[s]}) >= 2
             /\ done' = <<log[s], term[s]>> /\ UNCHANGED <<term, leads, log>>

Next == \E s \in Server : \/ Write(s) \/ Commit(s)
                          \/ \E t \in Server : Elect(s, t) \/ Copy(s, t)
Spec == Init /\ [][Next]_vars

NothingLost == done # <<0, 0>> =>
   \A s \in Server : leads[s] /\ term[s] >= done[2] => log[s] = done[1]
==========================================================================`,
    view: [0, 7.6, -0.2, 3.7],
    draw: (g, s, c, bad, P) => {
      const col = [null, 'rgba(133,169,236,.45)', 'rgba(224,192,123,.5)', 'rgba(129,202,160,.45)', 'rgba(229,153,196,.45)', 'rgba(155,140,255,.5)'];
      for (let i = 0; i < 3; i++) { const y = 2.45 - i * 1.05, lost = bad && s.lead[i] && s.term[i] >= s.done[1] && s.log[i] !== s.done[0]; P.box(0.2, y, 7.2, 0.92, 'rgba(255,255,255,.03)', lost ? P.C.bad : s.lead[i] ? P.C.xp : P.C.line); g.text(`server ${i + 1}`, 0.4, y + 0.46, P.C.ink, { size: 13, base: 'middle', weight: 600 }); g.text(`term ${s.term[i]}`, 2.3, y + 0.46, P.C.mute, { size: 13, base: 'middle' }); if (s.lead[i]) g.text('leads', 3.6, y + 0.46, P.C.xp, { size: 13, base: 'middle', weight: 700 }); P.box(5, y + 0.1, 1.5, 0.72, s.log[i] ? col[s.log[i]] : 'rgba(255,255,255,.03)', P.C.line2); g.text(s.log[i] ? `from ${s.log[i]}` : 'empty', 5.75, y + 0.46, s.log[i] ? P.C.ink : P.C.dim, { size: 12, align: 'center', base: 'middle' }); }
      g.text(s.done[0] ? `committed: the entry from term ${s.done[0]}` : 'nothing committed yet', 0.3, -0.12, s.done[0] ? (bad ? P.C.bad : P.C.good) : P.C.mute, { size: 12 });
    },
  };

  root.TLC = { run, explore, trace, checkSafety, checkLiveness, checkRefine, SPECS, key, upd, count, one, names };
  if (typeof module !== 'undefined' && module.exports) { module.exports = root.TLC; return; }

  // ================================ labs ================================
  const $ = (s, r = document) => r.querySelector(s);
  const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const KW = /\b(VARIABLES?|CONSTANTS?|EXTENDS|LET|IN|IF|THEN|ELSE|CASE|CHOOSE|EXCEPT|UNCHANGED|MODULE|SUBSET|WF_vars|SF_vars|TRUE|FALSE|variables?|process|begin|end|algorithm|await|self)\b/g;
  let C, pic;
  const colours = () => { C = LH.COL(); return C; };
  function painter(g) {
    const c = g.ctx;
    return { C, box(x, y, w, h, fill, stroke) { c.fillStyle = fill; c.strokeStyle = stroke || 'transparent'; c.lineWidth = 1.5; c.beginPath(); c.roundRect(g.X(x), g.Y(y + h), g.X(x + w) - g.X(x), g.Y(y) - g.Y(y + h), 8); c.fill(); if (stroke) c.stroke(); },
      pcol(i, a) { const h = [C.physics, C.cyan, C.pink][i]; if (a === undefined) return h; const [r, gg, b] = /^#/.test(h) ? [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16)) : [110, 168, 254]; return `rgba(${r},${gg},${b},${a})`; } };
  }
  function paint(spec, g, s, c, bad) { g.clear(); if (spec.draw && s) spec.draw(g, s, c, bad, painter(g)); }

  // the TLA+ text, with the action that has just happened marked in it
  function showSpec(pre, text, act) {
    const lines = text.split('\n'); let hl = -1, end = -1;
    if (act) {
      const base = act.replace(/\(.*\)$/, ''); hl = lines.findIndex(l => new RegExp('^ *' + base + '(\\(| |=|:)').test(l));
      if (hl >= 0) { end = hl; while (end + 1 < lines.length && lines[end + 1].trim() !== '' && !/^\S/.test(lines[end + 1]) && !/^ *\w+:/.test(lines[end + 1]) && !/^end /.test(lines[end + 1])) end++; }
    }
    pre.innerHTML = lines.map((l, i) => { const t = esc(l).replace(KW, '<span class="kw">$1</span>'); return i >= hl && i <= end && hl >= 0 ? `<span class="hl">${t}</span>` : t; }).join('\n');
    if (hl >= 0) { const el = pre.querySelector('.hl'); if (el) pre.scrollTop = Math.max(0, el.offsetTop - 40); }
  }
  const line = (p, spec, c, cls, note) => `<div class="${cls}"><span>${p.a ? `<b>${esc(p.a)}</b> → ` : '<b>Init</b> '}${esc(spec.fmt(p.s, c))}${note ? ` <i>${esc(note)}</i>` : ''}</span></div>`;
  const options = (spec, c, only) => (spec.opts ? spec.opts(c) : []).filter(o => !only || only.includes(o[1]));
  const optHTML = (opts, c) => opts.map(([label, k, vals], i) => `<div class="optrow"><span>${label}</span><div>${vals.map(([v, n], j) => `<button class="btn${v === c[k] ? ' pri' : ''}" type="button" data-o="${i}" data-v="${j}" aria-pressed="${v === c[k]}">${n}</button>`).join('')}</div></div>`).join('');
  const more = (sim, html) => { const d = document.createElement('div'); d.innerHTML = html; const st = $('.st', sim); [...d.childNodes].reverse().forEach(n => st.after(n)); };

  // "You are the scheduler": one button per enabled action. conf: { items: [[name, spec id, consts]], onBreak }
  LH.player = function (sim, conf) {
    colours(); const items = conf.items; let k = 0, spec, c, acts, path, broken;
    more(sim, `${items.length > 1 ? '<div class="seg pick"></div>' : ''}<canvas></canvas><div class="chips"></div><div class="acts"></div><div class="btns"><button class="btn" type="button" data-k="undo">undo</button><button class="btn ghost" type="button" data-k="reset">start again</button></div><div class="hist"></div><pre class="spec" tabindex="0"></pre>`);
    const first = TLC.SPECS[items[0][1]], g = LH.stage($('canvas', sim), { aspect: 0.45, view: first.view, equal: true });
    const seg = $('.pick', sim), chips = $('.chips', sim), actsEl = $('.acts', sim), hist = $('.hist', sim), pre = $('pre.spec', sim);
    const tabs = () => { if (seg) seg.innerHTML = items.map(([n], i) => `<button class="btn${i === k ? ' pri' : ''}" type="button" data-i="${i}">${n}</button>`).join(''); };
    function start() { spec = TLC.SPECS[items[k][1]]; c = { ...spec.consts, ...items[k][2] }; g.setView(spec.view); acts = spec.actions(c); path = [{ s: spec.init(c)[0], a: null }]; broken = false; tabs(); render(); }
    function render() {
      const s = path[path.length - 1].s, invs = spec.invs ? spec.invs(c) : {}, fails = Object.keys(invs).filter(n => !invs[n](s));
      paint(spec, g, s, c, fails.length > 0);
      const goal = conf.goal && conf.goal(s, c);
      const en = acts.flatMap((a, i) => a.next(s).map((t, j, all) => [i, j, a.name + (all.length > 1 ? ' ' + 'abcdef'[j] : '')])).filter(([i, j]) => key(acts[i].next(s)[j]) !== key(s));
      const dead = !en.length && !spec.allowDeadlock;
      chips.innerHTML = Object.keys(invs).map(n => `<span class="chip ${fails.includes(n) ? 'bad' : 'ok'}">${fails.includes(n) ? '✗' : '✓'} ${n}</span>`).join('') + (dead ? '<span class="chip bad">✗ deadlock</span>' : '') + (goal ? `<span class="chip ok">✓ ${goal}</span>` : '') + `<span class="chip">${path.length - 1} step${path.length === 2 ? '' : 's'}</span>`;
      actsEl.innerHTML = en.length ? en.map(([i, j, n]) => `<button class="btn" type="button" data-i="${i}" data-j="${j}">${n}</button>`).join('') : `<span class="chip">${dead ? 'nobody can move any more' : 'finished: nothing left to do'}</span>`;
      hist.innerHTML = path.map((p, i) => line(p, spec, c, i === path.length - 1 ? 'cur' + (fails.length ? ' badst' : '') : '')).join(''); hist.scrollTop = hist.scrollHeight;
      showSpec(pre, spec.text(c), path[path.length - 1].a);
      if ((fails.length || dead) && !broken) { broken = true; LH.toast(fails.length ? `You broke ${fails[0]} in ${path.length - 1} steps` : 'Deadlock'); LH.award(`break:${items[k][0]}`, 20, 'broken'); }
    }
    sim.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      if (b.parentElement === seg) { k = +d.i; start(); } else if (b.parentElement === actsEl) { const a = acts[+d.i]; path.push({ s: a.next(path[path.length - 1].s)[+d.j], a: a.name }); render(); }
      else if (d.k === 'undo') { if (path.length > 1) path.pop(); render(); } else if (d.k === 'reset') start();
    });
    g.onresize = render; start();
  };

  // The model checker. conf: { specs: [[name, id, consts]], only: [option keys], graph, code, run: 'button text', after(result, c) -> extra text }
  LH.checker = function (sim, conf) {
    colours(); const items = conf.specs, id0 = sim.id; let k = 0, spec, c, R = null, steps = [], at = 0;
    more(sim, `${items.length > 1 ? '<div class="seg pick"></div>' : ''}<div class="optbox"></div><div class="btns"><button class="btn pri go" type="button">${conf.run || 'Check every state'}</button></div><div class="verdict" role="status">${conf.hint || 'Choose, then check.'}</div>${conf.graph ? '<canvas class="graph"></canvas>' : ''}<div class="readout"></div><canvas class="state"></canvas><div class="btns step" hidden><button class="btn prev" type="button">◀ step</button><button class="btn nxt" type="button">step ▶</button></div><div class="hist"></div>${conf.code === false ? '' : '<pre class="spec" tabindex="0"></pre>'}`);
    const seg = $('.pick', sim), box = $('.optbox', sim), v = $('.verdict', sim), read = $('.readout', sim), hist = $('.hist', sim), pre = $('pre.spec', sim), stepBox = $('.step', sim);
    const gs = LH.stage($('canvas.state', sim), { aspect: 0.42, view: TLC.SPECS[items[0][1]].view, equal: true }), gg = conf.graph ? LH.stage($('canvas.graph', sim), { aspect: 0.5, view: [0, 1, 0, 1] }) : null;
    function pick(i) { k = i; spec = TLC.SPECS[items[k][1]]; c = { ...spec.consts, ...items[k][2] }; gs.setView(spec.view); R = null; ui(); }
    function ui() {
      if (seg) seg.innerHTML = items.map(([n], i) => `<button class="btn${i === k ? ' pri' : ''}" type="button" data-i="${i}">${n}</button>`).join('');
      box.innerHTML = optHTML(options(spec, c, conf.only), c);
      R = null; steps = [{ s: spec.init(c)[0], a: null }]; at = 0; v.className = 'verdict'; v.innerHTML = conf.hint || 'Choose, then check.'; read.innerHTML = ''; hist.innerHTML = ''; stepBox.hidden = true; if (gg) { gg.clear(); gg.canvas.hidden = true; } show();
    }
    function show() {
      const p = steps[at], bad = !!(p && p.bad); paint(spec, gs, p.s, c, bad);
      if (R) hist.innerHTML = steps.map((q, i) => line(q, spec, c, (i === at ? 'cur' : '') + (q.bad ? ' badst' : ''), q.note)).join('');
      if (R) { const el = hist.children[at]; if (el) hist.scrollTop = Math.max(0, el.offsetTop - hist.offsetTop - 60); }
      if (pre) showSpec(pre, spec.text(c), p && p.a);
    }
    function graph(hi, badIdx) {
      const G = R.G, n = G.st.length; gg.clear(); if (n > 160) { gg.text(`${n.toLocaleString('en')} states: too many to draw`, 0.02, 0.5, C.mute, { size: 13 }); return; }
      const layers = []; G.depth.forEach((d, i) => (layers[d] = layers[d] || []).push(i));
      const pos = []; layers.forEach((L, d) => L.forEach((i, q) => pos[i] = [0.04 + 0.92 * (layers.length > 1 ? d / (layers.length - 1) : 0.5), 0.06 + 0.88 * ((q + 0.5) / L.length)])); const x = gg.ctx;
      x.lineWidth = 1; x.strokeStyle = 'rgba(255,255,255,.1)'; G.succ.forEach((out, i) => out && out.forEach(([j]) => { if (j !== i) { x.beginPath(); x.moveTo(gg.X(pos[i][0]), gg.Y(pos[i][1])); x.lineTo(gg.X(pos[j][0]), gg.Y(pos[j][1])); x.stroke(); } }));
      if (hi.length > 1) gg.path(hi.map(i => pos[i]), C.pink, { w: 2.5 });
      G.st.forEach((s, i) => { x.fillStyle = i === badIdx ? C.bad : hi.includes(i) ? C.pink : 'rgba(133,169,236,.8)'; x.beginPath(); x.arc(gg.X(pos[i][0]), gg.Y(pos[i][1]), i === badIdx ? 7 : 4.5, 0, 7); x.fill(); }); gg.text('steps from the start →', 0.98, 0.0, C.dim, { size: 10, align: 'right' });
    }
    let last = [[], -1];
    function check() {
      R = run(spec, c); let hi = [], bad = -1; const tell = (cls, h) => { v.className = 'verdict ' + cls; v.innerHTML = h; };
      const all = `every one of <b>${R.states.toLocaleString('en')}</b> reachable states`;
      if (R.bad) {
        steps = R.bad.trace.map((p, i, a) => ({ ...p, bad: i === a.length - 1 })); hi = R.bad.trace.map(p => p.i); bad = hi[hi.length - 1]; const n = steps.length - 1, sh = ` after <b>${n}</b> step${n === 1 ? '' : 's'}. No shorter way leads there.`;
        tell('bad', R.bad.kind === 'deadlock' ? `<b>Deadlock</b>${sh}` : R.bad.kind === 'refinement' ? `<b>Not a step of the coarse design.</b> The last of these <b>${n}</b> steps changes the picture in a way that the coarse spec doesn’t allow.` : `<b>${R.bad.name} is violated</b>${sh}`);
        LH.award(`tlc:${id0}:${JSON.stringify(c)}`, 10, 'counterexample');
      } else if (R.live && !R.live.ok) {
        steps = [...R.live.prefix, ...R.live.cycle.map(p => ({ ...p, note: '↻' }))]; if (R.live.stutter) steps.push({ s: steps[steps.length - 1].s, a: 'nothing, for ever', note: '↻' }); hi = steps.map(p => p.i).filter(x => x !== undefined);
        tell('bad', `<b>Somebody waits for ever</b>, with ${{ none: 'no fairness', WF: 'weak fairness', SF: 'strong fairness' }[c.fair || 'WF']}. The steps marked ↻ repeat without end${R.live.stutter ? ': here the system just stops, and nothing forbids it' : ''}.`); LH.award(`live:${id0}:${JSON.stringify(c)}`, 15, 'lasso');
      } else {
        steps = [{ s: R.G.st[0], a: null }]; const g = Object.entries(R.goals), missing = g.filter(([n, b]) => !b && /can happen|can be/.test(n)), wait = g.some(([n, b]) => b && /for ever/.test(n));
        tell(missing.length || wait ? 'bad' : 'ok', (missing.length ? '<b>Safe, but useless.</b> ' : wait ? '<b>Safe, but somebody can get stuck.</b> ' : '<b>No error.</b> ') + `Checked ${all}${R.refine ? `: ${R.refine.steps} steps are steps of the coarse design, ${R.refine.stutter} change nothing there` : ''}${R.live ? `, and nobody waits for ever with ${{ none: 'no fairness', WF: 'weak fairness', SF: 'strong fairness' }[c.fair || 'WF']}` : ''}.${g.length ? ' ' + g.map(([n, b]) => `${b ? '✓' : '✗'} ${n}`).join(' · ') : ''}`);
        LH.award(`ok:${id0}:${JSON.stringify(c)}`, 10, 'checked');
      }
      if (R.refine) steps = steps.map((p, i) => ({ ...p, note: (i ? R.refine.step(steps[i - 1].s, p.s) + ' · ' : '') + R.refine.show(R.refine.map(p.s)) }));
      if (R.truncated && !R.bad) tell('bad', 'Too many states for this page. Choose something smaller.'); if (conf.after) { const t = conf.after(R, c); if (t) v.innerHTML += ' ' + t; }
      read.innerHTML = `<span>${R.G.hit >= 0 ? 'stopped there, after ' : ''}states <b>${R.states.toLocaleString('en')}</b> · steps <b>${R.edges.toLocaleString('en')}</b> · farthest state <b>${R.diam}</b> steps away · ${R.ms} ms</span>`;
      last = [hi, bad]; if (gg) { gg.canvas.hidden = false; graph(hi, bad); } stepBox.hidden = steps.length < 2; at = steps.length - 1; show();
    }
    sim.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      if (b.parentElement === seg) pick(+d.i); else if (box.contains(b)) { const o = options(spec, c, conf.only)[+d.o]; c = { ...c, [o[1]]: o[2][+d.v][0] }; if (spec.fix) c = spec.fix(c, o[1]); ui(); }
      else if (b.classList.contains('go')) { if (spec.big && spec.big(c)) { v.className = 'verdict'; v.textContent = 'Checking …'; setTimeout(check, 40); } else check(); } else if (b.classList.contains('prev')) { at = Math.max(0, at - 1); show(); } else if (b.classList.contains('nxt')) { at = Math.min(steps.length - 1, at + 1); show(); }
    });
    gs.onresize = show; if (gg) gg.onresize = () => R && graph(...last); pick(0);
  };
})(typeof window !== 'undefined' ? window : globalThis);
