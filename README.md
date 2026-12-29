# Learning Hub

Two kinds of material per track, in one app:
- **Videos & Courses**: university lectures and course series from YouTube in five tracks: **Physics · Space · Maths · Computer Science · AI Research**. Each track is split into areas (e.g. CS › Distributed Systems, Databases & Storage, Streaming & Big Data). AI Research means how AI works (models, theory, the maths), not using AI tools.
- **Articles**: your own notes from the private `knowledge-vault` repo, but **only the ones you publish**, rendered with maths (KaTeX), code highlighting, tables of contents and links between notes.

Site: https://amit2601rai.github.io/learning-hub/ (open in Safari → Share → **Add to Home Screen**). The old `/lecture-hub/` address stops working after the rename.

## Articles: publishing notes from knowledge-vault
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

The track comes from the top folder (`01-computer-science-and-engineering` → CS, `02-mathematics` → Maths, `03-physics` → Physics, `04-career-and-personal-growth` → Career & Growth, `06-ai-research` → AI Research, `07-database-research` → DB Research). The area comes from the next folder, and deeper folders become groups. You can override these with `track:` (cs, maths, physics, space, ai, dr, growth), `area:` or `title:` in the front matter.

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
3. keeps only items the classifier in `site/core.js` puts in one of the five tracks (max two per item), and tags its areas,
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
Colour means category. Every subject, learning path, topic and content type has one soft hue and one icon, the same wherever it appears; a module path, its notes folder and its video topic share an entry (Database Internals is always teal with a cylinder).

- `site/engine/theme.css` holds the palette (twelve hues of nearly equal lightness, each at least 7:1 on the page), the greys, the warm tone and the text sizes.
- `site/engine/look.js` says which category gets which hue and icon, and stores the display settings (`lh.look`).
- Links from a note to a published module (`[AI 4](04-optimisation.html)`) open the module in the same tab. From a module to a note, write `{{ROOT}}index.html#read/<path without .md>`.
- `scripts/build-articles.js` maps the brighter colours drawn into module diagrams to the same palette, and adds each module's stage name.

Settings → Display has the tone (charcoal, warm, or warm at night) and text size. Both apply to the app and to every module page.

## Navigation
The sidebar holds every destination: your own pages, the subjects (Computer Science, Maths, Physics, Space, AI Research, DB Research, Career & Growth) and the library across all subjects (Modules, Notes, Courses, Videos, News, Blogs). From 1000px wide it is always visible (and can be folded away); below that it is a drawer behind **Browse** in the bottom bar, which also has Home, Search, To-do and Saved. The bottom bar hides while you scroll down.

A page has one bar and at most one row of tabs. A subject's tabs are the kinds of content it has, and it reopens on the tab you used last. Topics (and news kinds, and kinds of favourites) are chosen from one list that slides up. A learning path starts with the module to do next and groups the rest by stage. Notes have a contents list and a progress line. `/` or Ctrl/Cmd+K opens search. Notes, learning paths and note folders have a back arrow, which returns to the page you came from, at the same scroll position. News comes from the trusted feeds in `site/news.txt`, rebuilt every 3 hours; a dot marks items newer than your last visit. Links like `#browse/cs/databases` open straight into an area. Each build writes a coverage report (items per area, share in "Other") to the Action's summary page.
