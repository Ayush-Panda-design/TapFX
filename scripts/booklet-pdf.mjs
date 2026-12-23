// Makes public/tapfx-booklet.pdf from the /booklet page, using a locally installed Chrome or Edge.
// Usage: start the app (npm run dev), then: npm run booklet:pdf [-- http://localhost:3000/booklet]
// The admin panel will later let the owner upload their own booklet instead.
import { execFileSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import path from "node:path";

const url = process.argv[2] ?? "http://localhost:3000/booklet";
const out = path.resolve("public/tapfx-booklet.pdf");

const candidates = [
  process.env.CHROME_PATH,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].filter(Boolean);
const browser = candidates.find((p) => existsSync(p));
if (!browser) throw new Error("No Chrome or Edge found. Set CHROME_PATH to its executable.");

execFileSync(
  browser,
  [
    "--headless",
    "--disable-gpu",
    "--no-pdf-header-footer",
    "--force-color-profile=srgb",
    "--virtual-time-budget=10000",
    `--print-to-pdf=${out}`,
    url,
  ],
  { stdio: "inherit" },
);
console.log(`Wrote ${out} (${Math.round(statSync(out).size / 1024)} KB) from ${url}`);
