// Backup: save everything you entered to a file, and load it back.
// Loaded only when used (Settings → Backup, or the recovery screen), and it imports nothing
// from the rest of the page, so it still works when something else fails to start.
//
// A backup holds settings, shortcuts, reminders, notes and an uploaded wallpaper.
// Caches (site logos, the daily photo, weather) are left out: they are fetched again.

const KEYS = ["settings", "apps", "tasks", "notes", "wallUpload"];
const ext = typeof chrome !== "undefined" && !!chrome.storage?.local;

async function read(keys) {
  if (ext) return chrome.storage.local.get(keys);
  const out = {};
  for (const k of keys) {
    const v = localStorage.getItem(k);
    if (v != null) out[k] = JSON.parse(v);
  }
  return out;
}

async function write(obj) {
  if (ext) return chrome.storage.local.set(obj);
  for (const [k, v] of Object.entries(obj)) localStorage.setItem(k, JSON.stringify(v));
}

/** Downloads a backup file. No download permission is needed for a link the page makes itself. */
export async function exportBackup() {
  const data = await read(KEYS);
  const file = { app: "vitrine", v: 1, saved: new Date().toISOString(), data };
  const url = URL.createObjectURL(new Blob([JSON.stringify(file)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `vitrine-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---- Checking a file before anything is written ----
const isHttp = (u) => typeof u === "string" && /^https?:\/\/\S+$/i.test(u) && u.length < 2048;
const isImage = (u) => typeof u === "string" && (/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(u) || isHttp(u));
const plain = (o) => !!o && typeof o === "object" && !Array.isArray(o);

/** Same type as the built-in default: keeps a hand-edited file from storing nonsense. */
function cleanSettings(s, defaults) {
  if (!plain(s)) return null;
  const out = {};
  for (const [k, v] of Object.entries(s)) {
    if (!(k in defaults)) continue;
    const d = defaults[k];
    if (Array.isArray(d) ? Array.isArray(v) : typeof v === typeof d) out[k] = v;
  }
  // choices must be ones Vitrine knows, or the page could end up blank
  const oneOf = (k, list) => { if (k in out && !list.includes(out[k])) delete out[k]; };
  oneOf("style", ["glass", "minimal", "focus"]);
  oneOf("wall", ["bing", "url", "upload"]);
  const within = (k, lo, hi) => { if (k in out && !(Number.isFinite(out[k]) && out[k] >= lo && out[k] <= hi)) delete out[k]; };
  within("dim", 0, 60);
  within("glass", 0, 100);
  within("focusMin", 1, 180);
  within("breakMin", 1, 60);
  if (Array.isArray(out.widgets)) {
    const known = ["weather", "calendar", "tasks", "notes", "battery", "timer", "world"];
    out.widgets = [...new Set(out.widgets.filter((w) => known.includes(w)))];
    // the Glass column has 6 small slots and Reminders takes 2
    if (out.widgets.reduce((n, w) => n + (w === "tasks" ? 2 : 1), 0) > 6) delete out.widgets;
  }
  if (Array.isArray(out.clocks)) {
    out.clocks = out.clocks
      .filter((c) => plain(c) && typeof c.name === "string" && typeof c.tz === "string")
      .map(({ name, tz }) => ({ name: name.slice(0, 40), tz }))
      .slice(0, 3);
  }
  if (out.wallUrl && !isHttp(out.wallUrl)) delete out.wallUrl;
  delete out.wallData; // old storage spot for an uploaded photo; the photo travels as wallUpload
  return out;
}

function cleanApps(apps) {
  if (!Array.isArray(apps)) return null;
  return apps
    .filter((a) => Array.isArray(a) && typeof a[0] === "string" && a[0].trim() && isHttp(a[1]))
    .map(([name, url, icon]) => (isImage(icon) ? [name.slice(0, 60), url, icon] : [name.slice(0, 60), url]));
}

function cleanTasks(tasks) {
  if (!Array.isArray(tasks)) return null;
  return tasks
    .filter((t) => plain(t) && typeof t.text === "string")
    .map((t) => ({
      text: t.text.slice(0, 500),
      done: !!t.done,
      // a due time must be a real date (the limit is the year 9999)
      ...(Number.isFinite(t.due) && t.due > 0 && t.due < 253370764800000 && { due: t.due, ...(t.day === true && { day: true }) }),
    }));
}

/**
 * Reads a backup file and replaces the matching data. Throws an Error with a message to show
 * if the file isn't a Vitrine backup. Returns how many shortcuts and reminders were restored.
 */
export async function importBackup(file, defaults) {
  if (file.size > 30 * 1024 * 1024) throw new Error("That file is too large to be a Vitrine backup");
  let parsed;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    throw new Error("That file isn't a Vitrine backup");
  }
  if (parsed?.app !== "vitrine" || !plain(parsed.data)) throw new Error("That file isn't a Vitrine backup");
  if (parsed.v > 1) throw new Error("This backup is from a newer Vitrine; update Vitrine first");

  const d = parsed.data;
  const out = {};
  const settings = cleanSettings(d.settings, defaults);
  if (settings) out.settings = settings;
  const apps = cleanApps(d.apps);
  if (apps) out.apps = apps;
  const tasks = cleanTasks(d.tasks);
  if (tasks) out.tasks = tasks;
  if (typeof d.notes === "string") out.notes = d.notes;
  if (typeof d.wallUpload === "string" && /^data:image\//.test(d.wallUpload)) out.wallUpload = d.wallUpload;
  if (!Object.keys(out).length) throw new Error("That backup is empty");

  await write(out);
  return { apps: apps?.length ?? 0, tasks: tasks?.length ?? 0 };
}
