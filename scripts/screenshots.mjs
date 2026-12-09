// Captures README screenshots of each style using the dev server's demo data.
//   node scripts/screenshots.mjs        (starts its own server)
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { screenshot } from "./chrome.mjs";

const PORT = 5199;
const outDir = fileURLToPath(new URL("../docs/screenshots/", import.meta.url));
mkdirSync(outDir, { recursive: true });

const server = spawn(process.execPath, [fileURLToPath(new URL("./dev-server.mjs", import.meta.url))], {
  env: { ...process.env, PORT: String(PORT) },
  stdio: ["ignore", "pipe", "inherit"],
});
await new Promise((resolve) => server.stdout.once("data", resolve));

try {
  for (const style of ["glass", "minimal", "focus"]) {
    screenshot(`http://localhost:${PORT}/__demo?style=${style}`, `${outDir}${style}.png`, {
      width: 1600,
      height: 900,
      wait: 9000,
    });
    console.log(`docs/screenshots/${style}.png`);
  }
} finally {
  server.kill();
}
