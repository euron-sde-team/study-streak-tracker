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