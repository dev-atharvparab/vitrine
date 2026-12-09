// Wallpaper: Bing's photo of the day (cached per day), an image link, or an uploaded photo.
import { store, state, $, esc } from "./core.js";

async function bingPhoto() {
  const day = new Date().toDateString();
  const cached = await store.get("bing", null);
  if (cached?.day === day) return cached;
  const res = await fetch("https://www.bing.com/HPImageArchive.aspx?format=js&idx=0&n=1");
  const img = (await res.json()).images[0];
  const photo = {
    day,
    url: `https://www.bing.com${img.urlbase}_UHD.jpg`,
    credit: img.copyright || "",
    link: img.copyrightlink || "",
  };
  store.set("bing", photo);
  return photo;
}

export async function applyWallpaper() {
  const { S } = state;
  document.documentElement.style.setProperty("--dim", S.dim / 100);

  let src = "", credit = "", link = "";
  try {
    if (S.wall === "url" && S.wallUrl) src = S.wallUrl;
    else if (S.wall === "upload" && S.wallData) src = S.wallData;
    else ({ url: src, credit, link } = await bingPhoto());
  } catch {
    // offline: keep the gradient fallback
  }

  const creditEl = $("#m-credit");
  creditEl.innerHTML = credit
    ? link ? `<a href="${esc(link)}">${esc(credit)}</a>` : esc(credit)
    : "";

  if (!src) return;
  const wall = $("#wall");
  const img = new Image();
  img.onload = () => {
    wall.style.setProperty("--img", `url("${src}")`);
    wall.classList.add("ready");
  };
  img.src = src;
}
