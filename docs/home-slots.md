# Homepage slots

The homepage is a set of placeholders. A script on any server can fill one by committing a small
JSON file to `src/home-slots/` on `master`, the same way the picks job commits its files. The
commit rebuilds the site.

You don't have to supply any of them. A section with no slot file fills itself from existing
content, so only write a file when a script should decide what appears.

## Rules for every slot

- **Newest wins.** A dated slot is ignored once the site has newer content of that kind, so a
  script that stops running can't freeze a section. On the same date, the slot wins.
- **Sections are independent.** A missing, broken or out-of-date file only sends its own section
  back to existing content. The reason appears in the build log, on a line starting `[home-slots]`.
- **Dates** are `YYYY-MM-DD`. **Addresses** must start with `https://` or, for this site, `/`.
- **Text is plain.** HTML is shown as typed.
- Overwrite the whole file each time. To hand a section back to the automatic rules, delete it.

## The files

### `wires.json`: Across the Wires (daily)

```json
{
  "date": "2026-12-24",
  "stories": [
    {
      "outlet": "Nature",
      "headline": "The rise of phantom citations in scientific papers",
      "url": "https://www.nature.com/articles/example"
    }
  ]
}
```

The first ten complete stories are shown, in order. Field names match `src/_data/picks/`, and
extra fields are ignored. Headlines can be shortened here. The list is shown as sent, so remove
duplicates first.

Without this file: the latest day in `src/_data/picks/`, one story per news event, up to ten. Repeat coverage
is removed even if that leaves a short list (`lib/distinct-stories.js`).

### `briefing.json`: Daily Briefing (daily)

```json
{
  "date": "2026-12-24",
  "title": "Would you notice if a scientist cited a study that doesn't exist?",
  "video": "https://media.moavis.nexus/2026-12-24-example.mp4",
  "poster": "https://media.moavis.nexus/2026-12-24-example.jpg",
  "width": 720,
  "height": 1280,
  "seconds": 33
}
```

Optional: `url`, the page the title links to. Normally that is the day's picks page.

Without this file: the first video of the latest day in `src/_data/media/`.

### `essay.json`: The Saturday Essay and its audio player (weekly)

```json
{
  "date": "2026-12-19",
  "post": "2026-12-19-the-right-to-bear-algorithms",
  "standfirst": "Optional. Replaces the post's excerpt.",
  "narration": { "src": "/assets/audio/the-right-to-bear-algorithms.mp3", "seconds": 321 }
}
```

`post` is a file name in `src/blog/posts/`. `title`, `standfirst` and `narration` are optional and
default to the post's own. With no narration in either place, the player is left out.

Without this file: the most recent post.

### `recent.json`: Recent Essays (weekly)

```json
{
  "date": "2026-12-19",
  "posts": ["2026-10-24-vermeer-left-no-receipts", "2026-11-07-keeping-the-riff-raff-out"]
}
```

Up to three posts. The featured essay is never repeated, and gaps are filled with the next most
recent posts.

Without this file: the three most recent posts after the featured essay.

### `book.json`: Mo's Books (long-term)

```json
{ "slug": "the-mayfly-mutiny" }
```

A published book in `src/_data/books.json`. No date, so it applies until deleted.

Without this file: the most recently released book.

### `categories.json`: topic buttons (long-term)

```json
{ "slugs": ["ai-politics", "creativity"] }
```

Sets the four changeable buttons, topped up by activity. No date, so it applies until deleted.
AI & Writing, AI & Craft and All Topics are permanent.

Without this file: the topics with most posts in the last 90 days, then most posts ever, then the
most recent post. The permanent buttons and merged topics are set in `src/_data/topics.json`.

## Checking a file

`npm test` checks the rules. `npm run build` prints a `[home-slots]` line for any file it ignored.
