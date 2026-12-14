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