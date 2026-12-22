// Searching what the browser already knows: open tabs, bookmarks and history.
// Each is an optional permission the user switches on in Settings, and the permission itself is the
// setting, so there's nothing to keep in step. Everything stays on this computer: site icons come
// from the browser's own cache, never from a web service, so what you type and visit isn't sent anywhere.

const api = globalThis.chrome?.permissions;
export const SOURCES = [["tabs", "Open Tabs"], ["bookmarks", "Bookmarks"], ["history", "History"]];
export const available = !!api?.request;

export const enabled = async () => (available ? (await api.getAll()).permissions.filter((p) => SOURCES.some(([k]) => k === p)) : []);

/** Must be called straight from a click: the browser shows its own prompt. Resolves to the new state. */
export const setSource = (key, on) => (on ? api.request({ permissions: [key] }) : api.remove({ permissions: [key] }).then((ok) => !ok));

export function onSourcesChanged(fn) {
  api?.onAdded?.addListener(fn);
  api?.onRemoved?.addListener(fn);
}

export const browserIcon = (url) => chrome.runtime.getURL(`/_favicon/?pageUrl=${encodeURIComponent(url)}&size=32`);

let ready = Promise.resolve({ on: [], tabs: [] });

/** Called when the search field opens: open tabs are read once, then filtered as you type. */
export function openLibrary() {
  ready = (async () => {
    const on = await enabled();
    const tabs = on.includes("tabs") ? await chrome.tabs.query({}) : [];
    return { on, tabs: tabs.filter((t) => /^(https?|file):/.test(t.url || "")) };
  })().catch(() => ({ on: [], tabs: [] }));
}

/** Lets the list of tabs go when the search field closes. */
export function closeLibrary() {
  ready = Promise.resolve({ on: [], tabs: [] });
}

export const sameUrl = (u) => u.replace(/^https?:\/\/(www\.)?/, "").replace(/[/#]+$/, "");

/** Up to four of each, without repeats: [{ title, items: [{ name, url, tab? }] }]. `skip` holds addresses already shown. */
export async function searchLibrary(query, skip = []) {
  const { on, tabs } = await ready;
  if (!on.length) return [];
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (x) => {
    const text = `${x.title} ${x.url}`.toLowerCase();
    return words.every((w) => text.includes(w));
  };
  const safe = (p) => p.catch(() => []); // one source failing never hides the others
  const [marks, visits] = await Promise.all([
    on.includes("bookmarks") ? safe(chrome.bookmarks.search(query)) : [],
    // startTime matters: without it the browser only looks at the last 24 hours
    on.includes("history") ? safe(chrome.history.search({ text: query, startTime: 0, maxResults: 20 })) : [],
  ]);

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
  return [
    { title: "Open Tabs", items: pick(tabs.filter(matches)) },
    { title: "Bookmarks", items: pick(marks.filter(web)) },
    { title: "History", items: pick(visits.filter(web)) },
  ].filter((g) => g.items.length);
}

/** Goes to an open tab and closes this empty one, as the address bar does. */
export async function switchToTab({ id, windowId }) {
  await chrome.tabs.update(id, { active: true });
  await chrome.windows.update(windowId, { focused: true });
  const here = await chrome.tabs.getCurrent();
  if (here && here.id !== id) chrome.tabs.remove(here.id);
}
