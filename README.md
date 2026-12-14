# 🔥 Study Streak Tracker

A **Pomodoro timer with daily study streaks and a weekly chart** — local, private, zero dependencies.

![banner](docs/assets/banner.svg)

[![Open Source](https://img.shields.io/badge/open%20source-MIT-green)](LICENSE)
[![Node](https://img.shields.io/badge/node-%E2%89%A518-brightgreen)](https://nodejs.org)
[![Dependencies](https://img.shields.io/badge/dependencies-zero-brightgreen)](package.json)
[![Tests](https://img.shields.io/badge/tests-15%20passing-brightgreen)](#tests)
[![Built with Euron Code](https://img.shields.io/badge/built%20with-Euron%20Code-7c3aed)](https://euron.one/code-agent)

---

## What it does

- 🍅 **Pomodoro timer** — 25 min focus / 5 min break with an animated progress ring, start/pause/reset/skip
- 🔥 **Daily streaks** — consecutive days meeting your goal (current + all-time best), streak stays "alive" until midnight
- 📊 **Weekly chart** — minutes studied per day for the last 7 days, today highlighted
- 🎯 **Adjustable daily goal** — 15 to 120 minutes, progress shown live
- 📝 **Session log** — every completed pomodoro is recorded; add or delete sessions manually
- 🌙 **Dark theme** — one-click toggle, remembers your choice
- 🔒 **Local & private** — everything stays in a JSON file on your machine; no network calls

## Quickstart

```bash
node server.js          # http://localhost:3720
```

Requires **Node.js ≥ 18**. No `npm install` needed — zero dependencies.

## How it works

1. Hit **Start** on the timer. When a focus session completes, it is logged automatically.
2. A day counts toward your streak when total minutes ≥ your daily goal.
3. The chart shows the last 7 days; the weekly total and best streak update live.
4. Data lives in `data/tracker.json` — delete it to start fresh.

## Screenshots

| Light dashboard | Dark dashboard |
| --- | --- |
| ![dashboard](docs/assets/screenshots/01-dashboard.png) | ![dashboard dark](docs/assets/screenshots/02-dashboard-dark.png) |

| Timer running |
| --- |
| ![timer](docs/assets/screenshots/03-timer-running.png) |

## API

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/stats` | Streaks, today/week totals, 7-day chart, session log |
| `POST` | `/api/sessions` | Log a session `{ minutes, label?, date? }` |
| `DELETE` | `/api/sessions/:index` | Delete a session by index |
| `PUT` | `/api/goal` | Set daily goal `{ goalMinutes }` (1–480) |

## Tests

```bash
npm test    # 15 unit tests (node --test)
```

Covers streak math (month boundaries, same-day sums, yesterday-alive rule, longest run), session validation, chart window, and the full API round-trip.

## Built with [Euron Code](https://euron.one/code-agent)

[![Euron Code](https://img.shields.io/badge/Euron%20Code-code%20agent-7c3aed?style=for-the-badge)](https://euron.one/code-agent)

## License

[MIT](LICENSE) — Bulma CSS vendored under its own MIT license (`public/vendor/LICENSE`).