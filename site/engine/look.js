/* Learning Hub: the colour and icon of every category, and the comfort settings (tone, text size).
 * Loaded first by the app and by every module page, so a category looks the same wherever it appears
 * and a page never flashes in the wrong tone. Colours are the hues in theme.css.
 */
window.LOOK = (() => {
  const glyph = (t, size) => `<text x="12" y="${size > 17 ? 18 : 17.5}" text-anchor="middle" font-size="${size || 17}" font-weight="600" font-family="'Space Grotesk',Georgia,serif" fill="currentColor" stroke="none">${t}</text>`;
  const dot = (x, y, r = 1.3) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="none"/>`;
  const oval = (rx, ry, a) => `<ellipse cx="12" cy="12" rx="${rx}" ry="${ry}" transform="rotate(${a} 12 12)"/>`;
  const I = {
    // subjects
    term: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m7 9.5 3 2.5-3 2.5M12.5 14.5h4"/>', pi: glyph('π', 21), atom: oval(9, 3.6, 0) + oval(9, 3.6, 60) + oval(9, 3.6, 120) + dot(12, 12),
    planet: '<circle cx="12" cy="12" r="4.5"/>' + oval(10, 3, -22), net: '<circle cx="5" cy="6.5" r="2"/><circle cx="5" cy="17.5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/><path d="m6.6 7.8 3.9 3M6.6 16.2l3.9-3M14 12h3"/>', sprout: '<path d="M12 20v-8M12 12c0-4-3-6-7-6 0 4 3 6 7 6zM12 14.5c0-3 2.5-5 7-5 0 3.5-3 5-7 5z"/>',
    // computer science
    chip: '<rect x="7" y="7" width="10" height="10" rx="2"/><path d="M10 3.5V7M14 3.5V7M10 17v3.5M14 17v3.5M3.5 10H7M3.5 14H7M17 10h3.5M17 14h3.5"/>', tree: '<circle cx="12" cy="5.5" r="2.2"/><circle cx="6" cy="18" r="2.2"/><circle cx="18" cy="18" r="2.2"/><path d="m11 7.5-4 8.5M13 7.5l4 8.5"/>',
    nodes: '<circle cx="5.5" cy="12" r="2.3"/><circle cx="18" cy="6" r="2.3"/><circle cx="18" cy="18" r="2.3"/><path d="m7.6 11 8.3-4M7.6 13l8.3 4M18 8.3v7.4"/>', cyl: '<ellipse cx="12" cy="6" rx="7" ry="2.8"/><path d="M5 6v12c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8V6M5 12c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8"/>',
    blocks: '<rect x="4" y="4" width="7" height="7" rx="1.6"/><rect x="13" y="4" width="7" height="7" rx="1.6"/><rect x="4" y="13" width="7" height="7" rx="1.6"/><rect x="13" y="13" width="7" height="7" rx="1.6"/>', lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    code: '<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 6l-3 12"/>', forall: glyph('∀', 18), globe: '<circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4c3 2.6 3 13.4 0 16M12 4c-3 2.6-3 13.4 0 16"/>', inf: glyph('∞', 21),
    waves: '<path d="M3 8c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 13c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 18c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/>', shield: '<path d="m12 3.5 7 2.5v5c0 5-3 7.5-7 9.5-4-2-7-4.5-7-9.5V6z"/>',
    // maths
    matrix: '<path d="M7 4.5H4.5v15H7M17 4.5h2.5v15H17"/>' + dot(9.5, 9.5) + dot(14.5, 9.5) + dot(9.5, 14.5) + dot(14.5, 14.5), int: glyph('∫', 19), x: glyph('x²', 15), sum: glyph('∑', 18), hash: glyph('#', 18),
    field: '<path d="m4.5 19.5 6-6M10.5 13.5v4.5M10.5 13.5H6M13.5 10.5l6-6M19.5 4.5V9M19.5 4.5H15"/>', wave: '<path d="M3 12c2-7.5 4-7.5 6 0s4 7.5 6 0 4-7.5 6 0"/>', venn: '<circle cx="9" cy="12" r="5.5"/><circle cx="15" cy="12" r="5.5"/>', tri: '<path d="m12 5 8 14H4z"/>', bell: '<path d="M3 18.5c5.5 0 5-12.5 9-12.5s3.5 12.5 9 12.5"/>',
    // physics
    pend: '<path d="M6 4h12M12 4l4.5 10.5"/><circle cx="17.5" cy="17" r="2.6"/>', ruler: '<path d="M4 16 16 4l4 4L8 20zM8.5 11.5l2 2M11.5 8.5l2 2"/>', bolt: '<path d="M13 3.5 5.5 14H11l-1 6.5L18 10h-5.5z"/>', thermo: '<path d="M10 14V6a2 2 0 0 1 4 0v8a4 4 0 1 1-4 0zM12 10v7"/>',
    psi: glyph('Ψ', 18), qubit: '<circle cx="12" cy="12" r="8"/><path d="m12 12 4-5M4.3 14c3.5 2.5 12 2.5 15.4 0"/>' + dot(16, 7, 1.6), warp: '<path d="M3 8h2.5c3.5 0 3 10 6.5 10s3-10 6.5-10H21"/><circle cx="12" cy="9.5" r="2.5"/>', burst: '<path d="m12 12-7-6M12 12l8-4M12 12l3 8M12 12l-8 4"/>' + dot(12, 12, 2), lattice: [6, 12, 18].flatMap(x => [6, 12, 18].map(y => dot(x, y, 1.7))).join(''),
    // space
    star: '<path d="m12 4 2.5 5.1 5.6.8-4.1 3.9 1 5.6-5-2.6-5 2.6 1-5.6-4.1-3.9 5.6-.8z"/>', spiral: '<path d="M12 12c0-2 3-1.8 3 .6S12 16 9.8 14.5 7.5 8 12 7.2s7.8 4 6.3 8.2S10.5 21 6.5 18"/>', bang: '<path d="M12 4v4M12 16v4M4 12h4M16 12h4M6.5 6.5l2.5 2.5M15 15l2.5 2.5M17.5 6.5 15 9M9 15l-2.5 2.5"/>', hole: oval(9.5, 3.4, -20) + dot(12, 12, 3.4), orbit: '<circle cx="12" cy="12" r="8"/>' + dot(12, 12, 2.4) + dot(18, 6.7, 1.9), scope: '<path d="m4 13.5 10.5-6 2.5 4.5L6.5 18zM11 15.5 8.5 20.5M12.5 14.7l3 5.8M17 6l3-1.5 1.5 2.5-3 1.8"/>', rocket: '<path d="M12 3c4 3.5 5 7.5 4 12H8c-1-4.5 0-8.5 4-12zM8 13l-3 4.5M16 13l3 4.5M12 18v3"/><circle cx="12" cy="9.5" r="1.6"/>',
    // AI
    tokens: '<rect x="3" y="8" width="5" height="8" rx="1.5"/><rect x="10" y="8" width="4" height="8" rx="1.5"/><rect x="16" y="8" width="5" height="8" rx="1.5"/>', spark: '<path d="M12 4c.7 4.7 3.3 7.3 8 8-4.7.7-7.3 3.3-8 8-.7-4.7-3.3-7.3-8-8 4.7-.7 7.3-3.3 8-8z"/>', eye: '<path d="M3 12c2.7-4.3 5.7-6.5 9-6.5s6.3 2.2 9 6.5c-2.7 4.3-5.7 6.5-9 6.5S5.7 16.3 3 12z"/><circle cx="12" cy="12" r="2.8"/>', loop: '<path d="M19 8.5A8 8 0 1 0 20 13M19.5 4v4.5H15"/>', cam: '<rect x="3" y="7" width="18" height="12.5" rx="2"/><circle cx="12" cy="13" r="3.3"/><path d="m8 7 1.5-2.5h5L16 7"/>', target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/>' + dot(12, 12), gauge: '<path d="M4 17a8 8 0 1 1 16 0M12 16l4-5"/>',
    // kinds of content
    paper: '<path d="M6 3.5h8l4 4v13H6zM14 3.5v4h4M9 12h6M9 16h6"/>', modules: '<path d="m12 4 8 3.5-8 3.5-8-3.5zM4 12l8 3.5 8-3.5M4 16.5l8 3.5 8-3.5"/>', notes: '<path d="M6 4h8l4 4v12H6zM9.5 12h5M9.5 16h5"/>', courses: '<path d="M4 9h16v11H4zM6 6h12M8 3h8"/>', videos: '<path d="M4 6h16v12H4zM10.5 9.5v5l4-2.5z"/>', news: '<path d="M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M7.5 9h6M7.5 13h6"/>', blogs: '<path d="M5 12a7 7 0 0 1 7 7M5 5a14 14 0 0 1 14 14"/><circle cx="6" cy="18" r="1"/>',
  };
  // category -> [hue, icon]. A module path, its notes folder and its video topic share one entry.
  const C = {
    cs: ['green', 'term'], maths: ['amber', 'pi'], physics: ['blue', 'atom'], space: ['violet', 'planet'], ai: ['pink', 'net'], growth: ['cyan', 'sprout'],
    'cs/cf': ['cyan', 'chip'], 'cs/da': ['amber', 'tree'], 'cs/ds': ['violet', 'nodes'], 'cs/db': ['teal', 'cyl'], 'cs/sd': ['blue', 'blocks'], 'cs/ld': ['rose', 'lock'], 'cs/pl': ['orange', 'code'],
    'cs/formal': ['lime', 'forall'], 'cs/theory': ['pink', 'inf'], 'cs/networking': ['indigo', 'globe'], 'cs/streaming': ['green', 'waves'], 'cs/security': ['coral', 'shield'], 'cs/ai': ['pink', 'net'],
    'maths/linalg': ['blue', 'matrix'], 'maths/analysis': ['orange', 'int'], 'maths/algebra': ['violet', 'x'], 'maths/vector': ['teal', 'field'], 'maths/de': ['rose', 'wave'], 'maths/methods': ['indigo', 'sum'],
    'maths/logic': ['cyan', 'venn'], 'maths/geometry': ['lime', 'tri'], 'maths/numbers': ['pink', 'hash'], 'maths/probability': ['green', 'bell'], 'maths/discrete': ['amber', 'tree'],
    'physics/foundations': ['amber', 'ruler'], 'physics/mechanics': ['blue', 'pend'], 'physics/em': ['orange', 'bolt'], 'physics/waves-optics': ['green', 'waves'], 'physics/thermo': ['coral', 'thermo'], 'physics/quantum': ['violet', 'psi'],
    'physics/qinfo': ['pink', 'qubit'], 'physics/relativity': ['teal', 'warp'], 'physics/particle': ['lime', 'burst'], 'physics/condensed': ['cyan', 'lattice'],
    'space/cosmology': ['violet', 'bang'], 'space/galaxies': ['blue', 'spiral'], 'space/stars': ['amber', 'star'], 'space/blackholes': ['coral', 'hole'], 'space/planets': ['teal', 'orbit'], 'space/telescopes': ['cyan', 'scope'], 'space/missions': ['orange', 'rocket'],
    'ai/math': ['violet', 'sum'], 'ai/foundations': ['amber', 'target'], 'ai/llm': ['blue', 'tokens'], 'ai/generative': ['rose', 'spark'], 'ai/interp': ['lime', 'eye'], 'ai/rl': ['orange', 'loop'], 'ai/vision': ['teal', 'cam'], 'ai/scaling': ['cyan', 'gauge'],
    modules: ['indigo', 'modules'], notes: ['lime', 'notes'], courses: ['teal', 'courses'], videos: ['coral', 'videos'], news: ['indigo', 'news'], papers: ['cyan', 'paper'], launches: ['orange', 'rocket'], blogs: ['orange', 'blogs'],
  };
  const SAME = { 'maths/ma-101-logic': 'maths/logic', 'maths/ma-204-linear-algebra-2': 'maths/linalg', 'physics/statistical-mechanics': 'physics/thermo', 'physics/quantum-mechanics': 'physics/quantum', 'maths/ma-203-probability': 'maths/probability', 'maths/ma-112-methods-2': 'maths/methods', 'cs/dp': 'cs/streaming', 'cs/algorithms': 'cs/da', 'cs/distributed': 'cs/ds', 'cs/databases': 'cs/db', 'cs/os': 'cs/cf', 'cs/languages': 'cs/pl', 'cs/core-concepts': 'cs/cf', 'cs/ds-and-algo': 'cs/da', 'cs/low-level-design': 'cs/ld', 'cs/programming-languages': 'cs/pl', 'cs/system-design': 'cs/sd', 'cs/formal-methods': 'cs/formal', 'cs/tla': 'cs/formal', 'cs/fm': 'cs/formal', 'cs/dr': 'cs/db',
    'maths/ma-104-linear-algebra': 'maths/linalg', 'maths/ma-105-calculus': 'maths/analysis', 'maths/ma-106-classical-algebra': 'maths/algebra', 'maths/ma-109-vector-calculus': 'maths/vector', 'maths/ma-110-odes': 'maths/de', 'maths/ma-111-methods': 'maths/methods', 'physics/classical-mechanics': 'physics/mechanics' };
  const svg = i => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${I[i] || ''}</svg>`;
  // cat('cs/databases') -> {c: 'var(--h-teal)', i: '<svg…>'}; an unknown category looks like its subject
  const cat = key => { key = String(key).replace(/^cs\/ai-/, 'ai/'); const e = C[SAME[key] || key] || C[String(key).split('/')[0]] || ['blue', 'notes']; return { c: `var(--h-${e[0]})`, i: svg(e[1]), known: !!C[SAME[key] || key], key: SAME[key] || key }; };
  // the category of a module: its path in computer science, its folder in maths and physics
  const module = (id, s, area) => (s === 'cs' && id ? 'cs/' + id.replace(/\d+$/, '') : s + '/' + area);

  // ---------------------------------------------------------------- comfort settings, this device only
  // Text size: a step from the smallest (-2) to the largest (5); 0 is the default. Modules use every step, the app's own pages 0 to 2.
  const KEY = 'lh.look', root = document.documentElement, FS = [0.82, 0.9, 1, 1.1, 1.22, 1.36, 1.52, 1.7], MIN = -2, MAX = 5;
  const lesson = !!document.querySelector('meta[name="lh-module"]'), step = o => Math.max(lesson ? MIN : 0, Math.min(lesson ? MAX : 2, +o.size || 0));
  const get = () => { try { return Object.assign({ tone: 'grey', size: 0 }, JSON.parse(localStorage.getItem(KEY))); } catch { return { tone: 'grey', size: 0 }; } };
  function apply() {
    const o = get(), hr = new Date().getHours(), warm = o.tone === 'warm' || (o.tone === 'night' && (hr >= 19 || hr < 6));
    warm ? root.setAttribute('data-tone', 'warm') : root.removeAttribute('data-tone');
    const f = FS[step(o) - MIN]; root.style.setProperty('--fs', f); root.style.setProperty('--fsc', Math.min(f, 1.22));      // --fsc: for narrow panels
    const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = warm ? '#1c1916' : '#19191b';
  }
  const set = p => { try { localStorage.setItem(KEY, JSON.stringify(Object.assign(get(), p))); } catch {} apply(); };
  apply();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) apply(); });
  addEventListener('storage', e => { if (e.key === KEY) { apply(); document.dispatchEvent(new CustomEvent('lh:size')); } });
  return { cat, module, svg, get, set, apply, MIN, MAX, step: () => step(get()), fs: s => FS[(s == null ? step(get()) : s) - MIN], keys: Object.keys(C) };
})();
