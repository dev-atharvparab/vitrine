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

/**
 * Markup for an icon tile; call hydrateIcons() after inserting it.
 * `custom` is an icon the user chose (an image link or a small data: image). It fills the
 * whole tile, like an app icon, and bypasses the logo cache, which is keyed by site.
 */
export function tile(name, url, cls = "tile", custom = "") {
  const letter = esc(name[0]?.toUpperCase() || "?");
  if (custom) return `<div class="${cls} custom" style="--h:${hue(name)}" data-letter="${letter}"><img data-c="${esc(custom)}" alt="" draggable="false"></div>`;
  return `<div class="${cls}" style="--h:${hue(name)}" data-letter="${letter}"><img data-u="${esc(url)}" alt="" draggable="false"></div>`;
}

function lettered(box) {
  box.classList.add("lettered");
  box.classList.remove("custom");
  box.textContent = box.dataset.letter;
}

export function hydrateIcons(root = document) {
  $$("img[data-c]:not([data-done])", root).forEach((img) => {
    img.dataset.done = "1";
    img.onerror = () => lettered(img.parentElement);
    img.src = img.dataset.c;
  });
  $$("img[data-u]:not([data-done])", root).forEach(async (img) => {
    img.dataset.done = "1";
    const box = img.parentElement;
    const icon = await getIcon(img.dataset.u);
    if (icon) {
      img.src = icon.src;
      box.classList.toggle("dark", icon.dark);
      return;
    }
    lettered(box);
  });
}

/** Shrinks a picked image to a 128px square (cropped to fill) so it costs a few KB, not megabytes. */
export async function iconFromFile(file) {
  let bmp;
  try {
    bmp = await createImageBitmap(file);
  } catch {
    throw new Error("Couldn't read that image, try a PNG or JPG");
  }
  const S = 128, c = document.createElement("canvas");
  c.width = c.height = S;
  const side = Math.min(bmp.width, bmp.height);
  c.getContext("2d").drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, S, S);
  bmp.close();
  return c.toDataURL("image/webp", 0.9);
}
