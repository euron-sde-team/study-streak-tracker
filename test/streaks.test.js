const test = require("node:test");
const assert = require("node:assert");
const streaks = require("../src/streaks");

test("dateKey formats local date", () => {
  assert.strictEqual(streaks.dateKey(new Date(2026, 11, 15)), "2026-12-15");
});

test("addDays crosses month boundaries", () => {
  assert.strictEqual(streaks.addDays("2026-03-01", -1), "2026-02-28");
  assert.strictEqual(streaks.addDays("2026-12-31", 1), "2027-01-01");
});

test("addSession validates minutes", () => {
  const list = [];
  assert.throws(() => streaks.addSession(list, { minutes: 0 }));
  assert.throws(() => streaks.addSession(list, { minutes: 1000 }));
  assert.throws(() => streaks.addSession(list, { minutes: -5 }));
  streaks.addSession(list, { minutes: 25, date: "2026-12-15" });
  assert.strictEqual(list.length, 1);
});

test("addSession rejects non-integer minutes (0.3 must not become a 0-minute session)", () => {
  const list = [];
  assert.throws(() => streaks.addSession(list, { minutes: 0.3 }), /integer/);
  assert.throws(() => streaks.addSession(list, { minutes: 25.5 }), /integer/);
  assert.throws(() => streaks.addSession(list, { minutes: "25" }), /integer/);
  assert.strictEqual(list.length, 0);
});

test("addSession validates date is a real calendar day", () => {
  const list = [];
  for (const bad of [5, "yesterday", "2026-02-31", "2026-02-29", "2026-13-01", "2026-12-32", "15/12/2026", "2026-1-5", {}, []]) {
    assert.throws(() => streaks.addSession(list, { minutes: 25, date: bad }), /YYYY-MM-DD/, String(bad));
  }
  assert.strictEqual(list.length, 0);
  streaks.addSession(list, { minutes: 25, date: "2024-02-29" }); // leap day
  streaks.addSession(list, { minutes: 25 }); // omitted date defaults to today
  assert.strictEqual(list.length, 2);
});

test("isValidDateKey accepts only real YYYY-MM-DD days", () => {
  assert.strictEqual(streaks.isValidDateKey("2026-12-15"), true);
  assert.strictEqual(streaks.isValidDateKey("2024-02-29"), true);
  assert.strictEqual(streaks.isValidDateKey("2026-02-31"), false);
  assert.strictEqual(streaks.isValidDateKey("2026-02-29"), false);
  assert.strictEqual(streaks.isValidDateKey("yesterday"), false);
  assert.strictEqual(streaks.isValidDateKey(5), false);
  assert.strictEqual(streaks.isValidDateKey("2026-12-15T00:00:00"), false);
});

test("stats math ignores legacy bad entries instead of crashing", () => {
  const s = [
    { date: 5, minutes: 30 },
    { date: "2026-02-31", minutes: 25 },
    { date: "yesterday", minutes: 25 },
    { date: "2026-12-15", minutes: 0 },
    { date: "2026-12-15", minutes: 25 },
    null,
    "garbage",
  ];
  assert.strictEqual(streaks.currentStreak(s, 25, "2026-12-15"), 1);
  assert.strictEqual(streaks.longestStreak(s, 25, "2026-12-15"), 1);
  const chart = streaks.weeklyChart(s, "2026-12-15");
  assert.strictEqual(chart[6].minutes, 25);
  assert.strictEqual(streaks.weeklyTotal(chart), 25);
});

test("addSession caps label length", () => {
  const list = [];
  streaks.addSession(list, { minutes: 25, label: "x".repeat(200), date: "2026-12-15" });
  assert.strictEqual(list[0].label.length, 80);
});

test("currentStreak counts consecutive met days", () => {
  const s = [
    { date: "2026-12-13", minutes: 25 },
    { date: "2026-12-14", minutes: 25 },
    { date: "2026-12-15", minutes: 25 },
  ];
  assert.strictEqual(streaks.currentStreak(s, 25, "2026-12-15"), 3);
});

test("currentStreak sums minutes within a day", () => {
  const s = [
    { date: "2026-12-14", minutes: 15 },
    { date: "2026-12-14", minutes: 10 },
    { date: "2026-12-15", minutes: 25 },
  ];
  assert.strictEqual(streaks.currentStreak(s, 25, "2026-12-15"), 2);
});

test("currentStreak is alive via yesterday when today is empty", () => {
  const s = [
    { date: "2026-12-13", minutes: 25 },
    { date: "2026-12-14", minutes: 25 },
  ];
  assert.strictEqual(streaks.currentStreak(s, 25, "2026-12-15"), 2);
});

test("currentStreak is 0 when yesterday missed", () => {
  const s = [
    { date: "2026-12-12", minutes: 25 },
    { date: "2026-12-13", minutes: 25 },
  ];
  assert.strictEqual(streaks.currentStreak(s, 25, "2026-12-15"), 0);
});

test("currentStreak is 0 for empty sessions", () => {
  assert.strictEqual(streaks.currentStreak([], 25, "2026-12-15"), 0);
});

test("longestStreak finds the best run", () => {
  const s = [
    { date: "2026-12-01", minutes: 25 },
    { date: "2026-12-02", minutes: 25 },
    { date: "2026-12-06", minutes: 25 },
    { date: "2026-12-07", minutes: 25 },
    { date: "2026-12-08", minutes: 25 },
  ];
  assert.strictEqual(streaks.longestStreak(s, 25, "2026-12-15"), 3);
});

test("longestStreak of empty is 0", () => {
  assert.strictEqual(streaks.longestStreak([], 25, "2026-12-15"), 0);
});

test("weeklyChart returns 7 days oldest-first with labels", () => {
  const s = [{ date: "2026-12-15", minutes: 50 }];
  const chart = streaks.weeklyChart(s, "2026-12-15");
  assert.strictEqual(chart.length, 7);
  assert.strictEqual(chart[0].key, "2026-12-09");
  assert.strictEqual(chart[6].key, "2026-12-15");
  assert.strictEqual(chart[6].minutes, 50);
  assert.strictEqual(chart[0].minutes, 0);
  assert.strictEqual(chart[6].label, "Tue");
});

test("weeklyTotal sums the chart", () => {
  const s = [
    { date: "2026-12-14", minutes: 25 },
    { date: "2026-12-15", minutes: 50 },
  ];
  const chart = streaks.weeklyChart(s, "2026-12-15");
  assert.strictEqual(streaks.weeklyTotal(chart), 75);
});

test("removeSession validates index", () => {
  const s = [{ date: "2026-12-15", minutes: 25 }];
  assert.throws(() => streaks.removeSession(s, 1));
  assert.throws(() => streaks.removeSession(s, -1));
  const rest = streaks.removeSession(s, 0);
  assert.strictEqual(rest.length, 0);
});