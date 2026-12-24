// Decides what each dynamic section of the homepage shows.
//
// Scripts on other servers can fill a section by committing a small JSON file to
// src/home-slots/ (formats: docs/home-slots.md). A section whose file is missing, invalid or
// older than the site's own content fills itself from that content instead. Every section is
// resolved on its own, so a bad or late file never affects the others.
const fs = require("fs");
const path = require("path");
const { distinctStories } = require("./distinct-stories.js");

const SLOT_DIR = path.join(__dirname, "..", "src", "home-slots");
const DAY = 24 * 60 * 60 * 1000;
const MAX_STORIES = 10;
const RECENT_ESSAYS = 3;
const ACTIVE_TOPICS = 4;

const warn = (name, why) =>
  console.warn(`[home-slots] ${name}.json ignored: ${why}. The section is using existing content.`);

function assert(ok, why) {
  if (!ok) throw new Error(why);
}

const isText = (v) => typeof v === "string" && v.trim() !== "";
const isUrl = (v) => isText(v) && (/^https:\/\/[^\s]+$/.test(v) || /^\/(?!\/)[^\s]*$/.test(v));
const isSize = (v) => Number.isFinite(v) && v > 0;
const isoDay = (date) => date.toISOString().slice(0, 10);

function parseDay(value) {
  assert(isText(value) && /^\d{4}-\d{2}-\d{2}$/.test(value), 'needs a "date" in the form YYYY-MM-DD');
  const date = new Date(`${value}T00:00:00Z`);
  assert(!Number.isNaN(date.getTime()) && isoDay(date) === value, `"${value}" is not a real date`);
  return date;
}

// Reads one slot file and passes it to `use`. Returns null, after a warning if there was a
// file, whenever the section should fall back.
function fromSlot(name, dir, use) {
  const file = path.join(dir, `${name}.json`);
  if (!fs.existsSync(file)) return null;
  try {
    const slot = JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
    assert(slot && typeof slot === "object" && !Array.isArray(slot), "must hold a JSON object");
    return use(slot);
  } catch (err) {
    warn(name, err.message);
    return null;
  }
}

function assertCurrent(slotDate, contentDate) {
  assert(
    !contentDate || isoDay(slotDate) >= isoDay(contentDate),
    `dated ${isoDay(slotDate)}, but the site has content from ${contentDate && isoDay(contentDate)}`
  );
}

// --- Essays ---

// A post can be named with or without its date prefix and .md ending.
function findPost(posts, name) {
  const wanted = String(name || "").replace(/\.md$/, "");
  const post = posts.find(
    (p) => path.basename(p.inputPath, ".md") === wanted || p.fileSlug === wanted
  );
  assert(post, `there is no published post called "${name}"`);
  return post;
}

// The opening of a post as plain text, for posts with no excerpt. Taken from the Markdown
// source because the rendered text may not be ready when the homepage is built.
const openingText = (post) =>
  String(post.rawInput || "")
    .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "")
    .slice(0, 2000)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_#>`]+/g, "")
    .trim();

const essayFrom = (post) => ({
  post,
  opening: openingText(post),
  url: post.url,
  date: post.date,
  title: post.data.title,
  standfirst: post.data.excerpt,
  image: post.data.image,
  imageAlt: post.data.imageAlt || "",
  narration: post.data.narration || null,
});

function resolveEssay(posts, dir) {
  const slot = fromSlot("essay", dir, (s) => {
    assertCurrent(parseDay(s.date), posts[0] && posts[0].date);
    const essay = essayFrom(findPost(posts, s.post));
    if (isText(s.title)) essay.title = s.title;
    if (isText(s.standfirst)) essay.standfirst = s.standfirst;
    if (s.narration) {
      assert(isUrl(s.narration.src), '"narration.src" must be an https:// or site address');
      essay.narration = {
        src: s.narration.src,
        seconds: isSize(s.narration.seconds) ? s.narration.seconds : null,
      };
    }
    return essay;
  });
  return slot || (posts[0] ? essayFrom(posts[0]) : null);
}

function resolveRecent(posts, essay, dir) {
  const others = posts.filter((p) => !essay || p !== essay.post);
  const chosen =
    fromSlot("recent", dir, (s) => {
      assertCurrent(parseDay(s.date), posts[0] && posts[0].date);
      assert(Array.isArray(s.posts) && s.posts.length, 'needs a "posts" list');
      return s.posts.map((name) => findPost(posts, name)).filter((p) => others.includes(p));
    }) || [];
  // Tops itself up, so a short list still fills the row.
  return [...new Set([...chosen, ...others])].slice(0, RECENT_ESSAYS).map(essayFrom);
}

// --- Daily sections ---

