<p align="center">
  <img src="docs/assets/banner.svg" alt="study-streak-tracker: a Pomodoro timer with daily study streaks and a weekly chart — local, private, zero dependencies" width="100%">
</p>

<p align="center">
  <h1>🔥 Study Streak Tracker</h1>
</p>

<p align="center">
  <img alt="Open source" src="https://img.shields.io/badge/open_source-%E2%9D%A4-0891b2?style=flat">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-0e7490?style=flat"></a>
  <img alt="Node.js" src="https://img.shields.io/badge/Node.js-18+-339933?style=flat&logo=nodedotjs&logoColor=white">
  <img alt="Zero dependencies" src="https://img.shields.io/badge/dependencies-zero-2ea44f?style=flat">
  <img alt="Tests" src="https://img.shields.io/badge/tests-21_passing-34d399?style=flat">
  <br>
  <a href="https://github.com/euron-sde-team/study-streak-tracker/stargazers"><img alt="Star this repo" src="https://img.shields.io/github/stars/euron-sde-team/study-streak-tracker?style=social&label=Star%20this%20repo"></a>
  <a href="https://github.com/euron-sde-team/study-streak-tracker/issues"><img alt="Open issues" src="https://img.shields.io/github/issues/euron-sde-team/study-streak-tracker?style=flat&color=0891b2"></a>
  <a href="https://github.com/euron-sde-team/study-streak-tracker/pulls"><img alt="PRs welcome" src="https://img.shields.io/badge/PRs-welcome-34d399?style=flat"></a>
  <a href="https://euron.one/code-agent"><img alt="Built with Euron Code" src="https://img.shields.io/badge/built_with-Euron_Code-6d28d9?style=flat"></a>
</p>

<p align="center">
  <b><a href="#-quickstart">Quickstart</a></b> ·
  <b><a href="#-what-it-does">What it does</a></b> ·
  <b><a href="#%EF%B8%8F-screenshots">Screenshots</a></b> ·
  <b><a href="#-api">API</a></b> ·
  <b><a href="#-tests">Tests</a></b> ·
  <b><a href="#-architecture">Architecture</a></b>
</p>

**Study Streak Tracker** is a Pomodoro timer with daily study streaks and a
weekly chart — local, private, zero dependencies. A single zero-dependency
Node.js process serves a plain HTML/CSS/JS frontend and a small JSON API; all
data lives in one JSON file on your machine.

## ⚡ Quickstart

```bash
git clone https://github.com/euron-sde-team/study-streak-tracker.git
cd study-streak-tracker
node server.js          # http://localhost:3720
```

Requires **Node.js ≥ 18**. No `npm install` needed — zero dependencies.

## ✨ What it does

- 🍅 **Pomodoro timer** — 25 min focus / 5 min break with an animated progress ring, start/pause/reset/skip
- 🔥 **Daily streaks** — consecutive days meeting your goal (current + all-time best), streak stays "alive" until midnight
- 📊 **Weekly chart** — minutes studied per day for the last 7 days, today highlighted
- 🎯 **Adjustable daily goal** — 15 to 120 minutes, progress shown live
- 📝 **Session log** — every completed pomodoro is recorded; add or delete sessions manually
- 🌙 **Dark theme** — one-click toggle, remembers your choice
- 🔒 **Local & private** — everything stays in a JSON file on your machine; no network calls

## 🔁 How it works

1. Hit **Start** on the timer. When a focus session completes, it is logged automatically.
2. A day counts toward your streak when total minutes ≥ your daily goal.
3. The chart shows the last 7 days; the weekly total and best streak update live.
4. Data lives in `data/tracker.json` — delete it to start fresh.

