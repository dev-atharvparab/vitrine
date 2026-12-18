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

/**
 * Calls fn(newValue) when another tab (or this one) saves `key`. Every open New Tab keeps its own
 * copy of settings and shortcuts, so each must pick up the others' saves, or the next save from an
 * older tab would put back what it remembered.
 */
const watchers = {};
export function onStored(key, fn) {
  if (!Object.keys(watchers).length) {
    const fire = (k, v) => watchers[k]?.forEach((f) => f(v));
    if (ext) chrome.storage.onChanged.addListener((c, area) => {
      if (area === "local") for (const k in c) fire(k, c[k].newValue);
    });
    else addEventListener("storage", (e) => {
      if (e.key) fire(e.key, e.newValue == null ? undefined : JSON.parse(e.newValue));
    });
  }
  (watchers[key] ??= []).push(fn);
}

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
  engine: "g", // default search engine, a key of ENGINES
  widgets: ["weather", "calendar", "tasks", "notes", "battery"], // Glass widgets that are switched on
  clocks: [], // world clocks: [{ name, tz }]
  focusMin: 25, // Pomodoro lengths, in minutes
  breakMin: 5,
  updates: true, // check GitHub once a day for a newer release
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

/**
 * Search engines. Typing "<prefix> <query>" searches that engine.
 * Prefixes are never ordinary words, so "a cat" or "my notes" still go to the default engine.
 */
export const ENGINES = {
  g: ["Google", "https://www.google.com/search?q=", "https://www.google.com"],
  ddg: ["DuckDuckGo", "https://duckduckgo.com/?q=", "https://duckduckgo.com"],
  bing: ["Bing", "https://www.bing.com/search?q=", "https://www.bing.com"],
  br: ["Brave Search", "https://search.brave.com/search?q=", "https://search.brave.com"],
  yt: ["YouTube", "https://www.youtube.com/results?search_query=", "https://www.youtube.com"],
  gpt: ["ChatGPT", "https://chatgpt.com/?q=", "https://chatgpt.com"],
  cl: ["Claude", "https://claude.ai/new?q=", "https://claude.ai"],
  pp: ["Perplexity", "https://www.perplexity.ai/search?q=", "https://www.perplexity.ai"],
  wiki: ["Wikipedia", "https://en.wikipedia.org/w/index.php?search=", "https://en.wikipedia.org"],
  maps: ["Google Maps", "https://www.google.com/maps/search/", "https://maps.google.com"],
  gh: ["GitHub", "https://github.com/search?q=", "https://github.com"],
  rd: ["Reddit", "https://www.reddit.com/search/?q=", "https://www.reddit.com"],
  amz: ["Amazon", "https://www.amazon.com/s?k=", "https://www.amazon.com"],
};

/** Engines offered below the default one when no prefix is typed. */
export const QUICK_ENGINES = ["gpt", "cl", "yt", "pp"];

/** The default engine's key, falling back to Google if a saved key no longer exists. */
export const defaultEngine = () => (ENGINES[state.S.engine] ? state.S.engine : "g");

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
