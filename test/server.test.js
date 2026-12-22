const test = require("node:test");
const assert = require("node:assert");
const { server, store } = require("../server");

function listen() {
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve(server.address().port));
  });
}

async function req(port, path, opts) {
  const res = await fetch(`http://127.0.0.1:${port}${path}`, opts);
  const body = res.headers.get("content-type")?.includes("json") ? await res.json() : null;
  return { status: res.status, body };
}

test("API: stats, sessions, goal round-trip", async (t) => {
  // isolate the store file per test run
  const os = require("node:os");
  const path = require("node:path");
  const fs = require("node:fs");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sst-"));
  process.env.SST_TEST = "1";

  // fresh store instance bound to temp file
  const { createStore } = require("../src/store");
  const tempStore = createStore(path.join(dir, "tracker.json"));
  const streaks = require("../src/streaks");

  tempStore.goalMinutes = 25;
  streaks.addSession(tempStore.sessions, { minutes: 25, date: streaks.dateKey() });
  tempStore.save();

  const chart = streaks.weeklyChart(tempStore.sessions);
  assert.strictEqual(chart[6].minutes, 25);
  assert.strictEqual(streaks.currentStreak(tempStore.sessions, 25), 1);

  // server-level checks against the live module store
  const port = await listen();
  t.after(() => server.close());

  const stats = await req(port, "/api/stats");
  assert.strictEqual(stats.status, 200);
  assert.ok(Array.isArray(stats.body.week));
  assert.strictEqual(stats.body.week.length, 7);

  const created = await req(port, "/api/sessions", {
    method: "POST",
    body: JSON.stringify({ minutes: 30, label: "reading" }),
  });
  assert.strictEqual(created.status, 201);
  assert.strictEqual(created.body.sessions[0].minutes, 30);

  const bad = await req(port, "/api/sessions", {
    method: "POST",
    body: JSON.stringify({ minutes: -10 }),
  });
  assert.strictEqual(bad.status, 400);

  const idx = created.body.sessions[0].index;
  const deleted = await req(port, `/api/sessions/${idx}`, { method: "DELETE" });
  assert.strictEqual(deleted.status, 200);

  const goal = await req(port, "/api/goal", {
    method: "PUT",
    body: JSON.stringify({ goalMinutes: 45 }),
  });
  assert.strictEqual(goal.status, 200);
  assert.strictEqual(goal.body.goalMinutes, 45);

  const badGoal = await req(port, "/api/goal", {
    method: "PUT",
    body: JSON.stringify({ goalMinutes: 0 }),
  });
  assert.strictEqual(badGoal.status, 400);

  const notFound = await req(port, "/api/nope");
  assert.strictEqual(notFound.status, 404);
});

test("API: POST /api/sessions rejects bad dates and fractional minutes, saving nothing", async (t) => {
  const port = await listen();
  t.after(() => server.close());
  const before = store.sessions.length;

  for (const badBody of [
    { minutes: 30, date: 5 },
    { minutes: 30, date: "2026-02-31" },
    { minutes: 30, date: "yesterday" },
    { minutes: 30, date: "2026-1-5" },
    { minutes: 0.3 },
    { minutes: 25.5 },
  ]) {
    const res = await req(port, "/api/sessions", {
      method: "POST",
      body: JSON.stringify(badBody),
    });
    assert.strictEqual(res.status, 400, JSON.stringify(badBody));
    assert.ok(typeof res.body.error === "string" && res.body.error.length > 0, JSON.stringify(badBody));
  }

  const nonObject = await req(port, "/api/sessions", { method: "POST", body: "[25]" });
  assert.strictEqual(nonObject.status, 400);

  const badJson = await req(port, "/api/sessions", { method: "POST", body: "{oops" });
  assert.strictEqual(badJson.status, 400);

  assert.strictEqual(store.sessions.length, before, "rejected POSTs must not save anything");

  const ok = await req(port, "/api/sessions", {
    method: "POST",
    body: JSON.stringify({ minutes: 20, date: "2024-02-29", label: "leap day" }),
  });
  assert.strictEqual(ok.status, 201);
  assert.strictEqual(store.sessions.length, before + 1);
  assert.strictEqual(store.sessions[store.sessions.length - 1].date, "2024-02-29");
});

test("store: bad entries in an existing tracker.json are dropped on load", () => {
  const os = require("node:os");
  const path = require("node:path");
  const fs = require("node:fs");
  const { createStore } = require("../src/store");
  const streaks = require("../src/streaks");

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sst-bad-"));
  const file = path.join(dir, "tracker.json");
  fs.writeFileSync(
    file,
    JSON.stringify({
      goalMinutes: 25,
      sessions: [
        { date: 5, minutes: 30, label: "bad" },
        { date: "2026-02-31", minutes: 25 },
        { date: "yesterday", minutes: 25 },
        { date: streaks.dateKey(), minutes: 0 },
        { date: streaks.dateKey(), minutes: 25, label: "kept" },
      ],
    }),
  );

  const loaded = createStore(file);
  assert.ok(fs.readFileSync(`${file}.bak`, "utf8").includes("2026-02-31"), "the original file is kept");
  assert.strictEqual(loaded.sessions.length, 1);
  assert.strictEqual(loaded.sessions[0].label, "kept");
  // ...and the cleaned data feeds the stats math without crashing.
  assert.strictEqual(streaks.currentStreak(loaded.sessions, 25), 1);
  assert.strictEqual(streaks.weeklyChart(loaded.sessions)[6].minutes, 25);
  // The next save persists the cleaned file.
  loaded.save();
  const onDisk = JSON.parse(fs.readFileSync(file, "utf8"));
  assert.strictEqual(onDisk.sessions.length, 1);
});