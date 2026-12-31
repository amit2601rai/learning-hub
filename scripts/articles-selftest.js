#!/usr/bin/env node
// Offline checks for build-articles.js: only opted-in modules are published, notes never are, and old note links have somewhere to go.
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
const { select, build, globRe, REG, checkSet } = require('./build-articles');
const LN = require('./vault.js');

const v = fs.mkdtempSync(path.join(os.tmpdir(), 'vault-'));
const put = (rel, s) => { fs.mkdirSync(path.dirname(path.join(v, rel)), { recursive: true }); fs.writeFileSync(path.join(v, rel), s); };
const page = (id, extra = '') => `<!DOCTYPE html><html><head><title>T ${id}</title><meta name="lh-module" content="${id}"><meta name="lh-track" content="cs"></head><body><main><section class="part" id="a" data-short="A"${extra}><h2>A</h2></section></main></body></html>`;
const da = REG.byId.da05.path, db = REG.byId.db01.path;
put(da, page('da05'));
put(db, page('db01'));
put('01-computer-science-and-engineering/ds-and-algo/tree.md', '# Tree\n');
put('04-career-and-personal-growth/salary.md', '# Private\n');
put('.scripts/x.md', '# not a note\n');
put('publish.txt', `# rules\n01-computer-science-and-engineering/\n!${db}\n`);

assert.deepStrictEqual(select(v), [da, '01-computer-science-and-engineering/ds-and-algo/tree.md']);
const { lib } = build(v, { list: true });
assert.deepStrictEqual(lib.articles.map(x => x.m), ['da05'], 'modules only');
assert.deepStrictEqual(lib.paths.map(p => [p.g, p.m]), [['da', ['da05']]]);
assert.strictEqual(lib.moved['01-computer-science-and-engineering/ds-and-algo/tree'], 'notes/' + da, 'an old note link opens its module');
assert(!JSON.stringify(lib).includes('salary'), 'nothing private');

const inModules = JSON.parse(fs.readFileSync(path.join(__dirname, 'cs-plan', 'notes.json'), 'utf8')).mods;
for (const id of Object.keys(inModules)) assert(REG.byId[id], 'unknown module ' + id);
assert(globRe('a/**/*.md').test('a/b/c/d.md') && globRe('a/**/*.md').test('a/d.md') && !globRe('a/*.md').test('a/b/c.md'));
assert.deepStrictEqual(LN.frontMatter('---\npublish: false\n---\nx').data, { publish: false });
assert.strictEqual(LN.humanize('ds-and-algo'), 'DS & Algo');

// problem sets: multiple choice only, one right answer each
const li = (...a) => '<ul>' + a.map(x => x[0] === '=' ? `<li data-correct>${x.slice(1)}</li>` : `<li>${x}</li>`).join('') + '</ul>', cardOf = (id, body, cls = '', tier = 'core') => `<div class="prob${cls}" data-id="${id}" data-tier="${tier}">${body}</div>`;
const setOf = (...c) => '<section><div class="pset">' + c.join('') + '</div></section>';
assert.deepStrictEqual(checkSet(setOf(cardOf('a', '<p>Q</p>' + li('1', '=2', '3')), cardOf('b', '<div class="qp">' + li('=Yes', 'No') + '</div><div class="qp">' + li('1', '=2') + '</div>', ' multi', 'adv'))), []);
assert.deepStrictEqual(checkSet(setOf(cardOf('a', li('1', '2')), cardOf('a', li('=1', '1'), '', 'boss'), cardOf('c', '<div class="qp">' + li('=1', '2') + '</div><div class="qp"></div>', ' multi'), cardOf('d" data-answer="4', ''))).length, 7, 'each fault is reported');

assert.deepStrictEqual(checkSet(setOf(cardOf('oly1', li('=1', '=2', '3').replace('<ul>', '<ul class="many">'), '', 'oly'))), [], 'several right answers are fine with ul.many');
assert.strictEqual(checkSet(setOf(cardOf('oly1', li('=1', '=2', '3'), '', 'oly'))).length, 1, 'but not without it');
fs.rmSync(v, { recursive: true, force: true });
console.log('modules selftest: ok');
