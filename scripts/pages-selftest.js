// Offline tests for notepads: pieces and paper, the backup's form of a piece, and the PDF (the pure part of site/engine/pages.js).
const assert = require('assert'), P = require('../site/engine/pages.js');
const S = (c, pts, h) => Object.assign({ c, z: 3.79, p: Float32Array.from(pts) }, h ? { h: 1 } : {});
const wave = (x, y, n, w = 3) => Array.from({ length: n }, (_, i) => [x + i * 2.37, y + 11 * Math.sin(i / 3), w + Math.sin(i / 7)]).flat();
const page = { id: 'mabc12x9', mod: 'db09', n: 0, t: 'Inside one write', u: 'notes/01-cs/db-09.html', lines: 'ruled', at: 5, up: 9, strokes: [S('blue', wave(100, 200, 80)), S('yellow', wave(100, 200, 40, 24), 1), S('white', [500, 600, 4]), Object.assign(S('pink', wave(0, 0, 9)), { off: true })] };
// there and back: within a twentieth of a unit, erased strokes left out, through real JSON
const back = P.readPages(JSON.parse(JSON.stringify([P.pack(page)])))[0];
assert.strictEqual(back.strokes.length, 3); assert.strictEqual(back.strokes[1].h, 1); assert.ok(!('off' in back.strokes[0]));
for (const k of ['id', 'mod', 'n', 't', 'u', 'lines', 'at', 'up']) assert.strictEqual(back[k], page[k]);
back.strokes.forEach((s, i) => { assert.strictEqual(s.c, page.strokes[i].c); s.p.forEach((v, j) => assert.ok(Math.abs(v - page.strokes[i].p[j]) <= 0.0501, `${v} ${page.strokes[i].p[j]}`)); });
assert.deepStrictEqual(P.readPages(undefined), []);                        // backups from before the notepad
// anything out of shape is refused as a whole; odd addresses and colours are made harmless
const x = () => JSON.parse(JSON.stringify(P.pack(page)));
for (const bad of [{}, 'x', [null], [{ ...x(), id: '<b>' }], [{ ...x(), mod: '../x' }], [{ ...x(), s: [] }], [{ ...x(), s: [{ c: 'blue', z: 1, d: [1, 2] }] }], [{ ...x(), s: [{ c: 'blue', z: 1, d: [1, 2, null] }] }], [{ ...x(), up: 'now' }], [{ ...x(), n: -1 }], [{ ...x(), n: undefined }]]) assert.throws(() => P.readPages(bad), /damaged/);
const odd = P.readPages([{ ...x(), u: 'https://evil.example/', lines: 'x', s: [{ c: 'url(x)', z: 1e9, d: [1, 2, 3] }] }])[0]; assert.deepStrictEqual([odd.u, odd.lines, odd.strokes[0].c, odd.strokes[0].z], ['', 'dots', 'white', 80]);
assert.strictEqual(P.fileName('Mean/variance: λ & “σ²”?'), 'Mean variance λ and σ2 - notes.pdf');
// one paper out of pieces: gaps stay, two copies of a notepad follow each other, pages from the first version come in the order they were begun
const Q = (id, n, at) => ({ id, n, at, strokes: [S('white', [10, 20, 3, 30, 40, 3])] });
assert.deepStrictEqual(P.place([Q('a', 0, 1), Q('b', 3, 2)]).map(p => [p.id, p.n, !!p.changed]), [['a', 0, false], ['b', 3, false]]);
assert.deepStrictEqual(P.place([Q('c', 1, 5), Q('b', 0, 9), Q('a', 0, 1)]).map(p => [p.id, p.n, !!p.changed]), [['a', 0, false], ['b', 1, true], ['c', 2, true]]);
const old = P.place([Q('y', undefined, 7), Q('x', undefined, 3)]); assert.deepStrictEqual(old.map(p => [p.id, p.n]), [['x', 0], ['y', 1]]);
const J = P.join(old); assert.deepStrictEqual([J[1].p[1], J[1].n, J[1].p[0]], [1420, 1, 10]); assert.deepStrictEqual([...P.cut(J, 1)[0].p], [10, 20, 3, 30, 40, 3]);
// the PDF divides at a gap between lines of writing, leaves out empty stretches, and cuts only what is taller than a page
const row = y => S('white', [0, y, 3, 100, y + 30, 3]); const rows = Array.from({ length: 60 }, (_, i) => row(20 + i * 50));
const cuts = P.sheets(rows); assert.ok(cuts.every(([a, b]) => b - a <= 1400 && b - a > 900)); for (const [, b] of cuts.slice(0, -1)) assert.ok(rows.every(r => !(r.p[1] - 1.8 < b && r.p[4] + 1.8 > b)), 'line cut at ' + b);
assert.strictEqual(P.sheets([row(10), row(9000)]).length, 2); assert.deepStrictEqual(P.sheets([S('white', [0, 10, 3, 0, 2000, 3])]), [[0, 1400], [1400, 2800]]);
(async () => {
  const look = { bg: '#212124', dot: '#4d4d50', rule: '#3c3c3f', ink: () => '#93c5f8', mark: () => '#f3d97f', sheer: 0.32 };
  const b = Buffer.from(await P.pdf('Wellen λ', P.join([page, { ...page, n: 1 }, { ...page, n: 4 }]), 'ruled', look)), t = b.toString('latin1');
  assert.ok(t.startsWith('%PDF-1.4') && t.trimEnd().endsWith('%%EOF')); assert.strictEqual((t.match(/\/Type\/Page\//g) || []).length, 3); assert.ok(t.includes('<FEFF00570065006C006C0065006E002003BB>'));
  const from = +/startxref\n(\d+)/.exec(t)[1]; assert.ok(t.slice(from, from + 4) === 'xref');
  [...t.slice(from).matchAll(/^(\d{10}) 00000 n $/gm)].forEach((m, i) => assert.ok(t.slice(+m[1]).startsWith(`${i + 1} 0 obj`), 'object ' + (i + 1)));      // every entry points at its object
  if (process.argv[2]) require('fs').writeFileSync(process.argv[2], b);
  console.log('pages selftest: ok');
})().catch(e => { console.error(e); process.exit(1); });
