// The days in pickDays.js grouped by month, newest first, for the /picks/ page.
const pickDays = require("./pickDays.js");

module.exports = function () {
  const months = [];
  for (const day of pickDays()) {
    const key = day.date.slice(0, 7);
    let month = months[months.length - 1];
    if (!month || month.key !== key) {
      month = { key, dateObj: day.dateObj, days: [], count: 0 };
      months.push(month);
    }
    month.days.push(day);
    month.count += day.picks.length;
  }
  return months;
};
