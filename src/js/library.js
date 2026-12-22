// Searching what the browser already knows: open tabs, bookmarks and history.
// Each is an optional permission the user switches on in Settings, and the permission itself is the
// setting, so there's nothing to keep in step. Everything stays on this computer: site icons come
// from the browser's own cache, never from a web service, so what you type and visit isn't sent anywhere.

const api = globalThis.chrome?.permissions;
export const SOURCES = [["tabs", "Open Tabs"], ["bookmarks", "Bookmarks"], ["history", "History"]];
export const available = !!api?.request;

/**
 * True when these files are newer than the version the browser has loaded, which happens when an
 * unpacked copy is updated in place. The browser then refuses the new permissions until a reload.
 */
export function needsReload() {
  const { permissions = [], optional_permissions: optional = [] } = chrome.runtime.getManifest();
  return SOURCES.some(([k]) => !optional.includes(k) && !permissions.includes(k));
}

export const enabled = async () => (available ? (await api.getAll()).permissions.filter((p) => SOURCES.some(([k]) => k === p)) : []);

/** Must be called straight from a click: the browser shows its own prompt. Resolves to the new state. */
export const setSource = (key, on) => (on ? api.request({ permissions: [key] }) : api.remove({ permissions: [key] }).then((ok) => !ok));

export function onSourcesChanged(fn) {
  api?.onAdded?.addListener(fn);
  api?.onRemoved?.addListener(fn);
}

export const browserIcon = (url) => globalThis.chrome?.runtime?.getURL?.(`/_favicon/?pageUrl=${encodeURIComponent(url)}&size=32`) ?? "icons/icon-32.png";

let ready = Promise.resolve({ on: [], tabs: [] });

/** Called when the search field opens: open tabs are read once, then filtered as you type. */
export function openLibrary() {
  ready = (async () => {
    const on = await enabled();
    const tabs = on.includes("tabs") ? await chrome.tabs.query({}) : [];
    // a tab that's still loading only has a pendingUrl
    return { on, tabs: tabs.map((t) => ({ title: t.title, url: t.url || t.pendingUrl || "", id: t.id, windowId: t.windowId })).filter((t) => /^(https?|file):/.test(t.url)) };
  })().catch(() => ({ on: [], tabs: [] }));
}

/** Lets the list of tabs go when the search field closes. */
export function closeLibrary() {
  ready = Promise.resolve({ on: [], tabs: [] });
}

export const sameUrl = (u) => u.replace(/^https?:\/\/(www\.)?/, "").replace(/[/#]+$/, "");

/**
 * Up to four of each, without repeats: [{ title, items: [{ name, url, tab? }] }]. `skip` holds addresses already shown.
 * Calls show(groups, done) twice: tabs and bookmarks at once, then with history, which can take
 * over half a second when there's a lot of it.
 */
export async function searchLibrary(query, skip, show) {
  const { on, tabs } = await ready;
  if (!on.length) return show([], true);
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (x) => {
    const text = `${x.title} ${x.url}`.toLowerCase();
    return words.every((w) => text.includes(w));
  };
  // one source failing, or not there yet in a tab older than its permission, never hides the others
  const safe = async (ask) => { try { return await ask(); } catch { return []; } };
  const marks = on.includes("bookmarks") ? await safe(() => chrome.bookmarks.search(query)) : [];

  const seen = new Set(skip.map(sameUrl));
  const pick = (list) => {
    const items = [];
    for (const x of list) {
      if (items.length === 4) break;
      if (!x.url || seen.has(sameUrl(x.url))) continue;
      seen.add(sameUrl(x.url));
      items.push({ name: x.title || x.url.replace(/^https?:\/\/(www\.)?/, ""), url: x.url, tab: x.windowId != null ? { id: x.id, windowId: x.windowId } : null });
    }
    return items;
  };
  const web = (x) => /^https?:/.test(x.url || ""); // folders have no address; skip javascript: bookmarks
  const groups = [
    { title: "Open Tabs", items: pick(tabs.filter(matches)) },
    { title: "Bookmarks", items: pick(marks.filter(web)) },
  ];
  const filled = () => groups.filter((g) => g.items.length);
  const history = on.includes("history");
  show(filled(), !history);
  if (!history) return;
  // startTime matters: without it the browser only looks at the last 24 hours
  const visits = await safe(() => chrome.history.search({ text: query, startTime: 0, maxResults: 20 }));
  groups.push({ title: "History", items: pick(visits.filter(web)) });
  show(filled(), true);
}

/** Goes to an open tab and closes this empty one, as the address bar does. */
export async function switchToTab({ id, windowId }) {
  await chrome.tabs.update(id, { active: true });
  await chrome.windows.update(windowId, { focused: true });
  const here = await chrome.tabs.getCurrent();
  if (here && here.id !== id) chrome.tabs.remove(here.id);
}
