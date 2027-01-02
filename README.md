# Learning Hub

One app for everything you study, in four fields: **Computer Science · Physics · Maths · Space**.
- **Learn**: four icons, one per field, each opening the same tabs: **Modules · Videos · Blogs · What's new** (Space has no modules yet, so it opens on Videos). The modules come from the private `knowledge-vault` repo, **only the ones you publish**.
- **Videos** are university courses and talks from YouTube, **Blogs** are people worth reading (`site/blogs.txt`), **What's new** holds papers, news and launches (`site/news.txt`). The video library still files AI under a track of its own (`ai` in `site/channels.txt`); the app shows it as part of Computer Science. AI means how AI works (models, theory, the maths), not using AI tools.

Site: https://amit2601rai.github.io/learning-hub/ (open in Safari → Share → **Add to Home Screen**). The old `/lecture-hub/` address stops working after the rename.

## Publishing modules from knowledge-vault
Nothing in the vault is public unless you opt it in, by a path or glob in `publish.txt` at the vault root:
```
01-computer-science-and-engineering/ds-and-algo/        # a whole folder
!01-computer-science-and-engineering/ds-and-algo/interactive/05-trees-heaps.html   # exclude
```
Only the interactive modules (`.html`) are published. The Markdown notes stay in the vault as your own source material and never reach the site; every subject they cover has a module. An old link to a note (`#read/…`), and a favourite, task or history entry that points at one, opens the module on the same subject: `NOTES_FOR`, `NOTE_PATHS` and the source list of each module in `scripts/cs-plan/plan.py` say which.

The field comes from the top folder (`01-computer-science-and-engineering`, `06-ai-research` and `07-database-research` → Computer Science, `02-mathematics` → Maths, `03-physics` → Physics).

## Learning paths
`scripts/cs-plan/plan.py` lists the computer-science paths: modules, prerequisites, stages, and the levels Core, Deep and Advanced for the paths that have them (Databases, AI). After a change run `python3 scripts/cs-plan/gen.py ../knowledge-vault`, which writes the registry into `site/engine/lesson.js` and the map from old notes to modules into `scripts/cs-plan/notes.json`. Module ids (`dr06`) never change, since progress is stored under them; the number shown (Databases 17) is the position in the path. In maths and physics every folder is a path.

In `plan.py`, `ids={1:'tla1'}` keeps the old id of a module that has moved to another path (its progress and its links stay valid), and `then=['fm04', 'why']` adds a *Goes on in …* row at the end of a path that leads to a module of another one (Distributed Systems → Formal 4, Low-Level Design → Formal 3).

## Formal methods
In maths and physics the order of the modules is in `site/engine/lesson.js`. Lessons never write a module's number: `{{pf03}}` becomes "Foundations 6" when the site is built, `{{pf03#}}` only the 6, so a new module can go in between without touching any text. When a module is split, `MOVED_Q` in the same file lists the questions that went to another module, and what was answered there stays answered.

`LH.lab(sim, sliders, draw)` is a lab with an explanation: every slider says what it changes, `draw(v, prev)` gets the setting before the last change so that it can be drawn dashed, and each `.try` in the page (`data-set`, `data-from`) is a button that sets the sliders and opens "what happened, and why". `LH.panel(g, box, view)` is a plot inside part of a canvas. Diagrams carry a full description in `dl.fd`: what is drawn, how to read it, what to notice, why.

`site/engine/checker.js` is a small model checker with its labs, shared by the modules of the path: `LH.player(sim, …)` lets the reader choose each step, `LH.checker(sim, …)` visits every state. Each spec exists twice, as JavaScript (which the page runs) and as TLA+ (which it shows). `scripts/specs-selftest.js` compares the numbers of states, the verdicts and the lengths of the shortest errors with what the real TLC found for the TLA+ text; whoever changes a spec changes both and runs TLC on the text again.

Addresses: `#learn`, `#learn/cs` (modules), `#courses/cs`, `#browse/cs` (talks), `#blogs/cs`, `#news/cs`, `#learn/cs/db` (a path), `#blogs/brooker` (one blog), `#list`. Links without a field open the one you used last; `#watch` opens Home. Pages that were removed are listed in `scripts/moved.json` and forward to their successor.

