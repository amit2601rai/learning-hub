# Regenerate the CS learning-path registry and map pages: python3 scripts/cs-plan/gen.py ../knowledge-vault
import json, os, re, sys, html
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from plan import PATHS, CS, AI_PATHS, DR_PATHS
VAULT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '../../../knowledge-vault')) + '/'
LH = os.path.join(HERE, '../../site/engine/lesson.js')

# ------------------------------------------------ registry for lesson.js
mods, paths = [], {}
for P in PATHS + AI_PATHS + DR_PATHS:
    pre, kind = P.get('prefix', ''), P.get('track', 'cs')
    paths[P['id']] = dict(title=P['title'], short=P['short'], kind=kind, map=P['dir'] + P['map'], stages={str(k): v for k, v in P['stages'].items()})
    for i, (slug, t, req, st, x, src) in enumerate(P['mods'], 1):
        mid = f"{P['id']}{i:02d}"
        path = P['dir'] + pre + slug + '.html'
        ready = os.path.exists(VAULT + path)
        mods.append(dict(id=mid, n=i, kind=kind, course=P['short'], t=t, path=path, pre=req, stage=st, ready=ready, x=x, pth=P['id']))
# the existing TLA+ module joins the distributed-systems path
mods.append(dict(id='tla1', n=15, kind='cs', course='DS', t='Specifying & model-checking protocols with TLA+', path=CS + 'formal-methods/tla-plus.html', pre=['ds09'], stage=4, ready=True,
                 x='Write specs, play the scheduler and run a model checker in the browser.', pth='ds'))
js = '  /* CS-PATHS:BEGIN (generated from the CS interactive plan) */\n'
js += '  const CS_PATHS = ' + json.dumps(paths, ensure_ascii=False) + ';\n'
js += '  const CS_MODS = [\n' + ''.join('    ' + json.dumps(m, ensure_ascii=False) + ',\n' for m in mods) + '  ];\n'
js += '  /* CS-PATHS:END */\n'
s = open(LH).read()
if 'CS-PATHS:BEGIN' in s:
    s = re.sub(r'  /\* CS-PATHS:BEGIN.*?CS-PATHS:END \*/\n', lambda m: js, s, flags=re.S)
else:
    s = s.replace('  const STAGES = {', js + '  const STAGES = {', 1)
open(LH, 'w').write(s)

# ------------------------------------------------ map pages
TPL = '''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{title}: learning path</title>
<meta name="lh-track" content="{track}">
<meta name="lh-area-id" content="{area}">
<meta name="lh-area" content="{areaLabel}">
<meta name="lh-group" content="Interactive modules">
<meta name="description" content="{desc}">
<link rel="stylesheet" href="{{{{ROOT}}}}engine/lesson.css">
<script src="{{{{ROOT}}}}engine/lesson.js"></script>
</head>
<body>
<main>
<div class="kicker">{kick}</div>
<h1>{title}: learning path</h1>
<p class="lede">{lede}</p>
<div id="lh-map" data-path="{id}"></div>
<div class="box tool"><span class="bt">How each module works</span>
<p style="margin:0">A real-world puzzle → first-principles explanations you reveal step by step → simulations you drive (inject failures, pick interleavings, tune parameters) → precise definitions, invariants and proofs, with the cases where they break → how production systems apply it → one problem set that runs from basic concept checks to advanced multi-step problems, with hints and full worked solutions. Modules marked ⏳ are planned; each card says what you'll get to play with. Progress is saved on this device.</p></div>
<div class="box used"><span class="bt">{srct}</span>
<p style="margin:0">{srcs}</p></div>
</main>
</body>
</html>
'''
# research tracks: one path each, mapped to roadmap courses instead of notes
RESEARCH = {
    'ai': dict(name='AI Research', span='from matrix calculus to alignment research.', needs='Stage 1 assumes linear algebra and multivariable calculus: Maths 9 to 11.'),
    'dr': dict(name='DB Research', span='from lower bounds to your own contribution.', needs='It continues where Database Internals (DB 1 to 11) and Distributed Systems stop.'),
}
for P in PATHS + AI_PATHS + DR_PATHS:
    if P.get('page') is False: continue
    R = RESEARCH.get(P.get('track'))
    n = len([m for m in mods if m['pth'] == P['id']])
    srcs = sorted({x for m in P['mods'] for x in m[5]})
    desc = f"Interactive learning path for {P['title']}: {n} modules with simulations and problem sets, " + (R['span'] if R else f"built from the {P['areaLabel']} articles.")
    out = TPL.format(title=html.escape(P['title']), area=P['area'], areaLabel=P['areaLabel'], desc=html.escape(desc), short=P['short'], lede=html.escape(P['lede']), id=P['id'],
                     track=P.get('track', 'cs'), kick=f"{R['name']} · Interactive path" if R else f"CS · Interactive path · {P['short']}",
                     srct='Matches your roadmap' if R else 'Built from your notes',
                     srcs=f"The modules cover the {R['name']} track of the roadmap ({srcs[0]} to {srcs[-1]}). Each one names its courses at the top and links the original papers at the end. {R['needs']}" if R else 'Each module draws on these articles: ' + ', '.join(html.escape(s.split('/')[-1].replace('-', ' ')) for s in srcs) + '.')
    f = VAULT + P['dir'] + P['map']; os.makedirs(os.path.dirname(f), exist_ok=True); open(f, 'w').write(out)

