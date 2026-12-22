// Tiny JSON-file store — same pattern as the other Euron tools.

const fs = require("node:fs");
const path = require("node:path");

function createStore(file) {
  let data = { goalMinutes: 25, sessions: [] };
  try {
    const raw = fs.readFileSync(file, "utf8");
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.sessions)) data = parsed;
  } catch {
    // first run or corrupt file — start fresh
  }

  // Entries saved before input validation existed can crash the streak math
  // (e.g. date: 5, or "2026-02-31"). Drop them on load so stats work again;
  // the original is kept as <file>.bak
  // and the next save() persists the cleaned file. Valid sessions are untouched.
  if (Array.isArray(data.sessions)) {
    const { isValidDateKey } = require("./streaks");
    const kept = data.sessions.filter(
      (s) =>
        s && typeof s === "object" && isValidDateKey(s.date) &&
        Number.isInteger(s.minutes) && s.minutes >= 1 && s.minutes <= 600,
    );
    if (kept.length !== data.sessions.length) {
      // Keep the original file: dropped entries can still be repaired by hand.
      try {
        fs.copyFileSync(file, `${file}.bak`, fs.constants.COPYFILE_EXCL);
      } catch {
        // a backup is already there, or the folder is read-only
      }
      data.sessions = kept;
    }
  }

  function save() {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(data, null, 2));
  }

  return {
    get goalMinutes() {
      return data.goalMinutes;
    },
    set goalMinutes(v) {
      data.goalMinutes = v;
      save();
    },
    get sessions() {
      return data.sessions;
    },
    save,
    replaceSessions(list) {
      data.sessions = list;
      save();
    },
  };
}

module.exports = { createStore };