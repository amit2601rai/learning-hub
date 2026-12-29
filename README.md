# Learning Hub

One app for everything you study, in four fields: **Computer Science · Physics · Maths · Space**.
- **Learn**: 25 learning paths of interactive modules (Space has lectures only, for now), and your own notes from the private `knowledge-vault` repo, **only the ones you publish**. Each note is listed under the module it belongs to.
- **Watch & read**: university lectures and course series from YouTube, news and papers, and blogs. The video library still files AI under a track of its own (`ai` in `site/channels.txt`); the app shows it as part of Computer Science. AI means how AI works (models, theory, the maths), not using AI tools.

Site: https://amit2601rai.github.io/learning-hub/ (open in Safari → Share → **Add to Home Screen**). The old `/lecture-hub/` address stops working after the rename.

## Notes and modules: publishing from knowledge-vault
Nothing in the vault is public unless you opt it in. Either:
- put front matter at the very top of a note:
  ```
  ---
  publish: true
  ---
  ```
- or list paths / globs in `publish.txt` at the vault root:
  ```
  02-mathematics/formal-logic.md
  01-computer-science-and-engineering/ds-and-algo/        # a whole folder
  01-computer-science-and-engineering/system-design/**/*.md
  !01-computer-science-and-engineering/ds-and-algo/trie.md   # exclude
  ```
  `publish: false` in a note always wins over `publish.txt`.

The field comes from the top folder (`01-computer-science-and-engineering`, `06-ai-research` and `07-database-research` → Computer Science, `02-mathematics` → Maths, `03-physics` → Physics). You can override it with `track:` (cs, physics, maths, space, growth).

Where a note appears:
- under the module it belongs to: `src` of the module, or `NOTES_FOR`, in `scripts/cs-plan/plan.py`;
- otherwise at the end of a path, chosen by its folder (`FOLDERS` in `scripts/build-articles.js`), so a new note shows up without any change here.

## Learning paths
`scripts/cs-plan/plan.py` lists the computer-science paths: modules, prerequisites, stages, and the levels Core, Deep and Advanced for the paths that have them (Databases, AI). After a change run `python3 scripts/cs-plan/gen.py ../knowledge-vault`, which writes the registry into `site/engine/lesson.js` and the note list into `scripts/cs-plan/notes.json`. Module ids (`dr06`) never change, since progress is stored under them; the number shown (Databases 17) is the position in the path. In maths and physics every folder is a path.

Addresses: `#learn`, `#learn/cs/db`, `#problems`, `#watch`, `#list`. Pages that were removed are listed in `scripts/moved.json` and forward to their successor.

## Open problems
Every `### 2.1 Title [named]` (or `[reading]`) in a published `open-problems.md` is one problem. The build writes its Known / Open / First experiment / Where lines into the modules named under *Learn it here*, in the section marked `data-open`. The app marks these modules with a small green diamond (filled: a paper names the problem as open; outline: our own reading), filters a path to them, and lists all of them on `#problems`.

What the build does with a published note: it strips the front matter, turns links to other published notes into in-app links, turns links to anything private into plain text (so no private file name reaches the site), and copies only the images the note uses. The vault itself is never part of the deployed site.

Check what would be published, locally: `node scripts/build-articles.js ../knowledge-vault --list`

**One-time setup**
1. Create a fine-grained token (GitHub → Settings → Developer settings → Fine-grained tokens): repository access **only knowledge-vault**, permission **Contents: Read-only**.
2. In this repo: Settings → Secrets and variables → Actions → New secret **`VAULT_TOKEN`** = that token.
3. Run the workflow once. New notes then appear on the next build (every 3 hours or on any push here).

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
- `site/` — the web app (`index.html`, `core.js`, `notes.js`, `channels.txt`; `library.json`, `articles.json` and `notes/` are generated)
- `scripts/build-articles.js` — publishes opted-in notes from the vault (`scripts/articles-selftest.js` tests it offline)
- `scripts/build-library.js` — the builder the Action runs (`YT_API_KEY=… node scripts/build-library.js` locally)
- `ios/` — native SwiftUI version (see `ios/README.md`)

## Videos
Videos is one entry in the sidebar and one tab on each subject page. It holds two sections, **Courses · Talks** (single lectures and talks together), with counts for the chosen topic; the topic stays chosen when you switch. Each section keeps its address (`#courses`, `#browse`, e.g. `#browse/cs/databases`; `#talks` opens the same list), and `#videos` opens the one you used last.

## My learning
The top of the sidebar (Home, To-do, Favourites, Continue, Progress) is about your own study, all built from `site/engine/me.js` and `site/index.html`:

- **Home** (`#home`): what you were in the middle of, up next, the last 7 days, tasks due today, four daily picks (a video, a note, a blog post, a paper or news item) and new lectures and talks. Picks and new videos are ranked by the topics you've opened, starred and planned lately; picks change daily or with Shuffle.
- **Logo**: `site/icons/` (browser tab, bookmark, Home Screen) and `site/manifest.webmanifest`.
- **Progress** (`#me`): study time over the last 14 days, totals, learning paths, progress by subject and what you finished recently.
- **To-do**: tasks with an optional date. A task linked to a module, note or course ticks itself off when you finish that item. Tasks due today also show on Home.
- **Favourites**: anything starred in a list, in a note, in the player or on a module page. The title and link are kept even after the item leaves the news or video list.
- **Continue**: what you were reading and watching.

A module is completed at 80% of its questions, or with "mark as completed" above its problem set; a note is read when you reach its end or press "Mark as read". Study time counts only while a note, module or video is open and in use (it stops 3 minutes after the last touch; 90 for videos).

Everything is in the browser's localStorage (`lh.*` keys), so it doesn't sync between devices. Settings → Your learning data saves a backup file and merges one back in. The date and merge rules are tested by `scripts/me-selftest.js`.

## Colours and comfort
Colour means category. Every subject, learning path, topic and content type has one soft hue and one icon, the same wherever it appears; a module path, its notes folder and its video topic share an entry (Databases is always teal with a cylinder).

- `site/engine/theme.css` holds the palette (twelve hues of nearly equal lightness, each at least 7:1 on the page), the greys, the warm tone and the text sizes.
- `site/engine/look.js` says which category gets which hue and icon, and stores the display settings (`lh.look`).
- Links from a note to a published module (`[AI 4](04-optimisation.html)`) open the module in the same tab. From a module to a note, write `{{ROOT}}index.html#read/<path without .md>`.
- `scripts/build-articles.js` maps the brighter colours drawn into module diagrams to the same palette, and adds each module's stage, level and prerequisites.

Settings → Display has the tone (charcoal, warm, or warm at night) and text size. Both apply to the app and to every module page.

## Navigation
Five places: **Home** (continue, today's tasks, your paths, the last week), **Learn**, **Search**, **Watch & read** and **My list** (to-dos, favourites, recently opened). They are a bar at the bottom of a phone, which hides while you scroll down, and a sidebar from 1000px, which also lists the paths you have started and can be put away. Progress opens from the week on Home, Settings from the icon at the top of Home.

In a path, a module's title opens it and the arrow shows its sections and notes. A line under the title says what to finish first. Subjects and topics of videos and news are chosen from one list that slides up. Notes have a contents list and a progress line. `/` or Ctrl/Cmd+K opens search. The back arrow returns to the page you came from, at the same place. Old addresses (`#modules/dr`, `#articles/cs`, `#me/todo` …) still work.

News comes from the feeds in `site/news.txt`; a dot marks items newer than your last visit. Links like `#browse/cs/databases` open straight into a topic. Each build writes a coverage report (items per topic, share in "Other") to the Action's summary page.
