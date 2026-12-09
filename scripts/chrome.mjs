// Finds a local Chrome/Chromium/Brave/Edge binary for headless rendering. Override with CHROME=path.
import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";

const CANDIDATES = {
  win32: [
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    `${process.env.LOCALAPPDATA}/Google/Chrome/Application/chrome.exe`,
    "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  ],
  darwin: [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
  ],
  linux: ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"],
};

export function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const hit = (CANDIDATES[process.platform] || []).find((p) => existsSync(p));
  if (!hit) throw new Error("No Chrome found. Set the CHROME environment variable to your browser's path.");
  return hit;
}

/** Renders a URL to a PNG with headless Chrome. */
export function screenshot(url, out, { width, height, transparent = false, wait = 6000 }) {
  execFileSync(findChrome(), [
    "--headless=new",
    "--disable-gpu",
    "--hide-scrollbars",
    "--force-device-scale-factor=1",
    `--window-size=${width},${height}`,
    `--virtual-time-budget=${wait}`,
    ...(transparent ? ["--default-background-color=00000000"] : []),
    `--screenshot=${out}`,
    url,
  ], { stdio: "ignore" });
}
