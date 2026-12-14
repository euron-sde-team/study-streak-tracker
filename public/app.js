// Study Streak Tracker — frontend SPA logic.

// ---- icons ----
const ICONS = {
  moon: '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
  sun: '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>',
  trash: '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M10 11v6M14 11v6"/></svg>',
};

// ---- toast ----
function toast(msg, kind = "info") {
  const root = document.getElementById("toast-root");
  const el = document.createElement("div");
  el.className = `toast ${kind}`;
  el.textContent = msg;
  root.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// ---- theme ----
function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("sst-theme", theme);
  const icon = document.querySelector("#theme-toggle .theme-icon");
  if (icon) icon.innerHTML = theme === "dark" ? ICONS.sun : ICONS.moon;
}

document.getElementById("theme-toggle").addEventListener("click", () => {
  applyTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark");
});
applyTheme(localStorage.getItem("sst-theme") || "light");

// ---- api ----
async function api(path, opts = {}) {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...opts,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `HTTP ${res.status}`);
  return body;
}

// ---- pomodoro timer ----
const FOCUS_MIN = 25;
const BREAK_MIN = 5;
const RING_CIRC = 2 * Math.PI * 88; // ~553

let timer = { mode: "focus", totalSec: FOCUS_MIN * 60, remainSec: FOCUS_MIN * 60, running: false, handle: null };

const $time = document.getElementById("timer-time");
const $mode = document.getElementById("timer-mode");
const $ring = document.getElementById("ring-progress");
const $start = document.getElementById("btn-start");
const $reset = document.getElementById("btn-reset");
const $skip = document.getElementById("btn-skip");

function fmtClock(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, "0");
  const s = String(sec % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function renderTimer() {
  $time.textContent = fmtClock(timer.remainSec);
  $mode.textContent = timer.mode;
  $mode.classList.toggle("break", timer.mode === "break");
  const frac = timer.remainSec / timer.totalSec;
  $ring.style.strokeDashoffset = String(RING_CIRC * (1 - frac));
  $start.textContent = timer.running ? "Pause" : timer.remainSec < timer.totalSec ? "Resume" : "Start";
  document.title = timer.running ? `${fmtClock(timer.remainSec)} · Study Streak Tracker` : "Study Streak Tracker";
}

function stopTicker() {
  if (timer.handle) clearInterval(timer.handle);
  timer.handle = null;
  timer.running = false;
}

function startTimer() {
  if (timer.running) {
    stopTicker();
    renderTimer();
    return;
  }
  timer.running = true;
  timer.handle = setInterval(() => {
    timer.remainSec--;
    if (timer.remainSec <= 0) {
      onTimerDone();
      return;
    }
    renderTimer();
  }, 1000);
  renderTimer();
}

async function onTimerDone() {
  stopTicker();
  if (timer.mode === "focus") {
    try {
      await api("/api/sessions", { method: "POST", body: JSON.stringify({ minutes: FOCUS_MIN, label: "pomodoro" }) });
      toast(`Focus complete — ${FOCUS_MIN} min logged. Take a ${BREAK_MIN} min break!`, "success");
    } catch (e) {
      toast(`Logged locally but sync failed: ${e.message}`, "error");
    }
    setMode("break");
  } else {
    toast("Break over — back to focus!", "info");
    setMode("focus");
  }
  renderTimer();
  loadStats();
}

function setMode(mode) {
  timer.mode = mode;
  timer.totalSec = (mode === "focus" ? FOCUS_MIN : BREAK_MIN) * 60;
  timer.remainSec = timer.totalSec;
}

$start.addEventListener("click", startTimer);
$reset.addEventListener("click", () => {
  stopTicker();
  setMode(timer.mode);
  renderTimer();
});
$skip.addEventListener("click", () => {
  stopTicker();
  setMode(timer.mode === "focus" ? "break" : "focus");
  renderTimer();
});

// ---- stats / chart / log ----
async function loadStats() {
  let stats;
  try {
    stats = await api("/api/stats");
  } catch (e) {
    toast(`Could not load stats: ${e.message}`, "error");
    return;
  }
  document.getElementById("stat-streak").textContent = stats.currentStreak;
  document.getElementById("stat-longest").textContent = stats.longestStreak;
  document.getElementById("stat-today").textContent = stats.todayMinutes;
  document.getElementById("stat-week").textContent = stats.weeklyTotal;
  const goalSel = document.getElementById("goal-input");
  if (![...goalSel.options].some((o) => Number(o.value) === stats.goalMinutes)) {
    goalSel.add(new Option(`${stats.goalMinutes} min`, stats.goalMinutes));
  }
  goalSel.value = String(stats.goalMinutes);
  const goalProgress = document.getElementById("goal-progress");
  goalProgress.textContent = `${stats.todayMinutes} / ${stats.goalMinutes} min`;
  goalProgress.classList.toggle("met", stats.todayMinutes >= stats.goalMinutes);
  renderChart(stats.week);
  renderLog(stats.sessions);
}

function renderChart(week) {
  const el = document.getElementById("chart");
  const max = Math.max(...week.map((d) => d.minutes), 1);
  el.innerHTML = week
    .map((d, i) => {
      const today = i === week.length - 1;
      const h = Math.max(3, Math.round((d.minutes / max) * 100));
      const cls = d.minutes === 0 ? "zero" : today ? "today" : "";
      return `<div class="chart-col">
        <span class="chart-val">${d.minutes || ""}</span>
        <div class="chart-bar ${cls}" style="height:${h}%" title="${escapeHtml(d.key)}: ${d.minutes} min"></div>
        <span class="chart-day ${today ? "today" : ""}">${escapeHtml(d.label)}</span>
      </div>`;
    })
    .join("");
}

function renderLog(sessions) {
  const el = document.getElementById("session-log");
  if (!sessions.length) {
    el.innerHTML = '<p class="has-text-grey">No sessions yet — hit Start on the timer.</p>';
    return;
  }
  el.innerHTML = sessions
    .map(
      (s) => `<div class="session-row">
        <div>
          <strong>${s.minutes} min</strong>
          <span class="session-meta">${escapeHtml(s.date)}${s.label ? " · " + escapeHtml(s.label) : ""}</span>
        </div>
        <button class="session-delete" data-index="${s.index}" title="Delete session" aria-label="Delete session">${ICONS.trash}</button>
      </div>`
    )
    .join("");
  el.querySelectorAll(".session-delete").forEach((btn) =>
    btn.addEventListener("click", async () => {
      try {
        await api(`/api/sessions/${btn.dataset.index}`, { method: "DELETE" });
        toast("Session deleted", "info");
        loadStats();
      } catch (e) {
        toast(e.message, "error");
      }
    })
  );
}

document.getElementById("goal-input").addEventListener("change", async (e) => {
  try {
    await api("/api/goal", { method: "PUT", body: JSON.stringify({ goalMinutes: Number(e.target.value) }) });
    loadStats();
  } catch (err) {
    toast(err.message, "error");
  }
});

document.getElementById("btn-log").addEventListener("click", async () => {
  const minutes = Number(prompt("Minutes studied?", "25"));
  if (!Number.isFinite(minutes) || minutes <= 0) return;
  const label = prompt("What did you study? (optional)", "") || "";
  try {
    await api("/api/sessions", { method: "POST", body: JSON.stringify({ minutes, label }) });
    toast(`${minutes} min logged`, "success");
    loadStats();
  } catch (e) {
    toast(e.message, "error");
  }
});

document.getElementById("nav-burger").addEventListener("click", () => {
  document.getElementById("nav-menu").classList.toggle("is-active");
});

renderTimer();
loadStats();