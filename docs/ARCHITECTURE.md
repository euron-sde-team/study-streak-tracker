# Architecture

Study Streak Tracker is a local, private Pomodoro timer with daily study
streaks and a weekly minutes chart. It is a single zero-dependency Node.js
process: a built-in `http` server that serves a plain HTML/CSS/JS frontend and
a tiny JSON API, with all streak math isolated in a pure, I/O-free module.
State lives in one JSON file; nothing ever leaves the machine.

## Component overview

```mermaid
flowchart LR
    Browser["Browser (public/index.html + app.js)"]
    Server["server.js (node:http + static files)"]
    Streaks["src/streaks.js (pure streak math)"]
    Store["src/store.js (JSON-file store)"]
    Timer["Pomodoro timer (in app.js)"]
    Data[("data/tracker.json")]

    Timer -- "focus session done" --> Browser
    Browser -- "POST /api/sessions, PUT /api/goal ..." --> Server
    Server -- "currentStreak / longestStreak / weeklyChart" --> Streaks
    Server -- "sessions + goalMinutes" --> Store
    Store -- "read + write" --> Data
    Server -- "GET /api/stats" --> Browser
```

The server is also the module the tests import (`module.exports = { server,
store, streaks }`); it only listens when run directly (`require.main ===
module`), on `PORT` (default **3720**).

## Module map

| File | Responsibility |
|------|----------------|
| `server.js` | The whole backend in one file: JSON API routing, static-file serving with a path-traversal guard, 64 KB body cap, and the `statsPayload` builder that composes store + streak math into one response. Exports `{server, store, streaks}` for tests. |
| `src/store.js` | `createStore(file)` — tiny JSON-file store: `goalMinutes` accessor (default 25), `sessions` array, `save()`, `replaceSessions()`; corrupt/missing file starts fresh, and entries with bad dates/minutes saved before validation existed are dropped on load. |
| `src/streaks.js` | Pure, no-I/O logic: local-date helpers (`dateKey`, `addDays`, `parseKey`, `lastSevenDays`, `isValidDateKey`), session validation (`addSession` integer 1–600 min and real YYYY-MM-DD date, `removeSession`), `currentStreak` (alive-until-midnight rule), `longestStreak`, `totalsByDate` (skips invalid entries), `weeklyChart`, `weeklyTotal`. |
| `public/index.html` | SPA markup: dashboard, timer with progress ring, session log, goal control. |
| `public/app.js` | Frontend logic: the Pomodoro countdown (25/5, start/pause/reset/skip) that POSTs a session on focus completion, `GET /api/stats` rendering (streak, chart, totals), manual add/delete sessions, theme toggle persisted in `localStorage`. |
| `public/style.css` | Hand-written CSS incl. the animated progress ring and dark theme. |
| `public/vendor/bulma.min.css` | Vendored Bulma under its MIT licence (`public/vendor/LICENSE`). |
| `test/*.test.js` | `node:test` suites for streak math and the full API. |

## Data model & storage

All state is one file, `data/tracker.json`:

```jsonc
{
  "goalMinutes": 25,                       // daily goal in minutes (UI: 15–120, API: 1–480)
  "sessions": [
    { "date": "2025-01-01", "minutes": 25, "label": "Biology ch. 3" }
  ]
}
```

A day counts toward a streak when its summed minutes ≥ `goalMinutes`. Dates are
local-time `"YYYY-MM-DD"` keys produced by `streaks.dateKey()`. There is one
API-level design quirk worth knowing: sessions are identified **by array
index**, not by id — `DELETE /api/sessions/:index` — because the array is small
and append/delete-only in practice.

### API surface

Every mutating endpoint returns the full stats payload so the frontend re-renders
from one shape:

| Method | Path | Behaviour |
|--------|------|-----------|
| `GET` | `/api/stats` | `{goalMinutes, todayMinutes, currentStreak, longestStreak, weeklyTotal, week[], sessions[]}` — sessions newest-first, each carrying its `index` for deletion. |
| `POST` | `/api/sessions` | `{minutes, label?, date?}` — validated: integer 1–600 min, and `date` if given must be a real calendar day in YYYY-MM-DD (400 otherwise, nothing saved), appended + saved, returns fresh stats (201). |
| `DELETE` | `/api/sessions/:index` | Removes the session at that index (400 if out of range), returns fresh stats. |
| `PUT` | `/api/goal` | `{goalMinutes}` integer 1–480 (400 otherwise), persisted, returns fresh stats. |

## Key design decisions

- **Pure core, thin shell.** All streak/date logic lives in `src/streaks.js`
  with no I/O and an injectable `todayKey` parameter — the "yesterday-alive"
  rule and month-boundary cases are unit-testable without touching a clock or
  disk. `server.js` is just routing around it.
- **Streak-alive rule.** A streak stays alive until midnight: it counts if
  today met the goal, or if yesterday did (today still in progress) — encoded
  once, in `currentStreak`.
- **Zero dependencies.** Node built-ins only (`http`, `fs`, `path`); the timer
  is client-side JavaScript, so there is nothing to schedule server-side.
- **One stats payload.** Every endpoint responds with the same recomputed
  `statsPayload`, so the frontend never has to merge partial updates.
- **Fail-soft storage.** A missing or corrupt `tracker.json` starts a fresh
  `{goalMinutes: 25, sessions: []}`; deleting the file is the documented "reset".
- **Defensive serving.** Path-traversal guard on static files and a 64 KB body
  cap — plenty for session logs, and it keeps abuse cheap to block.

## Testing strategy

`npm test` → `node --test test/*.test.js` (**21 tests**), no dependencies and
**no network**: `server.js` exports its `server` object, so tests bind it to an
ephemeral port (`listen(0)` on 127.0.0.1) and point the store at an isolated
temp file per run.

- `test/streaks.test.js` — date helpers, month boundaries, same-day sums,
  the yesterday-alive rule, longest run, session validation (range, index),
  7-day chart window.
- `test/server.test.js` — full API round-trip: stats → add session → goal
  change → delete, checking status codes and payload shapes.
- `test/e2e.mjs` — optional CDP click-through of the real UI (requires the
  server on :3720 and Chrome for Testing); outside `npm test` by design.