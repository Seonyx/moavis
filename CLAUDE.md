# CLAUDE.md

## Git sync: do this first, every session

A scheduled job also pushes to master from a Linux machine (the daily news archive). This copy may be behind at any time.

Before editing anything:
1. Check for .git/index.lock. If it exists, stop and tell Steve.
2. Run git status. If there are uncommitted changes, stop and tell Steve before pulling. Don't stash, reset or discard them.
3. If the working tree is clean, run git pull --rebase.

Before every push:
1. Run git pull --rebase again, because the job may have pushed in the meantime.
2. If the rebase stops on a conflict, run git rebase --abort and tell Steve. Never resolve a conflict by dropping or overwriting someone else's commits.
3. Never force-push.

Files the archive job writes are not to be edited by hand: everything in `src/_data/picks/`
and `src/_data/media/` (one `YYYY-MM-DD.json` per day in each). The media files only hold details
of Mo's daily videos; the videos and stills are in Cloudflare R2 (`media.moavis.nexus`), never in this repo. The job runs on Nobby, commits through the GitHub API with
messages starting `picks:`, and touches nothing else. To correct a day, fix the source file on
Nobby, or the job will overwrite the change. The archived summaries are exempt from the
no-em-dash rule, which covers new writing in Mo's voice.

`src/home-slots/` is also written by scripts on other servers, one small JSON file per homepage
section. The folder only exists once a script has used it. Formats and rules: `docs/home-slots.md`.

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Author website for Maureen Avis (MOAVIS) — `https://moavis.nexus`. Started as a single
static `index.html` and has since grown into an [Eleventy](https://www.11ty.dev/) (11ty v3)
static site with a blog. Still a flat site: no database, no server, no runtime — every page
is generated to static HTML at build time.

**GitHub remote**: `https://github.com/Seonyx/moavis.git` (branch: `master`)
**Deployment**: Pushing to `master` auto-deploys to Cloudflare Pages. Cloudflare runs the
build (`npm run build`) and serves the `_site/` output.

## Build & Develop

Node version pinned in `.nvmrc`. Eleventy builds `src/` → `_site/`. Pagefind then indexes
`_site/` for client-side search.

```bash
npm install
npm run dev      # eleventy --serve, live preview at http://localhost:8080
npm run build    # eleventy build + pagefind index (what Cloudflare runs)
npm test         # rules that fill the homepage sections
```

`npm run build:eleventy` and `npm run build:pagefind` run the two stages individually.

`_site/`, `node_modules/`, and `package-lock.json` are gitignored — never commit build output.

This project's Baseline target is Baseline Widely available. Use the Modern Web Guidance
skill (Google Chrome plugin) before writing or changing HTML, CSS or client-side JS.

## Architecture

Eleventy config in `.eleventy.js`. Input `src/`, output `_site/`, includes `src/_includes`,
global data `src/_data`. Template engine is Nunjucks (`.njk`); Markdown for posts.

```
src/
  index.njk              # home page: magazine front page, filled automatically (see below)
  publications.njk       # the books: published, then in progress -> /publications/
  bio.md                 # About page: a magazine-style interview, laid out by layouts/profile.njk
  links.njk              # links page
  404.njk                # "page not found" -> /404.html (Cloudflare serves it for unknown URLs)
  picks/
    index.njk            # newsletter picks: latest day and the archive -> /picks/
    day.njk              # one page per day -> /picks/YYYY-MM-DD/
  feed.njk               # RSS feed  -> /blog/feed.xml
  sitemap.njk            # sitemap   -> /sitemap.xml
  robots.txt             # passthrough-copied to root
  BingSiteAuth.xml       # Bing Webmaster verification, passthrough-copied to root
  _data/
    site.json            # site-wide metadata (name, url, GA id, feed url, OG image)
    categoryLabels.json  # slug -> display name map for blog categories
    books.json           # the books: homepage feature, Publications page and JSON-LD
    topics.json          # categories merged into one homepage topic button
    picks/               # daily picks data, written by the archive job
    media/               # daily video details, written by the archive job
    pickDays.js          # loads picks/ and media/, newest day first
    pickMonths.js        # the same days grouped by month
  _includes/
    layouts/             # base.njk, page.njk, post.njk, profile.njk (About page)
    partials/            # header, footer, sidebar, post-card, JSON-LD blocks
    partials/home/       # one partial per homepage section
  blog/
    blog.njk             # blog index
    archive.njk          # year/month archive pages
    category.njk         # per-category pages
    topic.njk            # merged topics, e.g. Creativity -> /blog/topic/creativity/
    posts/
      *.md               # one Markdown file per post (date-prefixed filename)
      posts.json         # shared front-matter defaults for all posts
  assets/
    css/                 # site.css (shared), then one per page type
    js/                  # home.js (homepage players), share.js
    images/              # covers, portraits, post images, og-default.jpg
  favicon_io/            # favicons + site.webmanifest, passthrough-copied to root
```

### Passthrough copies (served at site root)

Files outside the template pipeline are copied verbatim via `addPassthroughCopy` in
`.eleventy.js`. To add a file that must live at the deployed root (e.g. a search-engine
verification file), put it in `src/` and add a passthrough line — do **not** drop it in the
project root, where Eleventy ignores it. Current passthroughs: `src/assets`,
`src/assets/images`, `src/favicon_io` (→ `/`), `src/robots.txt`, `src/BingSiteAuth.xml`.

### Homepage sections

`lib/home-slots.js` decides what each dynamic section shows and exposes it as `collections.home`.
A section uses its file in `src/home-slots/` if a script has supplied a valid, current one, and
otherwise fills itself from posts, picks, media and books. Nothing on the homepage needs weekly
editing. Across the Wires shows one story per news event (`lib/distinct-stories.js`), even if
that leaves a short list.

The `picture` shortcode makes smaller copies of images at build time and is asynchronous. Never put
an `{% include %}` of a partial that uses it inside an `if` or a `for`: Nunjucks silently drops the
content. Put the check inside the partial instead. Don't read a post's `templateContent` in those
partials either: it can pass locally and still fail Cloudflare's clean build.

### Custom filters & collections

`.eleventy.js` defines date filters (Luxon), `autoExcerpt`, `categoryDisplayName`,
`slugify`, `head`, `xmlEscape`, and a `postsInCategory` filter, plus collections `posts`,
`postsByYearMonth`, and `postsByCategory`. Posts with `draft: true` are excluded.

## Content

Three novels, in `src/_data/books.json`. To release one, set its `status` to `published` and add
`released` and `amazon`; the homepage and Publications page follow. Don't give dates for the others.
1. **The Mayfly Mutiny**: published 28 April 2026.
2. **Chilli Racers**: in progress.
3. **Carrier to Yesterday**: in progress.

Blog posts live in `src/blog/posts/` as date-prefixed Markdown files. Use the
`new-blog-post` skill to scaffold one. Remember: no em dashes in post content.

**Analytics**: Google Analytics `G-9DS7ZRZEF2` (gtag.js).
**Substack**: `https://maureenavis.substack.com`
**Discord invite**: `https://discord.gg/hXXyQsQYG8`
**Agent contact**: `https://seonyx.com/contact`