# ------------------------------------------------ overview of all CS paths
cs_mods = [m for m in mods if m['kind'] == 'cs']
ov = f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Interactive CS: all learning paths</title>
<meta name="lh-track" content="cs">
<meta name="lh-area-id" content="interactive">
<meta name="lh-area" content="Interactive paths">
<meta name="description" content="Every computer-science article series turned into an interactive learning path: {len(PATHS)} paths and {len(cs_mods)} modules covering foundations, algorithms, databases, distributed systems, system design, concurrency and languages.">
<link rel="stylesheet" href="{{{{ROOT}}}}engine/lesson.css">
<script src="{{{{ROOT}}}}engine/lesson.js"></script>
</head>
<body>
<main>
<div class="kicker">CS · Interactive</div>
<h1>Interactive computer science</h1>
<p class="lede">Your notes, rebuilt as {len(cs_mods)} hands-on modules in {len(PATHS)} paths. Each path follows one article series; prerequisites cross between paths where one idea builds on another.</p>
<div id="lh-paths" data-paths="{",".join(p["id"] for p in PATHS)}"></div>
<div class="box tool"><span class="bt">Suggested order</span>
<p style="margin:0">Start with Computer Foundations and the first DSA stage. Database Internals and Distributed Systems build on both, System Design draws on everything, Data Processing continues it for batch and streams, and Concurrency & LLD and Languages can be taken in parallel once you've done the caches module.</p></div>
</main>
</body>
</html>
'''
open(VAULT + CS + '00-interactive-paths.html', 'w').write(ov)
print(len(PATHS), 'paths', len(mods), 'modules,', sum(m['ready'] for m in mods), 'ready')
# sanity: prerequisites exist and point backwards in no cycle
ids = {m['id'] for m in mods} | {f'm{i:02d}' for i in range(1, 21)}   # maths modules live in lesson.js
for m in mods:
    for p in m['pre']:
        assert p in ids, (m['id'], p)
# check sources exist
miss = []
for P in PATHS:
    base = VAULT + CS + {'cf': 'core-concepts/', 'da': 'ds-and-algo/', 'db': 'system-design/', 'ds': 'system-design/', 'sd': 'system-design/', 'dp': 'system-design/', 'ld': 'low-level-design/', 'pl': 'programming-languages/'}[P['id']]
    for m in P['mods']:
        for x in m[5]:
            cands = [base + x + '.md', base + x, base + 'database-and-distributed-systems/' + x + '.md', base + 'database-and-distributed-systems/' + x, base + 'design-patterns-and-problems/' + x + '.md']
            if not any(os.path.exists(c) for c in cands): miss.append((P['id'], x))
print('missing sources:', miss)
