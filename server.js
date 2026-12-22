// Study Streak Tracker — zero-dependency HTTP API + static file server.

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { createStore } = require("./src/store");
const streaks = require("./src/streaks");

const PORT = process.env.PORT || 3720;
const DATA_FILE = path.join(__dirname, "data", "tracker.json");
const PUBLIC_DIR = path.join(__dirname, "public");

const store = createStore(DATA_FILE);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

function sendJson(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(payload),
  });
  res.end(payload);
}

function readBody(req, limit = 1024 * 64) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > limit) {
        reject(new Error("body too large"));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function statsPayload(todayKey) {
  const chart = streaks.weeklyChart(store.sessions, todayKey);
  return {
    goalMinutes: store.goalMinutes,
    todayMinutes: chart[6].minutes,
    currentStreak: streaks.currentStreak(store.sessions, store.goalMinutes, todayKey),
    longestStreak: streaks.longestStreak(store.sessions, store.goalMinutes, todayKey),
    weeklyTotal: streaks.weeklyTotal(chart),
    week: chart,
    sessions: store.sessions
      .map((s, i) => ({ index: i, ...s }))
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.index - a.index)),
  };
}

async function handleApi(req, res, url) {
  const today = streaks.dateKey();

  if (url.pathname === "/api/stats" && req.method === "GET") {
    return sendJson(res, 200, statsPayload(today));
  }

  if (url.pathname === "/api/sessions" && req.method === "POST") {
    let body;
    try {
      body = JSON.parse((await readBody(req)) || "{}");
    } catch {
      return sendJson(res, 400, { error: "invalid JSON body" });
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return sendJson(res, 400, { error: "request body must be a JSON object" });
    }
    try {
      streaks.addSession(store.sessions, {
        minutes: body.minutes,
        label: body.label,
        date: body.date,
      });
    } catch (e) {
      return sendJson(res, 400, { error: e.message });
    }
    store.save();
    return sendJson(res, 201, statsPayload(today));
  }

  const del = url.pathname.match(/^\/api\/sessions\/(\d+)$/);
  if (del && req.method === "DELETE") {
    try {
      store.replaceSessions(streaks.removeSession(store.sessions, Number(del[1])));
    } catch (e) {
      return sendJson(res, 400, { error: e.message });
    }
    return sendJson(res, 200, statsPayload(today));
  }

  if (url.pathname === "/api/goal" && req.method === "PUT") {
    let body;
    try {
      body = JSON.parse((await readBody(req)) || "{}");
    } catch {
      return sendJson(res, 400, { error: "invalid JSON body" });
    }
    const minutes = Number(body.goalMinutes);
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 480) {
      return sendJson(res, 400, { error: "goalMinutes must be an integer 1..480" });
    }
    store.goalMinutes = minutes;
    return sendJson(res, 200, statsPayload(today));
  }

  sendJson(res, 404, { error: "not found" });
}

function serveStatic(req, res, url) {
  let rel = url.pathname === "/" ? "/index.html" : url.pathname;
  const file = path.join(PUBLIC_DIR, path.normalize(rel));
  if (!file.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end("forbidden");
  }
  fs.readFile(file, (err, buf) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      return res.end("not found");
    }
    res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
    res.end(buf);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  try {
    if (url.pathname.startsWith("/api/")) return await handleApi(req, res, url);
    return serveStatic(req, res, url);
  } catch (e) {
    sendJson(res, 500, { error: e.message });
  }
});

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`Study Streak Tracker running at http://localhost:${PORT}`);
  });
}

module.exports = { server, store, streaks };