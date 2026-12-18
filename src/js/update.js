// Update notice: once a day, ask GitHub whether a newer release exists, and if so show a small
// note in the corner. It only tells you; it never changes Vitrine's files. Loaded after the page is
// idle, and only when "Tell Me About Updates" is on.
import { store, esc } from "./core.js";

const REPO = "dev-atharvparab/vitrine";
const DAY = 24 * 60 * 60e3;

/** 1 if a > b, -1 if a < b, 0 if equal, comparing "1.10.0"-style versions. */
function compare(a, b) {
  const pa = a.split(".").map(Number), pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return Math.sign(d);
  }
  return 0;
}

async function currentVersion() {
  return globalThis.chrome?.runtime?.getManifest?.().version
    ?? (await fetch("manifest.json").then((r) => r.json())).version;
}

async function latest() {
  const cached = await store.get("upd", null);
  if (cached && Date.now() - cached.t < DAY) return cached;
  const info = { t: Date.now(), tag: "", url: "" };
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
      headers: { Accept: "application/vnd.github+json" },
      cache: "no-store",
    });
    // 404 means there's no release yet: nothing to say
    if (r.ok) {
      const j = await r.json();
      info.tag = String(j.tag_name || "").replace(/^v/, "");
      info.url = /^https:\/\/github\.com\//.test(j.html_url) ? j.html_url : `https://github.com/${REPO}/releases/latest`;
    }
  } catch {
    // offline: try again tomorrow rather than on every new tab
  }
  await store.set("upd", info);
  return info;
}

export async function checkForUpdate() {
  const [info, mine, dismissed] = await Promise.all([latest(), currentVersion(), store.get("updDismissed", "")]);
  if (!/^\d+(\.\d+){0,2}$/.test(info.tag) || compare(info.tag, mine) <= 0 || info.tag === dismissed) return;

  const note = document.createElement("div");
  note.id = "update-note";
  note.className = "glass";
  note.innerHTML = `<span>Vitrine ${esc(info.tag)} is out</span><a href="${esc(info.url)}" target="_blank" rel="noopener">What's new</a><button aria-label="Dismiss">×</button>`;
  note.querySelector("button").onclick = () => {
    store.set("updDismissed", info.tag);
    note.remove();
  };
  document.body.appendChild(note);
}
