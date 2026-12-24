// npm test. Checks that each homepage section uses a good slot file and falls back from a
// missing, broken or out-of-date one, without affecting the other sections.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { resolveHome } = require("../lib/home-slots.js");
const loadPickDays = require("../src/_data/pickDays.js");
const topics = require("../src/_data/topics.json");
const { distinctStories } = require("../lib/distinct-stories.js");

console.warn = () => {};

const post = (day, slug, category, extra = {}) => ({
  inputPath: `./src/blog/posts/${day}-${slug}.md`,
  fileSlug: slug,
  url: `/blog/posts/${day}-${slug}/`,
  date: new Date(`${day}T00:00:00Z`),
  data: { title: slug, excerpt: `About ${slug}`, categories: [category], ...extra },
});
const posts = [
  post("2026-12-19", "newest", "ai-politics", { narration: { src: "/assets/audio/n.mp3", seconds: 321 } }),
  post("2026-12-12", "second", "ai-and-creativity"),
  post("2026-12-05", "third", "art-and-creativity"),
  post("2026-11-28", "fourth", "ai-and-society"),
  post("2026-11-21", "fifth", "ai-politics"),
  post("2026-06-01", "old-craft", "ai-and-craft"),
  post("2026-05-01", "old-writing", "ai-and-writing"),
  post("2026-04-01", "old-news", "news-and-updates"),
  post("2026-03-03", "old-news-2", "news-and-updates"),
  post("2026-03-02", "old-news-3", "news-and-updates"),
  post("2026-03-01", "old-edu", "ai-and-education"),
];
const story = (n) => ({ outlet: `Outlet ${n}`, headline: `Headline ${n}`, url: `https://example.com/${n}`, summary: "" });
const day = (date, picks, videos) => ({ date, dateObj: new Date(`${date}T00:00:00Z`), url: `/picks/${date}/`, picks, videos });
const video = { title: "Clip", video: "https://m.example/a.mp4", poster: "https://m.example/a.jpg", width: 720, height: 1280, seconds: 33 };
const pickDays = [
  day("2026-12-24", [story("alpha"), story("bravo")], []),
  day("2026-12-23", [story("charlie")], [video, { ...video, title: "Essay promo" }]),
];
const books = [
  { slug: "one", title: "One", status: "published", released: "2025-01-01" },
  { slug: "two", title: "Two", status: "published", released: "2026-04-28" },
  { slug: "three", title: "Three", status: "in-progress" },
];

function home(files = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "slots-"));
  for (const [name, body] of Object.entries(files)) {
    fs.writeFileSync(path.join(dir, `${name}.json`), typeof body === "string" ? body : JSON.stringify(body));
  }
  try {
    return resolveHome({ posts, pickDays, books, topics, dir });
  } finally {
    fs.rmSync(dir, { recursive: true });
  }
}
const slugs = (list) => list.map((e) => e.post.fileSlug);

test("with no slot files, the rotation rules fill everything", () => {
  const h = home();
  assert.equal(h.essay.post.fileSlug, "newest");
  assert.deepEqual(slugs(h.recent), ["second", "third", "fourth"]);
  assert.equal(h.book.slug, "two");
  // The wires and the video keep their own dates
  assert.equal(h.wires.date, "2026-12-24");
  assert.equal(h.briefing.date, "2026-12-23");
  assert.equal(h.briefing.title, "Clip");
});

test("topics run by total essays, newest essay breaks ties, creativity is merged, six at most", () => {
  const c = home().categories;
  assert.deepEqual(c.map((t) => t.slug), ["news-and-updates", "ai-politics", "creativity", "ai-and-society", "ai-and-craft", "ai-and-writing"]);
  assert.equal(c[2].url, "/blog/topic/creativity/");
});

test("the categories slot puts its topics first and the rest fill up to six", () => {
  const c = home({ categories: { slugs: ["ai-and-education", "ai-and-craft"] } }).categories;
  assert.deepEqual(c.map((t) => t.slug).slice(0, 3), ["ai-and-education", "ai-and-craft", "news-and-updates"]);
  assert.equal(c.length, 6);
});

