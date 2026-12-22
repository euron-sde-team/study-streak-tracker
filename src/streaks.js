// Study Streak Tracker — streak & weekly-stats logic (pure, testable, no I/O).

// ---- date helpers ----

/** "YYYY-MM-DD" in local time. */
function dateKey(d = new Date()) {
  const y = String(d.getFullYear()).padStart(4, "0");
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Add n days to a "YYYY-MM-DD" key, returning a new key. */
function addDays(key, n) {
  const d = parseKey(key);
  d.setDate(d.getDate() + n);
  return dateKey(d);
}

/**
 * True if `key` is a real calendar day written as YYYY-MM-DD (so "2026-02-31",
 * "yesterday" and 5 all fail). Checks the round-trip because Date rolls
 * overflows forward (Feb 31 -> Mar 3).
 */
function isValidDateKey(key) {
  if (typeof key !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const [y, m, d] = key.split("-").map(Number);
  const parsed = parseKey(key);
  return parsed.getFullYear() === y && parsed.getMonth() === m - 1 && parsed.getDate() === d;
}

/** Parse "YYYY-MM-DD" into a local-midnight Date. */
function parseKey(key) {
  const [y, m, d] = key.split("-").map(Number);
  // setFullYear, not the constructor: new Date(y, ...) maps years 0-99 to 1900+y.
  const date = new Date();
  date.setFullYear(y, m - 1, d);
  date.setHours(0, 0, 0, 0);
  return date;
}

/** Keys for the 7 days ending on `endKey` (inclusive), oldest first. */
function lastSevenDays(endKey) {
  const keys = [];
  for (let i = 6; i >= 0; i--) keys.push(addDays(endKey, -i));
  return keys;
}

// ---- sessions ----

/**
 * Record a completed pomodoro. `sessions` is an array of
 * { date: "YYYY-MM-DD", minutes: number, label?: string }.
 * Mutates and returns the array.
 */
function addSession(sessions, { minutes = 25, label = "", date } = {}) {
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 600) {
    throw new Error("minutes must be an integer between 1 and 600");
  }
  const entryDate = date === undefined || date === null || date === "" ? dateKey() : date;
  if (!isValidDateKey(entryDate)) {
    throw new Error("date must be a real calendar date in YYYY-MM-DD format");
  }
  const entry = {
    date: entryDate,
    minutes,
    label: String(label || "").slice(0, 80),
  };
  sessions.push(entry);
  return sessions;
}

/** Delete a session by identity (index in array). */
function removeSession(sessions, index) {
  if (!Number.isInteger(index) || index < 0 || index >= sessions.length) {
    throw new Error("session index out of range");
  }
  return sessions.filter((_, i) => i !== index);
}

// ---- streaks ----

/**
 * Current streak: consecutive days (ending today or yesterday) with at least
 * `goalMinutes` total. A streak is alive if today already met the goal, or if
 * yesterday did (today is still in progress). Returns 0 if neither.
 */
function currentStreak(sessions, goalMinutes, todayKey = dateKey()) {
  const totals = totalsByDate(sessions);
  const met = (key) => (totals.get(key) || 0) >= goalMinutes && goalMinutes > 0;
  if (!met(todayKey) && !met(addDays(todayKey, -1))) return 0;
  let cursor = met(todayKey) ? todayKey : addDays(todayKey, -1);
  let streak = 0;
  while (met(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/**
 * Longest streak ever: longest run of consecutive days meeting the goal.
 */
function longestStreak(sessions, goalMinutes, todayKey = dateKey()) {
  const totals = totalsByDate(sessions);
  const days = [...totals.keys()]
    .filter((k) => goalMinutes > 0 && totals.get(k) >= goalMinutes)
    .sort();
  if (!days.length) return 0;
  let best = 1;
  let run = 1;
  for (let i = 1; i < days.length; i++) {
    run = addDays(days[i - 1], 1) === days[i] ? run + 1 : 1;
    if (run > best) best = run;
  }
  return best;
}

/** Map of dateKey -> total minutes for that day.
 * Entries written before input validation existed (bad dates, non-positive
 * or non-integer minutes) are skipped rather than crashing the stats. */
function totalsByDate(sessions) {
  const totals = new Map();
  for (const s of sessions) {
    if (!s || typeof s !== "object" || !isValidDateKey(s.date)) continue;
    if (!Number.isInteger(s.minutes) || s.minutes <= 0) continue;
    totals.set(s.date, (totals.get(s.date) || 0) + s.minutes);
  }
  return totals;
}

// ---- weekly chart ----

/**
 * Per-day totals for the 7 days ending at endKey (inclusive), oldest first.
 * Returns [{ key, minutes, label }] where label is the short weekday name
 * (Mon, Tue, …).
 */
function weeklyChart(sessions, endKey = dateKey()) {
  const totals = totalsByDate(sessions);
  return lastSevenDays(endKey).map((key) => ({
    key,
    minutes: totals.get(key) || 0,
    label: parseKey(key).toLocaleDateString("en-US", { weekday: "short" }),
  }));
}

/** Total minutes in the current week window (for the headline stat). */
function weeklyTotal(chart) {
  return chart.reduce((sum, d) => sum + d.minutes, 0);
}

module.exports = {
  isValidDateKey,
  dateKey,
  addDays,
  parseKey,
  lastSevenDays,
  addSession,
  removeSession,
  totalsByDate,
  currentStreak,
  longestStreak,
  weeklyChart,
  weeklyTotal,
};