function resolveBriefing(pickDays, dir) {
  const day = pickDays.find((d) => d.videos.length);
  const slot = fromSlot("briefing", dir, (s) => {
    const date = parseDay(s.date);
    assertCurrent(date, day && day.dateObj);
    assert(isText(s.title), 'needs a "title"');
    assert(isUrl(s.video), '"video" must be an https:// or site address');
    assert(isUrl(s.poster), '"poster" must be an https:// or site address');
    assert(isSize(s.width) && isSize(s.height), 'needs "width" and "height" in pixels');
    const sameDay = pickDays.find((d) => d.date === s.date);
    return { ...s, dateObj: date, url: isUrl(s.url) ? s.url : sameDay ? sameDay.url : "/picks/" };
  });
  if (slot) return slot;
  // On two-video days the news clip comes first and the essay promo second.
  return day ? { ...day.videos[0], date: day.date, dateObj: day.dateObj, url: day.url } : null;
}

function resolveWires(pickDays, dir) {
  const day = pickDays.find((d) => d.picks.length);
  const slot = fromSlot("wires", dir, (s) => {
    const date = parseDay(s.date);
    assertCurrent(date, day && day.dateObj);
    assert(Array.isArray(s.stories) && s.stories.length, 'needs a "stories" list');
    // One bad story is dropped; the rest still run.
    const stories = s.stories.filter(
      (p) => p && isText(p.outlet) && isText(p.headline) && isUrl(p.url)
    );
    assert(stories.length, "no story has an outlet, a headline and an https:// address");
    if (stories.length < s.stories.length) {
      console.warn(`[home-slots] wires.json: skipped ${s.stories.length - stories.length} incomplete stories.`);
    }
    const sameDay = pickDays.find((d) => d.date === s.date);
    return {
      date: s.date,
      dateObj: date,
      url: sameDay ? sameDay.url : "/picks/",
      stories: stories.slice(0, MAX_STORIES),
    };
  });
  if (slot) return slot;
  if (!day) return null;
  const archive = pickDays.flatMap((d) => d.picks);
  return {
    date: day.date,
    dateObj: day.dateObj,
    url: day.url,
    stories: distinctStories(day.picks, { archive, max: MAX_STORIES }),
  };
}

// --- Long-term sections ---

const slugsOf = (post) => [post.data.categories || []].flat().map(String);

// Topics as the homepage counts them: merged categories become one topic.
function countTopics(posts, topics, now) {
  const mergedInto = {};
  for (const m of topics.merged) for (const slug of m.categories) mergedInto[slug] = m;
  const found = new Map();
  for (const post of posts) {
    const keys = new Set(slugsOf(post).map((s) => (mergedInto[s] ? mergedInto[s].slug : s)));
    for (const key of keys) {
      const merged = topics.merged.find((m) => m.slug === key);
      const t = found.get(key) || {
        slug: key,
        label: merged ? merged.label : null,
        url: merged ? `/blog/topic/${key}/` : `/blog/category/${key}/`,
        recent: 0,
        total: 0,
        latest: 0,
      };
      t.total += 1;
      if (now - post.date <= topics.activeDays * DAY) t.recent += 1;
      t.latest = Math.max(t.latest, post.date.getTime());
      found.set(key, t);
    }
  }
  return found;
}

function resolveCategories(posts, topics, dir, now = Date.now()) {
  const found = countTopics(posts, topics, now);
  const pinned = topics.pinned.map((slug) => found.get(slug)).filter(Boolean);
  const byActivity = [...found.values()]
    .filter((t) => !pinned.includes(t))
    .sort((a, b) => b.recent - a.recent || b.total - a.total || b.latest - a.latest);
  const chosen =
    fromSlot("categories", dir, (s) => {
      assert(Array.isArray(s.slugs) && s.slugs.length, 'needs a "slugs" list');
      return s.slugs.map((slug) => {
        const t = found.get(slug);
        assert(t, `there is no topic "${slug}" with published posts`);
        return t;
      });
    }) || [];
  const active = [...new Set([...chosen, ...byActivity])]
    .filter((t) => !pinned.includes(t))
    .slice(0, ACTIVE_TOPICS);
  return [...pinned, ...active];
}

const publishedBooks = (books) =>
  books
    .filter((b) => b.status === "published")
    .sort((a, b) => (a.released < b.released ? 1 : -1));

function resolveBook(books, dir) {
  const published = publishedBooks(books);
  const slot = fromSlot("book", dir, (s) => {
    const book = published.find((b) => b.slug === s.slug);
    assert(book, `there is no published book "${s.slug}"`);
    return book;
  });
  return slot || published[0] || null;
}

function resolveHome({ posts, pickDays, books, topics, dir = SLOT_DIR, now = Date.now() }) {
  const essay = resolveEssay(posts, dir);
  return {
    essay,
    recent: resolveRecent(posts, essay, dir),
    briefing: resolveBriefing(pickDays, dir),
    wires: resolveWires(pickDays, dir),
    categories: resolveCategories(posts, topics, dir, now),
    book: resolveBook(books, dir),
  };
}

module.exports = { resolveHome, publishedBooks, slugsOf, SLOT_DIR };
