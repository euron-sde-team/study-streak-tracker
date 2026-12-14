// Study Streak Tracker README screenshots via CDP.
// Usage: node test/shots.mjs   (server must run on :3720)
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { mkdir, writeFile } from "node:fs/promises";

const PORT = 3720;
const BIN = "/Users/aashishjha/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing";
const CDP = 9350;
const OUT = "/Users/aashishjha/Desktop/Euron-code-projects/study-streak-tracker/docs/assets/screenshots/";
await mkdir(OUT, { recursive: true });

const chrome = spawn(BIN, [
  `--remote-debugging-port=${CDP}`,
  `--user-data-dir=/tmp/sst-shots-${Date.now()}`,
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
const ev = async (expr) =>
  (await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true })).result?.result?.value;

await send("Runtime.enable");
await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 2, mobile: false });

async function save(name) {
  await sleep(700);
  const r = await send("Page.captureScreenshot", { format: "png" });
  if (r.result?.data) {
    await writeFile(`${OUT}${name}.png`, Buffer.from(r.result.data, "base64"));
    console.log("saved", name);
  }
}

// wait for stats to load (server must have seeded sessions)
for (let i = 0; i < 30; i++) {
  if (await ev(`document.getElementById("stat-week").textContent !== "0"`)) break;
  await sleep(300);
}

// 01 — light theme dashboard
await save("01-dashboard");

// 02 — dark theme dashboard
await ev(`document.getElementById("theme-toggle").click()`);
await save("02-dashboard-dark");

// 03 — timer running
await ev(`document.getElementById("btn-start").click()`);
await sleep(1500);
await save("03-timer-running");

ws.close();
chrome.kill();
process.exit(0);