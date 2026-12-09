// Wallpaper: Bing's photo of the day (cached per day), an image link, or an uploaded photo.
import { store, state, saveSettings, $, esc } from "./core.js";

async function bingPhoto() {
  const day = new Date().toDateString();
  const cached = await store.get("bing", null);
  // 1080p is sharp on most screens and needs ~8 MB of RAM instead of ~33 MB for 4K.
  // Links cached by older versions point at the 4K file, so those are fetched again.
  if (cached?.day === day && !cached.url.includes("_UHD")) return cached;
  const res = await fetch("https://www.bing.com/HPImageArchive.aspx?format=js&idx=0&n=1");
  const img = (await res.json()).images[0];
  const photo = {
    day,
    url: `https://www.bing.com${img.urlbase}_1920x1080.jpg`,
    credit: img.copyright || "",
    link: img.copyrightlink || "",
  };
  store.set("bing", photo);
  return photo;
}

// ---------- Uploaded photo ----------
// Phone photos are often 5-15 MB. We shrink them to screen size once, store the result on its own
// (not inside settings, which are saved on every slider move), and show it through a blob: URL.
const MAX_SIDE = 2560;
let blobUrl = "";

export async function hasUploadedWallpaper() {
  return !!(await store.get("wallUpload", "")) || !!state.S.wallData;
}

async function uploadedSrc() {
  let data = await store.get("wallUpload", "");
  if (!data && state.S.wallData) {
    // migrate photos saved by earlier versions inside settings
    data = state.S.wallData;
    await store.set("wallUpload", data);
    state.S.wallData = "";
    saveSettings();
  }
  if (!data) return "";
  if (blobUrl) URL.revokeObjectURL(blobUrl);
  blobUrl = URL.createObjectURL(await (await fetch(data)).blob());
  return blobUrl;
}

export async function setUploadedWallpaper(file) {
  let bmp;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error(/heic|heif/i.test(file.type + file.name)
      ? "HEIC photos aren't supported, use JPG or PNG"
      : "Couldn't read that photo, try a JPG or PNG");
  }
  const s = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * s);
  c.height = Math.round(bmp.height * s);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  const data = c.toDataURL("image/jpeg", 0.88);
  try {
    await store.set("wallUpload", data);
  } catch {
    throw new Error("Couldn't save that photo, try a smaller one");
  }
  state.S.wall = "upload";
  saveSettings();
  await applyWallpaper();
}

let generation = 0;

export async function applyWallpaper() {
  const { S } = state;
  const mine = ++generation; // a slower earlier call (e.g. Bing) must not overwrite a newer choice
  document.documentElement.style.setProperty("--dim", S.dim / 100);

  let src = "", credit = "", link = "";
  try {
    if (S.wall === "url" && S.wallUrl) src = S.wallUrl;
    else if (S.wall === "upload") src = await uploadedSrc();
    else ({ url: src, credit, link } = await bingPhoto());
  } catch {
    // offline: keep the gradient fallback
  }

  const creditEl = $("#m-credit");
  creditEl.innerHTML = credit
    ? link ? `<a href="${esc(link)}">${esc(credit)}</a>` : esc(credit)
    : "";

  if (!src || mine !== generation) return;
  const wall = $("#wall");
  const img = new Image();
  img.onload = () => {
    if (mine !== generation) return;
    wall.style.setProperty("--img", `url("${src}")`);
    wall.classList.add("ready");
  };
  img.src = src;
  measureBrightness(src);
}

// ---------- Adaptive shading ----------
// Measures how bright the photo is where text sits, so each style can darken just those areas.
// Values go to CSS as --lum-top, --lum-bottom, --lum-right and --lum-mid (0 = black, 1 = white).
const REGIONS = {
  top: [0, 0, 1, 0.16],          // header line, Glass date
  bottom: [0, 0.55, 0.6, 1],     // Minimal clock + search
  right: [0.72, 0.5, 1, 1],      // Minimal link list
  mid: [0.25, 0.28, 0.75, 0.72], // Focus clock + search
  left: [0, 0.05, 0.3, 0.35],    // Glass clock
  cal: [0.78, 0.08, 1, 0.42],    // Minimal month calendar
  widgets: [0, 0.2, 0.3, 1],     // Glass widget column
  dock: [0.3, 0.78, 0.7, 1],     // Glass dock + search pill
};

async function readable(src) {
  // data: URLs can be read directly; remote images are fetched (host permission / CORS) so the canvas isn't tainted.
  if (src.startsWith("data:")) return src;
  const res = await fetch(src);
  if (!res.ok) throw new Error();
  return URL.createObjectURL(await res.blob());
}

async function measureBrightness(src) {
  const root = document.documentElement.style;
  try {
    const url = await readable(src);
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = url;
    });
    const W = 64, H = 36;
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d", { willReadFrequently: true });
    // match background-size: cover
    const s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
    const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
    g.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
    const px = g.getImageData(0, 0, W, H).data;
    if (url.startsWith("blob:")) URL.revokeObjectURL(url);

    for (const [name, [x0, y0, x1, y1]] of Object.entries(REGIONS)) {
      let sum = 0, n = 0;
      for (let y = Math.floor(y0 * H); y < Math.ceil(y1 * H); y++) {
        for (let x = Math.floor(x0 * W); x < Math.ceil(x1 * W); x++) {
          const i = (y * W + x) * 4;
          sum += (0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]) / 255;
          n++;
        }
      }
      root.setProperty(`--lum-${name}`, (sum / n).toFixed(3));
    }
  } catch {
    // Can't read this image (e.g. a link without CORS): CSS falls back to a safe default.
  }
}
