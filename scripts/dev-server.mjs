// Local development server for the extension page.
//
//   node scripts/dev-server.mjs          → http://localhost:5173
//   http://localhost:5173/__demo?style=minimal   loads sample data (used for screenshots)
//
// Outside the extension, chrome.storage is unavailable, so the page falls back to localStorage.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../src/", import.meta.url));
const PORT = Number(process.env.PORT) || 5173;
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

// Demo wallpaper from Unsplash (Unsplash License), used only for screenshots.
const DEMO_WALLPAPER = "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=2400&q=80";

// Logos that are white on transparent; the extension detects this itself from pixel data.
const LIGHT_LOGOS = new Set(["github.com", "chatgpt.com", "notion.so"]);

const DEMO_APPS = [
  ["YouTube", "https://www.youtube.com"],
  ["ChatGPT", "https://chatgpt.com"],
  ["Claude", "https://claude.ai"],
  ["WhatsApp", "https://web.whatsapp.com"],
  ["Gmail", "https://mail.google.com"],
  ["Drive", "https://drive.google.com"],
  ["GitHub", "https://github.com"],
  ["Maps", "https://maps.google.com"],
  ["Instagram", "https://www.instagram.com"],
  ["Spotify", "https://open.spotify.com"],
  ["LinkedIn", "https://www.linkedin.com"],
  ["Notion", "https://www.notion.so"],
];

async function demoIcons() {
  const out = {};
  await Promise.all(
    DEMO_APPS.map(async ([, url]) => {
      const host = new URL(url).hostname.replace(/^www\./, "");
      try {
        const res = await fetch(
          `https://t1.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=${encodeURIComponent(url)}&size=128`
        );
        const b64 = Buffer.from(await res.arrayBuffer()).toString("base64");
        out[host] = { src: `data:${res.headers.get("content-type") || "image/png"};base64,${b64}`, dark: LIGHT_LOGOS.has(host) };
      } catch {}
    })
  );
  return out;
}

async function demoPage(style) {
  const data = {
    settings: { style, city: "Lisbon", h24: false, wall: "url", wallUrl: DEMO_WALLPAPER, wallData: "", dim: 14 },
    apps: DEMO_APPS,
    icons: await demoIcons(),
    tasks: [
      { text: "Review pull requests", done: false },
      { text: "Book train to Porto", done: false },
      { text: "Water the plants", done: false },
      { text: "Renew passport", done: true },
    ],
    notes: "Weekend\nFarmers market at 9, then the long walk along the river. Call Ana about Sunday.",
  };
  return `<!doctype html><meta charset="utf-8"><script>
    localStorage.clear();
    const d = ${JSON.stringify(data)};
    for (const [k, v] of Object.entries(d)) localStorage.setItem(k, JSON.stringify(v));
    location.replace("/newtab.html");
  </script>`;
}

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (url.pathname === "/__demo") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    return res.end(await demoPage(url.searchParams.get("style") || "glass"));
  }
  const path = normalize(join(ROOT, url.pathname === "/" ? "newtab.html" : decodeURIComponent(url.pathname)));
  if (!path.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  try {
    const body = await readFile(path);
    res.writeHead(200, { "Content-Type": TYPES[extname(path)] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end("Not found");
  }
}).listen(PORT, () => console.log(`Vitrine dev server → http://localhost:${PORT}`));
