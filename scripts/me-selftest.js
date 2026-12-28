// Offline tests for favourites / to-dos / backups (the pure part of site/engine/me.js).
const assert = require('assert'), ME = require('../site/engine/me.js');
// dates, including month and year ends and daylight-saving zones
assert.strictEqual(ME.plus('2026-12-31', 1), '2027-01-01'); assert.strictEqual(ME.plus('2028-02-28', 1), '2028-02-29'); assert.strictEqual(ME.plus('2026-03-01', -1), '2026-02-28');
assert.strictEqual(ME.gap('2026-03-01', '2026-04-01'), 31); assert.strictEqual(ME.gap('2026-10-20', '2026-11-20'), 31);
assert.strictEqual(ME.ymd(new Date(2026, 11, 28, 23, 59)), '2026-12-28');
// quick dates: Monday 28 Dec 2026; no repeats on any weekday; "next week" is always a later Monday
const q = Object.fromEntries(ME.quickDates('2026-12-28')); assert.deepStrictEqual(q, { Today: '2026-12-28', Tomorrow: '2026-12-29', Weekend: '2027-01-02', 'Next week': '2027-01-04', 'No date': '' });
for (let i = 0; i < 7; i++) { const t = ME.plus('2026-12-28', i), l = ME.quickDates(t), v = l.map(x => x[1]); assert.strictEqual(new Set(v).size, v.length); assert(v.every(d => !d || d >= t)); assert.strictEqual(l[0][0], 'Today'); }
assert(!ME.quickDates('2027-01-01').some(x => x[0] === 'Weekend'));       // Friday: "Tomorrow" already is Saturday
const T = (due, at = 1) => ({ due, at });
assert.deepStrictEqual(['2026-12-27', '2026-12-28', '2026-12-29', '2027-01-04', '2027-01-05', ''].map(d => ME.groupOf(T(d), '2026-12-28')), ['late', 'today', 'tomorrow', 'week', 'later', 'none']);
assert.deepStrictEqual([T('', 1), T('2027-01-02', 2), T('2026-12-28', 4), T('2026-12-28', 3)].sort(ME.byDue).map(t => t.at), [3, 4, 2, 1]);
assert.strictEqual(ME.dueLabel('2026-12-28', '2026-12-28'), 'Today'); assert.strictEqual(ME.dueLabel('2026-12-25', '2026-12-28'), '3 days ago'); assert(/2027/.test(ME.dueLabel('2027-02-10', '2026-12-28')));
// merging a backup keeps everything from both sides and the better progress
const mine = { 'lh.favs': [{ k: 'a', id: 'x', t: 'X', at: 5 }], 'lh.todos': [{ id: 't1', t: 'new title', up: 9, done: 0 }, { id: 't2', t: 'only mine', up: 1 }], 'lh.lessons': { xp: 30, mods: { ai01: { xp: 30, got: { a: 1 }, quiz: 4, mastered: false } } }, 'lh.read': { n1: { y: 0.2, at: 9, done: 4 } }, 'lh.done': { c1: [0, 1] }, 'lh.pos': { c1: 1 }, 'lh.days': { '2026-12-28': { m: { ai: 10 }, q: 2 } }, 'lh.hist': null };
const theirs = { 'lh.favs': [{ k: 'a', id: 'x', t: 'X', at: 7 }, { k: 'c', id: 'y', t: 'Y', at: 6 }], 'lh.todos': [{ id: 't1', t: 'old title', up: 3, done: 0 }, { id: 't3', t: 'theirs', up: 2 }], 'lh.lessons': { xp: 50, mods: { ai01: { xp: 20, got: { b: 1 }, quiz: 9, mastered: true, masteredAt: 77 }, ai02: { xp: 30, got: {} } } }, 'lh.read': { n1: { y: 0.9, at: 3, done: 8 } }, 'lh.done': { c1: [1, 2] }, 'lh.pos': { c1: 2 }, 'lh.days': { '2026-12-28': { m: { ai: 4, cs: 6 }, q: 5 } }, 'lh.hist': [{ k: 'v', id: 'z', at: 1 }] };
const M = ME.mergeBackup(mine, theirs);
assert.deepStrictEqual(M['lh.favs'].map(f => [f.id, f.at]), [['x', 7], ['y', 6]]);
assert.deepStrictEqual(M['lh.todos'].map(t => t.t).sort(), ['new title', 'only mine', 'theirs']);
const a1 = M['lh.lessons'].mods.ai01; assert.deepStrictEqual([a1.xp, a1.quiz, a1.mastered, a1.masteredAt, Object.keys(a1.got).sort().join()], [30, 9, true, 77, 'a,b']); assert.strictEqual(M['lh.lessons'].xp, 60);
assert.deepStrictEqual(M['lh.read'].n1, { y: 0.2, at: 9, done: 4 }); assert.deepStrictEqual(M['lh.done'].c1, [0, 1, 2]); assert.strictEqual(M['lh.pos'].c1, 2);
assert.deepStrictEqual(M['lh.days']['2026-12-28'], { m: { ai: 10, cs: 6 }, q: 5 }); assert.strictEqual(M['lh.hist'].length, 1);
assert.deepStrictEqual(ME.mergeBackup(M, theirs)['lh.todos'].length, 3);  // restoring twice changes nothing
// only real backups are accepted
const wrap = data => JSON.stringify({ format: ME.FORMAT, version: 1, data });
assert.deepStrictEqual(ME.readBackup(wrap({ 'lh.favs': [{ k: 'a', id: 'x' }], 'lh.lib': { big: 1 } })), { 'lh.favs': [{ k: 'a', id: 'x' }] });
for (const bad of ['not json', '{}', '[]', wrap({ 'lh.todos': { a: 1 } }), wrap({ 'lh.read': [1] })]) assert.throws(() => ME.readBackup(bad), /backup/);
console.log('my-learning selftest: ok');
