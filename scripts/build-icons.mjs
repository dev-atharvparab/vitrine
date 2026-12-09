// Renders assets/icon.svg to the PNG sizes the extension needs.
//   node scripts/build-icons.mjs
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { screenshot } from "./chrome.mjs";

const assets = fileURLToPath(new URL("../assets/", import.meta.url));
const outDir = fileURLToPath(new URL("../src/icons/", import.meta.url));
mkdirSync(outDir, { recursive: true });

// Rendering the SVG through a tiny HTML page is more reliable than opening the SVG directly.
const page = `${assets}_render.html`;

try {
  for (const size of [16, 32, 48, 128]) {
    writeFileSync(page, `<!doctype html><style>html,body{margin:0;background:transparent;overflow:hidden}</style><img src="icon.svg" width="${size}" height="${size}">`);
    screenshot(pathToFileURL(page).href, `${outDir}icon-${size}.png`, { width: size, height: size, transparent: true, wait: 1500 });
    console.log(`icons/icon-${size}.png`);
  }
} finally {
  rmSync(page, { force: true });
}
