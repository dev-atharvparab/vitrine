// Shared state, storage and small helpers.

export const ext = typeof chrome !== "undefined" && !!chrome.storage?.local;

/** chrome.storage.local inside the extension, localStorage when the page is served for development. */
export const store = {
  async get(key, fallback) {
    if (ext) {
      const r = await chrome.storage.local.get(key);
      return r[key] ?? fallback;
    }
    const v = localStorage.getItem(key);
    return v == null ? fallback : JSON.parse(v);
  },
  async set(key, value) {
    if (ext) return chrome.storage.local.set({ [key]: value });
    localStorage.setItem(key, JSON.stringify(value));
  },
};

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const esc = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export const STYLES = ["glass", "minimal", "focus"];

export const DEFAULTS = {
  style: "glass",
  city: "",
  h24: false,
  wall: "bing", // bing | url | upload
  wallUrl: "",
  wallData: "",
  dim: 12,
  glass: 92, // how much of the photo shows through the glass, 0-100
  glassV: 2, // bumped when the default clarity changes
};

/** The first DOCK entries sit in the Glass dock; the rest fill the home screen. */
export const DOCK = 4;

export const DEFAULT_APPS = [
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

/** Search engines. Typing "<prefix> <query>" searches that engine. */
export const ENGINES = {
  g: ["Google", "https://www.google.com/search?q=", "https://www.google.com"],
  yt: ["YouTube", "https://www.youtube.com/results?search_query=", "https://www.youtube.com"],
  gpt: ["ChatGPT", "https://chatgpt.com/?q=", "https://chatgpt.com"],
  cl: ["Claude", "https://claude.ai/new?q=", "https://claude.ai"],
  gh: ["GitHub", "https://github.com/search?q=", "https://github.com"],
};

export const state = {
  S: { ...DEFAULTS },
  apps: [],
  weather: null,
  editing: false,
};

/** Glass clarity: 100 = nearly bare photo, 0 = heavy frosted glass. */
export function applyGlass() {
  const k = (100 - state.S.glass) / 100; // 0..1, how "frosted"
  const root = document.documentElement.style;
  root.setProperty("--glass-blur", `${Math.round(1 + k * 32)}px`); // 92% clear → 4px
  root.setProperty("--glass-k", k.toFixed(2));
}

export const saveSettings = () => store.set("settings", state.S);
export const saveApps = () => store.set("apps", state.apps);

export function go(url, newTab = false) {
  if (newTab) window.open(url, "_blank");
  else location.href = url;
}

export function looksLikeUrl(v) {
  return !v.includes(" ") && /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(v.replace(/^https?:\/\//, ""));
}

export function normalizeUrl(v) {
  return /^https?:\/\//i.test(v) ? v : "https://" + v;
}

export function host(url) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; }
}

export function applyStyle() {
  document.body.dataset.style = state.S.style;
}
