// Site logos: a 128px icon from Google's favicon service, checked and cached locally.
// Falls back to the browser's own cached favicon, then to a coloured letter tile.
import { store, ext, esc, $$, host } from "./core.js";

const memory = {};
let cache = null;

const remoteIcon = (url) =>
  `https://t1.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=${encodeURIComponent(url)}&size=128`;

const browserIcon = (url) =>
  ext && chrome.runtime?.getURL
    ? chrome.runtime.getURL(`/_favicon/?pageUrl=${encodeURIComponent(url)}&size=64`)
    : "";

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/** tiny: a placeholder globe. light: a white/transparent logo that needs a dark tile. */
function inspect(img) {
  if (img.naturalWidth < 32) return { tiny: true, light: false };
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(img, 0, 0, 32, 32);
  const d = g.getImageData(0, 0, 32, 32).data;
  let opaque = 0, light = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 100) continue;
    opaque++;
    if (d[i] > 225 && d[i + 1] > 225 && d[i + 2] > 225) light++;
  }
  return { tiny: false, light: opaque > 0 && light / opaque > 0.55 };
}

async function toDataUrl(blob) {
  return new Promise((resolve) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result);
    fr.readAsDataURL(blob);
  });
}

async function resolveIcon(url) {
  // 1. High-res remote icon (needs the extension's host permission to read pixels)
  try {
    const res = await fetch(remoteIcon(url));
    if (res.ok) {
      const src = await toDataUrl(await res.blob());
      const info = inspect(await loadImage(src));
      if (!info.tiny) return { src, dark: info.light };
    }
  } catch {}
  // 2. The browser's own favicon cache
  try {
    const src = browserIcon(url);
    if (src) {
      const info = inspect(await loadImage(src));
      if (!info.tiny) return { src, dark: info.light };
    }
  } catch {}
  // 3. Development fallback: show the remote icon without inspecting it
  if (!ext) return { src: remoteIcon(url), dark: false, uncached: true };
  return null;
}

export async function getIcon(url) {
  const key = host(url);
  if (memory[key]) return memory[key];
  cache ??= await store.get("icons", {});
  if (cache[key]) return (memory[key] = cache[key]);

  memory[key] = resolveIcon(url).then((icon) => {
    if (!icon) { delete memory[key]; return null; } // try again next time
    if (!icon.uncached) { cache[key] = icon; store.set("icons", cache); }
    return icon;
  });
  return memory[key];
}

function hue(s) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}

/** Markup for an icon tile; call hydrateIcons() after inserting it. */
export function tile(name, url, cls = "tile") {
  return `<div class="${cls}" style="--h:${hue(name)}" data-letter="${esc(name[0]?.toUpperCase() || "?")}"><img data-u="${esc(url)}" alt="" draggable="false"></div>`;
}

export function hydrateIcons(root = document) {
  $$("img[data-u]:not([data-done])", root).forEach(async (img) => {
    img.dataset.done = "1";
    const box = img.parentElement;
    const icon = await getIcon(img.dataset.u);
    if (icon) {
      img.src = icon.src;
      box.classList.toggle("dark", icon.dark);
      return;
    }
    box.classList.add("lettered");
    box.textContent = box.dataset.letter;
  });
}