## Open problems
Every `### 2.1 Title [named]` (or `[reading]`) in a published `open-problems.md` is one problem. The build writes its Known / Open / First experiment / Where lines into the modules named under *Learn it here*, in the section marked `data-open`. The app marks these modules, and the section, with a small green diamond (filled: a paper names the problem as open; outline: our own reading). There is no separate list.

Check what would be published, locally: `node scripts/build-articles.js ../knowledge-vault --list`

**One-time setup**
1. Create a fine-grained token (GitHub → Settings → Developer settings → Fine-grained tokens): repository access **only knowledge-vault**, permission **Contents: Read-only**.
2. In this repo: Settings → Secrets and variables → Actions → New secret **`VAULT_TOKEN`** = that token.
3. Run the workflow once. New modules then appear on the next build (every 3 hours or on any push here).

Optional, for publish-on-push: add a workflow in knowledge-vault that sends a `vault-updated` [repository_dispatch](https://docs.github.com/en/rest/repos/repos#create-a-repository-dispatch-event) to this repo (needs a token with Contents: write on this repo).

## How it stays up to date
A GitHub Action (`.github/workflows/pages.yml`) runs **every 3 hours**, on every push, and on demand (Actions → *Build library & deploy site* → **Run workflow**). It:
1. reads `site/channels.txt`,
2. reads each channel's **public YouTube feed** (newest ~15 uploads, Shorts excluded), scans its public **Playlists tab for courses**, and reads any course playlists you list — **no API key needed**,
3. keeps only items the classifier in `site/core.js` puts in one of the library's five tracks (max two per item), and tags its areas,
4. merges with the previously published `library.json` (so older lectures are kept, up to 3,000),
5. deploys `site/` to GitHub Pages.

The page loads that `library.json` on open, so it is fresh even if you haven't opened it in days. The page itself needs no key or sign-in; ↻ Refresh just reloads the latest build.

## One-time setup
1. Repo → Settings → Pages → Source: **GitHub Actions**.
2. Actions → *Build library & deploy site* → **Run workflow**.

That's all. **Optional API key:** adding a `YT_API_KEY` repository secret switches the build to the YouTube Data API, which reads 50 uploads per channel and lists every playlist on a channel (not just the first page of its Playlists tab). Without it, add any course the scan misses by playlist ID in `channels.txt`.

## Customising
- **Channels & courses:** edit `site/channels.txt` — `@handle`, `UC…` channel ID, or `PL…` playlist ID, optionally followed by a track or `track:area` hint (e.g. `cs:databases`, `ai:llm`; the full list is at the top of the file). Commit → the site rebuilds. If the Action log warns that a handle couldn't be resolved, swap it for the channel's `UC…` ID.
- **What counts as each subject:** weights, threshold and exclusions in `site/core.js` (mirror changes in `ios/LectureHub/TopicClassifier.swift`). `node scripts/selftest.js` checks the classifier offline.

## Layout
- `site/` — the web app (`index.html`, `core.js`, `channels.txt`; `library.json`, `articles.json` and `notes/` are generated)
- `scripts/build-articles.js` — publishes opted-in modules from the vault (`scripts/articles-selftest.js` tests it offline)
- `scripts/build-library.js` — the builder the Action runs (`YT_API_KEY=… node scripts/build-library.js` locally)
- `ios/` — native SwiftUI version (see `ios/README.md`)

## Videos
Videos is a tab in each field, with two sections side by side, **Courses · Talks** (single lectures and talks together), and a list of topics; the topic stays chosen when you switch. Each section keeps its address (`#courses/cs`, `#browse/cs/databases`; `#talks` opens the same list), and `#videos` opens the one you used last. A learning path ends with a *Related* box: a course, a talk, a post and a new paper or story on its subject, matched by the topic words in `site/core.js`.

## Blogs and What's new
A person's or lab's own blog goes in `site/blogs.txt` (`field=` says which field shows it), everything else in `site/news.txt` (`stream=`, and `kind=` paper, news or launch). Posts are kept for good, news for 60 days. Under *All*, each day shows its stories and launches first and then a few papers, taking turns between sources; *Papers* lists every one.

## Problem sets
Every question is multiple choice, and each module has one set from easier to harder, without levels or points on the page. `data-tier` (`core`, `hard`, `adv`, `oly`) only gives the order; plain headings mark where the advanced problems and the Olympiad-level ones start. In the module's HTML:

- One question: `<div class="prob" data-id="m1" data-tier="core" data-title="Latency floor">` with the text, `<ul>` (the right `<li>` has `data-correct`; `class="n"` for short values, shown in two columns), an optional hint (`<details class="reveal">`) and the solution (`<div class="ex">`).
- A long problem: `class="prob multi"`, one `<div class="qp">` per part (text, `<ul>`, `.ex`), and `<div class="take">` for what to remember at the end.
- Several right answers (JEE Advanced style): `<ul class="many">` with `data-correct` on one or more. The reader picks and presses *Check*; only the exact combination counts. Vary how many are right.
- Olympiad-level problems (`data-tier="oly"`, ids `oly1`, `oly2` …, never used again for another question): at least 15 per module, original wording, each needs an idea that the text doesn't hand over. They count when they're right, but completing a module asks for 80% of the other questions only.
- `data-id` never changes, since progress is stored under it. Link to a question with `#q-m1`, to the advanced problems with `#set-adv`.
- Wrong answers should come from a likely slip (a forgotten factor, the step before, the inverse), and the right one shouldn't stand out by its length. No questions that only ask for a fact.
- A wrong pick opens the hint and leaves a second try. A long problem counts with one part missed (two from eight parts on), and what you did so far is kept.

The build warns if a set has a question without exactly one right answer, two equal answers or a typed answer (`checkSet` in `scripts/build-articles.js`).

## My learning
The top of the sidebar (Home, To-do, Favourites, Continue, Progress) is about your own study, all built from `site/engine/me.js` and `site/index.html`:

- **Home** (`#home`): what you were in the middle of, up next, the last 7 days, tasks due today, and *New across all fields*: one post, story or talk per field that you haven't opened yet. Recent ones and the topics you've opened, starred and planned lately come first.
- **Logo**: `site/icons/` (browser tab, bookmark, Home Screen) and `site/manifest.webmanifest`.
- **Progress** (`#me`): study time over the last 14 days, totals, learning paths, progress by subject and what you finished recently.
- **To-do**: tasks with an optional date. A task linked to a module or course ticks itself off when you finish that item. Tasks due today also show on Home.
- **Favourites**: anything starred in a list, in the player or on a module page. The title and link are kept even after the item leaves the news or video list.
- **Continue**: what you were reading and watching.

A module is completed at 80% of its questions, or with "mark as completed" above its problem set. Study time counts only while a module or video is open and in use (it stops 3 minutes after the last touch; 90 for videos).

Everything is in the browser's localStorage (`lh.*` keys), so it doesn't sync between devices. Settings → Your learning data saves a backup file and merges one back in. The date and merge rules are tested by `scripts/me-selftest.js`, notepads and their PDF by `scripts/pages-selftest.js`.

## Colours and comfort
Colour means category. Every subject, learning path, topic and content type has one soft hue and one icon, the same wherever it appears; a module path, its notes folder and its video topic share an entry (Databases is always teal with a cylinder).

- `site/engine/theme.css` holds the palette (twelve hues of nearly equal lightness, each at least 7:1 on the page), the greys, the warm tone and the text sizes.
- `site/engine/look.js` says which category gets which hue and icon, and stores the display settings (`lh.look`).
- `scripts/build-articles.js` maps the brighter colours drawn into module diagrams to the same palette, and adds each module's stage, level and prerequisites.

Settings → Display has the tone (charcoal, warm, or warm at night) and text size. Both apply to the app and to every module page. In a module the **Aa** button has eight sizes, 82 to 170 percent; the app itself uses the first three from 100. `look.js` sets the size as `--fs`, so every text size in `lesson.css` is `calc(…px*var(--fs))`, and the build rewrites sizes written inside a module the same way. Figures and simulations grow too: `LH.stage` draws in pixels of the default size and scales the canvas.

## The top edge on iPhone and iPad
Since iOS 26 the system blurs the top of a web page, in Safari and in the Home Screen app, and further down than the status bar. It stops where a solid fixed or sticky box spans nearly the whole width, so every page has one (`.edge`, in `theme.css`, first in the body): our own bars share the width with the sidebar or the notepad. `index.html` asks for the `default` status bar; with `black-translucent` the blur can't be avoided. iOS reads that only when the icon is added, so older icons get their bars below the blur (`--top`). Use `var(--top)`, not `env(safe-area-inset-top)`, for anything at the top.

## Navigation
Four places: **Home** (continue, today's tasks, your paths, the last week, something new from each field), **Learn**, **Search** and **My list** (to-dos, favourites, recently opened). They are a bar at the bottom of a phone, which hides while you scroll down, and a sidebar from 1000px, which also lists the paths you have started and can be put away. Progress opens from the week on Home, Settings from the icon at the top of Home.

In a path, a module's title opens it and the arrow shows its sections. A line under the title says what to finish first. Subjects and topics of videos and news are chosen from one list that slides up. Notes have a contents list and a progress line. `/` or Ctrl/Cmd+K opens search. The back arrow returns to the page you came from, at the same place. Old addresses (`#modules/dr`, `#articles/cs`, `#me/todo` …) still work.

A dot on *What's new* marks items newer than your last visit. Links like `#browse/cs/databases` open straight into a topic. Each build writes a coverage report (items per topic, share in "Other") to the Action's summary page.

## The notepad
Every module has a notepad for the Apple Pencil (or a mouse), opened from the bar: beside the text on a wide screen, below it on a tall one, with a divider to drag. It needs 560×500 px, so phones don't show it. `site/engine/pad.js` holds the panel and the pages:

- A module has one notepad: one long paper without pages, which always has a screen of empty paper below the last stroke. It opens where you were, or else at what you wrote last. **Clear** empties it, with undo. A dot on the button says that there are notes.
- `site/engine/pages.js` keeps it in this browser's IndexedDB (`learning-hub`, store `pages`; the record is described at the top of the file), in pieces 1400 units tall, so that a stroke on a long notepad saves only its own piece. Saving runs a quarter of a second after a stroke; what is unsaved when you leave goes through `lh.pad.late`. `lh.pads` is a short summary for lists.
- **My list → Notepads** (`#me/notepads`) shows them with a picture of the latest part. A notepad can be saved as a PDF, as it looks or on white paper, from there or from the notepad's menu: A4 sheets with the ink as lines, divided at gaps between lines of writing. On an iPad it goes through the share sheet.
- The backup file holds the notepads too (`pages`, next to `data`). Restoring adds what is missing and keeps the newer version of each piece.
- The paper zooms from 40 to 400 percent, with two fingers or the buttons under it; 100 percent fits the notepad's width. When whole layers would take more than 6 million pixels, `ink.js` draws only what is in view and a margin around it.
- Text and notepad share the screen: more text, half and half, more paper (in the **Aa** menu; the divider catches on the same places), or the notepad alone. The text always keeps lines of about 35 characters, so very large text takes some room from the notepad. While the notepad is open, two fingers on the text change the text size.
- **Focus mode** (`LH.focus` in `lesson.js`, class `focus` on the body) hides the bar and the side contents, and folds the notepad's tools into one row: colours open from the coloured dot, Clear is in the menu, two fingers zoom. It lasts until you leave it, also in the next module. On a computer it is full screen as well; not on an iPad, where Safari's full screen closes at every downward swipe and a page can't stop that. The Home Screen app has no browser bars anyway.
- `lesson.js` reacts to the space it takes (`--padw`, `--padh`, event `lh:room`): the side contents appear only when 1180 px are left for the module.

The writing itself is `site/engine/ink.js`: the Pencil writes, a finger scrolls, strokes are kept as points in units of the paper's width so they fit any screen. Paper is dark or black, dotted, ruled or blank, with seven light inks (`INKS` and `PAPERS` in the same file), and there is a highlighter under the ink; the choice is remembered in `lh.pad`. `site/pencil.html`, not linked from the app, tests the same engine and reports what the browser delivered: points per second, delay, pressure, palm touches, lost strokes.
