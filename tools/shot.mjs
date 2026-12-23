// 仅开发用：用本机 Edge 对新 UI 截图并收集控制台错误
// 用法：node tools/shot.mjs <baseUrl> <outDir>
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const base = process.argv[2] || "http://127.0.0.1:4599";
const outDir = process.argv[3] || path.join(process.env.TEMP, "ui_shots");
fs.mkdirSync(outDir, { recursive: true });

const edgePaths = [
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe"
];
const executablePath = edgePaths.find((p) => fs.existsSync(p));
const browser = await chromium.launch({ executablePath, headless: true });

const errors = [];
async function shot(name, viewport, fn) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, locale: "zh-CN" });
  const page = await ctx.newPage();
  page.on("console", (m) => { if (m.type() === "error") errors.push(`[${name}] console: ${m.text()}`); });
  page.on("pageerror", (e) => errors.push(`[${name}] pageerror: ${e.message}`));
  await page.goto(base + "/#/overview", { waitUntil: "networkidle" });
  if (fn) await fn(page);
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(outDir, name + ".png"), fullPage: false });
  await ctx.close();
}

await shot("01-overview", { width: 1440, height: 940 });
await shot("02-sub", { width: 1440, height: 1120 }, async (p) => {
  await p.click('a[data-p="sub"]');
  await p.waitForTimeout(150);
  await p.click('[data-a="qr"]');
});
await shot("03-routing", { width: 1440, height: 1400 }, async (p) => { await p.click('a[data-p="routing"]'); });
await shot("04-settings", { width: 1440, height: 1500 }, async (p) => {
  await p.click('a[data-p="settings"]');
  await p.waitForTimeout(150);
  await p.click('[data-a="diagnose"]');
  await p.waitForTimeout(250);
  await p.click('[data-a="usage"]');
  await p.waitForTimeout(250);
});
await shot("05-logs", { width: 1440, height: 760 }, async (p) => { await p.click('a[data-p="logs"]'); });
await shot("06-mobile-overview", { width: 390, height: 844 }, async (p) => { await p.waitForTimeout(150); });
await shot("07-mobile-sub", { width: 390, height: 844 }, async (p) => { await p.click('a[data-p="sub"]'); await p.waitForTimeout(150); });
await shot("08-dark-overview", { width: 1440, height: 940 }, async (p) => { await p.click("#themeBtn"); await p.waitForTimeout(150); });

const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const pageErrors = [];
page.on("pageerror", (e) => pageErrors.push(e.message));
await page.goto(base + "/login", { waitUntil: "networkidle" });
await page.screenshot({ path: path.join(outDir, "09-login.png") });
await page.goto(base + "/setup", { waitUntil: "networkidle" });
await page.screenshot({ path: path.join(outDir, "10-setup.png") });
await page.goto(base + "/gate", { waitUntil: "networkidle" });
await page.screenshot({ path: path.join(outDir, "11-gate.png") });
await browser.close();

console.log("shots:", outDir);
if (errors.length || pageErrors.length) {
  console.log("ERRORS:\n" + [...errors, ...pageErrors].join("\n"));
  process.exitCode = 1;
} else {
  console.log("no console/page errors");
}