test("a good slot file is used", () => {
  const h = home({
    essay: { date: "2026-12-20", post: "2026-12-05-third.md", standfirst: "Chosen", narration: { src: "https://m.example/n.mp3", seconds: 60 } },
    recent: { date: "2026-12-20", posts: ["fifth"] },
    briefing: { ...video, date: "2026-12-24", title: "From a script" },
    wires: { date: "2026-12-24", stories: [story(1)] },
    book: { slug: "one" },
  });
  assert.equal(h.essay.post.fileSlug, "third");
  assert.equal(h.essay.standfirst, "Chosen");
  assert.equal(h.essay.narration.seconds, 60);
  assert.deepEqual(slugs(h.recent), ["fifth", "newest", "second"]);
  assert.equal(h.briefing.title, "From a script");
  assert.equal(h.briefing.url, "/picks/2026-12-24/");
  assert.equal(h.wires.stories.length, 1);
  assert.equal(h.book.slug, "one");
});

test("an out-of-date slot gives way to newer content", () => {
  const h = home({
    essay: { date: "2026-12-12", post: "second" },
    briefing: { ...video, date: "2026-12-01", title: "Stale" },
    wires: { date: "2026-12-23", stories: [story(1)] },
  });
  assert.equal(h.essay.post.fileSlug, "newest");
  assert.equal(h.briefing.title, "Clip");
  assert.equal(h.wires.date, "2026-12-24");
});

test("broken slot files affect only their own section", () => {
  const plain = home();
  const bad = {
    essay: "{ not json",
    recent: { date: "2026-12-20", posts: ["no-such-post"] },
    briefing: { ...video, date: "2026-12-24", video: "javascript:alert(1)" },
    book: { slug: "three" },
    categories: { slugs: ["nope"] },
    wires: { date: "2026-13-45", stories: [story(1)] },
  };
  for (const name of Object.keys(bad)) {
    assert.deepEqual(home({ [name]: bad[name] }), plain, `${name} should fall back`);
  }
  assert.deepEqual(home(bad), plain);
  const h = home({ ...bad, wires: { date: "2026-12-24", stories: [story(1)] } });
  assert.equal(h.wires.stories[0].headline, "Headline 1");
});

test("incomplete or unsafe stories are dropped and the list stops at ten", () => {
  const stories = [{ headline: "No link", outlet: "X" }, { ...story(0), url: "http://plain.example" }, ...Array.from({ length: 14 }, (_, i) => story(i))];
  const w = home({ wires: { date: "2026-12-24", stories } }).wires;
  assert.equal(w.stories.length, 10);
  assert.equal(w.stories[0].headline, "Headline 0");
  assert.ok(w.stories.every((s) => s.url.startsWith("https://")));
});

test("a post without a narration or image still makes an essay", () => {
  const h = home({ essay: { date: "2026-12-20", post: "second" } });
  assert.equal(h.essay.narration, null);
  assert.equal(h.essay.image, undefined);
});

test("a post with no excerpt offers its opening text", () => {
  const dir = path.join(os.tmpdir(), "no-such-slots");
  const bare = post("2026-12-20", "bare", "ai-politics", { excerpt: undefined });
  bare.rawInput = "*A [linked](https://x.example) start.*\n\nMore.";
  const h = resolveHome({ posts: [bare, ...posts], pickDays, books, topics, dir });
  assert.equal(h.essay.standfirst, undefined);
  assert.match(h.essay.opening, /^A linked start\./);
});

test("one story per event, even if that leaves a short list", () => {
  const days = loadPickDays();
  const archive = days.flatMap((d) => d.picks);
  const of = (date) => distinctStories(days.find((d) => d.date === date).picks, { archive });
  // 15 December: nine outlets covered one Madras court case
  assert.ok(of("2026-12-15").filter((p) => /madras|library|scam/i.test(p.headline)).length <= 1);
  assert.equal(of("2026-12-24").filter((p) => /patterson|mrbeast/i.test(p.headline)).length, 1);
  assert.equal(of("2026-12-20").length <= 4, true);
});
