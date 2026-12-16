// Mo's Newsletter Picks, newest day first, one entry per file in src/_data/picks/.
// Those files are written by a scheduled job on Nobby. Don't edit them by hand.
const fs = require("fs");
const path = require("path");

const escapeHtml = (s) =>
  String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

// Summaries are plain text apart from *emphasis* around titles.
const summaryHtml = (s) =>
  escapeHtml(s).replace(/(\*{1,2})(\S(?:[^*]*\S)?)\1/g, "<em>$2</em>");

module.exports = function () {
  const dir = path.join(__dirname, "picks");
  const days = fs
    .readdirSync(dir)
    .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
    .sort()
    .reverse()
    .map((f) => {
      const day = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
      return {
        date: day.date,
        dateObj: new Date(`${day.date}T00:00:00Z`),
        url: `/picks/${day.date}/`,
        picks: day.picks.map((p) => ({
          ...p,
          publishedObj: p.published ? new Date(`${p.published}T00:00:00Z`) : null,
          summaryHtml: summaryHtml(p.summary),
        })),
      };
    });
  days.forEach((day, i) => {
    day.newer = i > 0 ? { url: days[i - 1].url, dateObj: days[i - 1].dateObj } : null;
    day.older = i < days.length - 1 ? { url: days[i + 1].url, dateObj: days[i + 1].dateObj } : null;
  });
  return days;
};