## 🖼️ Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/assets/screenshots/01-dashboard.png" alt="Light-theme dashboard"><br><sub><b>Dashboard (light).</b> Pomodoro timer, streak counters, weekly chart and session log — in the light theme.</sub></td>
    <td width="50%"><img src="docs/assets/screenshots/02-dashboard-dark.png" alt="Dark-theme dashboard"><br><sub><b>Dashboard (dark).</b> One-click theme toggle switches to dark; the choice is remembered.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/screenshots/03-timer-running.png" alt="Timer running"><br><sub><b>Timer running.</b> An animated progress ring counts down the focus session; completed pomodoros are logged automatically.</sub></td>
  </tr>
</table>

## 🔌 API

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/stats` | Streaks, today/week totals, 7-day chart, session log |
| `POST` | `/api/sessions` | Log a session `{ minutes, label?, date? }` |
| `DELETE` | `/api/sessions/:index` | Delete a session by index |
| `PUT` | `/api/goal` | Set daily goal `{ goalMinutes }` (1–480) |

## 🧪 Tests

```bash
npm test    # 21 unit tests (node --test)
```

Covers streak math (month boundaries, same-day sums, yesterday-alive rule,
longest run), session validation, chart window, and the full API round-trip.

## 🏗️ Architecture

The backend is a single zero-dependency Node file: a built-in `http` server
that routes a small JSON API and serves static files. All streak and date logic
lives in a pure, I/O-free module (`src/streaks.js`) with an injectable "today",
persistence is a single JSON file (`src/store.js`), and the Pomodoro timer runs
entirely client-side — so tests need no clock, disk isolation beyond a temp
file, or network.

Full architecture document → [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)

### Design decisions

- **Zero dependencies** — Node's built-in `http` server, `node:test` runner, JSON-file store. No Express, no test framework, no database driver. The entire app fits in 7 files and runs with `npm start` alone.
- **Injectable "today"** — streak logic lives in a pure, I/O-free module (`src/streaks.js`) with an injectable "today" parameter. Tests can simulate any date without mocking the clock.
- **Client-side Pomodoro timer** — the timer runs entirely in the browser; no server polling, no WebSocket. The server only stores the day's completed sessions.
- **JSON-file persistence** — `data/sessions.json` persists streaks and session history across restarts. No database setup needed; just delete the file to reset.

<h3 align="center">Built with Euron Code</h3>

<p align="center">This repository was built with <b><a href="https://euron.one/code-agent">Euron Code</a></b>, the terminal coding agent for Euron students — from the people who build these platforms. If you like how this repository is built, come and see what we build with it.</p>

<p align="center">
  <a href="https://euron.one"><img src="https://img.shields.io/badge/Euron-learn_with_industry_experts-6d28d9?style=flat" alt="Euron"></a>
  <a href="https://www.instagram.com/euron_official"><img src="https://img.shields.io/badge/Instagram-E4405F?style=flat-square&logo=instagram&logoColor=white" alt="Instagram"></a>
  <a href="https://www.linkedin.com/company/euronone/posts/"><img src="https://img.shields.io/badge/LinkedIn-0A66C2?style=flat-square&logo=linkedin&logoColor=white" alt="LinkedIn"></a>
  <a href="https://x.com/euron712"><img src="https://img.shields.io/badge/X-000000?style=flat-square&logo=x&logoColor=white" alt="X"></a>
  <a href="https://www.youtube.com/@Euron-official"><img src="https://img.shields.io/badge/YouTube-FF0000?style=flat-square&logo=youtube&logoColor=white" alt="YouTube"></a>
</p>

---

## 📚 Table of contents

- [Quickstart](#-quickstart)
- [What it does](#-what-it-does)
- [How it works](#-how-it-works)
- [Screenshots](#️-screenshots)
- [API](#-api)
- [Tests](#-tests)
- [Architecture](docs/ARCHITECTURE.md)
- [Contributing](#-contributing)
- [License](#-license)

## 🤝 Contributing

Issues and pull requests are welcome. Please run `npm test` before opening a
PR — the suite must stay green (it runs fully offline, no network needed).

## 📄 License

[MIT](LICENSE) © ENGAGESPHERE TECHNOLOGY PRIVATE LIMITED — Bulma CSS vendored under its own MIT license (`public/vendor/LICENSE`).