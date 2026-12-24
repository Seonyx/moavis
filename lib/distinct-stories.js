// Picks one story per news event from a list of picks.
//
// Several outlets often cover the same event on the same day, so taking the first ten
// picks can fill Across the Wires with one court case. Each story becomes a weighted word
// list (words that are rare across the archive count for more), and a story is dropped when
// it is too similar to any earlier one, including earlier ones that were themselves dropped.
// The result is allowed to be short: distinct stories matter more than a full list.

const STOP = new Set(
  ("the a an of to in and or for on is are with at by from as it its how why what who when where be has have had not no " +
    "this that these those i my your you we our they their his her will can could would should do does did new over after " +
    "before says say said amid into about more than most was were been also but which while through against using use used " +
    "ai artificial intelligence writing write written report article piece argues").split(" ")
);

const words = (text) =>
  String(text || "")
    .toLowerCase()
    .replace(/[’']s\b/g, "")
    .replace(/[^\p{L}\p{N} ]+/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w))
    .map((w) => (w.length > 5 ? w.replace(/(ing|ed|es|s)$/, "") : w.replace(/s$/, "")));

// The headline counts twice: it names the event, the summary fills in detail.
const storyWords = (p) => [...words(p.headline), ...words(p.headline), ...words(p.summary)];

// How rare each word is across every pick in the archive.
function rarity(allPicks) {
  const seenIn = new Map();
  for (const p of allPicks) {
    for (const w of new Set(storyWords(p))) seenIn.set(w, (seenIn.get(w) || 0) + 1);
  }
  const total = allPicks.length || 1;
  return (w) => Math.log((total + 1) / ((seenIn.get(w) || 0) + 1)) + 0.1;
}

function vector(pick, weight) {
  const v = new Map();
  for (const w of storyWords(pick)) v.set(w, (v.get(w) || 0) + 1);
  let sum = 0;
  for (const [w, n] of v) {
    const x = (1 + Math.log(n)) * weight(w);
    v.set(w, x);
    sum += x * x;
  }
  return { v, length: Math.sqrt(sum) || 1 };
}

function similarity(a, b) {
  let dot = 0;
  for (const [w, x] of a.v) if (b.v.has(w)) dot += x * b.v.get(w);
  return dot / (a.length * b.length);
}

function distinctStories(picks, { archive = picks, max = 10, threshold = 0.15 } = {}) {
  const weight = rarity(archive);
  const seen = [];
  const kept = [];
  for (const pick of picks) {
    const vec = vector(pick, weight);
    const repeat = seen.some((s) => similarity(s, vec) >= threshold);
    seen.push(vec);
    if (!repeat) kept.push(pick);
    if (kept.length === max) break;
  }
  return kept;
}

module.exports = { distinctStories, similarity, vector, rarity };
