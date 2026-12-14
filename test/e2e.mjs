// Study Streak Tracker E2E click-through via CDP (no test framework, deterministic).
// Usage: node test/e2e.mjs   (server must run on :3720)
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const PORT = 3720;
const BIN = "/Users/aashishjha/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing";
const CDP = 9351;

let passed = 0;
let failed = 0;
function check(name, ok) {
  if (ok) { passed++; console.log("  PASS ", name); }
  else { failed++; console.log("  FAIL ", name); }
}

const chrome = spawn(BIN, [
  `--remote-debugging-port=${CDP}`,
  `--user-data-dir=/tmp/sst-e2e-${Date.now()}`,
  "--no-first-run", "--headless=new", "--force-color-profile=srgb",
  "--window-size=1280,900",
  `http://localhost:${PORT}/`,
], { stdio: "ignore" });

let page;
for (let i = 0; i < 40; i++) {
  try {
    const list = await (await fetch(`http://127.0.0.1:${CDP}/json/list`)).json();
    page = list.find((t) => t.type === "page" && t.url.includes("localhost"));
    if (page) break;
  } catch {}
  await sleep(250);
}
if (!page) { console.error("no page target"); process.exit(1); }

const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));
let id = 0;
const pending = new Map();
ws.addEventListener("message", (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
});
const send = (method, params = {}) => new Promise((res) => {
  const i = ++id;
  pending.set(i, res);
  ws.send(JSON.stringify({ id: i, method, params }));
});
const ev = async (expr) => {
  const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.text);
  return r.result?.result?.value;
};
async function waitFor(expr, ms = 8000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (await ev(expr)) return true;
    await sleep(200);
  }
  return false;
}

await send("Runtime.enable");
await send("Page.enable");

// --- boot ---
check("page loaded", await waitFor(`document.getElementById("stat-week") !== null`));
check("stats rendered", await waitFor(`document.getElementById("stat-week").textContent !== ""`));
check("timer shows 25:00", (await ev(`document.getElementById("timer-time").textContent`)) === "25:00");
check("mode is focus", (await ev(`document.getElementById("timer-mode").textContent`)) === "focus");

// --- theme toggle ---
const themeBefore = await ev(`document.documentElement.getAttribute("data-theme")`);
await ev(`document.getElementById("theme-toggle").click()`);
await sleep(150);
const themeAfter = await ev(`document.documentElement.getAttribute("data-theme")`);
check("theme toggles", themeBefore !== themeAfter);
await ev(`document.getElementById("theme-toggle").click()`); // back

// --- timer start/pause ---
await ev(`document.getElementById("btn-start").click()`);
await sleep(1600);
const running = await ev(`document.getElementById("timer-time").textContent`);
check("timer counts down", running !== "25:00");
check("start button becomes Pause", (await ev(`document.getElementById("btn-start").textContent`)) === "Pause");
await ev(`document.getElementById("btn-start").click()`); // pause
check("pause restores Start label", (await ev(`document.getElementById("btn-start").textContent`)) === "Resume");
await ev(`document.getElementById("btn-reset").click()`);
check("reset back to 25:00", (await ev(`document.getElementById("timer-time").textContent`)) === "25:00");

// --- skip to break and back ---
await ev(`document.getElementById("btn-skip").click()`);
check("skip switches to break", (await ev(`document.getElementById("timer-mode").textContent`)) === "break");
check("break is 05:00", (await ev(`document.getElementById("timer-time").textContent`)) === "05:00");
await ev(`document.getElementById("btn-skip").click()`);
check("skip back to focus", (await ev(`document.getElementById("timer-mode").textContent`)) === "focus");

// --- goal change ---
const beforeGoal = await ev(`document.getElementById("goal-progress").textContent`);
await ev(`(() => { const s = document.getElementById("goal-input"); s.value = "60"; s.dispatchEvent(new Event("change")); })()`);
check("goal change reflected", await waitFor(`document.getElementById("goal-progress").textContent.includes("/ 60 min")`));
// restore to original
await ev(`(() => { const s = document.getElementById("goal-input"); s.value = "${(await ev(`document.getElementById("goal-input").value`)) === "60" ? "45" : "25"}"; s.dispatchEvent(new Event("change")); })()`);

// --- log a session via UI ---
const weekBefore = Number(await ev(`document.getElementById("stat-week").textContent`));
await ev(`window.prompt = () => "10"; window.confirm = () => true;`);
// prompt is used for minutes then label; stub both
await ev(`(() => { let n = 0; window.prompt = () => (n++ === 0 ? "10" : "e2e test"); })()`);
await ev(`document.getElementById("btn-log").click()`);
check("session logged via UI", await waitFor(`Number(document.getElementById("stat-week").textContent) === ${weekBefore + 10}`, 6000));

// --- delete it again ---
await ev(`document.querySelector(".session-delete")?.click()`);
check("session deleted", await waitFor(`Number(document.getElementById("stat-week").textContent) === ${weekBefore}`, 6000));

// --- chart present ---
check("chart has 7 columns", (await ev(`document.querySelectorAll(".chart-col").length`)) === 7);
check("chart has a today bar", (await ev(`document.querySelectorAll(".chart-bar.today").length`)) === 1);

console.log(`\n${passed} passed, ${failed} failed`);
ws.close();
chrome.kill();
process.exit(failed ? 1 : 0);