// Mo's Newsletter Picks, newest day first: the stories in src/_data/picks/ and Mo's daily
// video details in src/_data/media/, one file per day in each. A day can have either or both,
// and more than one video.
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

// { "YYYY-MM-DD": parsed file } for one data folder; empty if the folder doesn't exist.
const readDays = (name) => {
  const dir = path.join(__dirname, name);
  if (!fs.existsSync(dir)) return {};
  return Object.fromEntries(
    fs
      .readdirSync(dir)
      .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
      .map((f) => [f.slice(0, 10), JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"))])
  );
};

module.exports = function () {
  const picks = readDays("picks");
  const media = readDays("media");
  const days = [...new Set([...Object.keys(picks), ...Object.keys(media)])]
    .sort()
    .reverse()
    .map((date) => {
      return {
        date,
        dateObj: new Date(`${date}T00:00:00Z`),
        url: `/picks/${date}/`,
        videos: media[date] ? media[date].videos : [],
        picks: (picks[date] ? picks[date].picks : []).map((p) => ({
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
